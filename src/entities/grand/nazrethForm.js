import { carveForm, clamp01, ell, hoop, horn, joinForms, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { around, cut, fist, lit, skinC, skull } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BELLY, COPPER, GOLD, PLUM, SCALE, VENOM, belly, copper, gold, mail, plum, scaly, steel, STEEL, wave } from './viperPaint.js';

/**
 * Nazreth, the Viper Queen, carved in pieces: from the girdle up a tall queen in a coat of copper scales with a collar to her chin, gold at every edge of it,
 * four arms, and a hood behind her like the back of a throne; and from the girdle down, a snake.
 *
 * Her length is links, each lapped over the next. A link's own z points up her to her head, y out of her back. One unit is NAZRETH_U metres.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const NAZRETH_U = 0.045;
const H = { hard: true };
/** How thick a link of either kind is carved, and how far one is from the next. */
export const LINK = { stout: 5.8, slight: 3, step: 4 };
/** Where the pieces hang, each from the one it is on: her breast from her girdle; her head and her hood from that. */
export const NAZRETH = {
  chest: [0, 4.6, 0], neck: [0, 17.2, 0.5], jaw: [0, 2.2, 1.6], tongue: [0, 1.5, 3.4], hood: [0, 13.4, -2.4],
  arms: [{ at: [7.2, 12.2, 0], upper: 9.6, fore: 9.4 }, { at: [6, 6.4, 0.2], upper: 8.4, fore: 8.6 }],
  silk: [0, -0.6, 5.6], moon: 9.4,
};
const V = NAZRETH;
const K = 1.8;
const SKIN = [0x10241a, 0x234430, 0x3c6844, 0x5a8c54, 0x86b06a, 0xb4d08c];
const GEM = [0x3c7a18, 0x9ae03a, 0xe4ff9a].map((c) => c | GLOW);
/** Her skin is scales too, but so fine that it takes the light like silk. */
const skin = (q, more = 0) => skinC(SKIN, q, more + (vnoise(q.x * 1.7, q.y * 1.7, q.z * 1.7, 811) > 0.7 ? 0.08 : 0));

/* ------------------------------------------------------------ her length ------------------------------------------------------------ */

