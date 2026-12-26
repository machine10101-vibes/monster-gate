import { AZURE, azure, feathers, FINE, gilt, glass, hair, K, lining, plume, sunAt, sunny } from './dawnForm.js';
import { clamp01, ell, horn, loft, pair, path, ramp01, toneAt, vnoise } from './giantForm.js';
import { gold, HIDE, HOLY_PIECES, LIGHT, light, MAIL, white } from './holyKnightForm.js';
import { LIGHT_PIECES } from './lightbearerForm.js';
import { cloth, eyeC, hide, lit, skinC, skull, trunk } from './manForm.js';
import { edged, joinKnight, KNIGHT_BONES, lapped, mail, solid, steel } from './plateForm.js';
import { coat, GUARD_PIECES } from './throneguardForm.js';

/**
 * Ser Aurelion, the Dawn Marshal, carved in pieces over the kit's man: an old lion of a knight, his white beard spread over his
 * breastplate, in the Throneguard's plate (src/entities/throneguardForm.js) gilded and rimmed with white enamel. On either shoulder is a
 * lion's head with the beams of the sun for a mane, about his neck a mantle of ermine, and on his helm a crown of lilies with a blue
 * plume falling out of it. The Daystar burns in the ring of his staff.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const MARSHAL_BONES = { ...KNIGHT_BONES, shoulder: [8.4, 12.2, -0.1] };

const GILT = [0x3a2406, 0x6b430c, 0xa06a16, 0xcf9426, 0xf0ba40, 0xffd568, 0xfff0b4];
const SNOW = [0x6f737c, 0x959aa3, 0xb9bdc4, 0xd7dade, 0xefefee, 0xffffff];
const SKIN = [0x74452c, 0xa3694a, 0xcb8f68, 0xe2ad86, 0xf3cba8];

/** Gold plate, and the same with a rim of white enamel. */
const gilded = (q, more = 0) => steel(GILT, q, more + 0.2 + 0.14 * abs(q.nx));
const rimmed = (q, w = 0.7) => edged(q, gilded, white, w);
/** A feather of gold with a white edge. */
const goldPlume = (q) => {
  const [v, up] = q.shape.feather(q.x, q.y, q.z);
  return up < 0.66 ? white(q, 0.06) : gilded(q, v > 0.87 ? -0.28 : v < 0.14 ? -0.14 : 0.1 - 0.05 * min(5, up));
};
const locks = (q, more = 0) => toneAt(SNOW, lit(q, sin((q.x + q.y * 0.22 + q.z * 0.4) * 4.6) * 0.16 + more, { base: 0.56, top: 0.2, fold: 0.42, mottle: 0.06 }));
/** Ermine: white fur hanging in tufts, with the black tails of it sewn in rows; `u` round it, `v` up it. */
const ermine = (q, u, v) => {
  const row = floor(v / 2.6);
  const [a, b] = [((u / 2.8 + (row & 1 ? 0.5 : 0) + 40) % 1) - 0.5, (v / 2.6 + 40) % 1 - 0.5];
  return abs(a) * 2.8 < 0.34 && abs(b) * 2.6 < 0.72 ? 0x20222c : locks(q, 0.06);
};

/** Another's piece in his colours: what is white on them is gold on him. */
const gildedOver = (make, own = () => undefined) => (side) => () => {
  const p = make(side)();
  return { ...p, paint(q) {
    if (q.d > 0) return 0;
    const c = own(q, side);
    if (c !== undefined) return c;
    if (q.tag === 'white') return rimmed(q, 0.6);
    return q.tag === 'gold' ? white(q, 0.04) : p.paint(q);
  } };
};

