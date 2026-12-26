import { clamp01, ell, hoop, horn, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import {
  EAR, FACE, FINE, GOLD, HAIR, HIDE, JAW, K, LEAN, SKIN, STEEL, ear, elfBoot, elfEye, faceC, hairC, handOf, jaw, joinElf, lights, neck, round, skullOf, worn,
} from './elfForm.js';
import { cloth, fist, foreArm, metal, palm, rucked, shin, skinC, thigh, upperArm, worked } from './manForm.js';
import { solid } from './plateForm.js';

/**
 * The Dark Elf Mage, carved in pieces over the elf of src/entities/elfForm.js: a robe to the ground with a panel of lit runes,
 * a mantle with a collar that stands up either side of his face, a branching gold crown, silver hair to the waist, a horned
 * skull on one shoulder and raw crystal growing out of the other, and a staff with a crystal between four claws. The three
 * shards that go round him and the light he throws are pieces of their own.
 */
const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;

export const VIOLET = lights([0x3a0a86, 0x6c22d8, 0xa65cff, 0xd6a8ff, 0xf6eaff]);
const ROBE = [0x10071c, 0x1c0d30, 0x291445, 0x3a1e5e, 0x4e2c7a, 0x6a4296];
const INK = [0x0b0812, 0x15101f, 0x201830, 0x2e2242, 0x403158, 0x57456f];
const LILAC = [0x2c1742, 0x452563, 0x633a88, 0x8354ab, 0xa477c9, 0xc6a0e2];
const BONE = [0x4a4234, 0x756a54, 0xa39678, 0xcabd9c, 0xe6dcc0, 0xfaf4e0];
const HORN = [0x1f1812, 0x382b1f, 0x57432e, 0x7a5f41, 0xa1825c, 0xc7a97e];

const gold = (q, more = 0) => metal(GOLD, q, more);
const steel = (q, more = 0) => metal(STEEL, q, more);
/** Raw crystal: a deep edge, a bright face, and white along the arrises. */
const crystal = (q, more = 0) => VIOLET[min(4, max(0, floor(1.6 + 1.5 * q.ny + 0.9 * q.nx + (vnoise(q.x * 1.3, q.y * 0.6, q.z * 1.3, 6) - 0.5) * 2 + more)))];

/** The runes down the front of his robe: one to every so many units of `y`, each of a few strokes across `u` (-1 to 1). */
function rune(u, y, each = 3.5) {
  const n = floor(y / each);
  const v = (y / each - n - 0.5) * 2.7;
  if (abs(v) > 1 || abs(u) > 0.95) return false;
  const w = 0.24;
  switch (((n % 5) + 5) % 5) {
    case 0: return abs(u) < w || abs(abs(u) - 0.5 + v * 0.5) < w;
    case 1: return abs(hypot(u, v * 0.9) - 0.68) < w || (abs(v) < w && abs(u) < 0.3);
    case 2: return abs(u - v * 0.7) < w || abs(v + 0.75) < w;
    case 3: return abs(abs(u) - 0.55) < w || abs(v - 0.1 + u * 0.5) < w;
    default: return abs(abs(u) + v * 0.6 - 0.35) < w || (abs(u) < w && v > 0);
  }
}

/* ------------------------------------------------------------ his robe ------------------------------------------------------------ */

const mantleHem = (a) => 6.4 + 1.1 * abs(sin(a * 3 + 0.2)) - (abs(a) < 0.6 ? (0.6 - abs(a)) * 5.4 : 0);
const collarTop = (a) => 14.3 + 4.4 * Math.exp(-(((abs(a) - 1.5) / 0.5) ** 2)) - (abs(a) < 0.62 ? 4 : 0);
const chest = () => {
  const cape = loft('mantle', 'y', [[2.6, 0, -0.2, 7.4, 5.4, 5.6], [6, 0, -0.2, 8.1, 5.3, 5.8], [9, 0, -0.2, 7.9, 4.9, 5.4], [11.6, 0, -0.2, 6.9, 4.4, 4.7], [13.2, 0, -0.2, 4.7, 3.7, 3.9], [14.6, 0, -0.2, 3.4, 3.1, 3.3]]);
  const stand = loft('collar', 'y', [[12.6, 0, -0.2, 4.4, 3.6, 3.7], [15, 0, -0.5, 5, 3.6, 4], [18, 0, -1, 6.5, 4.4, 5], [21, 0, -1.4, 8, 5.4, 6]]);
  return {
    K, box: [-9, 9, -3.4, 21, -8, 7], blend: 1.1, core: INK[0], skin: 1.3,
    shapes: [
      LEAN, neck(),
      solid('robe', LEAN, 0.7, (x, y) => max(y - 13, abs(x) - 5.8)),
      // The mantle: velvet, cut away under his chin and hemmed twice with gold.
      { tag: 'mantle', hard: true, d: (x, y, z) => max(abs(cape.d(x, y, z) - 0.24 * sin(atan2(x, z) * 9) * clamp01((12 - y) / 6)) - 0.46, mantleHem(atan2(x, z)) - y, y - 14.2) },
      { tag: 'collar', hard: true, d: (x, y, z) => max(abs(stand.d(x, y, z)) - 0.38, y - collarTop(atan2(x, z)), 12.8 - y) },
      // What he wears at his throat: a gold crescent, points up, with a stone in it.
      { tag: 'gold', hard: true, d: (x, y, z) => max(abs(hypot(x, y - 9.6) - 2.35 - (y - 9.6) * 0.1) - 0.5 + max(0, y - 9.6) * 0.14, abs(z - 5.35 - (9.6 - y) * 0.02) - 0.4, y - 12) },
      { tag: 'stone', hard: true, d: (x, y, z) => max(abs(x) * 0.95 + abs(y - 8.9) * 0.62 - 1, abs(z - 5.4) - 0.6) },
      path('chain', [[-3.4, 12.6, 3.7], [-2.5, 11.2, 5.2]], 0.3, 0.3, { hard: true }), path('chain', [[3.4, 12.6, 3.7], [2.5, 11.2, 5.2]], 0.3, 0.3, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'skin': return toneAt(SKIN, 0.24);
        case 'gold': case 'chain': return gold(q, 0.08);
        case 'stone': return VIOLET[abs(x) + abs(y - 8.9) < 0.7 ? 4 : 2];
        case 'collar': {
          const v = collarTop(atan2(x, z)) - y;
          return v < 0.55 ? gold(q, 0) : stand.d(x, y, z) < 0 ? cloth(LILAC, q, -0.05 + 0.1 * sin(atan2(x, z) * 16)) : cloth(ROBE, q, 0.12);
        }
        case 'mantle': {
          const a = atan2(x, z);
          const v = y - mantleHem(a);
          if (cape.d(x, y, z) < -0.16) return cloth(INK, q, -0.1);
          if (v < 0.55 || (v > 1.3 && v < 1.75)) return gold(q, v < 1 ? -0.06 : -0.2);
          if (v < 1.3) return INK[1];
          return cloth(ROBE, q, 0.16 + 0.08 * sin(a * 9 + 1.4));
        }
        default: {
          // The breast of the robe closes left over right on a line of gold.
          const seam = x - (y - 2) * 0.12;
          return z > 0 && abs(seam) < 0.3 ? gold(q, -0.1) : z > 0 && abs(seam) < 1.9 ? (rune(seam / 1.4, y + 1.2, 3.1) ? VIOLET[2] : cloth(INK, q, 0.04)) : cloth(LILAC, q, -0.16);
        }
      }
    },
  };
};

const hips = () => ({
  K, box: [-8.4, 8.4, -6.4, 3.4, -6, 7], blend: 1.1, core: INK[0], skin: 1.2,
  shapes: [
    loft('hose', 'y', [[-4.4, 0, 0, 4.6, 2.9, 3.3], [-1, 0, 0, 4.9, 3.3, 3.4], [3.4, 0, 0.1, 4.2, 3.2, 2.9]]),
    loft('sash', 'y', [[-0.9, 0, 0, 5.5, 4.4, 4.4], [2.6, 0, 0, 5, 4, 3.8]], { hard: true }),
    { tag: 'belt', hard: true, d: (x, y, z) => { const r = hypot(x / 5.9, z / 4.8); return max(abs(r - 1) * 4.8 - 0.34, abs(y - 0.4 + (z > 0 ? (1 - abs(x) / 6) * 0.8 : 0)) - 0.6); } },
    { tag: 'clasp', hard: true, d: (x, y, z) => max(hypot(x, y + 0.2) - 1.6, abs(z - 4.9) - 0.55) },
    // His book, shut with a clasp, and a roll of parchment in a gold case.
    slab('book', [6.2, -3.4, 1.4], [0.95, 2.3, 1.75], 0.22, { rot: [0.1, 0, 0.06] }), slab('leaves', [6.3, -3.4, 1.5], [0.62, 2.1, 1.85], 0.1, { rot: [0.1, 0, 0.06] }), slab('gold', [6.2, -3.2, 3], [1.05, 0.4, 0.45], 0.1, { rot: [0.1, 0, 0.06] }),
    path('chain', [[5.7, 0.4, 1.4], [6.1, -1.2, 1.4]], 0.34, 0.3, { hard: true }),
    path('roll', [[-5.6, -1, 2.6], [-6.6, -5, 1.4]], 0.8, 0.8, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'clasp': { const r = hypot(x, y + 0.2); return r < 0.8 ? VIOLET[r < 0.4 ? 4 : 2] : gold(q, r > 1.3 ? -0.1 : 0.1); }
      case 'sash': return cloth(INK, q, 0.18 + 0.14 * sin(y * 3.4 + round(q)));
      case 'belt': return abs(((round(q) * 4 + 40) % 1) - 0.5) < 0.16 ? gold(q, 0) : worn(HIDE, q, 0.1);
      case 'gold': case 'chain': return gold(q, 0);
      case 'book': return abs(y + 3.4) > 1.7 && abs(z - 1.4) > 1.1 ? gold(q, -0.06) : hypot(y + 3.4, z - 1.4) < 0.7 ? VIOLET[2] : worn([0x1a0a12, 0x32121f, 0x501c2e, 0x702a40, 0x8f3c54, 0xab5870], q, 0.06);
      case 'leaves': return floor(z * 3 + 30) % 2 ? 0xd8ccb0 : 0xb8ab8c;
      case 'roll': { const t = q.shape.along(x, y, z); return t < 0.16 || t > 0.84 ? gold(q, 0) : toneAt(BONE, 0.62 + 0.1 * q.nx); }
      default: return cloth(INK, q);
    }
  },
});

const HEM = -23;
/** His robe from the belt to the ground, a panel of runes down the front of it. */
const skirts = () => {
  const bell = loft('robe', 'y', [[HEM, 0, -0.5, 7.7, 6.3, 7.9], [-15, 0, -0.3, 6.8, 5.6, 6.5], [-7, 0, 0, 5.9, 4.9, 5.1], [-1.5, 0, 0, 5.2, 4.3, 4.2], [0.8, 0, 0, 4.9, 4, 3.9]]);
  const hung = worked(bell, (x, y, z) => (abs(x) < 2.6 && z > 0 ? 0.2 : 0.34 * sin(atan2(x, z) * 9)) * clamp01(-y / 10));
  return {
    K, box: [-9, 9, HEM, 1, -9.6, 7.8], blend: 0.2, core: INK[1],
    shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => max(abs(hung.d(x, y, z)) - 0.42, y - 0.6, HEM + 0.5 * vnoise(x, 2, z, 3) - y) }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (hung.d(x, y, z) < -0.14) return cloth(INK, q, -0.16);
      const v = y - HEM;
      const wide = 1.75 + v * -0.012 - y * 0.03;
      const u = abs(x) / wide;
      const front = z > 0;
      if (front && u < 1.3 && v > 1.2) {
        if (u > 1) return gold(q, -0.08);
        return rune(x / (wide * 0.8), y) ? VIOLET[3] : INK[u > 0.88 ? 0 : 2];
      }
      if (v < 0.7 || (v > 2 && v < 2.5)) return gold(q, v < 1 ? -0.12 : -0.24);
      // Between the two bands of the hem, a line of small gold teeth.
      if (v < 2) return abs((((atan2(x, z) * 9 + 60) % 1) - 0.5) * 2) < (2 - v) * 0.6 ? toneAt(GOLD, 0.44) : INK[1];
      return cloth(ROBE, q, 0.1 * sin(atan2(x, z) * 9) + 0.1 - 0.1 * clamp01(-y / 24));
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** How far above the line of his hair a point is. */
const line = (x, y, z) => (z > 0 ? y - 7.2 + abs(x) * 0.1 - max(0, abs(x) - 2.2) * 0.9 : y - 1.4 - max(0, z + 1.4) * 2.6);
const head = () => ({
  K: FACE, box: [-6, 6, -9.6, 14.2, -5.6, 5.4], shell: 0.45, blend: 0.75, core: SKIN[0], skin: 1.6,
  shapes: [
    ...skullOf(),
    // The crown: a band of gold, a tall point over the stone, and branches either side like a stag's.
    { tag: 'crown', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.2, (z + 0.35) / 3.85) - 1) * 3.4 - 0.36, abs(y - 7.35 - z * 0.12) - 0.62 - max(0, 1.5 - abs(x)) * (z > 0 ? 0.55 : 0)) },
    path('crown', [[0, 8.6, 3.5], [0, 10.4, 3.7], [0, 12.4, 3.1]], 0.5, 0.12, { hard: true }),
    pair(path('crown', [[1.5, 8, 3.1], [1.9, 9.6, 3.3], [1.7, 11, 2.8]], 0.4, 0.12, { hard: true })),
    pair(path('crown', [[2.8, 7.8, 1.7], [4, 9.4, 1.6], [4.6, 11.4, 0.7], [4.2, 13.6, -0.2]], 0.52, 0.14, { hard: true })),
    pair(path('crown', [[4, 9.4, 1.6], [5.1, 10.2, 2.1], [5.6, 11.6, 2.2]], 0.34, 0.12, { hard: true })),
    pair(path('crown', [[4.5, 11.1, 0.8], [5.4, 12, -0.2], [5.7, 13.2, -0.8]], 0.3, 0.12, { hard: true })),
    pair(path('crown', [[3.2, 7.6, -1.2], [4.1, 9, -2], [4.2, 10.8, -3]], 0.42, 0.12, { hard: true })),
    { tag: 'stone', hard: true, d: (x, y, z) => max(abs(x) * 0.9 + abs(y - 7.9) * 0.5 - 0.72, abs(z - 3.55) - 0.75) },
    // Long locks that fall before his shoulders.
    pair(path('lock', [[2.4, 6.8, 1.9], [3, 4.6, 2.2], [3, 1, 2.4], [3, -3, 3.8], [2.8, -6.6, 4.9], [2.7, -9.4, 5]], 0.62, 0.16, { hard: true, flat: 0.8 })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'crown') return d > 0 ? 0 : gold(q, 0.08);
    if (q.tag === 'stone') return d > 0 ? 0 : VIOLET[abs(x) + abs(y - 7.9) < 0.6 ? 4 : 2];
    if (q.tag === 'lock') return d > 0 ? 0 : abs(y + 5.2) < 0.4 ? gold(q, 0.08) : hairC(HAIR, q, x * 6 + z * 5, 0.04);
    const up = line(x, y, z);
    if (up > 0 && (q.tag === 'skin' || q.tag === 'brow')) return d > 0.42 * min(1, up * 1.6) ? 0 : hairC(HAIR, q, atan2(x, z + 1.2) * 13, up < 0.4 ? -0.24 : 0);
    if (d > 0) return 0;
    if (y < 1.95 && z > 0.9 && z < 2.75 && abs(x) < 1.2) return 0x1c0a1c;
    if (z > 1.4 && (q.tag === 'skin' || q.tag === 'brow')) {
      const e = elfEye(x, y, VIOLET, { at: [1.38, 4.4], high: 0.6, wide: 1.1 });
      if (e) return e;
      // Two thin lines of light that run down from his eyes, and a third from his brow.
      if (z > 0.8 && y < 3.5 && y > 1.6 && abs(abs(x) - 1.75 - (3.5 - y) * 0.12) < 0.2) return VIOLET[1];
      if (z > 2 && abs(x) < 0.2 && y > 5.3 && y < 6.3) return VIOLET[2];
    }
    return q.tag === 'brow' ? HAIR[1] : faceC(q, 0.2);
  },
});
/** His hair behind him, hung from the back of his head: it goes out over his collar and down to his waist. */
const MANE_AT = [0, 5.6, -3.1];
const mane = () => {
  const strands = [-2.4, -1.5, -0.6, 0.3, 1.2, 2.1].map((x, i) => path('mane', [[x * 0.8, 1.4, 0.3], [x * 1.05, -1.6, -1], [x * 1.25, -6, -2.6], [x * 1.3, -11, -3.4], [x * 1.1 + 0.3 * sin(i * 2), -16, -3.4], [x * 0.8, -20.5 + ((i * 7) % 3), -3]], 1.1, 0.24, { hard: true, flat: 0.8 }));
  return {
    K: 2.1, box: [-4.6, 4.6, -21, 3, -5.4, 1.6], blend: 0.3, core: HAIR[1], shapes: strands,
    paint(q) {
      if (q.d > 0) return 0;
      return abs(q.y + 15) < 0.5 ? gold(q, 0) : hairC(HAIR, q, q.x * 6 + sin(q.y * 0.4) * 0.8, 0.02 + 0.06 * sin(q.y * 0.5 + q.x));
    },
  };
};

