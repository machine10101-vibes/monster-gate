import { AZURE, azure, DAWN_BONES, feathers, FINE, gilt, hair, K, lining, plume, sunAt, sunny, vane, vaned } from './dawnForm.js';
import { leaf } from './elfForm.js';
import { clamp01, ell, horn, less, loft, pair, path, ramp01, vnoise } from './giantForm.js';
import { edge, gold, HIDE, HOLY_PIECES, light, MAIL, STONE, torn, white } from './holyKnightForm.js';
import { foreArm, hide, shin, trunk } from './manForm.js';
import { joinKnight, keeled, lapped, mail, plate, solid, steel } from './plateForm.js';

/**
 * The Throneguard of Dawnspire, carved in pieces over the kit's man: the Holy Knight's white and gold worn close, with plates
 * cut like feathers over his shoulders and hips, the sun of Dawnspire on his breast, a helm open in a T with a wing at each
 * temple and a great crest of blue horsehair whose tail hangs down his back, and a glaive with a sun cut through its blade.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;

const BREAST = loft('white', 'y', [[1.6, 0, 0, 5.7, 4.6, 4.2], [5, 0, 0, 6.5, 5.6, 4.6], [8.6, 0, 0, 7.4, 6.3, 5.1], [11.2, 0, -0.1, 7.1, 5.6, 5], [13.4, 0, -0.3, 5.6, 4.1, 4.3], [15.2, 0, -0.4, 3.9, 3, 3.4]]);
const chest = () => ({
  K, box: [-8.6, 8.6, -3.4, 18.6, -8.4, 8.2], blend: 1.2, core: MAIL[0], skin: 1.5,
  shapes: [
    ...trunk('mail', 1, 1.02),
    lapped(loft('lame', 'y', [[-3, 0, 0, 5.3, 4, 3.8], [0, 0, 0, 5, 4.1, 3.7], [3, 0, 0, 5.5, 4.5, 4], [4.6, 0, 0, 6, 4.9, 4.2]]), 1.9, 0.42, { from: -3, dip: 0.34 }),
    // It ends in a point over his belly, and is cut in under his arms.
    solid('white', BREAST, 0.6, (x, y, z) => max((z > 0 ? 1.7 + abs(x) * 0.62 : 3.4 + abs(x) * 0.2) - y, (abs(x) - 7 + max(0, y - 9) * 0.1) * 0.9, y - 13.9 + abs(x) * 0.06)),
    plate('collar', loft('white', 'y', [[12, 0, -0.4, 5.3, 4.5, 4.7], [14.6, 0, -0.5, 4.9, 4.6, 5], [18, 0, -0.8, 5.7, 5.2, 5.9]]), 0, 0.45, (x, y, z) => max(12.2 - y, y - 14.5 - 2.2 * ramp01(0.5, 2, abs(atan2(x, z))))),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'mail') return d < -0.7 ? MAIL[0] : mail(MAIL, q);
    if (q.tag === 'collar') return edge(q, 0.6);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, z);
      return d < -0.9 ? MAIL[0] : l < 0.24 ? gold(q, -0.04) : white(q, l > 0.8 ? -0.3 : -0.04);
    }
    if (d < -0.9) return MAIL[0];
    if (z > 1) {
      const s = sunAt(q, x, y - 8.9, { core: 1.35, ring: 0.85, long: 6.4, short: 0.62, n: 16, wide: 0.62 });
      if (s !== undefined) return s;
    }
    return edge(q, 0.72);
  },
});

/** The cap of his left shoulder: a round boss, and two rows of feathers over his arm like a wing that is folded. */
const pauldron = () => {
  const dome = ell('white', [0.9, 0.5, 0], [5.3, 4.5, 5.2]);
  const cone = loft('white', 'y', [[-11, 2, -0.4, 5.6, 5.2, 6.2], [-6, 1.6, -0.2, 5.2, 5, 5.7], [-2, 1.2, 0, 5, 4.9, 5.1], [2, 0.9, 0, 4.7, 4.6, 4.7], [5, 0.9, 0, 2.6, 2.6, 2.6]]);
  // Shorter before him, where his arm bends, and longest behind.
  const reach = (from, less0) => (a) => from + less0 * clamp01((a + 0.5) / 1.6);
  return ({
    K, box: [-5.2, 9.8, -11.4, 10.6, -9.6, 8], blend: 0.4, core: MAIL[0], skin: 1.3,
    shapes: [
      solid('dome', dome, 0.6, (x, y, z) => max(-0.4 - y + abs(z) * 0.1, (-3.2 - x) * 0.9)),
      feathers('feather', cone, 0.5, { top: 1.2, low: reach(-5.8, 1.6), step: 0.74, deep: 1.9, turn: 0.2, lip: 0.5, keep: (x, y) => (-1.6 - x) * 0.9 - 0.2 * max(0, y) }),
      feathers('feather', cone, 0.1, { top: -2, low: reach(-10.6, 3.6), step: 0.66, deep: 2.5, turn: -0.3, lip: 0.4, keep: (x) => (-0.8 - x) * 0.9 }),
      // Three feathers stand up behind it, the longest beside his neck.
      vane('quill', [-0.4, 2.4, -2.2], [-0.2, 11, -6.8], [0.2, 0.5, 1], 1.75, 0.55, { bend: -0.5 }),
      vane('quill', [1.4, 2, -2.6], [3.2, 8.6, -7.8], [0.2, 0.55, 1], 1.7, 0.55, { bend: -0.4 }),
      vane('quill', [3, 1.2, -2.6], [6.4, 5.6, -8.2], [0.2, 0.7, 1], 1.6, 0.55, { bend: -0.3 }),
      ell('boss', [5.1, 3.2, 0], [2, 2, 2], { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'feather') return plume(q);
      if (q.tag === 'quill') return vaned(q);
      if (q.tag === 'boss') {
        // It looks out and up.
        const [u, v] = [z, (y - 3.2) * 0.86 - (x - 5.1) * 0.5];
        return hypot(u, v) < 1 && x > 5.4 ? light(clamp01(hypot(u, v))) : gilt(q, hypot(u, v) > 1.6 ? -0.2 : 0);
      }
      if (q.shape.deep(x, y, z) < 1.2 && x > 1) {
        const out = hypot(x - 0.9, y - 0.5);
        const up = (atan2(y - 0.5, x - 0.9) - 0.56) * out;
        const s = sunAt(q, z, up, { core: 1.6, ring: 0.3, long: 5.6, short: 0.7, n: 16, wide: 0.5, deep: -9 });
        if (s !== undefined) return s;
      }
      return edge(q, 0.7);
    },
  });
};

const lower = (side) => () => ({
  K, box: [-5.2, 5.2, -9.8, 7.4, -7.6, 5], blend: 0.9, core: MAIL[0],
  shapes: [
    ...foreArm('mail', 1.1),
    solid('white', keeled(loft('white', 'y', [[-8.4, 0, 0, 2.1, 2.2, 2.2], [-5.4, 0, 0, 2.7, 2.7, 2.8], [-2.4, 0, 0, 3.2, 3.1, 3.3], [0.6, 0, 0, 3.4, 3.2, 3.5]]), 0.25, 1.4, true), 0.42, (x, y, z) => max(-8 - y, y + 0.9 - max(0, -z) * 0.4)),
    solid('white', ell('white', [0, 0.5, -0.8], [3.2, 2.8, 2.8]), 0.5, (x, y, z) => z - 0.2),
    ell('gold', [side * 3.3, 0.4, -0.4], [0.8, 1.9, 1.9], { hard: true }),
    // A small wing at the elbow, laid back along the arm.
    vane('quill', [side * 3.2, -1, -1.4], [side * 4, 5.6, -5], [0, 0.4, -1], 1.4, 0.48),
    vane('quill', [side * 3.1, -2.6, -1.6], [side * 3.8, 2.2, -6.8], [0, 0.7, -1], 1.35, 0.48),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mail') return mail(MAIL, q);
    if (q.tag === 'quill') return vaned(q);
    if (q.tag === 'gold') { const r = hypot(q.y - 0.4, q.z + 0.4); return gold(q, r > 1 && r < 1.4 ? -0.24 : 0.06); }
    return edge(q, 0.6);
  },
});

const hips = () => ({
  K, box: [-7.8, 7.8, -5.8, 3.8, -6.8, 7.2], blend: 1.1, core: MAIL[0], skin: 1.2,
  shapes: [
    loft('mail', 'y', [[-5.6, 0, 0, 5.4, 3.4, 3.8], [-2, 0, 0, 5.8, 3.8, 4], [1, 0, 0, 5.4, 3.9, 3.8], [3.6, 0, 0, 5, 3.8, 3.5]]),
    loft('belt', 'y', [[-0.6, 0, 0, 6.4, 4.9, 4.7], [2.4, 0, 0, 6, 4.8, 4.5]], { hard: true }),
    ell('buckle', [0, 0.9, 4.7], [2.6, 2.6, 1.3], { hard: true }),
    ...[-0.95, -0.55, 0.55, 0.95].map((a) => horn('ray', [sin(a) * 2, 0.9 + cos(a) * 2, 5], [sin(a), cos(a), 0.05], 1.7, 0.6)),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'ray') return gold(q, 0.1);
    if (q.tag === 'buckle') return z > 5 && hypot(x, y - 0.9) < 1.2 ? (d > -0.25 ? 0 : light(clamp01(hypot(x, y - 0.9) / 1.2))) : gold(q, hypot(x, y - 0.9) > 2 ? -0.18 : 0.08);
    if (q.tag === 'belt') return y > 1.8 || y < 0.1 ? gold(q, -0.04) : abs(((atan2(x, z) * 5.2 + 60) % 2.4) - 1.2) < 0.5 ? gold(q, 0.12) : hide(HIDE, q);
    return mail(MAIL, q);
  },
});

