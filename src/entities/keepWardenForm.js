import { DEMON_PIECES } from './demonKnightForm.js';
import { carveForm, clamp01, ell, horn, joinForms, loft, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { HOLY_PIECES } from './holyKnightForm.js';
import { cloth, hide, lit } from './manForm.js';
import { GLOW } from './piratePaint.js';
import { cross, KNIGHT_U, steel, teeth } from './plateForm.js';

/**
 * The Keep Warden: half of the Demon Knight (src/entities/demonKnightForm.js) and half of the Holy Knight
 * (src/entities/holyKnightForm.js), welded and stapled together down a ragged line and left out in the ash between their keeps.
 * Black iron, horns and hellfire on the side of the sword; white plate, gold and blue light on the side of the hammer. Where a
 * crest should be there is a rune of the Monster Gate, set deep, and he has the keys of both keeps at his belt.
 */
const { abs, atan2, floor, hypot, max, min, sin, cos } = Math;
const K = 2.2;
const FINE = 2.8;

const IRON = [0x060608, 0x101015, 0x1b1b22, 0x292932, 0x3b3b47, 0x565665, 0x7b7b8c, 0xacacba];
const GOLD = [0x261804, 0x4a2f0a, 0x745012, 0xa37422, 0xcd9a38, 0xeec25e, 0xffe49a];
const WHITE = [0x2c313b, 0x4a525f, 0x6f7987, 0x969fab, 0xbcc3cb, 0xdce0e4, 0xf4f4f4, 0xffffff];
const GATE = [0x141418, 0x222228, 0x32323a, 0x46464f, 0x5c5c66];
const RED = [0x14060a, 0x260a0d, 0x3d1012, 0x571918, 0x702520];
const BLUE = [0x090e1e, 0x101a36, 0x1b2c54, 0x2a4274, 0x3f5c90];
const HIDE = [0x110b08, 0x20150e, 0x352317, 0x4c3422];
const FIRE = [0x7a0a04, 0xc81a06, 0xff4210, 0xff8a26, 0xffd070].map((c) => c | GLOW);
const LIGHT = [0x0836a8, 0x1268f0, 0x2f96ff, 0x74c4ff, 0xe4f6ff].map((c) => c | GLOW);
const COAL = [0xa81406, 0xe8300c, 0xff5a1e, 0xffa04a].map((c) => c | GLOW);
const WELD = [0xff9a3c, 0xffe2a8, 0xffffff].map((c) => c | GLOW);
const ASH = [0x57524b, 0x7a746a];

const iron = (q, more = 0) => steel(IRON, q, more);
const gold = (q, more = 0) => steel(GOLD, q, more + 0.08);
const ember = (k) => FIRE[max(0, min(4, floor((1 - k) * 5)))];
const light = (k) => LIGHT[max(0, min(4, floor((1 - k) * 5)))];

/** Where the two suits meet, `y` up a piece: how far over to the side of the sword (+x). */
const seam = (y) => 1.3 * (teeth(y + 0.6, 3.7) - 0.5) + 0.7 * (vnoise(y * 0.5, 2, 0, 31) - 0.5);

const mixed = (a, b, k) => {
  let out = 0;
  for (const s of [16, 8, 0]) out |= Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s;
  return out;
};
/**
 * A piece of one of the two suits as he wears it: only what lies on side `side` of the seam (0: all of it), and dirty, more
 * so the lower it is: `mud` is how high up the piece the ash of the field has got.
 */
const worn = (spec, side = 0, mud = -99) => {
  const [x0, x1, ...rest] = spec.box;
  const box = side ? [side > 0 ? max(x0, -2.2) : x0, side > 0 ? x1 : min(x1, 2.2), ...rest] : spec.box;
  const part = carveForm({ ...spec, box });
  const { data, sx, sy, sz } = part.M;
  for (let i = 0, z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, i++) {
    const c = data[i];
    if (!c) continue;
    const [ux, uy, uz] = [box[0] + (x + 0.5) / spec.K, box[2] + (y + 0.5) / spec.K, box[4] + (z + 0.5) / spec.K];
    if (side && (ux - seam(uy)) * side < 0) { data[i] = 0; continue; }
    if (c & GLOW) continue;
    const n = vnoise(ux * 0.55, uy * 0.8, uz * 0.55, 41);
    const k = n > 0.74 ? 0.4 : n > 0.6 ? 0.18 : 0;
    const low = uy < mud + (vnoise(ux * 0.9, 0, uz * 0.9, 43) - 0.5) * 4 ? 0.42 : 0;
    if (k + low) data[i] = (c & ~0xffffff) | mixed(c & 0xffffff, ASH[n > 0.5 ? 1 : 0], min(0.62, k + low));
  }
  return part;
};

/* ------------------------------------------------------------ what holds him together ------------------------------------------------------------ */

/** The weld: a bead of it along the seam over surface `on`, still hot here and there, with iron staples driven across at `at`. */
const joined = (on, box, at, from, to) => ({
  K, box, blend: 0.1, core: IRON[0], skin: 1.5,
  shapes: [
    { tag: 'weld', hard: true, d: (x, y, z) => max(abs(on.d(x, y, z) - 0.55) - 0.75, abs(x - seam(y)) - 0.34, from - y, y - to) },
    ...at.map(([y, way, tilt]) => ({ tag: 'staple', hard: true, d: (x, yy, z) => max(abs(on.d(x, yy, z) - 0.95) - 0.6, abs(yy - y - x * tilt) - 0.5, abs(x - seam(y)) - 2.5, -z * way) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'staple') return abs(abs(q.x - seam(q.y)) - 2) < 0.34 ? iron(q, 0.3) : iron(q, 0.08);
    const hot = vnoise(q.x, q.y * 0.55, q.z * 0.55, 51);
    return hot > 0.52 ? WELD[hot > 0.7 ? 2 : hot > 0.6 ? 1 : 0] : iron(q, 0.12);
  },
});

const CHEST = loft('', 'y', [[2.4, 0, 0, 6, 4.8, 4.4], [5.2, 0, 0, 7.1, 5.9, 4.9], [8.6, 0, 0, 8.1, 6.7, 5.4], [11.4, 0, -0.1, 7.9, 6, 5.4], [13.6, 0, -0.3, 6.2, 4.4, 4.6], [15.2, 0, -0.4, 4.2, 3.2, 3.6]]);
const SKULL = loft('', 'y', [[-1.4, 0, 0.2, 3.4, 4, 3.8], [1.5, 0, 0.1, 4, 4.7, 4.2], [4, 0, 0, 4.2, 4.9, 4.5], [6.6, 0, -0.1, 4, 4.5, 4.5], [8.8, 0, -0.2, 2.9, 3.3, 3.4], [10, 0, -0.3, 1.2, 1.4, 1.6]]);

/** The rune, as it is on the panels of the Gate, with the flick at the foot of it that nobody copies. */
const STROKES = [[[0, -1.55], [0, 1.5]], [[-0.85, 1.5], [0.75, 1.5]], [[0.75, 1.5], [0.85, 0.75], [1.55, 0.05]], [[0, -1.55], [-0.6, -1.15]]];
const rune = (u, v) => {
  let best = 9;
  for (const pts of STROKES) for (let i = 0; i < pts.length - 1; i++) {
    const [[a, b], [c, e]] = [pts[i], pts[i + 1]];
    const [vx, vy] = [c - a, e - b];
    const k = clamp01(((u - a) * vx + (v - b) * vy) / (vx * vx + vy * vy));
    best = min(best, hypot(u - a - vx * k, v - b - vy * k));
  }
  return best;
};
const RUNE_AT = 9.2;
/** A stone out of the Gate, let into his breastplate over the seam. */
const crest = () => ({
  K: 4, box: [-3.6, 3.6, 5.4, 13, 3, 9], blend: 0.1, core: GATE[0], skin: 1.2,
  shapes: [{ tag: 'stone', hard: true, d: (x, y, z) => {
    const v = y - RUNE_AT;
    const r = max(abs(x), abs(v), (abs(x) + abs(v)) * 0.76);
    const face = r > 2.45 ? 1.85 : 1.35;
    return max(r - 3.05, CHEST.d(x, y, z) - face, 0.2 - CHEST.d(x, y, z));
  } }],
  paint(q) {
    const { x, y, d } = q;
    if (d > 0) return 0;
    const v = y - RUNE_AT;
    const r = max(abs(x), abs(v), (abs(x) + abs(v)) * 0.76);
    if (r > 2.4) return x > 0 ? steel(IRON, q, 0.14) : gold(q);
    const w = rune(x * 0.8, v * 0.8);
    if (w < 0.24) return d > -0.1 ? 0 : COAL[w < 0.12 ? 3 : 2];
    return w < 0.34 ? COAL[0] : toneAt(GATE, lit(q, (vnoise(x * 1.4, y * 1.4, 0, 9) - 0.5) * 0.4));
  },
});

/* ------------------------------------------------------------ what hangs on him ------------------------------------------------------------ */

const torn = (x, s) => 2.2 * vnoise(x * 0.75 + s, 3, 0, 8) + 3 * max(0, sin(x * 1.5 + s)) ** 3;
/** A tabard sewn from two, in rags: red to one side and blue to the other, both gone grey. */
const skirts = () => {
  const front = { tag: 'front', hard: true, d: (x, y, z) => max(abs(z - 4.8 + y * 0.052 - 0.3 * cos(x * 1.35)) - 0.36, abs(x) - 2.9 + y * 0.045, y - 1, -17.4 + torn(x, 1) - y) };
  const back = { tag: 'back', hard: true, d: (x, y, z) => max(abs(z + 4.6 - y * 0.06 - 0.33 * cos(x * 1.25)) - 0.36, abs(x) - 4.3 + y * 0.03, y - 1, -17.6 + torn(x, 4) - y) };
  return {
    K, box: [-6, 6, -18.8, 1, -7.4, 7], blend: 0.2, core: IRON[1], shapes: [front, back],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const hem = y + 17.5 - torn(x, q.tag === 'front' ? 1 : 4);
      const [wide, fold] = q.tag === 'front' ? [2.9 - y * 0.045, cos(x * 1.35)] : [4.3 - y * 0.03, cos(x * 1.25)];
      const at = seam(y * 0.8);
      if (hem < 1.2) return toneAt([0x100c0b, 0x1c1614, 0x2a221e], lit(q));
      // Big stitches of cord hold the halves together.
      if (abs(x - at) < 1 && (y + 60 + (x - at) * 0.5) % 1.9 < 0.5) return toneAt([0x6a6254, 0x958b78, 0xbdb29b], lit(q));
      if (abs(x - at) < 0.24) return IRON[1];
      if (wide - abs(x) < 0.55) return x > at ? steel([0x120706, 0x24100c, 0x3d1c13, 0x5a2d1c], q) : gold(q, -0.24);
      return cloth(x > at ? RED : BLUE, q, fold * 0.15 + 0.06 - 0.24 * (1 - clamp01(hem / 5)));
    },
  };
};

export const CAPE_AT = [0, 13.6, -6.9];
/** What is left of a cape, from the shoulder of the white suit only. */
const cape = () => {
  const LOW = -27;
  const [L, R] = [(y) => -7.8 - 3.4 * ramp01(2, LOW, y), (y) => 0.6 + 1.6 * ramp01(0, LOW, y) - 0.02 * y];
  const fold = (x, y) => cos(x * 1.05 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -22, y));
  const back = (x, y) => -0.9 - 2 * ramp01(-2, LOW, y) + (x / 10) ** 2 * 4.6 + 0.75 * fold(x, y);
  const hem = (x) => LOW + torn(x, 2) * 1.5 + (x + 5) ** 2 * 0.07;
  /** Holes burnt and cut in it: below zero inside one. */
  const hole = (x, y) => min(...[[-6.6, -14, 1.2, 2.4, 0.3], [-2.2, -19, 0.9, 2.9, -0.2], [-8.6, -20.5, 0.8, 1.7, 0.1]].map(([u, v, a, b, t]) => (hypot((x - u - (y - v) * t) / a, (y - v) / b) - 1 - 0.3 * sin(x * 5 + y * 3)) * a));
  return {
    K: 2, box: [-12.4, 4, -28, 2.4, -5.4, 5.6], blend: 0.2, core: BLUE[1],
    shapes: [
      { tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.54, L(y) - x, x - R(y), y - 1.6 + (x / 7) ** 2 * 1.2, hem(x) - y, -hole(x, y)) },
      ell('clasp', [-6.3, 0, 3.4], [1.5, 1.5, 1.1], { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'clasp') return hypot(x + 6.3, y) < 0.6 ? LIGHT[2] : gold(q, 0.08);
      const up = y - hem(x);
      if (up < 1.4 || hole(x, y) < 0.5) return toneAt([0x0d0c0e, 0x18161a, 0x262329], lit(q));
      if (z > back(x, y)) return toneAt([0x2b323f, 0x3f4857, 0x566071, 0x6f7a8b], lit(q, fold(x, y) * -0.16));
      if (x - L(y) < 0.7) return gold(q, -0.22);
      // Half of a cross, and the rest of it torn away.
      const c = cross(x + 0.6, y + 11.5, 5.6);
      if (c < 0) return toneAt([0x6e7580, 0x8f96a0, 0xb2b7be, 0xcfd2d6], lit(q, -fold(x, y) * 0.2 + 0.06));
      return cloth(BLUE, q, -fold(x, y) * 0.17 + 0.06 - 0.2 * (1 - clamp01(up / 5)));
    },
  };
};

export const KEYS_AT = [-3.9, 0.4, 5.9];
/** The keys of Hellspire and of Dawnspire, on a ring. */
const keys = () => {
  const ring = { tag: 'ring', hard: true, d: (x, y, z) => hypot(hypot(x, y + 1.5) - 1.5, z) - 0.34 };
  const key = (tag, tilt, z0, len) => {
    const at = (x, y) => [x * cos(tilt) + (y + 2.7) * sin(tilt), -(y + 2.7) * cos(tilt) + x * sin(tilt)];
    return { tag, hard: true, d: (x, y, z) => {
      const [u, v] = at(x, y);
      const bow = hypot(hypot(u, v - 1.1) - 1, z - z0) - 0.42;
      const stem = max(hypot(u, z - z0) - 0.42, 1.8 - v, v - len);
      const bit = max(abs(z - z0) - 0.34, u - 2, -u, abs(v - len + 1.3) - 1.2, 0.34 - abs(v - len + 1.3) - max(0, 0.9 - u) * 2);
      return min(bow, stem, bit);
    } };
  };
  return {
    K: 3, box: [-4.4, 4.4, -11.6, 0.6, -1.4, 1.6], blend: 0.05, core: IRON[0], shapes: [ring, key('black', 0.3, 0.5, 7.6), key('gold', -0.24, -0.4, 7.2)],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q, 0.04) : iron(q, q.tag === 'ring' ? 0.3 : 0.12)),
  };
};

