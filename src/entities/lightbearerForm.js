import { AZURE, azure, DAWN_BONES, feathers, FINE, gilt, glass, K, lining, plume, sunAt, sunny } from './dawnForm.js';
import { clamp01, ell, hoop, horn, loft, pair, path, ramp01, slab, vnoise } from './giantForm.js';
import { edge, GOLD, gold, HIDE, light, MAIL, white } from './holyKnightForm.js';
import { cloth, fist, foreArm, hide, lit, palm, rucked, shin, thigh, trunk, upperArm, worked } from './manForm.js';
import { joinKnight, keeled, mail, solid } from './plateForm.js';
import { sabaton } from './throneguardForm.js';

/**
 * The Lightbearer of Dawnspire, carved in pieces over the kit's man: a priest of the order more than a soldier of it, in ivory robes
 * to the ground lined with its blue, a stole with suns on it, wide sleeves, and feathers folded over his shoulders to the
 * elbow. In his hood is a mask of gold with a still face. A halo stands behind it, a small light floats over his open left hand, and his
 * staff is crowned with a sun that turns inside two rings: those are pieces of their own.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin } = Math;

const IVORY = [0x4f4a40, 0x7a7365, 0xa59d8c, 0xcbc4b3, 0xe6e1d4, 0xf6f3ea, 0xfffefa];
const PAGE = [0x6a5a3c, 0xa8946a, 0xd8c69a, 0xf0e4c0];
export const LIGHT_BONES = { ...DAWN_BONES, shoulder: [7.2, 12, -0.1], leg: [3.3, 0, 0] };
const ivory = (q, fold = 0) => cloth(IVORY, q, 0.12 + fold * 0.17);
/** Ivory with a hem of gold under a band of blue; `v` is how far in from the hem. */
const hemmed = (q, v, fold = 0) => (v < 0.7 ? gold(q, 0) : v < 2.1 ? cloth(AZURE, q, 0.06 + fold * 0.12) : v < 2.7 ? gold(q, -0.08) : ivory(q, fold));

/* ------------------------------------------------------------ the robe ------------------------------------------------------------ */