const BREAST = loft('white', 'y', [[1.6, 0, 0, 5.9, 4.8, 4.4], [5, 0, 0, 6.9, 5.9, 4.8], [8.6, 0, 0, 7.9, 6.5, 5.3], [11.2, 0, -0.1, 7.6, 5.8, 5.2], [13.4, 0, -0.3, 6, 4.3, 4.5], [15.2, 0, -0.4, 4.1, 3.1, 3.5]]);
/** The enamel on his breast: how far a point is from the middle of it. */
const SEAL = 5.9;
const chest = () => {
  const round = (x, z) => atan2(x, z);
  const furry = loft('fur', 'y', [[9.4, 0, -0.9, 9, 6.6, 7.6], [12.4, 0, -0.9, 8.3, 6.2, 7.2], [15, 0, -1.1, 6.6, 5, 6.2], [17.4, 0, -1.5, 5.3, 4, 5.4], [18.6, 0, -1.7, 5.3, 4, 5.4]]);
  const low = (x, z) => 10.6 + 0.7 * sin(round(x, z) * 17) + 0.5 * sin(round(x, z) * 41);
  return ({
    K, box: [-10.6, 10.6, -3.4, 19.8, -10.2, 8.2], blend: 1.2, core: MAIL[0], skin: 1.5,
    shapes: [
      ...trunk('mail', 1.06, 1.04),
      lapped(loft('lame', 'y', [[-3, 0, 0, 5.5, 4.2, 4], [0, 0, 0, 5.2, 4.3, 3.9], [3, 0, 0, 5.7, 4.7, 4.2], [4.6, 0, 0, 6.2, 5.1, 4.4]]), 1.9, 0.42, { from: -3, dip: 0.34 }),
      solid('white', BREAST, 0.6, (x, y, z) => max((z > 0 ? 0.6 + abs(x) * 0.66 : 3.4 + abs(x) * 0.2) - y, (abs(x) - 7.4 + max(0, y - 9) * 0.1) * 0.9, y - 13.9 + abs(x) * 0.06)),
      // It lies over his shoulders and stands up behind his neck, and is open in front of him.
      { tag: 'fur', hard: true, d: (x, y, z) => max(abs(furry.d(x, y, z) - 0.28 * sin(round(x, z) * 17 + y * 0.7)) - 1, low(x, z) - y, y - 18.2 + 0.5 * sin(round(x, z) * 23), z > 0 ? (2.4 + max(0, 15 - y) * 0.36 - abs(x)) * 0.9 : -9) },
      pair(ell('clasp', [4.6, 11.7, 5.6], [1.5, 1.5, 1.1], { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'mail') return d < -0.7 ? MAIL[0] : mail(MAIL, q);
      if (q.tag === 'fur') return ermine(q, round(x, z) * 7, y);
      if (q.tag === 'clasp') return hypot(abs(x) - 4.6, y - 11.7) < 0.75 ? light(0.4) : gold(q, 0.1);
      if (q.tag === 'lame') {
        const l = q.shape.lame(x, y, z);
        return d < -0.9 ? MAIL[0] : l < 0.24 ? white(q) : gilded(q, l > 0.8 ? -0.34 : -0.06);
      }
      if (d < -0.9) return MAIL[0];
      const r = hypot(x, y - SEAL);
      if (z > 1 && r < 4.5) {
        return sunAt(q, x, y - SEAL, { core: 1.2, ring: 0.7, long: 3.9, short: 0.82, n: 12, wide: 0.74, more: 0.16 }) ?? (r > 3.9 ? white(q, 0.04) : steel(AZURE, q, -0.06));
      }
      return rimmed(q, 0.72);
    },
  });
};

/* ------------------------------------------------------------ the lions ------------------------------------------------------------ */

/** The lion on his left shoulder, in a frame of its own: u to its left, v up, w the way it looks, which is outward, forward and a little down. */
const LION = [4.2, 2.2, 1.4];
const BIG = 1.2;
const [TURN, DOWN] = [0.92, 0.06];
const [ct, st, cd, sd] = [cos(TURN), sin(TURN), cos(DOWN), sin(DOWN)];
const lionAt = (x, y, z) => {
  const [a, b, c] = [(x - LION[0]) / BIG, (y - LION[1]) / BIG, (z - LION[2]) / BIG];
  const out = a * ct + c * st;
  return [a * st - c * ct, b * cd + out * sd, out * cd - b * sd];
};
const lion = (s) => ({ ...s, d: (x, y, z) => s.d(...lionAt(x, y, z)) * BIG, ...(s.along && { along: (x, y, z) => s.along(...lionAt(x, y, z)) }) });
const beam = (n, i, r, w, len, wide, lean, tag) => { const a = ((i + 0.5) / n) * 2 * PI; return horn(tag, [sin(a) * r, 0.2 + cos(a) * r, w], [sin(a), cos(a), lean], len, wide); };
const pauldron = () => {
  const cone = loft('white', 'y', [[-11, 2, -0.4, 5.4, 5, 6], [-6, 1.6, -0.2, 5, 4.8, 5.5], [-2, 1.2, 0, 4.8, 4.7, 4.9], [2, 0.9, 0, 4.5, 4.4, 4.5], [5, 0.9, 0, 2.6, 2.6, 2.6]]);
  const reach = (from, less0) => (a) => from + less0 * clamp01((a + 0.5) / 1.6);
  return ({
    K: 2.2, box: [-5.4, 12, -11.4, 11, -9.4, 11], blend: 0.55, core: MAIL[0], skin: 1.3,
    shapes: [
      solid('dome', ell('white', [0.7, 0, -0.2], [4.6, 3.8, 4.6]), 0.5, (x, y, z) => max(-0.6 - y + abs(z) * 0.1, (-3.2 - x) * 0.9)),
      feathers('feather', cone, 0.4, { top: -1, low: reach(-6, 1.6), step: 0.74, deep: 1.9, turn: 0.2, lip: 0.5, keep: (x) => (-1.2 - x) * 0.9 }),
      feathers('feather', cone, 0, { top: -4, low: reach(-10.6, 3.6), step: 0.66, deep: 2.5, turn: -0.3, lip: 0.4, keep: (x) => (-0.8 - x) * 0.9 }),
      ...[
        ell('back', [0, 0.2, -0.9], [3.9, 3.9, 1.5], { hard: true }),
        ...Array.from({ length: 13 }, (_, i) => beam(13, i, 2.9, -0.4, i % 2 ? 2.2 : 3.3, 1.3, 0.05, 'beam')),
        ...Array.from({ length: 11 }, (_, i) => beam(11, i, 2.2, 0.7, 1.9, 1, 0.12, 'tuft')),
        ell('face', [0, 0.5, 0.9], [2.7, 2.7, 2.5]),
        pair(path('face', [[0.5, 1.3, 3], [1.5, 1.95, 2.8], [2.5, 1.5, 1.9]], 0.72, 0.6)),
        path('face', [[0, 1.7, 2.9], [0, 0.4, 4.5]], 0.85, 0.75), ell('face', [0, -0.75, 3.2], [1.6, 1, 1.7]), pair(ell('face', [0.8, -1, 4.1], [1, 0.8, 0.95])),
        ell('mouth', [0, -1.9, 2.5], [1.3, 1.1, 1.7], { hard: true }), ell('face', [0, -3, 2.3], [1.4, 0.72, 1.9]),
        ell('nose', [0, 0.05, 5], [0.95, 0.55, 0.5], { hard: true }), pair(horn('fang', [0.85, -1.5, 4.1], [0, -1, 0.05], 1.25, 0.42)), pair(ell('eye', [1.4, 0.75, 2.85], [0.62, 0.42, 0.6], { hard: true })),
        pair(ell('ear', [2.5, 2.9, 0.6], [0.95, 1.1, 0.6], { hard: true })),
      ].map(lion),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'feather') return plume(q);
      if (q.tag === 'eye') return light(0.35);
      if (q.tag === 'fang') return SNOW[5];
      if (q.tag === 'mouth') return 0x1a0f0a;
      if (q.tag === 'nose') return AZURE[1];
      if (q.tag === 'beam') return gilded(q, 0.26 * q.shape.along(x, y, z) - 0.12);
      if (q.tag === 'tuft') return white(q, 0.1 * q.shape.along(x, y, z) - 0.02);
      if (q.tag === 'back') return gilded(q, -0.04);
      if (q.tag === 'ear') return gilded(q, lionAt(x, y, z)[2] > 1 ? -0.3 : 0.1);
      if (q.tag === 'face') return gilded(q, 0.1);
      return rimmed(q, 0.7);
    },
  });
};

/* ------------------------------------------------------------ cloth ------------------------------------------------------------ */

const tasset = () => { const p = GUARD_PIECES.tasset(); return { ...p, paint: (q) => (q.d > 0 ? 0 : goldPlume(q)) }; };
const skirts = coat({ room: 0.9, panel: (q, fold) => cloth(SNOW, q, fold * 0.12 + 0.04), sun: { core: 0.8, ring: 0.5, long: 3.2, short: 0.78, n: 8, wide: 0.7, heart: glass } });

/** The cape, to the ground behind him: blue, sown with little stars, the great sun on it, a broad hem of gold and white. */
export const CAPE_AT = [0, 12.6, -7.4];
const cape = () => {
  const LOW = -35;
  const half = (y) => 7.2 + 6 * ramp01(2, LOW, y);
  // (It hangs smooth where the sun is.)
  const fold = (x, y) => cos(x * 0.98 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -26, y)) * (0.15 + 0.85 * ramp01(7, 11, hypot(x, y + 14.6)));
  const back = (x, y) => -0.9 - 3.2 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (5.4 - 1.8 * ramp01(0, LOW, y)) + 0.7 * fold(x, y);
  const hem = (x) => LOW + (x / 13) ** 2 * 3.4;
  return ({
    K: 1.9, box: [-13.8, 13.8, -35.6, 2.4, -6.4, 6], blend: 0.2, core: AZURE[1],
    shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.56, (abs(x) - half(y)) * 0.8, y - 1.6 + (x / 7) ** 2 * 1.2, hem(x) - y) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const rim = min(half(y) - abs(x), y - hem(x));
      if (z > back(x, y)) return rim < 0.8 ? gold(q, -0.2) : lining(q, fold(x, y));
      if (rim < 0.9 || (rim > 2.1 && rim < 2.9)) return gold(q, -0.04);
      if (rim < 2.1) return cloth(SNOW, q, -fold(x, y) * 0.14);
      const s = sunAt(q, x, y + 14.6, { core: 2.6, ring: 0.9, long: 9, short: 0.7, n: 16, wide: 0.95, deep: -9, heart: () => 0xfff0b8, more: 0 });
      if (s !== undefined) return s;
      // A star here and there, in rows.
      const row = floor(y / 4.6);
      const [u, v] = [((x / 6.4 + (row & 1 ? 0.5 : 0) + 40) % 1 - 0.5) * 6.4, ((y / 4.6 + 40) % 1 - 0.5) * 4.6];
      return rim > 4 && hypot(x, y + 14.6) > 10.4 && abs(u) + abs(v) < 1 ? gold(q, 0.1) : azure(q, -fold(x, y));
    },
  });
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** How far a point is inside the arch of his helm that his face looks out of (below zero in it). */
const arch = (x, y) => max(abs(x) - 2.95 + 0.2 * max(0, -y), y - 5.75 + 0.09 * x * x);
const head = () => {
  const helm = loft('white', 'y', [[-2, 0, 0.1, 3.3, 3.4, 3.7], [1, 0, 0.1, 4, 4, 4.2], [4, 0, 0, 4.2, 4.6, 4.6], [6.6, 0, -0.1, 4.05, 4.6, 4.6], [9, 0, -0.2, 3.1, 3.6, 3.7], [10.8, 0, -0.3, 1.2, 1.5, 1.7]]);
  const jawline = (x, z) => (z > 0 ? -1.8 + 2.2 * clamp01(1 - z / 3) : 0.4);
  return ({
    K: FINE, box: [-6.2, 6.2, -6.6, 12, -6.6, 8.2], blend: 0.75, core: MAIL[0], skin: 1.6,
    shapes: [
      ...skull({ nose: 1.2, brow: 1.35, ears: false }),
      { tag: 'helm', hard: true, d: (x, y, z) => max(helm.d(x, y, z), (jawline(x, z) - y) * 0.8, z > 0 ? -arch(x, y) : -9), edge: (x, y, z) => min(z > 0 ? arch(x, y) : 9, (y - jawline(x, z)) * 0.8) },
      // The comb over it, and a wing of three feathers at each temple.
      { tag: 'comb', hard: true, d: (x, y, z) => { const r = hypot(y - 5.4, z + 0.2); return max(abs(x) - 0.75, r - 6.1, 3.6 - r, 6.4 - y - max(0, -z) * 1.1); } },
      pair(ell('boss', [4.3, 4.2, 0.5], [0.95, 1.6, 1.6], { hard: true })),
      // Brows, a moustache, and a beard like the beams of the sun.
      ...[-1, 1].flatMap((s) => [
        path('hair', [[s * 0.55, 5.35, 3.85], [s * 1.6, 5.85, 3.65], [s * 2.85, 5.1, 2.8]], 0.55, 0.3, { hard: true }),
        path('hair', [[s * 0.2, 2.55, 4.45], [s * 1.5, 2.2, 4.45], [s * 2.7, 0.9, 4], [s * 3.4, -0.9, 4.1]], 0.82, 0.3, { hard: true }),
      ]),
      ell('hair', [0, -0.9, 2.7], [2.9, 2.2, 1.9]),
      ...[-3.2, -2.2, -1.1, 0, 1.1, 2.2, 3.2].map((x, i) => path('hair', [[x * 0.8, 1 - abs(x) * 0.1, 3.3 - abs(x) * 0.35], [x * 1.1, -2, 4.8 - abs(x) * 0.3], [x * 1.45, -5.2 + abs(x) * 0.75 + (i % 2) * 0.5, 6 - abs(x) * 0.42]], 1.15, 0.42, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0.02) return 0;
      if (q.tag === 'hair') return locks(q);
      if (d > 0) return 0;
      if (q.tag === 'comb') return gold(q, floor(atan2(y - 5.4, z + 0.2) * 7 + 20) % 2 ? -0.1 : 0.08);
      if (q.tag === 'boss') return hypot(y - 4.2, z - 0.5) < 0.75 ? light(0.4) : white(q, 0.04);
      if (q.tag === 'helm') return d < -1 && z < 2 ? MAIL[0] : gilded(q, q.shape.edge(x, y, z) < 0.62 ? 0.2 : q.shape.edge(x, y, z) < 1.1 ? -0.24 : 0);
      if (z > 1.4) {
        const e = eyeC(x, y, { at: [1.5, 4.35], iris: LIGHT[2], white: 0xeef3f8, high: 0.46, wide: 0.9, lid: SKIN[0] });
        if (e) return e;
        if (abs(x) < 1.1 && abs(y - 1.35) < 0.3) return SKIN[0];
      }
      return skinC(SKIN, q, q.tag === 'nose' ? 0.06 : -0.02);
    },
  });
};

/** The crown, from the middle of its band: six lilies with a point between each and the next. It is not let into the helm; it can fall. */
export const CROWN_AT = [0, 6.7, -0.1];
const lily = (u, v) => {
  const leaf = abs(u) - (v < 3.4 ? 0.5 + 0.7 * clamp01((v - 1.2) / 2.2) : 1.2 * (1 - ((v - 3.4) / 4) ** 2));
  const side = max(abs(hypot(abs(u) - 1.35, v - 2.9) - 1.05) - 0.44, 2.5 - v + (abs(u) < 1.35 ? 0.6 : -0.2));
  return min(max(leaf * 0.8, 1 - v, v - 7.4), side, max(abs(u) - 1.5, abs(v - 2.2) - 0.4));
};
const crownAt = (x, y, z) => {
  const a = atan2(x, z) / (PI / 3);
  const k = Math.round(a);
  const r = hypot(x, z * 0.88);
  return [(a - k) * (PI / 3) * r, y / (k === 0 ? 1.12 : 0.88), r - 4.55 - 0.16 * max(0, y - 1), k];
};
const crown = () => ({
  K: FINE, box: [-7.4, 7.4, -1.2, 9.6, -8.4, 8.4], blend: 0.1, core: GILT[1], skin: 1.2,
  shapes: [
    { tag: 'band', hard: true, d: (x, y, z) => { const [, , o] = crownAt(x, y, z); return max(abs(o) - 0.62, abs(y - 0.4) - 1); } },
    { tag: 'lily', hard: true, d: (x, y, z) => { const [u, v, o] = crownAt(x, y, z); return max(abs(o) - 0.46, lily(u, v) * 0.9); } },
    ...[0, 1, 2, 3, 4, 5].map((i) => { const a = ((i + 0.5) * PI) / 3; return ell('pearl', [sin(a) * 4.9, 2.4, (cos(a) * 4.9) / 0.88], [0.72, 0.72, 0.72], { hard: true }); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'pearl') return SNOW[q.ny > 0 ? 5 : 4];
    const [u, v] = crownAt(q.x, q.y, q.z);
    if (hypot(u, q.y - 0.4) < 0.85) return light(0.4);
    if (q.tag === 'band') return gilt(q, abs(q.y - 0.4) > 0.6 ? 0.12 : -0.16);
    return gilt(q, abs(u) < 0.24 && v > 2.8 && v < 6 ? -0.2 : 0.12);
  },
});

/** The plume, from the top of his helm: up out of the crown, over, and down his back. */
export const PLUME_AT = [0, 9.8, -1.2];
const mane = () => ({
  K: 2.4, box: [-5.4, 5.4, -15.6, 8.6, -13, 2.4], blend: 0.5, core: AZURE[1],
  shapes: [-1.6, -0.8, 0, 0.8, 1.6].flatMap((x, i) => {
    const s = 1 - abs(x) * 0.12;
    return [path('hair', [[x * 0.3, -0.6, 0.2], [x * 0.9, 4.4 * s, -0.4], [x * 1.4, 6.6 * s, -3.6], [x * 1.7, 3.6, -8], [x * 1.6, -4, -10.4], [x * 1.3, -13.6 + abs(x) * 1.6 + (i % 2), -9.8]], 1.2, 0.5, { hard: true })];
  }),
  paint: (q) => (q.d > 0 ? 0 : hair(q, q.x * 3.4 + q.shape.along(q.x, q.y, q.z) * 3, q.shape.along(q.x, q.y, q.z), 0.04)),
});

/* ------------------------------------------------------------ the Daystar ------------------------------------------------------------ */

/** Where the star hangs in the ring at the head of his staff, over his fist. */
export const STAR_AT = [0, 27, 0];
const HOOP = 5.5;
const rays = (z, y) => {
  const [u, v] = [z, y - STAR_AT[1]];
  const r = hypot(u, v);
  const at = ((atan2(u, v) / (2 * PI)) * 16 + 16) % 16;
  const k = Math.round(at) % 16;
  const long = k % 4 === 0 ? 11.4 : k % 2 === 0 ? 9.8 : 8;
  return k === 8 ? 9 : max((abs(at - Math.round(at)) * 2 * PI * r) / 16 - 1.02 * (1 - (r - HOOP) / (long - HOOP)) - 0.1, HOOP - r, r - long) * 0.9;
};
const staff = () => ({
  K: 2.4, box: [-2.6, 2.6, -24, 38.8, -11.8, 11.8], blend: 0.4, core: AZURE[1], skin: 1.2,
  shapes: [
    { tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(z, y - STAR_AT[1]) - HOOP) - 1.05, abs(x) - 1.3) },
    { tag: 'ray', hard: true, d: (x, y, z) => max(rays(z, y), abs(x) - 0.62) },
    // A lily of gold opens under it.
    ...[-1, 1].flatMap((s) => [path('gold', [[0, 14, s * 0.4], [0, 16.6, s * 2.6], [0, 19.2, s * 5.2], [0, 19.4, s * 7.4], [0, 17.8, s * 8]], 1.15, 0.5, { hard: true }), path('gold', [[s * 0.4, 14, 0], [s * 1.5, 16, 0], [s * 1.9, 18.4, 0]], 0.9, 0.5, { hard: true })]),
    loft('gold', 'y', [[12.6, 0, 0, 1.1, 1.1, 1.1], [14.4, 0, 0, 1.8, 1.8, 1.8], [16.4, 0, 0, 1.3, 1.5, 1.5], [21.6, 0, 0, 1.2, 1.6, 1.6]], { hard: true }),
    path('haft', [[0, -20, 0], [0, 13, 0]], 0.92, 0.92, { hard: true }),
    ...[-17.6, -7.8, 7.6].map((y) => ell('gold', [0, y, 0], [1.45, 0.85, 1.45], { hard: true })),
    horn('gold', [0, -19.6, 0], [0, -1, 0], 3.8, 1.3),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'gold') return gilt(q, 0.04);
    if (q.tag === 'ray') return hypot(z, y - STAR_AT[1]) > 7.6 && rays(z, y) < 0 ? gilt(q, 0.2) : gilt(q, 0.02);
    if (q.tag === 'ring') {
      const o = hypot(z, y - STAR_AT[1]) - HOOP;
      if (abs(o) > 0.55) return gilt(q, 0.1);
      const at = ((atan2(z, y - STAR_AT[1]) / (2 * PI)) * 12 + 24.5) % 1;
      return abs(at - 0.5) < 0.17 ? light(0.3) : steel(AZURE, q, 0.02);
    }
    if (y > -7.2 && y < 7) return hide(HIDE, q, floor(y * 1.2 + atan2(x, z) / PI + 60) % 2 ? 0.16 : -0.12);
    // White, with a line of gold wound up it.
    return ((y * 0.3 + atan2(x, z) / (2 * PI) + 40) % 1) < 0.26 ? gold(q, 0.04) : white(q, 0.02);
  },
});
/** The star: a heart of light with points on every side of it, long and short. */
const star = () => {
  const ways = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) ways.push([x, y, z]);
  const n = (v) => abs(v[0]) + abs(v[1]) + abs(v[2]);
  return ({
    K: FINE, box: [-4.4, 4.4, -4.4, 4.4, -4.4, 4.4], blend: 0.1, core: sunny(0),
    shapes: [
      ell('heart', [0, 0, 0], [1.7, 1.7, 1.7], { hard: true }),
      ...ways.filter((v) => n(v) < 3).map((v) => { const l = sqrt(n(v)); return horn(n(v) === 1 ? 'point' : 'spark', v.map((c) => (c / l) * 1.1), v, n(v) === 1 ? 3 : 1.7, n(v) === 1 ? 0.95 : 0.6); }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'heart' ? sunny(0) : sunny(clamp01((hypot(q.x, q.y, q.z) - 1.6) / 2.6) * (q.tag === 'point' ? 0.75 : 0.6))),
  });
};