/** The feathers over his left hip: two rows. */
const tasset = () => {
  const on = loft('white', 'y', [[-11, 0.8, -0.3, 4.2, 5, 5], [-5, 0.4, -0.2, 3.9, 4.8, 4.8], [0, 0, 0, 3.6, 4.4, 4.5], [1.8, 0, 0, 3.4, 4.1, 4.2]]);
  const side = (x, y, z) => max(-0.4 - x, abs(z) - 5.6);
  return ({
    K, box: [-1.4, 7.6, -11.6, 2.2, -6.6, 6.6], blend: 0.3, core: MAIL[0], skin: 1.3,
    shapes: [
      feathers('feather', on, 1, { top: 1.3, low: -5, step: 0.78, deep: 1.8, turn: 0.5, lip: 0.4, keep: side }),
      feathers('feather', on, 0.4, { top: -1.4, low: (a) => -10.6 + 1.6 * abs(a), step: 0.7, deep: 2.4, lip: 0.3, keep: side }),
    ],
    paint: (q) => (q.d > 0 ? 0 : plume(q)),
  });
};

/**
 * A coat of blue open before him over his legs, and a long panel between them with the sun at its foot. `room`: how much wider it hangs over
 * the knees than the Throneguard's; `panel(q, fold)`: that panel's own paint, and `sun` its sun's.
 */