const COWL = loft('cowl', 'y', [[5.6, 0, 0, 7, 5.6, 5.7], [8.8, 0, -0.1, 7.6, 5.5, 5.6], [11.4, 0, -0.2, 7, 4.8, 5.1], [13.6, 0, -0.2, 5.2, 4.1, 4.4], [16, 0, -0.2, 4.2, 3.8, 4.3]]);
const wave = (x, y, z) => sin(y * 1.7 + abs(atan2(x, z)) * 1.4 + 0.4);
const chest = () => {
  const cowl = worked(COWL, (x, y, z) => 0.36 * wave(x, y, z));
  /** It comes to a point on his breast and another between his shoulders. */
  const hem = (x, z) => 9 - max(0, 4.6 - abs(x)) * (z > 0 ? 0.75 : 0.95);
  const robe = trunk('robe', 0.98, 1.04).map((s) => worked(s, (x, y) => 0.18 * sin(x * 2 + y * 0.3)));
  return {
    K, box: [-8.6, 8.6, -3.4, 17, -7, 8], blend: 1.1, core: MAIL[0], skin: 1.4,
    shapes: [
      ...robe,
      { ...cowl, hard: true, d: (x, y, z) => max(cowl.d(x, y, z), hem(x, z) - y, y - 15.6) },
      // The sun he wears on a chain.
      { tag: 'sun', hard: true, d: (x, y, z) => { const a = (((atan2(x, y - 6.8) / (2 * PI)) * 12 + 12) % 1) - 0.5; return max(hypot(x, y - 6.8) - 2 - 1.5 * max(0, abs(a) * 2 - 0.3), abs(z - 6.3) - 0.55) * 0.8; } },
      pair(path('chain', [[1.5, 8.6, 6.4], [3.4, 10.8, 5.6], [5, 12.6, 3]], 0.34, 0.34, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'chain') return gold(q, floor(y * 1.6) % 2 ? 0.16 : -0.06);
      if (q.tag === 'sun') { const r = hypot(x, y - 6.8); return r < 1.15 && z > 6.2 ? (d > -0.25 ? 0 : glass(clamp01(r / 1.15))) : gold(q, r < 1.7 ? -0.2 : 0.12); }
      if (q.tag === 'cowl') return hemmed(q, (y - hem(x, z)) * 0.8, wave(x, y, z));
      // The stole comes down either side of his breast, and the robe closes between.
      const s = abs(abs(x) - 3.2);
      if (z > 0 && s < 1.5) return s > 0.9 ? gold(q, -0.02) : cloth(AZURE, q, 0.08);
      return z > 0 && abs(x) < 0.3 ? gold(q, -0.1) : ivory(q, 0.8 * sin(x * 2 + y * 0.3));
    },
  };
};

const hips = () => ({
  K, box: [-10.4, 9.8, -11.4, 3.8, -5.8, 7.6], blend: 0.9, core: MAIL[0], skin: 1.2,
  shapes: [
    loft('robe', 'y', [[-4.4, 0, 0, 5.4, 3.4, 3.8], [-1, 0, 0, 5.6, 3.8, 3.9], [3.6, 0, 0, 5, 3.8, 3.5]]),
    worked(loft('sash', 'y', [[-1.6, 0, 0, 6.5, 5.3, 5.1], [0.8, 0, 0, 6.2, 5, 4.8], [3.4, 0, 0, 5.6, 4.6, 4.4]], { hard: true }), (x, y, z) => 0.22 * sin(y * 2.7 + atan2(x, z))),
    // A cord of gold over it, knotted at his right.
    { tag: 'cord', hard: true, d: (x, y, z) => hypot(abs(hypot(x / 6.6, z / 5.3) - 1) * 5.3, y - 0.7) - 0.45 },
    ell('cord', [3.4, 0.7, 4.9], [1.1, 1, 0.9], { hard: true }), path('cord', [[3.2, 0.2, 5.4], [3, -4, 6.5], [3.3, -8.4, 7]], 0.32, 0.3, { hard: true }), ell('tassel', [3.3, -9.6, 7], [0.65, 1.6, 0.6], { hard: true }),
    // A book of hours on a strap at his left, and two prayers sealed with gold at his right.
    slab('book', [-8.3, -5.4, 0.6], [1.15, 3.1, 2.5], 0.25), slab('page', [-8.3, -5.4, 0.8], [0.75, 2.8, 2.55], 0.1), path('strap', [[-6.3, 0.6, 0.6], [-7.6, -1.2, 0.6], [-8.4, -2.6, 0.6]], 0.4, 0.4, { hard: true }),
    slab('strip', [8, -5.6, 1.6], [0.32, 4, 0.95], 0.1, { rot: [0, 0, 0.06] }), slab('strip', [7.9, -4.6, -1], [0.32, 3.2, 0.95], 0.1, { rot: [0.06, 0, 0.06] }), ell('seal', [7.8, -1.5, 1.6], [0.7, 1.15, 1.15], { hard: true }), ell('seal', [7.7, -1.3, -1], [0.7, 1.05, 1.05], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'sash': return cloth(AZURE, q, 0.06 + 0.2 * sin(y * 2.7 + atan2(x, z) + 1));
      case 'cord': return gold(q, floor((atan2(x, z) * 6 + y * 2 + 40) * 1.2) % 2 ? 0.14 : -0.1);
      case 'tassel': return gold(q, 0.1 * sin(atan2(x - 3.3, z - 7) * 5));
      case 'strap': return hide(HIDE, q);
      case 'seal': return gold(q, hypot(y + 1.4, z > 0.4 ? z - 1.6 : z + 1) < 0.5 ? -0.24 : 0.1);
      case 'strip': return floor(y * 1.35 + 40) % 2 && abs(z > 0.3 ? z - 1.6 : z + 1) < 0.6 ? PAGE[0] : PAGE[lit(q) > 0.5 ? 3 : 2];
      case 'page': return floor(x * 3) % 2 ? PAGE[2] : PAGE[3];
      case 'book': {
        const [v, w] = [abs(y + 5.4), abs(z - 0.6)];
        if (v > 2.2 && w > 1.6) return gold(q, 0.06);
        if (x < -9 && hypot(v, w) < 1.4) return hypot(v, w) < 0.7 ? light(0.4) : gold(q, 0.08);
        return cloth(AZURE, q, -0.12);
      }
      default: return ivory(q);
    }
  },
});

/** Two robes: that beneath is pale, with the ends of the stole down the front of it; that above is ivory, open before him, with sunbeams rising from its hem. */
const HEM = -22.8;
const skirts = () => {
  const bell = loft('under', 'y', [[HEM, 0, -0.4, 7.7, 6.5, 7.5], [-15, 0, -0.2, 7.1, 6, 6.6], [-7, 0, 0, 6.4, 5.4, 5.4], [-1.5, 0, 0, 5.8, 4.7, 4.6], [0.8, 0, 0, 5.6, 4.4, 4.3]]);
  const under = worked(bell, (x, y, z) => { const a = abs(atan2(x, z)); return 0.14 * sin(a * 9) * clamp01(-y / 10) - 0.75 * ramp01(0.7, 1.1, a); });
  const wide = loft('over', 'y', [[HEM, 0, -1.4, 9.8, 7.8, 10.4], [-15, 0, -0.7, 8.6, 6.9, 8.4], [-7, 0, -0.1, 7.3, 6.1, 6.4], [-1.5, 0, 0, 6.3, 5.3, 5.2], [1, 0, 0, 5.9, 4.9, 4.7]]);
  /** Folds run down it, but for where the sun is worked on the back. */
  const folds = (x, y, z) => sin(atan2(x, z) * 9) * clamp01(-y / 9) * (z < 0 ? ramp01(4.6, 8, hypot(x, y + 10.4)) : 1);
  const over = worked(wide, (x, y, z) => 0.44 * folds(x, y, z));
  const cut = (x, y, z) => {
    const a = abs(atan2(x, z));
    return [(a - 0.24 - 0.44 * clamp01(-y / 20) ** 0.8) * max(1, hypot(x, z)), y - (HEM + 0.3 + max(0, 1.4 - a) * 2.6)];
  };
  /** The ends of the stole. */
  const stole = { tag: 'stole', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.75) - 0.36, abs(abs(x) - 2.5 + y * 0.03) - 1.45, y - 0.4, -18 + abs(abs(x) - 2.5 + y * 0.03) * -0.8 - y, 0.5 - z) };
  return {
    K, box: [-11, 11, HEM - 0.2, 1.2, -12.4, 8.6], blend: 0.2, core: IVORY[1],
    shapes: [
      { tag: 'under', hard: true, d: (x, y, z) => max(abs(under.d(x, y, z)) - 0.42, y - 0.6, HEM + 0.4 * vnoise(x, 2, z, 3) - y) },
      { tag: 'over', hard: true, d: (x, y, z) => { const [w, v] = cut(x, y, z); return max(abs(over.d(x, y, z)) - 0.46, y - 0.8, -w * 0.9, -v * 0.9); } },
      stole,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const f = folds(x, y, z);
      if (q.tag === 'stole') {
        const u = abs(x) - 2.5 + y * 0.03;
        const v = y + 18 + abs(u) * 0.8;
        if (v < 1.3) return gold(q, floor((u + 9) * 2.2) % 2 ? 0.16 : -0.16);
        if (abs(u) > 0.92 || v < 1.9) return gold(q, 0.02);
        // A sun, and two diamonds of glass over it.
        const s = sunAt(q, u, y + 13.6, { core: 0.7, ring: 0.3, long: 0.1, deep: -9, heart: () => sunny(0.2) });
        if (s !== undefined) return s;
        return [-9.4, -5.6].some((h) => abs(u) + abs(y - h) * 0.7 < 0.75) ? light(0.45) : cloth(AZURE, q, 0.06);
      }
      if (q.tag === 'over') {
        const [w, v] = cut(x, y, z);
        if (over.d(x, y, z) < -0.16) return cloth(AZURE, q, -0.08 - 0.12 * f);
        const e = min(w, v);
        if (e < 0.75) return gold(q, 0.02);
        if (w < 2 && v > w) return w < 1.5 ? cloth(AZURE, q, 0.06) : gold(q, -0.1);
        // Beams of gold stand up from the hem, long and short.
        const n = atan2(x, z) * (11 / PI) + 40;
        const beam = round(n) % 2 ? 4.4 : 8;
        const rise = (v - 2.5) / beam;
        if (v < 2.1) return cloth(AZURE, q, 0.06);
        if (v < 2.8 || (rise < 1 && abs(n - round(n)) * 2.6 < (round(n) % 2 ? 0.62 : 0.95) * (1 - rise))) return gold(q, -0.08);
        // And the sun is on the back of it.
        const s = z < 0 ? sunAt(q, x, y + 10.4, { core: 1.9, ring: 0.9, long: 6.8, short: 0.66, n: 12, wide: 0.9, deep: -9, more: -0.08, heart: () => sunny(0.3) }) : undefined;
        return s ?? ivory(q, f);
      }
      if (under.d(x, y, z) < -0.14) return lining(q, 0.6);
      return y - HEM < 0.8 ? gold(q, -0.08) : lining(q, -0.5 * sin(abs(atan2(x, z)) * 9));
    },
  };
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const cap = ell('hood', [0, 5.4, -1], [4.9, 6.1, 5.6]);
/** Below zero where the hood is open before his face. */
const gape = (x, y) => hypot(x / 3.7, (y - 4.4) / (y > 4.4 ? 5 : 7)) - 1;
const head = () => {
  const face = ell('mask', [0, 4.4, 0.4], [3.35, 5, 4.3]);
  const inside = (x, y, z) => hypot(x / 3.9, (y - 5) / 5.3, (z - 0.8) / 5);
  return {
    K: FINE, box: [-6, 6, -3.4, 15.6, -10.2, 8.2], blend: 0.9, core: MAIL[0], skin: 1.8,
    shapes: [
      face,
      // A long nose, brows in one easy arch, a closed mouth.
      path('mask', [[0, 6.6, 4], [0, 4.6, 4.9], [0, 3.5, 5.15]], 0.42, 0.66), pair(path('mask', [[0.5, 6.4, 4.3], [1.8, 7, 4], [3, 6.3, 2.9]], 0.36, 0.3)),
      ell('mask', [0, 1.75, 4.1], [1.1, 0.55, 0.6]), ell('mask', [0, 0.2, 3.3], [1.4, 1, 1.1]),
      ...[cap, path('hood', [[0, 9.6, -1], [0, 10.7, 3], [0, 10.2, 5.8]], 2.7, 1), path('hood', [[0, 9.4, -3], [0, 8.6, -6.6], [0, 4.4, -8.4], [0, 0, -8.8]], 2.8, 0.5), loft('hood', 'y', [[-3, 0, -0.8, 4.9, 4.8, 4.9], [1, 0, -0.9, 4.9, 4.9, 5.2], [4.4, 0, -1, 4.9, 5.2, 5.5]])]
        .map((s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), min(-gape(x, y) * 3.4, z - 0.2), max(1 - inside(x, y, z), 0) * 3.6 - 0.02) })),
      // The dawn over his brow: half a sun, five beams.
      { tag: 'sun', hard: true, d: (x, y, z) => max(hypot(x, y - 10.2) - 1.55, abs(z - 5.7) - 0.85) },
      ...[-1.25, -0.62, 0, 0.62, 1.25].map((a, i) => horn('ray', [sin(a) * 1.5, 10.2 + cos(a) * 1.5, 5.6 - abs(a) * 0.6], [sin(a), cos(a), -0.12 - abs(a) * 0.3], i % 2 ? 2.3 : 3.1, 0.72)),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'ray') return gold(q, 0.14);
      if (q.tag === 'sun') { const r = hypot(x, y - 10.2); return r < 0.85 && z > 5.8 ? light(clamp01(r / 0.85)) : gold(q, 0.1); }
      if (q.tag === 'hood') {
        const g = gape(x, y);
        if (inside(x, y, z) < 1.09) return z > 0.6 ? cloth(AZURE, q, -0.3) : MAIL[0];
        if (z > 0 && g < 0.17) return gold(q, 0.06);
        if (z > 0 && g < 0.34) return cloth(AZURE, q, 0.04);
        if (z > 0 && g < 0.42) return gold(q, -0.12);
        return ivory(q, 0.5 * sin(y * 1.1 + abs(x) * 1.2) - (z < -5 ? 0.3 : 0));
      }
      if (z < 1) return MAIL[0];
      // Its eyes are half shut under heavy lids, and there is light in them; one line of glass runs down from each.
      const u = (abs(x) - 1.75) / 1.2;
      const v = y - 5.05 + 0.14 * u;
      if (abs(u) < 1 && v > -0.62 * (1 - u * u) && v < 0.24) return light(clamp01(0.5 * abs(u)));
      if (abs(u) < 1.15 && v >= 0.24 && v < 0.66) return GOLD[1];
      if (abs(abs(x) - 1.75) < 0.24 && y < 4.2 && y > 1.6) return light(0.5);
      if (abs(x) < 0.95 && abs(y - 1.6 - 0.2 * x * x) < 0.2) return GOLD[1];
      return gold(q, 0.12);
    },
  };
};