/** Where the pieces that are his own hang. */
export const MARSHAL_AT = { pauldron: MARSHAL_BONES.shoulder, tasset: [4.4, -0.4, 0.2], cape: CAPE_AT, crown: CROWN_AT, plume: PLUME_AT, star: STAR_AT, ribbon: [0, 12.2, 0] };
const { arm, hand, thigh, shin } = HOLY_PIECES;
export const MARSHAL_PIECES = {
  chest, hips: GUARD_PIECES.hips, skirts, head, crown, plume: mane, pauldron, tasset, cape, staff, star, ribbon: LIGHT_PIECES.ribbon,
  arm: gildedOver(arm), fore: gildedOver(GUARD_PIECES.fore, (q) => (q.tag === 'white' && q.y < -2 && abs(((q.y + 60) % 2) - 1) < 0.27 ? gilded(q, -0.26) : undefined)), thigh: gildedOver(thigh), shin: gildedOver(shin),
  hand: gildedOver(hand, (q) => (q.tag === 'cuff' ? (q.y > 2.9 || q.y < 1.3 ? white(q) : gilded(q)) : gilded(q, q.tag === 'finger' && floor((q.y + q.x * 0.6) * 1.4 + 40) % 2 ? -0.12 : 0.1))),
  foot: gildedOver(HOLY_PIECES.foot, (q) => {
    if (q.tag === 'sole' || !q.shape.lame) return undefined;
    const l = q.shape.lame(q.x, q.y, q.z);
    return l > 0.76 || q.z > 6 ? white(q) : gilded(q, l < 0.18 ? -0.28 : 0);
  }),
};

let form = null;
export function dawnMarshalForm() {
  return (form ||= joinKnight(MARSHAL_PIECES, ['chest', 'hips', 'skirts', 'head', 'crown', 'plume', 'cape', 'staff', 'star', 'ribbon']));
}
