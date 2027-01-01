import { both, carveForm, clamp01, ell, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cloth, hide, lit, metal, skinC } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the crew of the Squibworks is made of, for the carving kit: goblins, copper, old leather, powder and paint; and the shapes that every
 * goblin of them has under whatever else is theirs: the broad low head, ears out sideways, the nose, the grin and the big bare feet.
 * (A goblin does not wear nails in his shoes in a powder mill.) Dark to light, and painted low: the light of the game does the rest.
 */
export const GOB = [0x181e0a, 0x313d14, 0x4e601e, 0x6b7f2a, 0x8a9e3c, 0xb0c262];
export const GOB_OLD = [0x161a10, 0x2c3420, 0x4a5632, 0x687648, 0x8a9864, 0xb0bc8c];
export const BLUSH = [0x2e1c10, 0x553620, 0x7c5232, 0x9a6c44, 0xb48a5e, 0xcaa880];
/** The end of a nose that has been left out in all weathers. */
export const NOSE = [0x32180e, 0x5c2e1c, 0x864630, 0xa46048, 0xbc7c60, 0xd09c80];
export const COPPER = [0x200c06, 0x4a2010, 0x7c3a1c, 0xa8562a, 0xcc7c48, 0xf0b080];
export const BRASS = [0x241604, 0x503408, 0x845a12, 0xb48424, 0xdcb04a, 0xffe09a];
export const IRON = [0x0c0c0f, 0x1c1c21, 0x313138, 0x4c4c56, 0x70707c, 0xa4a4b0];
export const LEATHER = [0x140c07, 0x2a1a0f, 0x442c1a, 0x624228, 0x84603c, 0xa88558];
export const SUEDE = [0x1a130c, 0x352818, 0x544128, 0x765e3c, 0x987e54, 0xbca478];
export const SCARLET = [0x1e0608, 0x3c0c0e, 0x601414, 0x86201c, 0xa83a30, 0xc86454];
export const CREAM = [0x3c3424, 0x5e543e, 0x857a5e, 0xaa9e80, 0xcec4a4, 0xeee6cc];
export const MOSS = [0x12160e, 0x232a1c, 0x38422e, 0x505c42, 0x6c785a, 0x8e9a7a];
export const PITCH = [0x0a0908, 0x171512, 0x28241f, 0x3c362f, 0x554d44, 0x746a5e];
export const TIMBER = [0x1a1009, 0x352214, 0x543822, 0x765232, 0x987048, 0xbc9468];
export const CORD = [0x2a2012, 0x4a3a22, 0x6e5936, 0x92794c, 0xb49c6a, 0xd6c294];
export const BLUE = [0x08141e, 0x10283a, 0x1a4258, 0x285f7a, 0x42829e, 0x72aec4];
export const EMBER = [0x8c1c04, 0xe0520c, 0xffa62a, 0xffe08a, 0xfff8dc];