/* ------------------------------------------------------------ the sword and the hammer ------------------------------------------------------------ */

/** The Ashen Brand, its grip at the origin and its blade up along y, an edge to the front (+z) and one behind. */
const sword = () => {
  const [Y0, L] = [3, 32];
  const nick = (y, z) => (z > 0 ? [[9.5, 0.55], [17.2, 0.8], [24.4, 0.5]] : [[13.2, 0.7], [21, 0.45]]).reduce((a, [at, deep]) => a + deep * max(0, 1 - abs(y - at) / 0.8), 0);
  const wide = (y) => (y < L - 5.5 ? 2.15 - 0.2 * ((y - Y0) / L) : 1.98 * max(0, 1 - (y - L + 5.5) / 5.5) ** 0.85);
  const blade = { tag: 'steel', hard: true, d(x, y, z) {
    const w = wide(y) - nick(y, z);
    const u = abs(z) / max(0.05, w);
    return max(abs(x) - (u < 0.62 ? 0.74 : 0.74 - 0.58 * ((u - 0.62) / 0.38)), (abs(z) - w) * 0.85, Y0 - y, y - L);
  } };
  return {
    K: 2.6, box: [-2.4, 2.4, -7, 32.4, -6.4, 6.4], blend: 0.3, core: IRON[0], skin: 0.9,
    shapes: [
      blade, path('grip', [[0, -3.6, 0], [0, 1.6, 0]], 0.74, 0.78, { hard: true }),
      // The guard: a horn of black iron behind, a bar of gold before.
      path('black', [[0, 2.5, 0], [0, 2.8, -3], [0, 4.4, -5.4]], 1.05, 0.3, { hard: true }), slab('gold', [0, 2.6, 2.7], [0.95, 0.85, 2.6], 0.3), slab('gold', [0, 2.6, 5], [1.15, 1.25, 0.6], 0.3),
      ell('boss', [0, 2.6, 0], [1.4, 1.5, 1.5], { hard: true }), ell('pommel', [0, -4.6, 0], [1.3, 1.25, 1.3], { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'grip') return hide(HIDE, q, floor(y * 1.5 + z * 0.5 + 20) % 2 ? 0.16 : -0.14);
      if (q.tag === 'gold') return gold(q);
      if (q.tag === 'black') return iron(q, 0.1);
      if (q.tag === 'pommel') return z > 0 ? gold(q) : iron(q, 0.1);
      if (q.tag === 'boss') return hypot(y - 2.6, z) < 0.8 ? (abs(x) > 1.2 ? 0 : COAL[2]) : z > 0 ? gold(q, 0.05) : iron(q, 0.08);
      // Cinders down the fuller, dying toward the point.
      if (y > 4.4 && y < 25 && abs(z) < 0.62) {
        const hot = vnoise(y * 0.7, z * 1.5, 0, 12) - (y - 4) / 60;
        return abs(x) > 0.46 ? 0 : hot > 0.4 ? ember(hot > 0.62 ? 0.25 : hot > 0.5 ? 0.5 : 0.8) : IRON[1];
      }
      if (abs(z) < 0.95 && y < 25.6) return IRON[2];
      const from = wide(y) - nick(y, z) - abs(z);
      return from < 0.34 ? IRON[7] : from < 0.72 ? IRON[6] : toneAt(IRON, clamp01(0.42 + (x > 0 ? 0.06 : -0.02) + (vnoise(y * 0.7, z, x, 4) - 0.5) * 0.4));
    },
  };
};

/** How high the middle of the hammer's head is above the fist. */
const HEAD = 14.2;
/** Fieldwarden Balance, its grip at the origin and its head up along y: a white block before (+z), a black claw behind. */
const hammer = () => {
  const split = (y) => 0.7 * (teeth(y, 2.2) - 0.5);
  return {
    K: 2.4, box: [-4.4, 4.4, -6.6, 20.4, -9.6, 8], blend: 0.3, core: IRON[0], skin: 1,
    shapes: [
      slab('white', [0, HEAD, 3.3], [3, 3.2, 3.3], 0.6), slab('gold', [0, HEAD, 6.3], [3.5, 3.7, 0.85], 0.5), slab('gold', [0, HEAD, 1.1], [3.4, 3.6, 0.7], 0.4), slab('face', [0, HEAD, 7.1], [2.6, 2.8, 0.45], 0.3),
      loft('black', 'z', [[-7.4, 0, HEAD, 3.2, 3.4, 3.4], [-6.4, 0, HEAD, 3.3, 3.5, 3.5], [-4.4, 0, HEAD, 2.5, 2.7, 2.7], [-1, 0, HEAD, 3.1, 3.3, 3.3], [0.3, 0, HEAD, 3.1, 3.3, 3.3]], { hard: true }),
      ...[[2.1, 2.2], [-2.1, 2.2], [2.1, -2.2], [-2.1, -2.2]].map(([x, y]) => horn('spike', [x, HEAD + y, -6.8], [x * 0.12, y * 0.12, -1], 2.6, 0.95)),
      horn('spike', [0, HEAD + 3, -2.4], [0, 1, -0.45], 4, 1.1, [0, 0.4, 0.5]),
      path('haft', [[0, -4.4, 0], [0, 11.4, 0]], 0.8, 0.85, { hard: true }), loft('collar', 'y', [[8.6, 0, 0, 1.05, 1.05, 1.05], [9.4, 0, 0, 1.7, 1.7, 1.7], [11.2, 0, 0, 2.1, 2.3, 2.3]], { hard: true }),
      ell('collar', [0, 3, 0], [1.2, 0.55, 1.2], { hard: true }), ell('collar', [0, -4.9, 0], [1.35, 1.25, 1.35], { hard: true }),
      slab('collar', [0, HEAD + 3.6, 0.6], [1.5, 0.5, 1.5], 0.3), horn('collar', [0, HEAD + 3.8, 1], [0, 1, 0.1], 2.4, 0.95),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'spike') return steel(IRON, q, -0.04 + 0.42 * q.shape.along(x, y, z) ** 1.5);
      if (q.tag === 'haft') return y > 3.4 ? (z > split(y) ? steel(WHITE, q, 0.04) : iron(q)) : hide(HIDE, q, floor(y * 1.4 + z * 0.6 + 40) % 2 ? 0.16 : -0.12);
      if (q.tag === 'collar') return z > split(y) ? gold(q) : iron(q, 0.14);
      if (q.tag === 'gold') return gold(q);
      const v = y - HEAD;
      if (q.tag === 'face') {
        const c = cross(x, v, 2.2);
        return c < 0 ? (d > -0.24 ? 0 : light(clamp01(1 + c * 1.4))) : steel(WHITE, q, 0.06);
      }
      if (q.tag === 'white') {
        if (abs(x) < 2.2) return steel(WHITE, q, 0.1);
        const c = cross(z - 3.7, v, 1.9);
        return c < 0 ? (d > -0.24 ? 0 : light(clamp01(1 + c * 1.6))) : c < 0.4 ? gold(q, -0.06) : steel(WHITE, q, 0.08);
      }
      // Fire in the splits of the black half.
      const c = abs(sin(z * 1.1 + 2.4 * vnoise(x * 0.5, y * 0.55, z * 0.3, 14) + atan2(v, x) * 2));
      return z < -6.9 && hypot(x, v) < 1.5 ? ember(hypot(x, v) / 1.6) : c < 0.13 && z < -0.6 ? (d > -0.2 ? 0 : ember(c * 5)) : iron(q, 0.04);
    },
  };
};

