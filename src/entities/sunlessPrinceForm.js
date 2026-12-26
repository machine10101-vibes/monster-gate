import { GAZE, LIGHT, SILVER, WHITE, bleach, joinCourt, lacquer, sabre, silver } from './courtForm.js';
import { EAR, ELF_BONES, FACE, FINE, JAW, K, SKIN, ear, elfBoot, elfEye, faceC, hairC, jaw, leaf, neck, skullOf } from './elfForm.js';
import { clamp01, ell, horn, loft, pair, path, ramp01, vnoise } from './giantForm.js';
import { cloth, foreArm, metal, palm, rucked, shin, skinC, thigh, upperArm, worked } from './manForm.js';
import { edged, gauntlet, keeled, lapped, plate, solid } from './plateForm.js';

/**
 * Prince Noctyr, the Dark Prince, carved over the elf of src/entities/elfForm.js in what the Court wears
 * (src/entities/courtForm.js), and longer in the leg than any of them. Night-glass and black velvet: a crown whose spines stand
 * out from the black sun on its brow as rays do, white hair loose to the waist, a collar that stands as high as his ears, long
 * blades of glass laid back from either shoulder, a coat open before and a cape to his heels, both lined in violet fire. The
 * sabre is of the same black glass, and its edge burns. The sun that turns over his open left hand is a piece of its own.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

/** His legs are drawn out by this much of an elf's. */
const TALL = 1.08;
export const PRINCE_BONES = { ...ELF_BONES, hip: 27.2, thigh: 11.8 * TALL, shin: 10.8 * TALL, shoulder: [6.5, 12, -0.2] };
const tall = (s) => ({ ...s, d: (x, y, z) => s.d(x, y / TALL, z) });

const PALER = [0x2b2536, 0x4a4259, 0x6d6480, 0x92889f, 0xb3aabd, 0xd3cdda];
const GLASS = [0x06050a, 0x100d18, 0x1c1729, 0x2d2541, 0x4a4068, 0x958bbe];
const VELVET = [0x050309, 0x0c0714, 0x150c22, 0x211234, 0x321c4e, 0x4d2e76];
const FIRE = [0x12041f, 0x220a3b, 0x36105f, 0x4b1a86, 0x642da9, 0x8a55d2];
/** The silver of his hems and edges, gone dark with age: only what is his by right is bright. */
const OLD = [0x171a23, 0x2c303d, 0x484d5d, 0x6d7384, 0x989fb0, 0xd5dae5];
const VOID = 0x030206;
const glass = (q, more = 0) => lacquer(q, more, GLASS);
const old = (q, more = 0) => metal(OLD, q, more - 0.08);
/** Velvet: its folds go to nothing, and what turns away from you catches the light. */
const velvet = (q, more = 0) => cloth(VELVET, q, more);
const fire = (q, more = 0) => cloth(FIRE, q, more);

/** Rays round a point: how far (u, v) lies outside the nearest of `n`, which run from `r0` out to `r1`, every other one to `r2`, `w` wide at the root. */
const rays = (u, v, r0, r1, r2, n, w, turn = 0) => {
  const r = hypot(u, v);
  const t = (atan2(u, v) / (2 * PI)) * n + n + 0.5 + turn;
  const i = floor(t);
  const k = clamp01((r - r0) / ((i % 2 ? r2 : r1) - r0));
  return max(abs(((t - i - 0.5) / n) * 2 * PI * r) - w * (1 - k), r0 - r, r - (i % 2 ? r2 : r1));
};

const TRUNK = loft('body', 'y', [
  [-2.6, 0, 0, 4.4, 3.1, 3.1], [0, 0, 0.1, 4.05, 3.1, 2.8], [3, 0, 0.1, 4.5, 3.4, 3.1], [6.5, 0, 0, 5.5, 3.9, 3.6], [9.5, 0, -0.1, 6.2, 4.1, 3.9], [11.6, 0, -0.3, 6, 3.5, 3.7], [13.1, 0, -0.4, 4.1, 2.6, 3], [14.4, 0, -0.3, 2.3, 1.9, 2.1],
]);