const { abs, floor, hypot, max, min, sin, sqrt, atan2, PI } = Math;
export const gob = (q, more = 0) => skinC(GOB, q, more + (vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 811) > 0.76 ? -0.07 : 0));
export const elder = (q, more = 0) => skinC(GOB_OLD, q, more + (vnoise(q.x * 1.2, q.y * 1.2, q.z * 1.2, 813) > 0.74 ? -0.14 : 0));
export const copper = (q, more = 0) => metal(COPPER, q, more + (vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 815) > 0.7 ? -0.12 : 0));
export const brass = (q, more = 0) => metal(BRASS, q, more);
export const iron = (q, more = 0) => metal(IRON, q, more);
export const leather = (q, more = 0) => hide(LEATHER, q, more);
export const suede = (q, more = 0) => hide(SUEDE, q, more);
export const wool = (ramp, q, more = 0) => cloth(ramp, q, more, { base: 0.48, top: 0.22, fold: 0.4, mottle: 0.1 });
/** Planks and staves, the grain down them; `v` across. */
export const wood = (q, v = q.x, u = q.y, more = 0, ramp = TIMBER) => toneAt(ramp, lit(q, more + (vnoise(v * 2.2, u * 0.2, floor(v), 817) - 0.5) * 0.36, { base: 0.44, top: 0.2, front: 0.12, fold: 0.34, mottle: 0.1 }));
/** Twisted cord, `u` along it. */
export const cord = (q, u = q.y, more = 0, ramp = CORD) => { const v = u * 1.25 + atan2(q.nx, q.nz) / (PI * 2); return v - floor(v) < 0.3 ? ramp[1] : toneAt(ramp, lit(q, more, { base: 0.48, top: 0.26, fold: 0.36, mottle: 0.06 })); };
export const ember = (i) => EMBER[max(0, min(4, i))] | GLOW;
/** What has been too near the fire: `on` of it, 0 to 1, gone black; or `c`. */
export const singed = (q, c, on) => { const n = vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 819) * 0.7 + vnoise(q.x * 1.4, q.y * 1.4, q.z * 1.4, 821) * 0.3; return n > 1 - on ? PITCH[n > 1.12 - on ? 1 : 2] : c; };
/** A rivet, or a stud. */
export const nub = (tag, p, r) => ell(tag, p, [r, r, r], { hard: true });
/** A rope or a strap wound about a shape: a band of it, `w` either way of `f(x, y, z)` = 0 and `t` proud of it. */
export const girdle = (tag, s, f, w, t = 0.4) => ({ tag, hard: true, d: (x, y, z) => max(abs(s.d(x, y, z) - t * 0.4) - t, abs(f(x, y, z)) - w) });

/* ------------------------------ a goblin's head ------------------------------ */

/** Where things are on it: its eyes, where the jaw and the ears are jointed. */
export const HEAD = { eye: [2.3, 5.2, 4.1], jaw: [0, 1.9, -0.8], ear: [4.7, 5.1, -0.9] };
/** The line of his mouth: it goes up at the corners. */
export const smile = (x, up = 0.075) => 0.75 + up * x * x;
const MUZZLE = ell('skin', [0, 2.5, 1.5], [5, 3, 4]);
const teethAt = (x) => 1.5 + 3.75 * sqrt(max(0, 1 - (x / 5) ** 2));
const above = (s, up) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), z > -1.2 ? smile(x, up) + 0.1 - y : -9) });
const below = (s, up) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), y - smile(x, up) + 0.34, -1.6 - z) });
/** The head down to his mouth. `nose`: how long; `droop`: how far its end hangs; `cheek`: how round they are. */
export const gobSkull = ({ nose = 1, droop = 1, cheek = 1, brow = 1, up = 0.075, teeth = [-3.9, -2.95, -2, -1, 0.1, 1.1, 2.1, 3, 3.85] } = {}) => [
  above(ell('skin', [0, 5.5, -0.7], [5.1, 4.2, 4.9]), up), above(MUZZLE, up), path('skin', [[0, -2.4, -1.6], [0, 2.4, -1]], 2.3, 2.6),
  ...both((s) => above(ell('skin', [s * 3.15, 3.1, 2.9], [1.75 * cheek, 1.35 * cheek, 1.6]), up)),
  ...both((s) => path('skin', [[s * 0.5, 6.7, 4], [s * 2.4, 7.5, 3.5], [s * 4.3, 6.9, 1.9]], 0.72 * brow, 0.6 * brow)),
  path('nose', [[0, 5.5, 3.9], [0, 5, 5.4 + 0.5 * nose], [0.1, 4.3 - 0.2 * droop, 6.2 + 2 * nose], [0.15, 3.9 - 0.9 * droop, 6.5 + 2.9 * nose]], 0.8, 1.1),
  ...both((s) => ell('nose', [0.1 + s * 0.9, 3.9 - 0.5 * droop, 6.1 + 2 * nose], [0.7, 0.62, 0.95])),
  ...teeth.map((x, i) => slab('tooth', [x, smile(x, up) - 0.05, teethAt(x) - 0.25], [0.4, 0.62 + 0.14 * ((i * 5) % 3), 0.34], 0.16, { rot: [0, x * 0.16, ((i * 7) % 5 - 2) * 0.06] })),
];
/** And from it down: his chin, and the teeth in it; about HEAD.jaw. */
export const gobJaw = ({ chin = 1, up = 0.075, teeth = [-3.3, -2.3, -1.3, -0.3, 0.7, 1.7, 2.75] } = {}) => [
  below(ell('skin', [0, 1.3, 1.5], [4.7, 3, 3.75]), up), ell('skin', [0, -1.3 - 0.4 * chin, 3.3 + 0.5 * chin], [1.7, 1.25, 1.35]),
  ...teeth.map((x, i) => slab('tooth', [x, smile(x, up) - 0.3, teethAt(x) - 0.75], [0.38, 0.6 + 0.12 * ((i * 3) % 4), 0.32], 0.15, { rot: [0, x * 0.16, ((i * 3) % 5 - 2) * 0.07] })),
];
/** His skin there: red at the end of his nose, and dark in his mouth. */
export function gobFace(q, skin = gob, { red = 5.6, tooth = null } = {}) {
  const { x, y, z, tag } = q;
  if (tag === 'tooth') return tooth ?? (q.ny > 0.5 || vnoise(x * 1.1, 3, 1, 823) > 0.62 ? CREAM[3] : CREAM[4]);
  if (tag === 'nose') return z > red + 0.9 * sin(x * 3 + y * 2) ? toneAt(NOSE, lit(q, 0.02, { base: 0.5, top: 0.24, front: 0.1, fold: 0.4 })) : skin(q, 0.02);
  if (abs(y - smile(x)) < 0.52 && abs(q.ny) > 0.62 && z > -0.6) return hypot(x / 4.5, (z - 1.2) / 3.6) < 0.9 ? 0x2a0c0c : skin(q, -0.24);
  return skin(q);
}