/** The halo lies in the plane of x and y: a broad ring of gold with light round the inside of it, and beams by turns long and short. */
export const RING = 9;
const halo = () => ({
  K: 2.2, box: [-14.6, 14.6, -14.6, 14.6, -1, 1], blend: 0.1, core: AZURE[1],
  shapes: [
    { tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - RING) - 0.78, abs(z) - 0.62) },
    { tag: 'light', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - RING + 1) - 0.34, abs(z) - 0.4) },
    {
      tag: 'ray', hard: true,
      d(x, y, z) {
        const r = hypot(x, y);
        const t = (atan2(x, y) / (2 * PI)) * 16 + 16.5;
        const n = floor(t);
        const long = n % 2 ? 2.6 : 5.2;
        const k = (r - RING) / long;
        return max(abs(((t - n - 0.5) / 16) * 2 * PI * r) - 0.95 * (1 - clamp01(k)) - 0.12, abs(z) - 0.44 * (1 - 0.4 * clamp01(k)), RING - r, (k - 1) * long) * 0.9;
      },
    },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'light') return sunny(0.25);
    if (q.tag === 'ring') { const a = ((atan2(q.x, q.y) / (2 * PI)) * 16 + 32.5) % 1; return abs(a - 0.5) < 0.16 ? light(0.5) : gold(q, 0.24); }
    return gold(q, 0.3 - 0.2 * clamp01((hypot(q.x, q.y) - RING) / 5));
  },
});