const chest = () => {
  const stand = loft('collar', 'y', [[11.6, 0, -0.2, 5, 3.6, 4.1], [14, 0, -0.5, 4.5, 3.4, 4.3], [16.6, 0, -1.3, 6, 4.2, 5.4], [20, 0, -2.6, 8.8, 5.4, 7.4]]);
  /** Two tall points either side of his head; low behind, where his hair goes over it, and open before. */
  const top = (a) => 12.6 + 7 * max(0, 1 - abs((a - 1.62) / 0.92)) ** 0.75 + 2.2 * ramp01(1.8, 3, a);
  const front = keeled(TRUNK, 0.6, 2.6);
  const [sy, sr] = [8.7, 1.95];
  const mail = lapped(front, 1.9, 0.34, { from: -2.6, dip: 0.55 });
  return {
    K: 2.3, box: [-10, 10, -3.4, 20.2, -9.4, 7], blend: 1, core: VELVET[0], skin: 1.3,
    shapes: [
      TRUNK, neck(),
      // Lames down to the belt, each cut in a point, and a breastplate with the black sun sunk in it and its rays standing out.
      solid('lame', mail, 0.5, (x, y) => max(y - 6.6, -2.6 - y)),
      solid('breast', front, 1, (x, y, z) => max(y - 11.9 + max(0, 3 - abs(x)) * 0.55, 4.9 + abs(x) * 0.42 * (z > 0 ? 1 : 0.4) - y, abs(x) - 5.7)),
      { tag: 'ray', hard: true, d: (x, y, z) => max(front.d(x, y, z) - 1.42, rays(x, y - sy, sr, 5.8, 3.8, 12, 0.62), y - 12.4 + max(0, 3 - abs(x)) * 0.55, abs(x) - 5.6, -z) },
      { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(x, y - sy) - sr) - 0.42, abs(z - 5) - 0.75) },
      ell('sun', [0, sy, 4.6], [sr, sr, 1], { hard: true }),
      { tag: 'collar', hard: true, d: (x, y, z) => max(abs(stand.d(x, y, z)) - 0.44, y - top(abs(atan2(x, z))), 12 - y - max(0, z), (0.5 - abs(atan2(x, z))) * 4) },
      // The cape is pinned at either collarbone by a sun with a stone in it, and a chain goes from one to the other.
      pair({ tag: 'pin', hard: true, d: (x, y, z) => max(hypot(x - 4.7, y - 11.7) - 1.55 + 0.3 * abs(sin(atan2(x - 4.7, y - 11.7) * 4)), abs(z - 3.9) - 0.7) }),
      pair(path('chain', [[3.8, 10.8, 4.8], [2.6, 9.8, 5.4], [0, 11.4, 4]], 0.2, 0.2, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'skin': return skinC(SKIN, q, -0.1);
        case 'lame': { const v = mail.lame(x, y, z); return v < 0.3 ? old(q, 0.04) : v > 0.84 ? GLASS[0] : glass(q, 0.06); }
        case 'breast': return edged(q, glass, old, 0.6);
        case 'ray': return silver(q, 0.16 - 0.1 * clamp01((hypot(x, y - sy) - sr) / 4));
        case 'rim': return hypot(x, y - sy) < sr - 0.06 ? LIGHT[3] : silver(q, 0.24);
        case 'sun': return VOID;
        case 'collar': {
          const v = top(abs(atan2(x, z))) - y;
          if (v < 0.75 || abs(atan2(x, z)) < 0.66) return old(q, 0.16);
          return stand.d(x, y, z) < 0 ? fire(q, 0.1 + 0.04 * v) : velvet(q, 0.14);
        }
        case 'pin': { const r = hypot(x < 0 ? x + 4.7 : x - 4.7, y - 11.7); return r < 0.5 ? LIGHT[3] : r < 0.8 ? GLASS[0] : silver(q, 0.2); }
        case 'chain': return old(q, 0.2);
        default: return velvet(q);
      }
    },
  };
};