const COAT = loft('coat', 'y', [[-18, 0, -0.6, 8.4, 6.4, 8.2], [-12, 0, -0.4, 7.7, 6, 7.2], [-6, 0, -0.2, 6.9, 5.4, 6], [0, 0, 0, 6, 4.6, 4.8], [2, 0, 0, 5.8, 4.4, 4.6]]);
export const coat = ({ room = 0, panel = (q, fold) => azure(q, fold), sun = {} } = {}) => () => {
  const fold = (x, z) => cos(atan2(x, z) * 9);
  const hung = (x, y, z) => COAT.d(x, y, z) - (0.32 * fold(x, z) + room) * ramp01(0, -7, y);
  const open = (y) => 2.7 - y * 0.07;
  const hem = (x, z) => -17.2 + 0.5 * torn(x + z, 2) + 1.2 * ramp01(-1, 5, z);
  const FOOT = 18.6;
  const front = { tag: 'front', hard: true, d: (x, y, z) => max(abs(z - 4.9 + y * 0.03 - 0.26 * cos(x * 1.3)) - 0.4, abs(x) - 2.5 + y * 0.05, y - 1, -FOOT + abs(x) * 0.8 - y) };
  const skirt = { tag: 'coat', hard: true, d: (x, y, z) => max(abs(hung(x, y, z)) - 0.42, y - 0.8, hem(x, z) - y, z > 0 ? (open(y) - abs(x)) * 0.9 : -9) };
  return ({
    K, box: [-9.6 - room, 9.6 + room, -19, 1, -10 - room, 7.8 + room], blend: 0.2, core: AZURE[1], shapes: [front, skirt],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'front') {
        const rim = min(2.5 - y * 0.05 - abs(x), (y + FOOT - abs(x) * 0.8) * 0.78);
        if (rim < 0.66) return gold(q, -0.08);
        if (z > 4.6 - y * 0.03) { const s = sunAt(q, x, y + FOOT - 5, { core: 0.9, ring: 0.4, long: 2.7, short: 0.72, n: 12, wide: 0.36, deep: -9, heart: () => 0xfff0b8, more: 0.02, ...sun }); if (s !== undefined) return s; }
        return panel(q, cos(x * 1.3));
      }
      const rim = min(y - hem(x, z), z > 0 ? (abs(x) - open(y)) * 0.9 : 9);
      return hung(x, y, z) < 0 ? lining(q, fold(x, z)) : azure(q, fold(x, z), rim, 0.78);
    },
  });
};