/** An ear, out sideways from HEAD.ear: `side` 1 or -1, `long` how far; `hang`: how far the end of it has come down. */
export const EAR = 9.6;
export function gobEar(side, { long = EAR, hang = 1, skin = gob, torn = 0, ring = null, K = 2.3 } = {}) {
  const mid = (u) => 0.34 * u - 0.03 * hang * u * u;
  const half = (u) => { const t = clamp01((u + 1) / (long + 1)); return 2.75 * t ** 0.34 * (1 - t) ** 0.62 * 1.52; };
  const deep = (u) => -0.3 * u - 0.012 * u * u;
  const leaf = { tag: 'ear', hard: true, d(x, y, z) {
    const u = x * side;
    const h = half(u);
    const v = (y - mid(u)) / (h || 0.01);
    // It is cupped: its edges stand before the middle of it.
    const w = z - deep(u) - 0.75 * v * v * clamp01(h / 2);
    const nick = torn && v < 0 ? 1.1 - hypot(u - long * 0.52, (y - mid(u) + h) * 0.9) : -9;
    return max((abs(y - mid(u)) - h) * 0.72, abs(w) - 0.46 - 0.3 * clamp01(1 - u / 3), -1 - u, u - long, nick * torn);
  } };
  const at = (u, v) => [side * u, mid(u) + v * half(u), deep(u) + 0.75 * v * v];
  const xs = [side * -1.4, side * (long + 0.6)];
  return carveForm({
    K, box: [min(...xs), max(...xs), -3.8, long * 0.34 + 2.6, -0.42 * long - 1.2, 2.2], blend: 0.3, core: GOB[1],
    shapes: [leaf, ...(ring ? [{ ...ell(ring, at(long * 0.5, -1).map((v, i) => v - (i === 1 ? 0.7 : 0)), [1, 1, 0.3]), hard: true, d: (x, y, z) => { const c = at(long * 0.5, -0.96); return hypot(hypot(x - c[0], y - c[1] + 0.7) - 0.95, z - c[2]) - 0.3; } }] : [])],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'ear') return brass(q, 0.1);
      const u = q.x * side;
      const v = (q.y - mid(u)) / (half(u) || 1);
      if (q.nz > 0.35 && abs(v) < 0.66 && u > 0.4) return abs(v - 0.1 - 0.2 * sin(u)) < 0.05 ? skin(q, -0.1) : toneAt(BLUSH, lit(q, -0.1 - 0.14 * (1 - abs(v)), { base: 0.5, top: 0.16, fold: 0.3 }));
      return skin(q, abs(v) > 0.8 ? 0.08 : -0.03);
    },
  });
}