const hips = () => ({
  K, box: [-7.4, 7.4, -9.4, 3.6, -6.8, 7], blend: 1.1, core: GLASS[0], skin: 1.2,
  shapes: [
    loft('hose', 'y', [[-4.4, 0, 0, 4.7, 2.9, 3.4], [-2, 0, 0, 4.9, 3.2, 3.5], [0.4, 0, 0, 4.6, 3.3, 3.3], [3.4, 0, 0.1, 4.2, 3.2, 2.9]]),
    solid('belt', loft('belt', 'y', [[-1.4, 0, 0, 5.2, 4, 3.9], [1, 0, 0, 5.1, 4, 3.8], [3, 0, 0, 4.8, 3.9, 3.6]], { hard: true }), 0.1, (x, y, z) => abs(y - 1 + (z > 0 ? max(0, 3 - abs(x)) * 0.4 : 0)) - 1.15),
    // The buckle, and what hangs from it: a strip of the lining with the sun's crescents down it.
    { tag: 'buckle', hard: true, d: (x, y, z) => max(min(hypot(x, y - 0.3) - 1.5, rays(x, y - 0.3, 1.4, 2.8, 2.1, 12, 0.34)), abs(z - 4.6) - 0.75) },
    { tag: 'strip', hard: true, d: (x, y, z) => max(abs(x) - 1.35 - 0.06 * y, abs(z - 4.5 - 0.18 * sin(y * 0.9)) - 0.36, y, -8.6 + abs(x) * 1.2 - y) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    switch (q.tag) {
      case 'belt': { const u = (((atan2(x, q.z) * 4.2) % 1) + 1) % 1; return q.shape.edge(x, y, q.z) < 0.5 ? old(q, 0.1) : abs(u - 0.5) < 0.14 ? OLD[4] : glass(q, 0.06); }
      case 'buckle': { const r = hypot(x, y - 0.3); return r < 0.75 ? VOID : r < 1.1 ? LIGHT[3] : silver(q, 0.2); }
      case 'strip': return 1.35 + 0.06 * y - abs(x) < 0.5 || y + 8.6 - abs(x) * 1.2 < 0.6 ? old(q, 0.06) : fire(q, 0.02);
      default: return velvet(q, -0.1);
    }
  },
});

/** The coat below the belt, cut away before him and long behind; blades of glass hang over it at either hip. */
const skirts = () => {
  const bell = loft('coat', 'y', [[-25, 0, -2.4, 9, 5.8, 9], [-15, 0, -1.2, 7.8, 5.4, 7], [-7, 0, -0.4, 6.4, 4.9, 5.2], [-1.5, 0, 0, 5.5, 4.4, 4.2], [1, 0, 0, 5, 4.1, 3.9]]);
  const hung = worked(bell, (x, y, z) => 0.42 * sin(atan2(x, z) * 10) * clamp01(-y / 10));
  const over = worked(bell, (x, y, z) => 1.3 - 0.035 * y - 0.25 * abs(tasset(x, y, z)[1]));
  /** How far inside the edge of the cloth a point is, and how far above its hem, which is cut in tongues. */
  const cut = (x, y, z) => {
    const a = abs(atan2(x, z));
    const r = max(1, hypot(x, z));
    const tongue = abs(((a * 2.6 + 0.35) % 1) - 0.5) * 2;
    return [min(a - 0.42 - 0.62 * clamp01(-y / 19) ** 1.4, PI - 0.02 - a) * r, y + 13.2 + 7.4 * ramp01(0.7, 2.6, a) - 2.6 * tongue ** 1.5];
  };
  /** Three over each hip, the middle one longest: [which, how far across it, how far above its point]. */
  const tasset = (x, y, z) => {
    const a = (abs(atan2(x, z)) - 1.42) / 0.5;
    const i = max(-1, min(1, Math.round(a)));
    return [i, (a - i) * 2, y + (i ? 9.4 : 12) - ((a - i) * 2) ** 2 * 5.2];
  };
  return {
    K, box: [-10.4, 10.4, -23.4, 1, -11.8, 8], blend: 0.2, core: VELVET[1],
    shapes: [
      { tag: 'coat', hard: true, d: (x, y, z) => { const [w, v] = cut(x, y, z); return max(abs(hung.d(x, y, z)) - 0.45, y - 0.6, -w * 0.9, -v * 0.8); } },
      { tag: 'tasset', hard: true, d: (x, y, z) => { const [, u, v] = tasset(x, y, z); return max(abs(over.d(x, y, z)) - 0.36, y + 0.2, (abs(u) - 0.92) * 1.4, -v * 0.8); } },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'tasset') {
        const [, u, v] = tasset(x, y, z);
        if (over.d(x, y, z) < -0.1) return GLASS[0];
        if (v < 1.2) return old(q, 0.04);
        if (abs(u) > 0.72) return GLASS[0];
        return glass(q, u * (x > 0 ? 1 : -1) > 0 ? 0.2 : 0.02);
      }
      const [w, v] = cut(x, y, z);
      if (hung.d(x, y, z) < -0.12) return fire(q, 0.02 + 0.1 * sin(atan2(x, z) * 10 + PI));
      if (w < 0.8 || v < 0.9) return old(q, 0.06);
      return velvet(q, 0.12 * sin(atan2(x, z) * 10) + 0.08);
    },
  };
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** How far above the line of the hair a point of the head is: parted in the middle, back from a high brow. */
const line = (x, y, z) => (z > 0 ? y - 7.9 + abs(x) * 0.42 + max(0, 0.5 - abs(x)) - max(0, abs(x) - 2) * 1.3 : y - 1 - max(0, z + 1.4) * 2.6);
const head = () => ({
  K: FACE, box: [-5, 5, -4.4, 11, -6.8, 5.6], shell: 0.5, blend: 0.75, core: SKIN[0], skin: 1.6,
  shapes: [
    ...skullOf(),
    // His cheekbones are as sharp as the rest of him.
    pair(ell('skin', [1.95, 3.5, 1.9], [0.8, 0.5, 1.1], { rot: [0, 0.45, 0.42] })),
    // The hair goes back from his temples over the tops of his ears, and gathers behind.
    pair(path('hair', [[1.2, 8.6, 1.6], [2.75, 7.3, 0.6], [3.1, 5.8, -1.6], [2.5, 4, -3.6]], 0.7, 0.9, { hard: true })), ell('hair', [0, 5.2, -2.7], [3, 3.6, 2.6], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'hair') return d > 0 ? 0 : hairC(WHITE, q, atan2(x, y - 3) * 13 + z, 0.02);
    const up = line(x, y, z);
    if (up > 0 && (q.tag === 'skin' || q.tag === 'brow')) return d > 0.42 * min(1, up * 1.6) ? 0 : hairC(WHITE, q, x * 5, up < 0.4 ? -0.24 : 0);
    if (d > 0) return 0;
    if (y < 1.95 && z > 0.9 && z < 2.75 && abs(x) < 1.2) return 0x1c0a1c;
    if (z > 1.4 && (q.tag === 'skin' || q.tag === 'brow')) {
      const e = elfEye(x, y, GAZE, { at: [1.4, 4.3], high: 0.42, wide: 1.12, slant: 0.42, lid: 0x0c0614 });
      if (e) return e;
      // The dark runs down from the corners of his eyes, as if it were weeping out of him.
      if (y < 4 && y > 2.5 - abs(x) * 0.2 && z > 1.8 && abs(abs(x) - 1.7 + (4 - y) * 0.06) < 0.16) return 0x1a0c28;
    }
    return q.tag === 'brow' ? WHITE[1] : faceC(q, 0.1);
  },
});

/** The crown, about the middle of his head: a band of glass between two rims of silver, and spines that stand out from it as rays do. */
const SPINES = [[0.34, 8.4, 0.2], [0.82, 6.2, 0.28], [1.3, 7.2, 0.4], [1.85, 5, 0.42], [2.45, 4.2, 0.36]];
const crown = () => {
  const spine = ([a, long, out]) => {
    const [u, w] = [sin(a), cos(a)];
    const p = [u * 3.35, 8, w * 3.95 - 0.4];
    return { ...path('spine', [p, [p[0] + u * out * long * 0.35, 8 + long * 0.4, p[2] + w * out * long * 0.12 - 0.02 * long], [p[0] + u * out * long, 8 + long, p[2] + w * out * long * 0.2 - 0.09 * long]], 0.78, 0.16, { hard: true, flat: abs(w) > 0.5 ? 0.9 : 0.55 }), long };
  };
  return {
    K: 2.8, box: [-7.2, 7.2, 5.4, 17, -6.6, 5.6], blend: 0.15, core: SILVER[1],
    shapes: [
      { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.3, (z + 0.4) / 3.95) - 1) * 3.5 - 0.42, abs(y - 7.5 - max(0, z) * 0.08) - 0.95 - (z > 0 ? max(0, 1.6 - abs(x)) * 0.5 : 0)) },
      ...SPINES.map((s) => pair(spine(s))), spine([PI, 3.6, 0.3]),
      { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(x, y - 8.6) - 1.35) - 0.36, abs(z - 3.95) - 0.6) },
      ell('sun', [0, 8.6, 3.8], [1.35, 1.35, 0.8], { hard: true }),
      // A point of silver comes down between his brows.
      horn('drop', [0, 7, 4.1], [0, -1, -0.02], 2, 0.42),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'sun') return VOID;
      if (q.tag === 'rim') return hypot(x, y - 8.6) < 1.3 ? LIGHT[3] : silver(q, 0.26);
      if (q.tag === 'drop') return silver(q, 0.2);
      if (q.tag === 'band') { const v = y - 7.5 - max(0, z) * 0.08; return abs(v) > 0.55 ? silver(q, 0.12) : (((atan2(x, z) * 5 + 40) % 1) - 0.5) ** 2 < 0.02 ? LIGHT[2] : glass(q, 0.04); }
      const t = (y - 8) / q.shape.long;
      return t > 0.42 ? silver(q, 0.18) : t > 0.34 ? LIGHT[2] : glass(q, 0.2);
    },
  };
};

