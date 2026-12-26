import { clamp01, vnoise } from './giantForm.js';
import { gold, LIGHT, WHITE } from './holyKnightForm.js';
import { cloth, lit } from './manForm.js';
import { GLOW } from './piratePaint.js';
import { KNIGHT_BONES } from './plateForm.js';

/**
 * What the knights who keep the Dawn Throne have in common (src/entities/throneguardForm.js and those who come after it),
 * over the Holy Knight's white and gold (src/entities/holyKnightForm.js): the sun of Dawnspire where he has his cross, plate cut
 * and lapped like the feathers of a wing, and cloth of a clearer blue than his.
 */
const { abs, atan2, floor, hypot, max, min, PI, round, sin } = Math;
export const K = 2;
export const FINE = 2.7;
/** Slighter in the shoulder than the knights of the keeps. */
export const DAWN_BONES = { ...KNIGHT_BONES, shoulder: [7.9, 12.2, -0.1] };

export const AZURE = [0x06163c, 0x0c2a6a, 0x15449c, 0x2262c4, 0x3f86e0, 0x74b0f2];
export const HAIR = [0x081c4a, 0x0f3480, 0x1a52b4, 0x2f78d8, 0x5ea2ec, 0x9ccbf8, 0xe4f3ff];
export const PALE = [0x5a6880, 0x7f8da3, 0xa6b2c4, 0xc9d2de, 0xe6ebf1, 0xf8fafc];
/** The light of the dawn itself, from its rim to its heart. */
export const SUN = [0xffa41c, 0xffc23c, 0xffdc6c, 0xfff0ac, 0xffffff].map((c) => c | GLOW);

/** Sunlight, `k` 0 at its heart and 1 at its rim. */
export const sunny = (k) => SUN[max(0, min(4, floor((1 - k) * 5)))];
/** The blue of Dawnspire's glass, lit from behind. */
export const glass = (k) => LIGHT[max(0, min(4, floor((1 - k) * 5)))];

/**
 * The sun of Dawnspire at (u, v) from its middle: a heart `core` across of light in a ring of gold, and `n` rays, long and
 * short by turns, out to `long`. Undefined off it, 0 where the heart is cut in.
 */
export function sunAt(q, u, v, { core = 1.1, ring = 0.7, long = 5, short = 0.66, n = 16, wide = 0.5, heart = glass, deep = 0.25, more = 0.04 } = {}) {
  const r = hypot(u, v);
  if (r < core) return q.d > -deep ? 0 : heart(clamp01(r / core));
  if (r < core + ring) return gold(q, more + (r > core + ring - 0.24 ? -0.24 : 0.08));
  const at = ((atan2(u, v) / (2 * PI)) * n + n) % n;
  const k = round(at);
  const to = k % 2 ? core + ring + (long - core - ring) * short : long;
  const root = core + ring + 0.2;
  if (r > to || r < root) return undefined;
  const w = wide * (1 - (r - root) / (to - root)) + 0.16;
  const off = abs(at - k) * ((2 * PI) / n) * r;
  return off < w ? gold(q, more + 0.02) : undefined;
}

/**
 * A row of plates cut like feathers and lapped side by side round the shape `s`, `at` outside it: from `top` down to `low`,
 * each `step` round (in radians) and its point `deep` below the notch beside it. `low` may go by the way round: low(a), a 0
 * outside (+x) and positive in front. `keep` cuts the row off (below 0 it stays). `feather` is where on its feather a point is:
 * [how far across, 0 its quill and 1 its seam, how far up from its edge].
 */