/** The cape, from its joint between the shoulders: it falls to his heels in two tails. */
export const CAPE_AT = [0, 13.2, -6.2];
const cape = () => {
  const LOW = -34;
  const half = (y) => 6.6 + 5.4 * ramp01(2, LOW, y);
  const fold = (x, y) => cos(x * 1.08 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -26, y));
  const back = (x, y) => -0.9 - 2.8 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (5 - 1.8 * ramp01(0, LOW, y)) + 0.7 * fold(x, y);
  // Two points, one behind each heel, and a deep cut between them.
  const hem = (x) => LOW + max(13 - abs(x) * 2.3, (abs(x) - 5.6) * 1.3, 0);
  const rise = (x) => (abs(x) < 5.6 ? 2.5 : 1.64);
  return ({
    K: 1.9, box: [-12.6, 12.6, -34.4, 2.4, -6, 6], blend: 0.2, core: AZURE[1],
    shapes: [
      { tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.54, (abs(x) - half(y)) * 0.8, y - 1.6 + (x / 6.2) ** 2 * 1.2, (hem(x) - y) / rise(x)) },
      pair(ell('clasp', [5.6, 0.2, 3.2], [1.6, 1.6, 1.2], { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'clasp') return hypot(abs(x) - 5.6, y - 0.2) < 0.7 ? light(0.4) : gold(q, 0.08);
      const rim = min(half(y) - abs(x), (y - hem(x)) / rise(x));
      if (z > back(x, y)) return rim < 0.75 ? gold(q, -0.2) : lining(q, fold(x, y));
      const s = sunAt(q, x, y + 11.4, { core: 2.1, ring: 0.8, long: 7.6, short: 0.66, n: 16, wide: 0.72, deep: -9, heart: () => 0xfff0b8, more: -0.02 });
      return rim > 0.9 && s !== undefined ? s : azure(q, -fold(x, y), rim, 0.8);
    },
  });
};