/** His hair, loose down his back, in three lengths that follow each other. */
export const LOCK = 7.8;
const mane = (i) => () => {
  const wide = [2.5, 3.7, 4, 2.4];
  const strand = (k) => {
    const u = (k - 3) / 3;
    const x = (t) => u * wide[i] * (1 - t) + u * wide[i + 1] * t;
    const z = (t) => -(1 - u * u) * 0.9 + 0.45 * sin((i + t) * 3.1 + k * 1.7);
    const end = i === 2 ? LOCK * (0.62 + 0.4 * (1 - abs(u)) + 0.1 * ((k * 3) % 4)) : LOCK + 0.5;
    const r = i === 2 ? 0.3 : 0.86;
    return path('hair', [[x(0), 0.6, z(0)], [x(0.33) + 0.2 * sin(k * 2 + i), -end * 0.33, z(0.33)], [x(0.66) - 0.2 * sin(k * 2 + i), -end * 0.66, z(0.66)], [x(1), -end, z(1)]], i ? 0.86 : 0.8, r, { hard: true });
  };
  return {
    K: 2.1, box: [-5.4, 5.4, -LOCK - 2.4, 1.6, -2.6, 1.8], blend: 0.2, core: WHITE[1],
    shapes: [0, 1, 2, 3, 4, 5, 6].map(strand),
    paint: (q) => (q.d > 0 ? 0 : hairC(WHITE, q, q.x * 4.4 + sin(q.y * 0.5) * 1.4, -0.02 - (i === 2 ? 0.14 * clamp01(-q.y / LOCK) : 0))),
  };
};
/** The two locks that fall before his ears, bound at the end in silver. */
const forelock = () => ({
  K: 2.4, box: [-1.4, 1.4, -13, 0.8, -1.4, 1.8], blend: 0.2, core: WHITE[1],
  shapes: [path('hair', [[0, 0.4, 0], [0.5, -2.4, 0.5], [0.15, -5.4, 0.9], [0.45, -8.6, 0.9], [0.15, -12.4, 1.3]], 0.52, 0.2, { hard: true }), path('hair', [[-0.1, 0.3, -0.4], [0, -2.6, 0.2], [0.5, -5.6, 0.6], [0.05, -9, 1.2]], 0.4, 0.16, { hard: true }), path('ring', [[0.38, -8, 0.88], [0.4, -9, 0.94]], 0.66, 0.6, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? silver(q, 0.16) : hairC(WHITE, q, q.x * 7 + q.z * 5 + q.y * 0.4, -0.06)),
});

/* ------------------------------------------------------------ shoulders, arms and legs ------------------------------------------------------------ */

const CAP = [6.7, 12.4, -0.3];
/** The blades that stand out from his shoulder: [root, point, which way they are broad, how broad]. */
const BLADES = [[[0.2, 2, -0.8], [5.8, 12, -4.2], [0.87, -0.49, 0], 1.75], [[1.9, 1.5, -0.9], [10, 7.4, -4.2], [0.59, -0.81, 0], 1.6], [[3, 0, -0.9], [10.4, 1.8, -3.6], [0.24, -0.97, 0], 1.3]];
const LAMES = [[-0.5, 3.9, 3.5], [-2.7, 3.6, 3.2], [-4.8, 3.2, 2.9]];
const pauldron = () => {
  const low = (y0, z) => y0 + z * z * 0.09;
  return {
    K: 2.1, box: [-3.6, 11, -7, 12.2, -6, 5.6], blend: 0.3, core: GLASS[0], skin: 1.3,
    shapes: [
      ...LAMES.map(([y0, r, h], i) => {
        const s = ell('plate', [0.8, i ? y0 + 0.9 : 0.2, 0], [r, h + (i ? 0.6 : 0), r + 0.4]);
        return { ...solid('plate', i ? s : keeled(s, 0.5, 1.2, true), 0.35, (x, y, z) => max(low(y0, z) - y, i ? y - y0 - 2.6 - z * z * 0.09 : -9, (-1.5 - x) * 0.9)), y0 };
      }),
      ...BLADES.map(([a, b, side, w]) => leaf('blade', a, b, side, w, 0.4, { bend: -0.9, fat: 0.3 })),
      { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(x - 1.6, y - 1.7) - 1.3) - 0.36, abs(z - 3.3) - 0.6) }, ell('sun', [1.6, 1.7, 3.1], [1.25, 1.25, 0.7], { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'sun') return VOID;
      if (q.tag === 'rim') return hypot(x - 1.6, y - 1.7) < 1.24 ? LIGHT[2] : silver(q, 0.2);
      if (q.tag === 'blade') {
        const [t, v] = q.shape.at(x, y, z);
        if (t > 0.8) return silver(q, 0.14);
        return abs(v) > 0.66 ? old(q, 0.14) : glass(q, v > 0 ? 0.24 : 0.04);
      }
      if (q.shape.deep(x, y, z) > 0.8) return GLASS[0];
      return y - low(q.shape.y0, z) < 0.75 ? old(q, 0.12) : glass(q, y - low(q.shape.y0, z) < 1.3 ? -0.16 : 0.06);
    },
  };
};