/* ------------------------------------------------------------ shoulders, arms and legs ------------------------------------------------------------ */

/** Feathers folded over his left shoulder, longest behind. */
const pauldron = () => {
  const cone = loft('white', 'y', [[-14, 2, -1.2, 4.6, 4.6, 6.6], [-6, 1.4, -0.4, 4.6, 4.6, 5.6], [-1, 0.8, 0, 4.4, 4.3, 4.6], [2, 0.4, 0, 3.6, 3.6, 3.8], [4, 0.2, 0, 2, 2, 2.2]]);
  const reach = (from, fore) => (a) => from + fore * clamp01((a + 1.1) / 2.2);
  const keep = (x, y) => (-1.4 - x) * 0.9 - 0.2 * max(0, y);
  return {
    K, box: [-4.8, 9.2, -15.4, 4.6, -10.6, 7], blend: 0.3, core: MAIL[0], skin: 1.3,
    shapes: [
      solid('cap', ell('cap', [0.6, 0.3, 0], [4.3, 3.6, 4.4]), 0.5, (x, y) => max(0.4 - y, (-2.8 - x) * 0.9)),
      feathers('feather', cone, 0.9, { top: 1.8, low: reach(-5.6, 2.2), step: 0.8, deep: 1.9, turn: 0.25, lip: 0.4, keep }),
      feathers('feather', cone, 0.45, { top: -2, low: reach(-10.4, 4.6), step: 0.7, deep: 2.6, turn: -0.2, lip: 0.4, keep }),
      feathers('feather', cone, 0, { top: -5, low: reach(-15, 7), step: 0.62, deep: 3, turn: 0.2, lip: 0.3, keep: (x, y, z) => max(keep(x, y), z - 1) }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'cap') return plume(q);
      return sunAt(q, q.z, (q.x - 1.6) * 0.8, { core: 1.2, ring: 0.6, long: 3.8, short: 0.7, n: 12, wide: 0.5, deep: -9 }) ?? edge(q, 0.6);
    },
  };
};