/** A goggle about `c`, looking the way `z` is: its rim, and the glass in it. */
export const goggle = (c, r, deep = 1) => [
  { tag: 'rim', hard: true, d: (x, y, z) => { const a = hypot(x - c[0], y - c[1]); return max(abs(a - r) - 0.42, abs(z - c[2]) - deep); } },
  { tag: 'glass', hard: true, d: (x, y, z) => max(hypot(x - c[0], y - c[1]) - r + 0.2, abs(z - c[2] - deep * 0.35) - 0.4) },
];
/** His eye in the glass, and far too large; `to`: which way he looks. */
export function glassEye(q, c, r, { iris = 0xffc22a, to = [0, 0] } = {}) {
  const [x, y] = [(q.x - c[0]) / r, (q.y - c[1]) / r];
  if (q.nz < 0.4) return BRASS[1];
  if (hypot(x + 0.42, y - 0.44) < 0.17) return 0xffffff | GLOW;
  const a = hypot(x - to[0], y - to[1]);
  return a < 0.2 ? 0x0c0806 : a < 0.44 ? iris | GLOW : hypot(x, y) > 0.84 ? 0x8a7a58 : 0xe6ddc0;
}

/** A bare foot, with three toes to it. */
export const gobFoot = (side, r = 1) => [
  path('skin', [[0, 1.4, 0], [0, -0.7, -0.2]], 1.35 * r, 1.5 * r),
  loft('skin', 'z', [[-2.3, 0, -1.5, 1, 1.1, 1.2], [-1, 0, -1.2, 1.5 * r, 1.5, 1.5], [1.4, side * 0.15, -1.4, 1.8 * r, 1.25, 1.35], [3.8, side * 0.3, -1.75, 2.35 * r, 0.85, 1], [5, side * 0.3, -1.95, 2.1 * r, 0.6, 0.8]]),
  ...[-1.75, 0.2, 2.1].map((x, i) => path('toe', [[side * x * r, -1.8, 4.2], [side * x * 1.18 * r, -1.75, 5.9 - 0.35 * abs(i - 0.6)]], 0.95, 0.9, { hard: true })),
  ...[-1.75, 0.2, 2.1].map((x, i) => ell('claw', [side * x * 1.2 * r, -1.35, 6.5 - 0.35 * abs(i - 0.6)], [0.5, 0.42, 0.6], { hard: true })),
];
export const footC = (q, skin = gob) => (q.tag === 'claw' ? PITCH[3] : q.y < -2.3 ? PITCH[2] : singed(q, skin(q, q.tag === 'toe' ? 0.03 : 0), q.y < -1 ? 0.28 : 0.1));

/* ------------------------------ what a blow of theirs looks like (the shape of those in src/entities/grand/looks.js) ------------------------------ */

export const BLAST_LOOK = { stuff: 'fire', hi: 0xfff2b0, hue: 0xff9a30, deep: 0xc03a10, chips: [0xffe08a, 0xff9a30, 0xfffbe8], dust: 0x8c8078, mark: 0x3a2a20 };
export const PINK_LOOK = { stuff: 'spark', hi: 0xffe6f0, hue: 0xff5a9a, deep: 0xa81e58, chips: [0xffb0d0, 0xff5a9a, 0xfffbe8], dust: 0xb0a0a4, mark: 0x3a2228 };
export const BLUE_LOOK = { stuff: 'spark', hi: 0xe6f8ff, hue: 0x4ac0ff, deep: 0x1a62b0, chips: [0xb0e6ff, 0x4ac0ff, 0xfffbe8], dust: 0xa0aab0, mark: 0x222c3a };
export const LIME_LOOK = { stuff: 'spark', hi: 0xf6ffd8, hue: 0xb0f04a, deep: 0x5c9a14, chips: [0xe0ffa0, 0xb0f04a, 0xfffbe8], dust: 0xa8aca0, mark: 0x2c3420 };
export const GOLD_LOOK = { stuff: 'spark', hi: 0xfffbe8, hue: 0xffd84a, deep: 0xc07a10, chips: [0xfff0a8, 0xffd84a, 0xfffbe8], dust: 0xb0a890, mark: 0x3a3020 };
/** One after another, as they come out of the box. */
export const COLOURS = [BLUE_LOOK, GOLD_LOOK, PINK_LOOK, LIME_LOOK];