/** The cape, from both shoulders to his heels, its hem in tongues of flame; the sun with all its rays across the back of it. */
const CAPE_AT = [0, 12.3, -4.2];
const cape = () => {
  const LOW = -35;
  const half = (y) => 6.6 + 4.8 * ramp01(0, LOW, y);
  const fold = (x, y) => cos(x * 1.05 + 0.8 * vnoise(y * 0.07, 0, 0, 5)) * (0.22 + 0.78 * ramp01(-4, -24, y));
  const mid = (x, y) => -0.9 - 4 * ramp01(-1, LOW, y) + max(0, abs(x) - 4.2) ** 2 * 0.085 + 0.62 * fold(x, y);
  const hem = (x) => LOW + 5.4 * abs((((x / 4.4) % 1) + 1.5) % 1 - 0.5) ** 0.8 + max(0, abs(x) - 5) * 0.5;
  return {
    K: 1.9, box: [-11.8, 11.8, LOW - 0.4, 1.4, -7, 6], blend: 0.2, core: VELVET[1],
    shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - mid(x, y)) - 0.54, (abs(x) - half(y)) * 0.8, y - 1, hem(x) - y) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (z > mid(x, y) + 0.18) return fire(q, 0.04 - 0.12 * fold(x, y));
      const v = y - hem(x);
      if (min(half(y) - abs(x), v) < 0.9) return old(q, 0.1);
      if (v > 1.7 && v < 2.4) return LIGHT[1];
      // The sun is on it below where his hair ends.
      const [u, w] = [x, y + 21.5];
      const r = hypot(u, w);
      if (r < 2.7) return VOID;
      if (r < 3.2) return LIGHT[3];
      if (r < 3.8) return SILVER[4];
      if (rays(u, w, 4.4, 10, 6.8, 16, 0.85) < 0) return SILVER[r > 6.4 ? 2 : 3];
      return velvet(q, 0.08 - 0.16 * fold(x, y));
    },
  };
};