/** Where the pieces that are his own hang. */
export const WARDEN_AT = { pauldron: [8.6, 12.2, -0.1], tasset: [4.6, -0.4, 0.5], cape: CAPE_AT, keys: KEYS_AT };

let form = null;
export function keepWardenForm() {
  if (form) return form;
  const [D, H] = [DEMON_PIECES, HOLY_PIECES];
  const list = [];
  for (const k of ['chest', 'hips', 'head']) list.push([k, () => worn(D[k](), 1)], [`${k}W`, () => worn(H[k](), -1)]);
  list.push(['chest', () => carveForm(joined(CHEST, [-4, 4, 1.8, 15.4, -8, 9.4], [[4.3, 1, 0.12], [13.2, 1, -0.1], [4.6, -1, -0.08], [8.8, -1, 0.1], [12.8, -1, -0.12]], 2.6, 14.4))], ['chest', () => carveForm(crest())]);
  list.push(['head', () => carveForm({ ...joined(SKULL, [-4.4, 4.4, -1.6, 11.6, -7, 7.4], [[8, 1, 0.1], [7, -1, -0.1], [2.6, -1, 0.12]], 6.4, 9.6), K: FINE })]);
  // The right side of him (+x) is the Demon Knight's and the left the Holy Knight's.
  for (const k of ['pauldron', 'tasset']) list.push([`${k}R`, () => worn(D[k]())], ['spare', () => worn(H[k]()), { twin: `${k}L` }]);
  for (const [k, mud] of [['arm'], ['fore'], ['hand'], ['thigh', -9], ['shin', -5.5], ['foot', 0.4]]) for (const [P, s] of [[D, 1], [H, -1]]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => worn(P[k](s)(), 0, mud)]);
  for (const [k, f] of Object.entries({ skirts, cape, keys, sword, hammer })) list.push([k, () => (k === 'sword' || k === 'hammer' || k === 'keys' ? carveForm(f()) : worn(f(), 0, k === 'skirts' ? -11 : -20))]);
  form = joinForms([], KNIGHT_U, list);
  delete form.geos.spare;
  return form;
}