export function feathers(tag, s, at, { top, low, step, deep, th = 0.44, turn = 0, bulge = 0.35, lip = 0, keep = null, c = [0, 0] }) {
  const lowest = typeof low === 'function' ? low : () => low;
  const across = (x, z) => { const u = atan2(z - c[1], x - c[0]) / step + turn; return abs(u - round(u)) * 2; };
  const middle = (x, z) => (round(atan2(z - c[1], x - c[0]) / step + turn) - turn) * step;
  const above = (x, y, z) => {
    const v = across(x, z);
    const slope = (deep * 2.2 * v ** 1.2 * 2) / (step * max(2, hypot(x - c[0], z - c[1])));
    return (y - lowest(middle(x, z)) - deep * v ** 2.2) / Math.sqrt(1 + slope * slope);
  };
  return {
    tag, hard: true,
    feather: (x, y, z) => [across(x, z), above(x, y, z)],
    d(x, y, z) {
      const v = across(x, z);
      const up = above(x, y, z);
      const out = at + bulge * (1 - v * v) + lip * clamp01(1 - up / 3);
      return max(abs(s.d(x, y, z) - out) - th, y - top, -up, keep ? keep(x, y, z) : -9);
    },
  };
}
/** The paint of a feather: white, brightest toward its point, a line of gold round that, and dark where it meets the next. */
export function plume(q, more = 0, rim = 0.6) {
  const [v, up] = q.shape.feather(q.x, q.y, q.z);
  if (up < rim) return gold(q, more + 0.1);
  if (v > 0.87) return smooth(q, more - 0.42);
  return smooth(q, more + (v < 0.14 ? -0.2 : 0.16 - 0.05 * min(5, up)));
}
/** The order's white where it is cut small: clean, without the scuffs of a big plate. */
const smooth = (q, more) => WHITE[max(0, min(WHITE.length - 1, floor((0.74 + more + q.ny * 0.18 + q.nz * 0.05 + abs(q.nx) * 0.04 - q.crease * 0.2) * WHITE.length)))];
/** Its gold on what is seen from the side, which `gold` would leave dark. */
export const gilt = (q, more = 0) => gold(q, more + 0.2 * abs(q.nx) + 0.06);

/** One long feather from `a` to `b`, `w` wide and `th` thick either way, its breadth along `side`, round at its end. `at`: [how far along, how far across]. */
export function vane(tag, a, b, side, w, th, { bend = 0 } = {}) {
  const u = b.map((v, i) => v - a[i]);
  const L = hypot(...u);
  const dir = u.map((v) => v / L);
  const dot = side[0] * dir[0] + side[1] * dir[1] + side[2] * dir[2];
  const flat = side.map((v, i) => v - dir[i] * dot);
  const l = hypot(...flat);
  const s = flat.map((v) => v / l);
  const n = [dir[1] * s[2] - dir[2] * s[1], dir[2] * s[0] - dir[0] * s[2], dir[0] * s[1] - dir[1] * s[0]];
  const broad = (t) => w * (t < 0.7 ? 0.62 + 0.38 * (t / 0.7) : Math.sqrt(max(0, 1 - ((t - 0.7) / 0.3) ** 2)));
  const at = (x, y, z) => {
    const p = [x - a[0], y - a[1], z - a[2]];
    const t = (p[0] * dir[0] + p[1] * dir[1] + p[2] * dir[2]) / L;
    const v = p[0] * s[0] + p[1] * s[1] + p[2] * s[2] - bend * t * t;
    return [t, v, p[0] * n[0] + p[1] * n[1] + p[2] * n[2], broad(clamp01(t)) - abs(v)];
  };
  return { tag, hard: true, at, d: (x, y, z) => { const [t, , o, in_] = at(x, y, z); return max(-in_ * 0.85, abs(o) - th, (t - 1) * L, -t * L); } };
}
/** The paint of one: white with a gilt edge and a line down its quill. */
export const vaned = (q, x = q.x) => { const [t, v, , rim] = q.shape.at(x, q.y, q.z); return rim < 0.6 || t > 0.93 ? gilt(q) : abs(v) < 0.24 ? smooth(q, -0.24) : smooth(q, 0.02 + 0.12 * t); };

/** Cloth of the order's blue, `fold` how far out it swells there; `rim` how near its hem or its edge it is. */
export const azure = (q, fold = 0, rim = 9, w = 0.72) => (rim < w ? gold(q, -0.1) : rim < w + 0.4 ? cloth(AZURE, q, fold * 0.14 - 0.2) : cloth(AZURE, q, fold * 0.16 + 0.08));
/** Its pale lining. */
export const lining = (q, fold = 0) => cloth(PALE, q, fold * -0.14 - 0.08);

/** Horsehair dyed blue, `u` across the strands and `k` 0 at its root to 1 at its tip, where it is bleached white. */
export const hair = (q, u, k, more = 0) => {
  const l = lit(q, more + 0.15 * sin(u) + 0.1 * sin(u * 2.3 + 1) + 0.34 * clamp01((k - 0.45) / 0.55) + (vnoise(u * 0.4, k * 3, 0, 12) - 0.5) * 0.16, { base: 0.42, top: 0.2, fold: 0.3, mottle: 0.06 });
  return HAIR[max(0, min(HAIR.length - 1, floor(l * HAIR.length)))];
};