const arm = (side) => () => ({
  K, box: [-3.7, 3.7, -10.2, 3, -3.7, 3.7], shell: 0.5, blend: 1.2, core: VELVET[1],
  shapes: upperArm('sleeve', side, 0.9).map((s) => rucked(s, -7.6, 3, 0.26)),
  paint(q) {
    if (abs(q.y + 6.9) < 0.3) return q.d > 0.4 ? 0 : silver(q, 0.06);
    return q.d > 0 ? 0 : velvet(q, 0.14);
  },
});
/** Glass from the wrist to a long point past the elbow, with a stone alight at the wrist. */
const fore = (side) => () => ({
  K: 2.1, box: [-4, 4, -9, 6, -5.6, 3.8], blend: 0.8, core: GLASS[0],
  shapes: [
    ...foreArm('sleeve', 0.9),
    solid('plate', keeled(loft('plate', 'y', [[-7.8, 0, 0, 1.6, 1.7, 1.65], [-5, 0, 0.05, 1.85, 1.95, 1.9], [-2, 0, 0.1, 2.35, 2.35, 2.35], [1.8, 0, 0, 2.6, 2.5, 2.8]]), 0.22, 1.2, true), 0.32, (x, y, z) => max(-7.6 - y, y + 0.6 - max(0, x * side) * 0.7 + max(0, z) * 0.6)),
    path('fin', [[side * 0.6, -1.8, -2.1], [side * 0.8, 1.4, -3], [side * 0.9, 5.2, -4.6]], 1.1, 0.14, { hard: true, flat: 0.4 }),
    ell('stone', [side * 1.9, -6.3, 0.2], [0.7, 1, 0.8], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'stone') return LIGHT[3];
    if (q.tag === 'sleeve') return velvet(q, 0.06);
    if (q.tag === 'fin') return silver(q, 0.16);
    return hypot(q.y + 6.3, q.z - 0.2) < 1.5 && q.x * side > 0.8 ? silver(q, 0.1) : edged(q, glass, old, 0.6);
  },
});
const handR = () => ({
  K: FINE, box: [-3.2, 3.2, -2.4, 4, -3.2, 3.2], blend: 0.5, core: GLASS[1], shapes: gauntlet(1, 1),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? (q.y > 3 ? silver(q, 0.08) : glass(q, 0.06)) : q.tag === 'finger' ? (q.ny > 0.7 ? silver(q, -0.06) : glass(q, 0.16)) : glass(q, 0.1)),
});
/** The other is bare: long white fingers, black at the nails, a chain from a ring on each to the wrist. */
const handL = () => ({
  K: FINE, box: [-2.6, 2.6, -5.4, 2.8, -2.4, 3], blend: 0.5, core: SKIN[1],
  shapes: [...palm(-1, 0.94), ...[-1.02, -0.34, 0.34, 1].map((z, i) => path('nail', [[0.55, -3.1 + abs(i - 1.6) * 0.26, z], [1.05, -4.5 + abs(i - 1.6) * 0.34, z * 1.04]], 0.36, 0.1, { hard: true })), gem([-0.75, -0.6, 0], [0.2, 0.8, 0.9])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'nail' ? GLASS[2] : q.tag === 'jewel' ? (hypot(q.y + 0.6, q.z) < 0.42 ? LIGHT[3] : silver(q, 0.14)) : q.y > 1.2 ? silver(q, 0.06) : q.tag === 'finger' && abs(q.y + 2.1) < 0.2 ? silver(q, 0.2) : skinC(SKIN, q, 0.34)),
});
const gem = (c, h) => ({ tag: 'jewel', hard: true, d: (x, y, z) => max(abs(x - c[0]) - h[0], abs(y - c[1]) / h[1] + abs(z - c[2]) / h[2] - 1) });