const barrel = (r, l) => loft('snake', 'z', [[-l, 0, 0.1, r * 0.86, r * 0.8, r * 0.72], [-l * 0.3, 0, 0, r, r * 0.92, r * 0.82], [l * 0.5, 0, 0, r, r * 0.94, r * 0.82], [l, 0, 0, r * 0.93, r * 0.86, r * 0.76]]);
/** `marked`: the one in two that has a gold diamond on its back. */
const link = (r, l, marked) => () => ({
  K: r > 4 ? 1.5 : 2, box: [-r - 0.6, r + 0.6, -r, r + 0.8, -l - 0.4, l + 0.4], blend: 0.4, core: SCALE[1],
  shapes: [barrel(r, l), path('ridge', [[0, r * 0.9, -l * 0.8], [0, r * 0.95, l * 0.8]], r * 0.13, r * 0.13)],
  paint(q) {
    if (q.d > 0) return 0;
    const a = atan2(q.x, q.y);
    const u = (a * r) / 1.02;
    // Broad plates below, that she goes on; then a line of dark spots; and the pattern.
    if (abs(a) > 2.05) return belly(q, q.z, 0, l * 0.9);
    if (abs(a) > 1.86) return BELLY[1];
    const k = abs(u) / (r * 1.02) + abs(q.z) / (l * 0.92);
    if (marked) {
      if (k < 0.34) return SCALE[0];
      if (k < 0.74) return scaly(q, u, q.z, 0.1, { ramp: GOLD, w: r * 0.27, h: r * 0.25 });
      if (k < 0.98) return SCALE[0];
    }
    if (hypot(abs(a) - 1.5, (q.z + (marked ? l * 0.7 : 0)) * 0.24) < 0.2) return COPPER[3];
    return scaly(q, u, q.z, marked ? 0 : -0.05, { w: r * 0.29, h: r * 0.26 });
  },
});
/** The end of her: a gold sheath with a hooked blade to it, as long as an arm. */
const sting = () => ({
  K: 2, box: [-3, 3, -7, 6, -17, 5], blend: 0.4, core: GOLD[0],
  shapes: [
    loft('snake', 'z', [[-2, 0, 0, 1.4, 1.4, 1.2], [4.4, 0, 0, 1.8, 1.7, 1.5]]), loft('gold', 'z', [[-4.6, 0, 0, 1, 1.1, 1.1], [-1.4, 0, 0, 1.9, 1.9, 1.8], [0.4, 0, 0, 2, 2, 1.9]], H), hoop('ring', [0, 0, 0.8], 2, 0.5, 'z', H), hoop('ring', [0, 0, -2], 1.9, 0.42, 'z', H),
    { tag: 'steel', hard: true, d(x, y, z) { const u = clamp01((-3 - z) / 13); const mid = 4.4 * u * u - 2.6 * u; const w = 2.5 * sin(PI * min(1, 0.24 + u * 0.8)) ** 0.8; return max(abs(x) - 0.5 * (1 - u * 0.5), abs(y - mid) - w * 0.7, z + 3, -16 - z) * 0.8; } },
    ell('gem', [0, 1.9, -0.7], [0.8, 0.6, 0.8], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return GEM[1];
    if (tag === 'steel') { const u = clamp01((-3 - z) / 13); const v = y - (4.4 * u * u - 2.6 * u); return v < -0.7 ? VENOM[2] : abs(x) < 0.3 ? STEEL[2] : steel(q, 0.1); }
    if (tag === 'snake') return scaly(q, around(q) * 2, z, 0, { w: 0.9, h: 0.9 });
    return gold(q, tag === 'ring' ? 0.12 : 0);
  },
});
/** A ring for her to wear on her length: two asps that have hold of one stone. */
const band = () => ({
  K: 1.7, box: [-8, 8, -7.4, 9, -2.6, 2.6], blend: 0.3, core: GOLD[1],
  shapes: [
    cut(loft('gold', 'z', [[-2, 0, 0, 6.4, 5.8, 5.2], [0, 0, 0, 6.7, 6.2, 5.5], [2, 0, 0, 6.4, 5.8, 5.2]], H), (x, y, z) => -(hypot(x / 5.7, y / 5.1) - 1) * 5), ...[-1.8, 1.8].map((z) => ({ tag: 'edge', hard: true, d: (x, y, c) => max(abs(hypot(x / 6.8, y / 6.1) - 1) * 6 - 0.4, abs(c - z) - 0.45) })),
    pair(path('asp', [[5.4, 4, 0], [3.6, 6.2, 0.4], [1.8, 7, 0]], 0.7, 1, H)), ell('gem', [0, 7, 0], [1.3, 1.2, 1.5], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gem' ? GEM[q.ny > 0.6 ? 2 : 1] : q.tag === 'gold' ? (wave(atan2(q.x, q.y), PI / 9) < 0.18 ? GOLD[0] : gold(q, 0)) : gold(q, 0.16)),
});

/* ------------------------------------------------------------ the queen ------------------------------------------------------------ */

const WAIST = loft('snake', 'y', [[-7, 0, -0.6, 5.7, 4.6, 5.3], [-3, 0, 0, 6, 4.9, 5.2], [0, 0, 0.2, 5.6, 4.4, 4.5], [3, 0, 0.2, 4.6, 3.6, 3.7], [5.6, 0, 0.2, 4.6, 3.7, 3.6]]);
/** Where she is one and where she is the other, under a girdle, with plates hung from that like the petals of something. */
const girdle = () => ({
  K, box: [-9, 9, -11, 6.4, -8.4, 8.6], blend: 0.6, core: SCALE[0],
  shapes: [
    WAIST, { tag: 'belt', hard: true, d: (x, y, z) => max(abs(WAIST.d(x, 0, z) - 0.6) - 0.6, abs(y - 0.4 + 0.09 * abs(x) - 0.04 * z) - 1.15) },
    ...Array.from({ length: 10 }, (_, i) => {
      const a = ((i + 0.5) / 10) * PI * 2;
      const [s, c] = [sin(a), cos(a)];
      const l = 7.4 + 1.6 * abs(s);
      return { tag: 'petal', a, l, hard: true, d(x, y, z) { const u = x * c - z * s; const v = -y; const out = x * s + z * c - hypot(6 * s, (c > 0 ? 4.9 : 5.2) * c) - 0.7 - 0.14 * max(0, v); return max(abs(out) - 0.42, abs(u) - 1.9 * min(1, max(0, (l + 0.6 - v) / 3.4)) ** 0.7, v - l, -v) * 0.86; } };
    }),
    hoop('ring', [0, 0.1, 6], 1.5, 0.5, 'z', H), ell('gem', [0, 0.1, 6], [1.2, 1.2, 0.8], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return GEM[1];
    if (tag === 'ring') return gold(q, 0.16);
    if (tag === 'belt') return wave(atan2(x, z), PI / 10) < 0.16 ? GOLD[1] : abs(abs(y - 0.4 + 0.09 * abs(x) - 0.04 * z) - 0.9) < 0.3 ? GOLD[5] : gold(q, 0.02);
    if (tag === 'petal') {
      const { a, l } = q.shape;
      const u = x * cos(a) - z * sin(a);
      const w = 1.9 * min(1, max(0, (l + 0.6 + y) / 3.4)) ** 0.7;
      return w - abs(u) < 0.5 || l + y < 0.7 ? gold(q, 0.1) : abs(u) < 0.22 ? COPPER[5] : mail(q, u, y, 0.02);
    }
    if (y > 1.4) return mail(q, around(q) * 4.4, y);
    return z > 1 && abs(x) < 3.2 ? belly(q, y) : scaly(q, around(q) * 5, y);
  },
});
const TRUNK = loft('mail', 'y', [[-3, 0, 0, 4.5, 3.6, 3.6], [0.4, 0, 0.1, 4.9, 4, 3.8], [4.4, 0, 0.3, 5.7, 5.2, 4], [8, 0, 0.3, 6.3, 5.5, 4.2], [11, 0, 0, 6.5, 4.4, 4.1], [13.4, 0, -0.2, 4.6, 3.2, 3.6], [15.2, 0, -0.1, 2.9, 2.9, 3]]);
const COLLAR = loft('collar', 'y', [[12, 0, 0.1, 5, 4.4, 4.2], [14.6, 0, 0.2, 3.5, 3.5, 3.4], [17.4, 0, 0.2, 3.9, 4.1, 3.9], [18.6, 0, 0.2, 4.7, 5, 4.6]]);
/** A coat to the chin; a plate over it, of gold, that is a snake with its wings spread. */
const chest = () => ({
  K: 1.95, box: [-8.4, 8.4, -4, 19.4, -7, 8.4], blend: 0.8, core: COPPER[0],
  shapes: [
    TRUNK, path('neck', [[0, 12, 0], [0, 19, 0.5]], 2.3, 2.2), { ...COLLAR, hard: true, d: (x, y, z) => max(abs(COLLAR.d(x, y, z)) - 0.42, 12.4 - y, y - 18.4 + 0.42 * max(-0.6, z)) },
    { tag: 'plate', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.5) - 0.42, (z > 0 ? 6.4 + 0.42 * abs(x) + 0.5 * abs(sin(x * 1.5)) : 8.6) - y, y - 12.6 - 0.1 * abs(x), abs(x) - 6.4) },
    path('ridge', [[0, -2, 4.2], [0, 3, 5.1], [0, 7, 6.6], [0, 10.4, 6]], 0.45, 0.7, H), ell('head', [0, 11, 5.5], [1.35, 1.6, 1.2], H), pair(path('wing', [[1, 10, 6.2], [3.6, 11.4, 5.2], [6, 12.4, 2.6]], 0.55, 0.34, H)), hoop('hem', [0, 0, 0], 1, 0.2, 'y', { hard: true, h: 0.1 }),
    ell('gem', [0, 7.6, 6.9], [0.9, 1.3, 0.7], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return GEM[1];
    if (tag === 'neck') return skin(q);
    if (tag === 'collar') return y > 17.6 - 0.42 * max(-0.6, z) ? gold(q, 0.02) : wave(atan2(x, z), PI / 8) < 0.14 ? GOLD[1] : COLLAR.d(x, y, z) < 0 ? PLUM[2] : mail(q, atan2(x, z) * 4, y, 0.02, COPPER, 1.3, 1.2);
    if (tag === 'head') return hypot(abs(x) - 0.8, y - 11.4) < 0.34 && z > 5.6 ? GEM[2] : gold(q, 0.16);
    if (tag === 'ridge' || tag === 'wing' || tag === 'hem') return gold(q, 0.1);
    if (tag === 'plate') { const e = (z > 0 ? y - 6.4 - 0.42 * abs(x) - 0.5 * abs(sin(x * 1.5)) : y - 8.6); return e < 0.6 || 6.4 - abs(x) < 0.5 ? GOLD[5] : wave(atan2(x, y - 4), PI / 16) < 0.2 ? GOLD[1] : gold(q, -0.02); }
    return mail(q, atan2(x, z) * 5.4, y, 0.02, COPPER, 1.5, 1.35);
  },
});
/** A length of plum silk from the ring of her girdle. */
const silk = () => ({
  K, box: [-3.4, 3.4, -17, 0.8, -2.4, 3], core: PLUM[0],
  shapes: [{ tag: 'silk', hard: true, d: (x, y, z) => max(abs(z - 0.05 * -y - 0.4 * sin(x * 1.5 + y * 0.1)) - 0.42, abs(x) - 1.7 + 0.075 * y, y, -15.4 - 0.9 * cos(x * 1.6) - y) * 0.9 }],
  paint: (q) => (q.d > 0 ? 0 : 1.7 - 0.075 * q.y - abs(q.x) < 0.5 || q.y < -14.2 ? gold(q, 0.08) : hypot(q.x, ((-q.y % 4) - 2) * 0.8) < 0.6 ? GOLD[4] : plum(q, 0.14 * sin(q.x * 1.5 + q.y * 0.1))),
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const BIG = 1.02;
const big = (s) => ({ ...s, d: (x, y, z) => s.d(x / BIG, y / BIG, z / BIG) * BIG });
const head = () => ({
  K: 2.5, box: [-6.4, 6.4, -2.6, 17, -7, 8], blend: 0.7, core: SKIN[1],
  shapes: [
    ...skull({ nose: 0.6, brow: 0.7, ears: false, wide: 0.92 }).map(big), pair(ell('skin', [2.6, 3.8, 2.7], [1.1, 0.9, 1.3])),
    // Not hair: snakes, asleep, bound back in gold.
    ...[-2, -1, 0, 1, 2].map((i) => path('lock', [[i * 1.3, 9.3 - 0.3 * abs(i), 1.8], [i * 2, 9.8 - 0.5 * abs(i), -2], [i * 2.1, 6.4, -4.8], [i * 1.9, 1, -5]], 1.15, 0.9)),
    // A band across her brow; and up from it a cobra with the sun behind it, and three smaller to either side.
    { tag: 'crown', hard: true, d: (x, y, z) => max(abs(hypot(x / 0.94, z + 0.4) - 4.75) - 0.5, abs(y - 7.6 - 0.12 * z + (z > 3 ? 0.5 * max(0, 1.4 - abs(x)) : 0)) - 0.85) },
    path('cobra', [[0, 7.4, 5], [0, 10, 5], [0, 12.2, 3.9], [0, 13.8, 4.8]], 0.95, 0.62, H), ell('cobra', [0, 11.8, 4.1], [1.7, 1.7, 0.6], H), hoop('sun', [0, 13, 2.8], 2.7, 0.42, 'z', H),
    ...[1, 2, 3].map((i) => pair(horn('spike', [4.5 * sin(i * 0.52), 8.2, 4.5 * cos(i * 0.52) - 0.4], [0.22 * i, 1, 0.1], 5.4 - i * 0.9, 0.62, [0.1, 0, -0.16]))), pair(path('drop', [[4.6, 4.6, 0.8], [4.9, 1.4, 1]], 0.34, 0.6, H)), ell('gem', [0, 7.6, 5.1], [0.8, 0.9, 0.6], H),
    pair(horn('fang', [0.95, 2, 3.7], [0, -1, 0.1], 1.4, 0.32)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return GEM[2];
    if (tag === 'fang') return 0xd8d2b8;
    if (tag === 'cobra') return hypot(abs(x) - 0.5, y - 13.9) < 0.36 && z > 4.8 ? GEM[2] : abs(x) < 0.4 && y > 10.6 && y < 12.8 ? COPPER[3] : gold(q, 0.12);
    if (tag === 'crown' || tag === 'sun' || tag === 'spike') return gold(q, 0.1);
    if (tag === 'drop') return y < 2.2 ? GEM[1] : gold(q, 0.1);
    if (tag === 'lock') return wave(y - 0.6 * z, 1.5) < 0.24 ? SCALE[0] : toneAt(SCALE, lit(q, -0.06));
    if (z > 1.6) {
      const [u, v] = [abs(x) - 1.8, y - 4.75 - 0.24 * (abs(x) - 1.8)];
      // Slit eyes, lit, and the paint round them drawn out to her temples.
      if (abs(u) < 1.12 && abs(v) < 0.66 - 0.2 * u * u) return abs(u) < 0.24 ? 0x0a1006 : VENOM[3];
      if (v > 0 ? v < 1.15 && u > -1.3 && u < 2.2 - v : v > -0.5 && u > 0.9 && u < 2.2) return 0x1c0a18;
      if (z > 3 && abs(x) < 1.5 && abs(y - 1.95 - 0.12 * abs(x)) < 0.4) return 0x9a2c50;
    }
    return z > 1 ? toneAt(SKIN, 0.62 + 0.26 * q.ny + (abs(x) > 2.3 && y < 4 ? -0.1 : 0)) : skin(q, 0.1);
  },
});
const jaw = () => ({
  K: 2.4, box: [-3.4, 3.4, -3, 1.4, -2, 4.4], blend: 0.5, core: SKIN[1],
  shapes: [loft('skin', 'z', [[-1.4, 0, -0.2, 2.6, 0.7, 1.5], [1.2, 0, -0.3, 2.3, 0.7, 1.6], [2.7, 0, -0.4, 1.3, 0.7, 1.4]])],
  paint: (q) => (q.d > 0 ? 0 : q.y > 0.15 ? (abs(q.x) < 1.2 ? 0x8a2a48 : 0x4a1428) : q.y > -0.4 && q.z > 1.6 ? 0x9a2c50 : toneAt(SKIN, 0.56)),
});
const tongue = () => ({
  K: 3, box: [-1.4, 1.4, -0.8, 0.8, 0, 5.4], core: 0x5a1430,
  shapes: [path('tongue', [[0, 0, 0], [0, 0, 3.2]], 0.42, 0.36, H), pair(path('tongue', [[0.1, 0, 3], [0.8, 0.2, 5]], 0.32, 0.2, H))], paint: (q) => (q.d > 0 ? 0 : 0xb03058),
});
/** The hood, spread: two broad wings of it from the top of her head down to her shoulders. It is made so that it can be shut like a fan. */
const HOOD = (y) => { const u = clamp01((y + 9) / 27); return 19.4 * max(0, sin(PI * min(1, u ** 1.12 * 0.95 + 0.03))) ** 0.8 + 1.2; };
const hood = () => ({
  K: 1.6, box: [-21.6, 21.6, -10.4, 20, -5, 7.4], blend: 0.4, core: SCALE[0],
  shapes: [
    { tag: 'hood', hard: true, d(x, y, z) { const w = HOOD(y); return max(abs(z + 2 - 0.015 * x * x + 0.0048 * (y - 4) ** 2) - 0.8 - 0.8 * max(0, 1 - abs(x) / 3.4), abs(x) - w, -9 - y, y - 17.4 + 0.02 * x * x) * 0.72; } },
    ...[-1, 1].flatMap((s) => [4.4, 9, 13.6].map((x) => path('rib', [[s * 1.2, -5, -2.4], [s * x, 4, -1.7 + 0.015 * x * x], [s * x * 0.8, 14.4 - x * 0.3, -2.4 + 0.009 * x * x]], 0.5, 0.36, H))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rib') return q.nz > 0 ? toneAt(SCALE, lit(q, -0.1)) : GOLD[3];
    const e = min(HOOD(y) - abs(x), 17.4 - 0.02 * x * x - y, y + 9);
    if (e < 1) return gold(q, 0.1);
    if (e < 1.5) return SCALE[0];
    // The marks on it look at you, whichever side you are of her; it is they that light up.
    const [u, v] = [abs(x) - 11.4, y - 6];
    const m = hypot(u, v * 0.8);
    if (m < 1.1) return 0x0a1006;
    if (m < 2.7) return VENOM[m < 1.9 ? 3 : 2];
    if (m < 3.3) return SCALE[0];
    if (m < 4.1) return gold(q, 0.06);
    if (wave(e, 5) < 0.12) return VENOM[1];
    return q.nz > 0 ? toneAt([PLUM[1], PLUM[2], PLUM[3], PLUM[4]], lit(q, 0.1 * wave(y - 0.4 * abs(x), 2))) : scaly(q, x, y, 0, { w: 1.8, h: 1.6 });
  },
});

/* ------------------------------------------------------------ four arms ------------------------------------------------------------ */

const arm = (n, s) => () => {
  const l = V.arms[n].upper;
  const w = n ? 0.86 : 1;
  return {
    K: 2, box: [-5, 5, -l - 2, 4.6, -4.6, 4.6], blend: 0.7, core: SKIN[1],
    shapes: [
      loft('skin', 'y', [[-l - 0.4, 0, 0, 1.5 * w, 1.6 * w, 1.6 * w], [-l * 0.5, 0, 0.1, 1.9 * w, 2 * w, 1.9 * w], [0, 0, 0, 2.2 * w, 2.3 * w, 2.3 * w], [1.4, 0, 0, 1.6, 1.8, 1.8]]),
      ...(n ? [hoop('gold', [0, -2.4, 0], 2.1, 0.5, 'y', { hard: true, h: 1.2 })]
        // Three plates over the shoulder, one under another, turned up at the edge.
        : [0, 1, 2].map((i) => ({ tag: 'plate', i, hard: true, d: (x, y, z) => max(abs(hypot((x - s * 0.3) / 1, (y + 1.4 + i * 1.6) * 0.86, z) - 3.7 + i * 0.3) - 0.45, -0.9 - i * 1.7 - y - 0.12 * s * x, y - 3 + i * 1.9) * 0.9 }))),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q, 0.1) : q.tag === 'plate' ? (q.y + 0.9 + q.shape.i * 1.7 + 0.12 * s * q.x < 0.6 ? gold(q, 0.14) : copper(q, 0.04)) : skin(q)),
  };
};
const fore = (n) => () => {
  const l = V.arms[n].fore;
  const w = n ? 0.88 : 1;
  return {
    K: 2.1, box: [-3.4, 3.4, -l - 1, 2.6, -3.4, 4], blend: 0.6, core: SKIN[1],
    shapes: [
      loft('skin', 'y', [[-l, 0, 0, 1.1 * w, 1.2 * w, 1.2 * w], [-l * 0.35, 0, 0, 1.8 * w, 1.9 * w, 1.8 * w], [0.6, 0, 0, 1.5 * w, 1.6 * w, 1.6 * w]]),
      // An asp wound up the one; a plain guard on the other.
      ...(n ? [path('asp', Array.from({ length: 9 }, (_, i) => [2 * w * sin(i * 1.4), -l + 1 + i * 0.7, 2 * w * cos(i * 1.4)]), 0.5, 0.36, H)] : [loft('guard', 'y', [[-l + 0.6, 0, 0, 1.8, 1.9, 1.9], [-l * 0.36, 0, 0, 2.5, 2.6, 2.5], [-l * 0.18, 0, 0.3, 2.7, 3, 2.6]], H), path('fin', [[0, -l * 0.8, 2], [0, -l * 0.4, 3], [0, 0.4, 3.4]], 0.5, 0.3, H)]),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? skin(q) : q.tag === 'guard' ? (wave(q.y + 0.6, 2.4) < 0.16 ? GOLD[4] : copper(q, 0.2)) : gold(q, 0.12)),
  };
};
const hand = (n, s) => () => ({
  K: 2.4, box: [-3, 3, -4.6, 2.6, -3, 3.4], blend: 0.4, core: SKIN[1],
  shapes: n
    // Open, with nails like thorns.
    ? [ell('palm', [0, -1.2, 0], [1.3, 1.7, 0.8]), ...[-1, -0.33, 0.33, 1].map((i) => path('finger', [[i * 1.05, -2.2, 0], [i * 1.3, -3.4, 0.4]], 0.42, 0.34)), ...[-1, -0.33, 0.33, 1].map((i) => horn('nail', [i * 1.3, -3.2, 0.4], [i * 0.16, -1, 0.5], 1.2, 0.28)), path('finger', [[-s * 1, -0.6, 0.2], [-s * 1.7, -1.8, 1]], 0.45, 0.34)]
    : fist(s, 1),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'nail' ? GOLD[4] : skin(q, q.tag === 'finger' ? 0.06 : 0)),
});
/** Her blades: a new moon on the back of either fist, its horns lying back along her arm. */
const moon = () => ({
  K: 1.9, box: [-1.6, 1.6, -13, 9, -12, 12], blend: 0.2, core: STEEL[1],
  shapes: [
    { tag: 'steel', hard: true, d(x, y, z) { const out = hypot(y, z) - 11; const inn = 9.6 - hypot(y - 3.4, z); return max(out, inn, abs(x) - 0.62 + 0.42 * clamp01((out + 1.7) / 1.7), y - 7.6) * 0.9; } },
    path('grip', [[0, 0, -7], [0, 0, 7]], 0.62, 0.62, H), pair(slab('gold', [0, -7.4, 0], [0.95, 1.1, 2.6], 0.3)), ...[-1, 1].map((k) => path('strut', [[0, 0, 7 * k], [0, -3.4, 8.2 * k]], 0.75, 0.6, H)), ...[-1, 1].map((k) => ell('gem', [0, -0.2, 7.2 * k], [0.95, 0.95, 0.95], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z, tag } = q;
    if (tag === 'gem') return GEM[1];
    if (tag === 'steel') { const e = 11 - hypot(y, z); return e < 0.75 ? VENOM[e < 0.4 ? 3 : 2] : e < 1.2 ? STEEL[1] : wave(atan2(y, z), PI / 14) < 0.2 && e > 1.7 ? GOLD[3] : steel(q, 0.06); }
    if (tag === 'grip') return wave(z, 1) < 0.24 ? PLUM[0] : PLUM[3];
    return gold(q, 0.1);
  },
});

/* ------------------------------------------------------------ what she spits ------------------------------------------------------------ */

const glob = () => ({
  K: 2.2, box: [-3.4, 3.4, -3.4, 3.4, -5.4, 3.4], blend: 1.2, core: VENOM[1],
  shapes: [ell('drop', [0, 0, 0], [2.7, 2.6, 2.8]), ell('drop', [0.4, 0.5, -3], [1.5, 1.4, 1.9])], paint: (q) => (q.d > 0 ? 0 : q.ny > 0.5 ? VENOM[3] : q.ny > -0.2 ? VENOM[2] : VENOM[1]),
});
const puddle = () => ({
  K: 1.1, box: [-13, 13, -0.6, 1.2, -13, 13], blend: 0.2, core: VENOM[0],
  shapes: [{ tag: 'pool', hard: true, d(x, y, z) { const a = atan2(x, z); return max(hypot(x, z) - 10.6 - 1.4 * sin(a * 5 + 1) - 0.8 * sin(a * 9), abs(y) - 0.42) * 0.9; } }, ...[[3, 4, 1.6], [-5, 2, 1.2], [1, -6, 1.4], [6, -3, 1]].map(([x, z, r]) => ell('blister', [x, 0, z], [r, 0.8 * r, r], H))],
  paint(q) { if (q.d > 0) return 0; const e = 10.6 - hypot(q.x, q.z); return q.tag === 'blister' ? VENOM[3] : e < 1 ? VENOM[2] : vnoise(q.x * 0.3, 0, q.z * 0.3, 821) > 0.56 ? VENOM[2] : VENOM[floor(1.4 * vnoise(q.x, 0, q.z, 823))]; },
});

let form = null;
export function nazrethForm() {
  if (form) return form;
  const list = Object.entries({ linkA: link(LINK.stout, 3.6, true), linkB: link(LINK.stout, 3.6, false), slightA: link(LINK.slight, 3.3, true), slightB: link(LINK.slight, 3.3, false), sting, band, girdle, chest, silk, head, jaw, tongue, hood, moon, glob, puddle }).map(([k, f]) => [k, () => carveForm(f())]);
  for (const s of [1, -1]) for (const n of [0, 1]) list.push([`arm${n}${s > 0 ? 'L' : 'R'}`, () => carveForm(arm(n, s)())], [`fore${n}${s > 0 ? 'L' : 'R'}`, () => carveForm(fore(n)())], [`hand${n}${s > 0 ? 'L' : 'R'}`, () => carveForm(hand(n, s)())]);
  return (form = joinForms([], NAZRETH_U, list));
}