const upper = (side) => () => ({
  K, box: [-4, 4, -10.8, 3, -4, 4], blend: 1.2, core: IVORY[1],
  shapes: upperArm('sleeve', side, 1.08).map((s) => rucked(s, -9, 3, 0.28)),
  paint: (q) => (q.d > 0 ? 0 : ivory(q)),
});

/** The sleeve hangs open from his forearm to the knee, lined with blue; the arm in it is in plate. */
const lower = () => () => {
  const bell = loft('sleeve', 'y', [[-9.4, 0, -0.8, 3.3, 2.7, 10.6], [-6, 0, -0.3, 3.1, 2.8, 8], [-3, 0, 0, 3, 2.8, 4.8], [0.2, 0, 0, 2.9, 2.7, 3], [2.2, 0, 0, 2.4, 2.4, 2.5]]);
  const low = (z) => -5.2 - max(0, -z - 1) * 0.38;
  const fold = (x, y, z) => sin(atan2(x, z) * 6) * clamp01(-y / 6);
  return {
    K, box: [-4.4, 4.4, -10.4, 3, -12.2, 4], blend: 0.8, core: MAIL[0],
    shapes: [
      ...foreArm('mail', 1),
      solid('white', keeled(loft('white', 'y', [[-8.4, 0, 0, 1.9, 2, 2], [-5, 0, 0, 2.3, 2.3, 2.4], [-2, 0, 0, 2.4, 2.4, 2.5]]), 0.2, 1.4, true), 0.3, (x, y) => max(-8 - y, y + 2)),
      { tag: 'sleeve', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.24 * fold(x, y, z)) - 0.44, low(z) - y) },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'mail') return mail(MAIL, q);
      if (q.tag === 'white') return edge(q, 0.55);
      return bell.d(x, y, z) < -0.12 ? cloth(AZURE, q, -0.04) : hemmed(q, y - low(z), fold(x, y, z));
    },
  };
};