const greave = (side) => () => ({
  K, box: [-5.2, 5.2, -11.4, 5.4, -7.6, 5.8], blend: 0.8, core: MAIL[0], skin: 1.3,
  shapes: [
    ...shin('mail', 1.12),
    solid('white', keeled(loft('white', 'y', [[-10.6, 0, 0, 2.6, 2.8, 2.7], [-9, 0, 0, 2.3, 2.5, 2.5], [-7, 0, 0, 2.5, 2.6, 2.9], [-4, 0, -0.1, 3.1, 3.1, 3.6], [-1, 0, 0, 3.2, 3.4, 3.1], [1, 0, 0, 3.3, 3.6, 3]]), 0.5, 1.6), 0.45, (x, y, z) => max(-10.6 - y, y - (z > 0 ? 0.3 - abs(x) * 0.7 : -1.6))),
    solid('white', ell('white', [0, 0.7, 0.9], [3.3, 3, 3]), 0.5, (x, y, z) => -0.2 - z),
    ell('sun', [0, 1, 3.9], [1.9, 1.9, 0.95], { hard: true }),
    ...[-0.8, 0, 0.8].map((a) => horn('ray', [sin(a) * 1.5, 1 + cos(a) * 1.5, 3.7], [sin(a), cos(a), 0.15], 2.1, 0.62)),
    // A little wing at the ankle.
    vane('quill', [side * 2.3, -8.6, -0.4], [side * 4, -3.4, -4.8], [0, 0.5, -1], 1.3, 0.46),
    vane('quill', [side * 2.3, -9.2, -0.8], [side * 3.6, -6.4, -6], [0, 1, -0.6], 1.15, 0.46),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mail') return mail(MAIL, q);
    if (q.tag === 'ray') return gold(q, 0.1);
    if (q.tag === 'quill') return vaned(q);
    if (q.tag === 'sun') return hypot(q.x, q.y - 1) < 0.9 ? light(hypot(q.x, q.y - 1)) : gold(q, 0.06);
    return edge(q, 0.6);
  },
});