const leg = (side) => () => {
  const [hose] = thigh('hose', side, 0.88).map(tall);
  return {
    K, box: [-4, 4, -14.2, 2.8, -4, 4.4], shell: 0.45, blend: 1.1, core: GLASS[0],
    shapes: [rucked(hose, -11, 3, 0.2), plate('plate', keeled(tall(thigh('plate', side, 0.9)[0]), 0.4, 1.3), 0.34, 0.34, (x, y, z) => max(-10.6 - y + abs(x) * 0.7, y + 3.4 - abs(x) * 0.5, 0.3 - z))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' ? edged(q, glass, old, 0.6) : velvet(q, -0.06)),
  };
};
/** Greaves with a keel down the shin, drawn up over the knee to a point, a stone in the knee. */
const calf = () => () => ({
  K, box: [-3.6, 3.6, -12.8, 6.6, -4, 4.8], blend: 0.8, core: GLASS[0], skin: 1.3,
  shapes: [
    ...shin('boot', 0.95).map(tall),
    solid('plate', keeled(tall(loft('plate', 'y', [[-10.6, 0, 0, 1.5, 1.7, 1.65], [-7, 0, 0, 1.65, 1.85, 1.9], [-3.6, 0, -0.1, 2.05, 2.1, 2.35], [0, 0, 0, 2.05, 2.3, 2.1], [5, 0, 0.6, 2, 2.6, 2]])), 0.65, 1.3), 0.3, (x, y, z) => (z > 0 ? max(-11.2 - y, y - 5 + abs(x) * 2.4) : max(-11.2 - y, y + 1.2 - abs(x) * 0.4))),
    ell('stone', [0, 1.1, 3.1], [0.7, 1.15, 0.6], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'stone') return LIGHT[2];
    if (q.tag === 'plate') {
      if (q.z > 1 && hypot(q.x, (q.y - 1.1) * 0.7) < 1.25) return silver(q, 0.16);
      // Lames down the shin, each cut in a point, under a keel that catches the light.
      const v = (((q.y - abs(q.x) * 0.8) / 2.7) % 1 + 9) % 1;
      if (q.z > 0 && q.y < -1.6 && v < 0.24) return old(q, 0.06);
      return edged(q, (o, m) => glass(o, m + 0.12 + (q.z > 0 && abs(q.x) < 0.5 ? 0.26 : 0)), old, 0.6);
    }
    return velvet(q, -0.06);
  },
});
const foot = (side) => () => ({
  K, box: [-2.9, 2.9, -3, 2.7, -3.4, 7.8], blend: 0.7, core: GLASS[0], shapes: elfBoot(side, { toe: 6.8, wide: 0.96 }), skin: 1.4,
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sole') return GLASS[0];
    const row = (((q.z + 0.4) / 1.4) % 1 + 1) % 1;
    return q.z > 5.4 ? old(q, 0.24) : row < 0.3 && q.z > 0.4 ? old(q, 0.02) : glass(q, row > 0.84 ? -0.16 : 0.12);
  },
});