/** The left hand is open: a white glove, with a plate on the back of it. */
const open = () => ({
  K: FINE, box: [-3, 3, -5.2, 4.4, -2.6, 3.4], blend: 0.5, core: IVORY[1],
  shapes: [
    ...palm(-1, 1.12), solid('plate', ell('plate', [-0.6, -0.4, 0], [1, 1.5, 1.6]), 0.3, (x) => x + 0.6),
    solid('cuff', loft('cuff', 'y', [[1, 0, 0, 1.6, 1.7, 1.7], [2.4, 0, 0, 1.9, 2, 2], [3.8, 0, 0, 2.4, 2.5, 2.6]]), 0, (x, y) => max(1 - y, y - 3.7)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' || q.tag === 'cuff' ? edge(q, 0.5) : hide(IVORY, q, q.tag === 'finger' ? 0.14 : 0.04)),
});
/** And the right is closed on the staff. */
const closed = () => ({
  K: FINE, box: [-3, 3, -2.8, 5.4, -2.8, 2.8], blend: 0.5, core: IVORY[1],
  shapes: [
    ...fist(1, 1.14), solid('plate', ell('plate', [0.9, 0.3, 0], [1.1, 1.5, 1.7]), 0.3, (x) => 0.9 - x),
    solid('cuff', loft('cuff', 'y', [[1.6, 0, 0, 1.6, 1.7, 1.7], [3, 0, 0, 2, 2.1, 2.1], [4.8, 0, 0, 2.5, 2.6, 2.7]]), 0, (x, y) => max(1.6 - y, y - 4.7)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' || q.tag === 'cuff' ? edge(q, 0.5) : hide(IVORY, q, q.tag === 'finger' ? 0.14 : 0.02)),
});

const leg = (side) => () => ({ K: 1.5, box: [-4.2, 4.2, -13.2, 2.8, -4.2, 4.2], shell: 0.45, blend: 1.1, core: MAIL[0], shapes: thigh('mail', side, 0.8), paint: (q) => (q.d > 0 ? 0 : mail(MAIL, q)) });
const calf = () => () => ({ K: 1.6, box: [-3.4, 3.4, -11.8, 3, -3.8, 3.8], blend: 0.8, core: MAIL[0], skin: 1.3, shapes: shin('white', 0.98), paint: (q) => (q.d > 0 ? 0 : q.y < -9.4 || abs(q.y + 1) < 0.4 ? gold(q) : white(q, -0.06)) });

/* ------------------------------------------------------------ the staff ------------------------------------------------------------ */

/** Where the sun hangs in the staff's head, over his fist. */
export const SUN_AT = [0, 26.4, 0];
const staff = () => {
  /** A crescent, open upward, that holds the rings. */
  const horns = (x, y) => { const [u, v] = [abs(x), y - SUN_AT[1]]; const a = atan2(u, -v); return [abs(hypot(x, v) - 6.3) - 0.95 * (1 - clamp01((a - 0.6) / 2) ** 1.5) - 0.1, a - 2.55]; };
  return {
    K: FINE, box: [-8.6, 8.6, -22, 33.4, -2.2, 2.2], blend: 0.4, core: AZURE[1],
    shapes: [
      path('haft', [[0, -20.4, 0], [0, 19.4, 0]], 0.78, 0.78, { hard: true }),
      ...[-19, -5.4, 5.4, 13, 18.6].map((y, i) => ell('gold', [0, y, 0], [1.3 + (i === 4 ? 0.5 : 0), i === 4 ? 1.3 : 0.7, 1.3 + (i === 4 ? 0.5 : 0)], { hard: true })),
      horn('gold', [0, -19.4, 0], [0, -1, 0], 2.4, 0.95),
      { tag: 'horns', hard: true, d: (x, y, z) => { const [e, a] = horns(x, y); return max(e, a * 5, abs(z) - 0.75 * (1 - 0.3 * clamp01(a + 2))); } },
      ...[-1, 1].flatMap((s) => [horn('gold', [s * 6, 23.6, 0], [s, -0.35, 0], 2.2, 0.75), horn('gold', [s * 4, 20.9, 0], [s * 0.8, -0.9, 0], 1.8, 0.7)]),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'gold') return gilt(q, 0.02);
      if (q.tag === 'horns') return horns(x, y)[0] > -0.42 ? gilt(q, 0.08) : gilt(q, -0.14);
      if (y > -5 && y < 5) return hide(HIDE, q, floor(y * 1.2 + atan2(x, z) / PI + 60) % 2 ? 0.16 : -0.12);
      return ((abs(y) * 0.3 + atan2(x, z) / (2 * PI) + 40) % 1) < 0.24 ? gold(q, 0.02) : cloth(IVORY, q, 0.1);
    },
  };
};
/** The sun in it: a ball of light, with beams all round it. */
const sun = () => ({
  K: FINE, box: [-3.4, 3.4, -3.4, 3.4, -3.4, 3.4], blend: 0.1, core: sunny(0),
  shapes: [
    ell('ball', [0, 0, 0], [1.75, 1.75, 1.75], { hard: true }),
    ...[[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.7, 0.7, 0], [0.7, -0.7, 0], [0, 0.7, 0.7], [0, -0.7, 0.7]].flatMap((v) => [v, v.map((n) => -n)]).map((v) => horn('ray', v.map((n) => n * 1.5), v, 1.65, 0.56)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ray' ? sunny(hypot(q.x, q.y, q.z) > 2.5 ? 0.9 : 0.7) : sunny(0)),
});
/** The rings it turns in, one inside the other. */
const ringed = (r, w) => () => ({
  K: FINE, box: [-r - 1, r + 1, -r - 1, r + 1, -0.9, 0.9], blend: 0.1, core: AZURE[1],
  shapes: [hoop('gold', [0, 0, 0], r, w, 'z'), ...[0, 1, 2, 3].map((i) => ell('gem', [sin(i * PI / 2) * r, cos(i * PI / 2) * r, 0], [0.72, 0.72, 0.62], { hard: true }))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gem' ? light(0.4) : gilt(q, 0.06)),
});

/** A ribbon tied under the head of it. */
const ribbon = () => {
  const mid = (y) => 0.5 * sin(y * 0.55);
  return {
    K: FINE, box: [-1.7, 1.7, -13.4, 0.8, -1.6, 1.6], blend: 0.1, core: AZURE[1],
    shapes: [{ tag: 'ribbon', hard: true, d: (x, y, z) => max(abs(z - mid(y)) - 0.34, abs(x) - 0.85 - 0.04 * -y, y - 0.6, -13 + max(0, 1 - abs(x)) * 1.3 - y) }],
    paint: (q) => (q.d > 0 ? 0 : azure(q, sin(q.y * 1.1), min(0.85 - 0.04 * q.y - abs(q.x), (q.y + 13 - max(0, 1 - abs(q.x)) * 1.3) * 0.7), 0.42)),
  };
};

/** The little light over his hand. */
const mote = () => ({
  K: FINE, box: [-2, 2, -2, 2, -2, 2], blend: 0.1, core: sunny(0),
  shapes: [ell('ball', [0, 0, 0], [0.95, 0.95, 0.95], { hard: true }), ...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap((v) => [v, v.map((n) => -n)]).map((v) => horn('ray', v.map((n) => n * 0.8), v, 1.1, 0.45))],
  paint: (q) => (q.d > 0 ? 0 : sunny(q.tag === 'ray' ? 0.5 : 0.1)),
});

/** Where the pieces that are his own hang; `palm`: over his open left hand, from its joint. */
export const LIGHT_AT = { pauldron: LIGHT_BONES.shoulder, halo: [0, 21, -7], sun: SUN_AT, ribbon: [0, 18.4, 0], palm: [3.6, -2.2, 0.4] };
export const LIGHT_PIECES = {
  chest, hips, skirts, head, pauldron, arm: upper, fore: lower, hand: (side) => (side > 0 ? closed : open), thigh: leg, shin: calf, foot: sabaton,
  halo, staff, sun, ringA: ringed(4.6, 0.42), ringB: ringed(3.5, 0.38), ribbon, mote,
};

let form = null;
export function lightbearerForm() {
  return (form ||= joinKnight(LIGHT_PIECES, ['chest', 'hips', 'skirts', 'head', 'halo', 'staff', 'sun', 'ringA', 'ringB', 'ribbon', 'mote']));
}