/** How far a point of his face is outside the opening of his helm: two eyes and a cut from his nose to his chin. */
const openAt = (x, y) => {
  const [u, v] = [abs(x) - 1.95, y - 4.35 - (abs(x) - 1.95) * 0.3];
  return min((hypot(u / 1.4, v / 0.85) - 1) * 0.85, max(abs(x) - 0.62 - max(0, 1.6 - y) * 0.16, y - 2.5 + abs(x) * 0.6));
};
const helm = () => {
  const skull = loft('white', 'y', [[-2, 0, 0.3, 2.8, 3.9, 3.4], [1, 0, 0.15, 3.6, 4.7, 4], [4, 0, 0, 3.95, 4.8, 4.4], [6.6, 0, -0.1, 3.85, 4.5, 4.4], [9, 0, -0.2, 2.9, 3.4, 3.5], [10.6, 0, -0.3, 1.1, 1.4, 1.6]]);
  // Its cheeks run down to a point each side of his chin.
  const jawline = (x, z) => (z > 0 ? -2 + 2.6 * clamp01(1 - z / 3.4) + abs(abs(x) - 1.3) * 0.5 : 0.6);
  const crest = (x, y, z) => [atan2(y - 5.2, z + 0.4), hypot(y - 5.2, z + 0.4)];
  const tall = (a) => 12.3 - 1.5 * ramp01(1.3, 3.4, a) - 2.2 * ramp01(0.9, 0.25, a) + 0.35 * sin(a * 21) + 0.25 * sin(a * 47);
  return ({
    K: FINE, box: [-7.6, 7.6, -3.4, 18.4, -13, 11.8], blend: 0.7, core: MAIL[0], skin: 2.4,
    shapes: [
      less({ ...skull, d: (x, y, z) => max(skull.d(x, y, z), (jawline(x, z) - y) * 0.8) }, ell('hollow', [0, -2.4, 0], [2.7, 2.6, 3.1])),
      ell('dark', [0, 3, 0], [3, 4.4, 3.6]),
      // The band of his brow, up to a point where a sun is set in it.
      { tag: 'band', hard: true, d: (x, y, z) => max(abs(skull.d(x, y, z) - 0.35) - 0.45, abs(y - 6.5 - max(0, z) * 0.34 * clamp01(1 - abs(x) / 3.4)) - 0.62) },
      ell('sun', [0, 8.3, 4.05], [1.5, 1.5, 0.95], { hard: true }),
      ...[-1.15, 1.15, -0.5, 0.5].map((a) => horn('ray', [sin(a) * 1.1, 8.3 + cos(a) * 1.1, 3.9], [sin(a), cos(a), abs(a) > 1 ? -0.1 : -0.35], 2, 0.56)),
      // What the crest stands in, from his brow to his nape, and the crest.
      { tag: 'ridge', hard: true, d: (x, y, z) => { const [a, r] = crest(x, y, z); return max(abs(x) - 0.95 + max(0, r - 5.2) * 0.3, r - 6.4, 3.4 - r, a > -1.6 && a < 0.42 ? (0.42 - a) * r : -9, y < 1.6 && z < 0 ? 1.6 - y : -9); } },
      { tag: 'hair', hard: true, d: (x, y, z) => { const [a, r] = crest(x, y, z); const b = a < -1.2 ? a + 2 * PI : a; return max(abs(x) - 1.25 + max(0, r - 7) * 0.06, r - tall(b), 5.8 - r, (0.52 - b) * r, (b - 3.72) * r); } },
      // A wing at each temple, laid back.
      pair(vane('quill', [3.6, 4.4, 0.8], [6, 13, -5.4], [0, 0.55, 1], 1.5, 0.46, { bend: -0.6 })),
      pair(vane('quill', [3.7, 3.8, 0.4], [6.6, 9.2, -7.4], [0, 0.65, 1], 1.45, 0.46, { bend: -0.4 })),
      pair(vane('quill', [3.7, 3.1, 0], [6.4, 5, -7.6], [0, 0.9, 1], 1.35, 0.46, { bend: -0.2 })),
      pair(ell('boss', [4, 4.6, 0.9], [0.95, 1.35, 1.35], { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'hair') { const [a, r] = crest(x, y, z); return hair(q, a * 26 + x * 1.5, clamp01((r - 6) / 6)); }
      if (q.tag === 'ridge') return gold(q, floor(crest(x, y, z)[0] * 7 + 20) % 2 ? -0.12 : 0.06);
      if (q.tag === 'ray' || q.tag === 'boss') return gold(q, 0.08);
      if (q.tag === 'sun') return hypot(x, y - 8.3) < 0.8 ? light(hypot(x, y - 8.3)) : gold(q, 0.08);
      if (q.tag === 'band') return gold(q, abs(q.y - 6.5 - max(0, z) * 0.34 * clamp01(1 - abs(x) / 3.4)) > 0.4 ? -0.14 : 0.06);
      if (q.tag === 'quill') return vaned(q, abs(x));
      // His eyes are two lights in the dark of it.
      const eye = hypot((abs(x) - 1.95) / 0.95, (y - 4.35 - (abs(x) - 1.95) * 0.3) / 0.5);
      const within = z > 1.5 && eye < 1 ? light(clamp01(eye * 0.7)) : 0x04060c;
      if (q.tag === 'dark') return within;
      if (z > 1) {
        const o = openAt(x, y);
        if (o < 0) return d > -1.1 ? 0 : within;
        if (o < 0.6 && d > -1) return gold(q, 0.05);
      }
      if (d < -0.95) return MAIL[0];
      if ((y - jawline(x, z)) * 0.8 < 0.6) return gold(q, -0.04);
      return white(q, y < 0 ? -0.08 : 0.02);
    },
  });
};

/** The tail of the crest, from his nape: a fall of horsehair to the middle of his back. */
export const TAIL_AT = [0, 3, -5.6];
const tail = () => ({
  K: FINE, box: [-2.6, 2.6, -15.4, 2.4, -3, 2.4], blend: 0.5, core: AZURE[1],
  shapes: [
    path('hair', [[0, 1.2, 0.2], [0, -1, -0.5], [0, -6, -0.6], [0, -11, -0.3], [0.2, -15, 0]], 1.35, 0.3, { pow: 1.6 }),
    path('hair', [[0.7, 0.8, 0.2], [1, -2, -0.4], [1.2, -7, -0.2], [0.8, -12.4, 0.3]], 1, 0.3, { pow: 1.6 }), path('hair', [[-0.7, 0.8, 0.2], [-1, -2, -0.4], [-1.3, -6.4, -0.3], [-1.1, -11.4, 0.2]], 1, 0.3, { pow: 1.6 }),
    ell('tie', [0, -0.5, -0.2], [1.75, 0.85, 1.5], { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tie' ? gold(q) : hair(q, q.x * 4.6 + q.z * 2 + 0.3 * q.y, clamp01(-q.y / 15), -0.02)),
});

/* ------------------------------------------------------------ the glaive ------------------------------------------------------------ */

/** The middle of the sun cut through its blade, [z, y] from the fist that holds it. */
const EYE = [3.1, 20.4];
/** Its flat, before it has any thickness: below zero in the steel. The edge is to the front (+z). */
const bladeAt = (z, y) => {
  const r = hypot(z + 0.6, y - 20.6);
  // A broad crescent, its lower horn curled in to the haft and its upper one drawn out along the point.
  return max(r - 10.4 - 0.5 * ramp01(20, 28, y), -0.4 - z + max(0, abs(y - 20.6) - 5) * 0.55, 8.4 - hypot(z - 1.4, y - 7.2), 7.2 - hypot(z - 9.8, y - 34.4));
};
export const TASSEL_AT = [0, 11.2, 0];
const glaive = () => ({
  K: 2.4, box: [-2.6, 2.6, -24, 37.6, -9.4, 11.6], blend: 0.4, core: STONE[0], skin: 1.1,
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const b = bladeAt(z, y); return max(b, abs(x) - 0.42 - 0.62 * clamp01(-b / 3.4), 3 - hypot(z - EYE[0], y - EYE[1])); } },
    { tag: 'rim', hard: true, d: (x, y, z) => { const r = hypot(z - EYE[0], y - EYE[1]); return max(abs(r - 3.35) - 0.62, abs(x) - 1.35); } },
    // The sun itself hangs in the hole by its rays.
    { tag: 'sun', hard: true, d: (x, y, z) => { const [u, v] = [z - EYE[0], y - EYE[1]]; const r = hypot(u, v); const a = atan2(u, v) / (PI / 3); return min(max(r - 1.55, abs(x) - 0.75), max(r - 3.2, abs(a - Math.round(a)) * (PI / 3) * r - 0.4, abs(x) - 0.42)); } },
    leaf('point', [0, 26.5, -0.4], [0, 37, -0.4], [0, 0, 1], 2.1, 0.85, { fat: 0.34 }),
    loft('gold', 'y', [[10.4, 0, 0, 1.05, 1.05, 1.05], [12.4, 0, 0, 1.6, 1.9, 1.7], [14.6, 0, 0, 1.25, 1.5, 1.5]], { hard: true }),
    path('gold', [[0, 13, -0.4], [0, 20, -0.7], [0, 28, -0.4]], 1.25, 1, { hard: true }),
    // A hook like a hawk's beak at its back.
    path('gold', [[0, 21.4, -1], [0, 22.4, -4.2], [0, 20.8, -7], [0, 18.4, -8.4]], 1.35, 0.35, { hard: true, flat: 0.8 }),
    path('haft', [[0, -20, 0], [0, 12.6, 0]], 0.84, 0.86, { hard: true }),
    ...[-17.6, -7.6, 7.4].map((y) => ell('gold', [0, y, 0], [1.3, 0.75, 1.3], { hard: true })),
    horn('gold', [0, -19.6, 0], [0, -1, 0], 3.8, 1.15),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'sun') { const r = hypot(z - EYE[0], y - EYE[1]); return r < 1.6 ? sunny(clamp01(r / 2)) : sunny(0.7); }
    if (q.tag === 'gold') return gilt(q);
    if (q.tag === 'rim') return gilt(q, hypot(z - EYE[0], y - EYE[1]) > 3.6 ? -0.16 : 0.1);
    if (q.tag === 'point') { const [, v] = q.shape.at(x, y, z); return abs(v) < 0.16 ? steel(STONE, q, -0.12) : white(q, abs(v) > 0.6 ? 0.1 : -0.1); }
    if (q.tag === 'haft') {
      if (y > -7 && y < 7) return hide(HIDE, q, floor(y * 1.2 + atan2(x, z) / PI + 60) % 2 ? 0.16 : -0.12);
      // Blue lacquer with a line of gold wound up it.
      return ((y * 0.36 + atan2(x, z) / (2 * PI) + 40) % 1) < 0.2 ? gold(q, 0.02) : steel(AZURE, q, -0.12);
    }
    const b = -bladeAt(z, y);
    if (z > 1 && b < 1.5) return white(q, 0.24 - 0.1 * b);
    if (b > 1.5 && b < 2 && z > 1) return steel(STONE, q, -0.1);
    const r = hypot(z - EYE[0], y - EYE[1]);
    // The rays of it are inlaid in the steel.
    const s = r > 4 ? sunAt(q, z - EYE[0], y - EYE[1], { core: 3, ring: 0.8, long: 8.6, short: 0.7, n: 16, wide: 0.6, deep: -9 }) : undefined;
    return s ?? white(q, -0.14 + (vnoise(x, y * 0.5, z * 0.5, 9) - 0.5) * 0.2);
  },
});

/** The horsehair tied under its blade. */
const tassel = () => ({
  K: FINE, box: [-2.2, 2.2, -8.4, 1.2, -2.2, 2.2], blend: 0.5, core: AZURE[1],
  shapes: [
    path('hair', [[0, 0.4, 0], [0, -3, 0], [0, -8, 0]], 1.5, 0.4, { pow: 1.4 }), path('hair', [[0.6, 0, 0.5], [1, -2.6, 0.8], [0.9, -6.6, 0.8]], 0.8, 0.3), path('hair', [[-0.6, 0, -0.5], [-1, -2.6, -0.8], [-0.9, -7, -0.7]], 0.8, 0.3),
    ell('tie', [0, 0.1, 0], [1.6, 0.8, 1.6], { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tie' ? gold(q) : hair(q, atan2(q.x, q.z) * 7 + q.y * 0.3, clamp01(-q.y / 8))),
});

/** Where the pieces that are his own hang. */
export const GUARD_AT = { pauldron: DAWN_BONES.shoulder, tasset: [4.4, -0.4, 0.2], cape: CAPE_AT, tail: TAIL_AT, tassel: TASSEL_AT };
const { arm, hand, thigh } = HOLY_PIECES;
/** The order's own sabaton, white to the toe with a gilt line on each plate and a keel of gold down the middle. */
export const sabaton = (side) => () => {
  const own = HOLY_PIECES.foot(side)();
  return { ...own, paint(q) {
    if (q.d > 0 || q.tag === 'sole' || !q.shape.lame) return own.paint(q);
    if (q.y > -1.9 && abs(q.x - side * 0.2) < 0.3) return gilt(q, -0.06);
    const l = q.shape.lame(q.x, q.y, q.z);
    return l > 0.76 || q.z > 6.2 ? gilt(q, -0.1) : white(q, l < 0.18 ? -0.26 : 0.02);
  } };
};
export const GUARD_PIECES = { chest, hips, skirts: coat(), head: helm, pauldron, tasset, arm, fore: lower, hand, thigh, shin: greave, foot: sabaton, cape, tail, glaive, tassel };

let form = null;
export function throneguardForm() {
  return (form ||= joinKnight(GUARD_PIECES, ['chest', 'hips', 'skirts', 'head', 'cape', 'tail', 'glaive', 'tassel']));
}