/* ------------------------------------------------------------ the sabre and the sun ------------------------------------------------------------ */

const LONG = 34;
export const EDGE = [4, LONG];
/** A sabre of night-glass whose edge burns, its guard a crescent with its horns up either side of the blade. */
const blade = () => {
  const s = sabre({ long: LONG, back: 5.4, wide: 1.4, grip: 6.6, disc: 1.5 });
  const moon = { tag: 'moon', hard: true, d: (x, y, z) => max(hypot(y - 4.4, z) - 4.6, 4.1 - hypot(y - 5.9, z), abs(x) - 0.46) };
  const [x0, x1, y0, y1, z0, z1] = s.box;
  return {
    ...s, K: 2.7, box: [x0, x1, y0, y1, min(z0, -4.9), max(z1, 4.9)], shapes: [...s.shapes, moon],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'moon') return silver(q, 0.18);
      if (q.tag !== 'steel') return s.paint(q);
      // The fire runs along the edge of it, and licks back into the glass.
      const u = q.shape.across(q.y, q.z);
      const lick = 0.3 - 0.26 * abs(sin(q.y * 0.55 + 0.6 * sin(q.y * 0.21)));
      if (u > 0.52) return LIGHT[3];
      if (u > lick) return LIGHT[1];
      return u < -0.62 ? old(q, 0.2) : glass(q, u < -0.2 ? 0.22 : 0);
    },
  };
};

/** The black sun over his hand: nothing at all, as round as a ball, with a thread of light round it and its fire standing out. */
export const SUN = 1.9;
const orb = () => ({
  K: 3, box: [-SUN, SUN, -SUN, SUN, -SUN, SUN].map((v) => v * 1.06), blend: 0.1, core: VOID,
  shapes: [ell('sun', [0, 0, 0], SUN)], paint: (q) => (q.d > 0 ? 0 : VOID),
});
const corona = () => ({
  K: 3, box: [-4.9, 4.9, -4.9, 4.9, -0.5, 0.5], blend: 0.1, core: LIGHT[2],
  shapes: [
    { tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - SUN - 0.42) - 0.34, abs(z) - 0.36) },
    { tag: 'flame', hard: true, d: (x, y, z) => { const a = atan2(x, y); const r = hypot(x, y); return max(rays(x * cos(r * 0.16) + y * sin(r * 0.16), y * cos(r * 0.16) - x * sin(r * 0.16), SUN + 0.5, 4.7, 3.5, 14, 0.5 + 0.1 * sin(a * 3)), abs(z) - 0.26); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? LIGHT[4] : LIGHT[hypot(q.x, q.y) > 3.5 ? 1 : 2]),
});
/** A thin ring that goes round it the other way. */
const orbit = () => ({
  K: 3, box: [-4.4, 4.4, -0.5, 0.5, -4.4, 4.4], blend: 0.1, core: SILVER[2],
  shapes: [{ tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3.7 - 0.3 * cos(atan2(x, z))) - 0.32 * abs(cos(atan2(x, z) / 2)) - 0.08, abs(y) - 0.26) }],
  paint: (q) => (q.d > 0 ? 0 : silver(q, 0.2)),
});

/** Where the pieces that are the Prince's own hang; `palm`: over the open left hand, from its joint. */
export const PRINCE_AT = { jaw: JAW, ear: [EAR[0] + 0.1, EAR[1], EAR[2]], mane: [0, 4.8, -4.3], forelock: [3.05, 6.3, 0.9], cape: CAPE_AT, cap: CAP, palm: [4.3, -2.2, 0.3] };
export const PRINCE_PIECES = {
  chest, hips, skirts, cape, head, jaw, crown, mane0: mane(0), mane1: mane(1), mane2: mane(2), forelock, pauldron, sabre: blade, orb, corona, orbit, ear: ear(), arm, fore, thigh: leg, shin: calf, foot, handR, handL,
};

let form = null;
export function sunlessPrinceForm() {
  return (form ||= joinCourt(PRINCE_PIECES, ['chest', 'hips', 'skirts', 'cape', 'head', 'jaw', 'crown', 'mane0', 'mane1', 'mane2', 'sabre', 'orb', 'corona', 'orbit'], ['ear', 'forelock', 'pauldron'], bleach(PALER)));
}