/* ------------------------------------------------------------ his shoulders, arms and legs ------------------------------------------------------------ */

const CAP = [6.4, 12.2, -0.2];
/** On his left shoulder the skull of some beast, its horns curled; a light still burns in it. */
const skull = () => ({
  K: FINE, box: [-5, 6.4, -2.6, 8.4, -4.6, 5.6], blend: 0.5, core: BONE[0], skin: 1.4,
  shapes: [
    ell('bone', [0.7, 2.2, -0.6], [2.4, 2, 2.6]), loft('bone', 'z', [[0.6, 0.7, 1.8, 1.9, 1.4, 1.2], [2.6, 0.7, 1.4, 1.35, 1, 0.9], [4.4, 0.7, 1, 1, 0.7, 0.6], [5.1, 0.7, 0.8, 0.5, 0.4, 0.4]]),
    ...[-1, 1].map((s) => path('horn', [[0.7 + s * 1.7, 3.2, -0.8], [0.7 + s * 3.2, 5, -1.6], [0.7 + s * 4, 6.2, -0.2], [0.7 + s * 3.7, 6.4, 1.6], [0.7 + s * 2.9, 7.6, 2.6]], 0.85, 0.2, { hard: true })),
    slab('teeth', [0.7, 0.35, 3], [1, 0.4, 1.9], 0.14), ell('strap', [0.7, 0, -0.4], [3.1, 1.2, 3], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'horn') return metal(HORN, q, 0.06 + (floor(q.shape.along(x, y, z) * 12) % 2 ? -0.18 : 0.04));
    if (q.tag === 'teeth') return floor(z * 2.4 + 20) % 2 ? BONE[4] : BONE[0];
    if (q.tag === 'strap') return gold(q, -0.1);
    // Its eyes.
    const e = hypot(abs(x - 0.7) - 1.35, y - 2.2, z - 1.5);
    if (e < 1) return e < 0.62 ? VIOLET[3] : 0x1a0f18;
    if (z > 4.2 && abs(abs(x - 0.7) - 0.35) < 0.22 && y > 1) return 0x2a2018;
    return toneAt(BONE, clamp01(0.6 + 0.22 * q.ny - 0.6 * q.crease + (vnoise(x * 1.6, y * 1.6, z * 1.6, 9) - 0.5) * 0.36));
  },
});
/** Out of his right one, raw crystal in a gold setting. */
const SPARS = [[[0.6, 0.6, 0], [0.35, 1, -0.1], 6.6, 1.15], [[-0.9, 0.5, 1.2], [-0.25, 1, 0.5], 4.2, 0.85], [[1.9, 0.2, 1.3], [0.9, 0.8, 0.6], 4.2, 0.9], [[0.4, 0.4, -1.7], [0.2, 0.9, -0.8], 4.4, 0.9], [[2.5, 0, -0.8], [1, 0.45, -0.4], 3.4, 0.75]];
const spars = () => ({
  K: FINE, box: [-4.2, 6.8, -3.2, 8.4, -5, 4.8], blend: 0.2, core: GOLD[0], skin: 1.4,
  shapes: [
    ...SPARS.map(([p, u, len, r]) => {
      const L = hypot(...u);
      const n = u.map((v) => v / L);
      return {
        tag: 'spar', hard: true,
        d(x, y, z) {
          const [px, py, pz] = [x - p[0], y - p[1], z - p[2]];
          const t = px * n[0] + py * n[1] + pz * n[2];
          const [ox, oy, oz] = [px - n[0] * t, py - n[1] * t, pz - n[2] * t];
          // Six flat sides, and a point.
          const a = atan2(oz + oy * 0.4, ox);
          const flat = hypot(ox, oy, oz) * Math.cos((((a + 7 * PI) % (PI / 3)) - PI / 6));
          return max(flat - r * min(1, (len - t) / (len * 0.34)), -t - 1);
        },
      };
    }),
    ell('gold', [0.8, -0.5, 0], [3.4, 1.7, 3.3], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    return q.tag === 'spar' ? crystal(q, 0.5 * clamp01(q.y / 6)) : gold(q, floor(round(q) * 3 + 30) % 2 ? -0.06 : 0.08);
  },
});

const arm = (side) => () => ({
  K, box: [-3.6, 3.6, -10.2, 3, -3.6, 3.6], shell: 0.5, blend: 1.2, core: INK[1],
  shapes: upperArm('sleeve', side, 0.92).map((s) => rucked(s, -9, 3, 0.26)),
  paint: (q) => (q.d > 0 ? 0 : cloth(ROBE, q, 0.08)),
});
/** Wide sleeves that hang from his forearms, lined with lilac; the arm in them is bare, with a gold cuff at the wrist. */
const fore = () => () => {
  const bell = loft('sleeve', 'y', [[-8.2, 0, -0.2, 2.9, 2.5, 6.8], [-5.4, 0, -0.1, 2.7, 2.3, 4.6], [-2.4, 0, 0, 2.6, 2.3, 3], [0.4, 0, 0, 2.3, 2.3, 2.4], [2, 0, 0, 1.9, 2, 2]]);
  const low = (z) => -5.9 - max(0, -z - 1) * 0.3;
  return {
    K, box: [-3.7, 3.7, -9, 2.6, -7.4, 3.4], blend: 0.8, core: INK[0],
    shapes: [
      ...foreArm('skin', 0.72), hoop('cuff', [0, -7.2, 0], 1.35, 0.42, 'y'),
      { tag: 'sleeve', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.18 * sin(atan2(x, z) * 7) * clamp01(-y / 6)) - 0.4, low(z) - y) },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'skin') return skinC(SKIN, q, 0);
      if (q.tag === 'cuff') return gold(q, 0);
      if (bell.d(x, y, z) < -0.12) return cloth(LILAC, q, -0.12);
      const v = y - low(z);
      return v < 0.55 ? gold(q, -0.04) : v < 1.05 ? INK[1] : cloth(ROBE, q, 0.08 + 0.08 * sin(atan2(x, z) * 7));
    },
  };
};
const nail = (q) => (q.y < -3.1 ? 0x2a1236 : q.y > -1.9 && q.y < -1.5 && q.z > 0 ? toneAt(GOLD, 0.7) : skinC(SKIN, q, 0.2));
const back = (q) => skinC(SKIN, q, 0.16);
const handR = handOf(() => fist(1, 0.92), back, (q) => (abs(q.y + 0.6) < 0.26 ? toneAt(GOLD, 0.66) : skinC(SKIN, q, 0.2)));
const handL = handOf(() => palm(-1, 1), back, nail);

const leg = (side) => () => ({ K: 1.6, box: [-3.9, 3.9, -13.2, 2.8, -3.9, 3.9], shell: 0.45, blend: 1.1, core: INK[0], shapes: thigh('hose', side, 0.8), paint: (q) => (q.d > 0 ? 0 : cloth(INK, q)) });
const calf = () => () => ({ K: 1.6, box: [-3, 3, -11.8, 3, -3.4, 3.4], blend: 0.8, core: INK[0], skin: 1.3, shapes: shin('wrap', 0.86), paint: (q) => (q.d > 0 ? 0 : cloth(INK, q, 0.04)) });
const foot = (side) => () => ({
  K, box: [-2.8, 2.8, -3, 2.6, -3.2, 7], blend: 0.8, core: INK[0], shapes: elfBoot(side, { toe: 6.2, wide: 0.9 }), skin: 1.4,
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? INK[0] : q.z > 4.3 ? gold(q, 0) : cloth(ROBE, q, abs(q.y - 0.2 + q.z * 0.3) < 0.32 ? 0.34 : 0.02)),
});

/* ------------------------------------------------------------ what he works with ------------------------------------------------------------ */

const GEM = 20.6;
/** His staff, his fist at the origin and its head up along y: two gold claws and two of silver about a crystal. */
const staff = () => ({
  K: FINE, box: [-4.4, 4.4, -22.4, 27.4, -3.4, 3.4], blend: 0.3, core: STEEL[1], skin: 1.6,
  shapes: [
    { tag: 'shaft', hard: true, d: (x, y, z) => max(hypot(x - 0.16 * sin(y * 0.5), z - 0.16 * Math.cos(y * 0.5)) - (y > 10 ? 0.6 + (y - 10) * 0.05 : 0.6), -20.4 - y, y - 15.6) },
    ...[-19.6, -11, 3.2, 9.4].map((y) => hoop('ring', [0, y, 0], 0.62, 0.36, 'y')), horn('ring', [0, -20.2, 0], [0, -1, 0], 2, 0.6),
    ell('ring', [0, 14.4, 0], [1.25, 1.6, 1.25], { hard: true }),
    pair(path('gold', [[0.4, 14.8, 0], [2.5, 16.6, 0], [3.6, 19.8, 0], [3.1, 23.4, 0], [1.5, 26.6, 0]], 0.66, 0.14, { hard: true })), pair(horn('gold', [3.4, 18.4, 0], [0.9, 0.5, 0], 1.7, 0.42)),
    ...[-1, 1].map((s) => path('steel', [[0, 15, s * 0.4], [0, 16.6, s * 2], [0, 19.6, s * 2.8], [0, 23.2, s * 1.9]], 0.52, 0.12, { hard: true })),
    // A long six-sided stone.
    { tag: 'gem', hard: true, d(x, y, z) { const a = atan2(z, x); const r = hypot(x, z) * Math.cos((((a + 7 * PI) % (PI / 3)) - PI / 6)); return (r - 1.85 * (1 - (abs(y - GEM + 0.4) / 4.6) ** 1.5)) * 0.8; } },
    // Two small stones on chains.
    ...[-1, 1].map((s) => path('ring', [[s * 3.5, 18.6, 0], [s * 4, 17, 0]], 0.18, 0.18, { hard: true })), ...[-1, 1].map((s) => ell('gem', [s * 4, 16, 0], [0.36, 0.9, 0.36], { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'gem': return VIOLET[min(4, max(1, floor(2.3 + q.nx * 0.9 + q.ny * 0.9 + 0.5 * sin(atan2(z, x) * 3))))];
      case 'gold': return gold(q, 0.06);
      case 'steel': return steel(q, 0.14);
      case 'ring': return gold(q, -0.02);
      default: return y > -2.4 && y < 2.4 ? worn(HIDE, q, floor(y * 1.7 + 20) % 2 ? 0.2 : -0.1) : (((y * 0.5 + atan2(x, z) / (2 * PI)) % 1) + 1) % 1 < 0.14 ? VIOLET[1] : steel(q, -0.16);
    }
  },
});
/** One of the splinters of it that go round him. */
const shard = () => ({
  K: 3, box: [-1.3, 1.3, -2.6, 2.6, -1.3, 1.3], blend: 0.1, core: VIOLET[1],
  shapes: [{ tag: 'gem', hard: true, d(x, y, z) { const a = atan2(z, x); return (hypot(x, z) * Math.cos((((a + 8 * PI) % (PI / 2)) - PI / 4)) - 0.95 * (1 - abs(y - 0.3) / (y > 0.3 ? 2 : 2.6))) * 0.8; } }],
  paint: (q) => (q.d > 0 ? 0 : VIOLET[min(4, max(1, floor(2.2 + q.nx * 1.1 + q.ny)))]),
});
/** What he throws, as it gathers: a ball of light with darker bands that turn. */
const orb = () => ({
  K: 2.4, box: [-2.6, 2.6, -2.6, 2.6, -2.6, 2.6], blend: 0.1, core: VIOLET[4],
  shapes: [ell('orb', [0, 0, 0], [2.3, 2.3, 2.3], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : VIOLET[min(4, max(1, floor(3 + 1.7 * sin(q.y * 1.7 + atan2(q.z, q.x) * 2))))]),
});

const ring = (q) => gold(q, 0.12);
const RINGS = [path('ring', [[2.5, 0.9, -1.2], [3.1, 0.2, -1], [3.1, -1, -1], [2.7, -2.4, -1.1]], 0.2, 0.2, { hard: true }), ell('ring', [2.7, -3, -1.1], [0.4, 0.75, 0.4], { hard: true })];

/** Where the pieces that are the mage's own hang; `gem`: the middle of the stone in his staff; `palm`: over his open hand. */
export const MAGE_AT = { jaw: JAW, ear: EAR, tail: MANE_AT, cap: CAP, skull: [-6.6, 13.7, 0.2], gem: [0, GEM, 0], palm: [3.4, -2.6, 0.4] };
export const MAGE_PIECES = { chest, hips, skirts, head, jaw, mane, skull, spars, staff, shard, orb, ear: ear(RINGS, ring), arm, fore, thigh: leg, shin: calf, foot, handR, handL };

let form = null;
export function darkElfMageForm() {
  return (form ||= joinElf(MAGE_PIECES, ['chest', 'hips', 'skirts', 'head', 'jaw', 'mane', 'skull', 'spars', 'staff', 'shard', 'orb'], ['ear']));
}
