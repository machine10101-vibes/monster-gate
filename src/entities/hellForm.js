import { clamp01, ell, path, vnoise } from './giantForm.js';
import { COPPER, FIRE, iron } from './demonKnightForm.js';
import { cloth, lit } from './manForm.js';
import { edged, KNIGHT_BONES, steel } from './plateForm.js';

/**
 * What the knights who keep the Shadow Throne have in common (src/entities/hellguardForm.js and those who come after it), over
 * the Demon Knight's black iron (src/entities/demonKnightForm.js): rims of red lacquer where he has copper, bone, horn, and cloth
 * the colour of blood, burnt along its hems.
 */
const { abs, atan2, floor, hypot, max, min, sin } = Math;
export const K = 2.05;
export const FINE = 2.7;
/** Broader than the knights of the keeps, the head carried low and well forward. */
export const HELL_BONES = { ...KNIGHT_BONES, shoulder: [9.1, 12.2, -0.1], neck: [0, 15.6, 1.9] };

export const BLOOD = [0x140305, 0x2a0508, 0x46080b, 0x640c0e, 0x861411, 0xb02a1c];
export const CLOTH = [0x1c0305, 0x380608, 0x5a090c, 0x7e0f10, 0xa31a16];
export const BONE = [0x3d3325, 0x6a5b42, 0x98865f, 0xc2ae84, 0xe2d3ac, 0xf7edcf];
const HORN = [0x0b0a0c, 0x18151a, 0x29242a, 0x403840, 0x62564e, 0x94816a, 0xcdb890, 0xf3e6c2];
const MANE = [0x0b0405, 0x190708, 0x2c0c0b, 0x451411, 0x632119];
export const CHAR = [0x070405, 0x100809, 0x1c0d0c];

export const blood = (q, more = 0) => steel(BLOOD, q, more + 0.12);
export const rimmed = (q, w = 0.6) => edged(q, iron, blood, w);
export const bone = (q, more = 0) => BONE[max(0, min(5, floor(lit(q, more, { base: 0.62, top: 0.2, front: 0.12, fold: 0.6, mottle: 0.16, size: 1.4, seed: 5 }) * 6)))];
/** A horn, `t` 0 at its root to 1 at its tip: black and ringed, and worn pale to the point. */
export const horny = (q, t, rings = 13) => {
  const l = lit(q, 0, { base: 0.18, top: 0.12, front: 0.08, fold: 0.1, mottle: 0.05 }) + 0.62 * clamp01((t - 0.34) / 0.6) ** 1.3 - (t < 0.72 && (t * rings) % 1 < 0.3 ? 0.12 : 0);
  return HORN[max(0, min(7, floor(l * 8)))];
};
/** Coarse hair, `u` across the strands. */
export const shaggy = (q, u, more = 0) => MANE[max(0, min(4, floor((lit(q, more, { base: 0.42, top: 0.3, front: 0.1, mottle: 0.06 }) + 0.2 * sin(u * 3.1)) * 5)))];

/** A bed of fire seen through a hole, `low` 0 at the foot of it and 1 at its top. */
export const furnace = (u, v, low) => FIRE[max(0, min(5, floor(5.4 - 3.4 * low + 3 * (vnoise(u * 0.9, v * 0.6, 0, 27) - 0.5))))];

/** Another's piece in their colours: red where his is copper. */
const DYED = new Map(COPPER.map((c, i) => [c, BLOOD[i]]));
export const dyed = (make) => { const p = make(); return { ...p, paint: (q) => { const c = p.paint(q); return DYED.get(c) ?? c; } }; };

/** Blood-red cloth, `fold` how far it stands out there, `up` how far it is above its burnt hem. */
export const bloody = (q, fold, up) => {
  if (up < 0.5) return FIRE[vnoise(q.x * 1.3, q.y * 1.3, 0, 9) > 0.58 ? 2 : 1];
  if (up < 2.2) return CHAR[floor(vnoise(q.x, q.y, 0, 4) * 3)];
  return cloth(CLOTH, q, fold * 0.16 + 0.08 - 0.26 * (1 - clamp01((up - 2.2) / 3.4)));
};
export const torn = (x, s, deep = 1) => deep * (2 * vnoise(x * 0.75 + s, 3, 0, 8) + 2.8 * max(0, sin(x * 1.5 + s)) ** 3);

/** The mark of the Shadow Throne at (u, v), some 13 across: a skull with a bull's horns. Below zero in it, by how far. */
export function brand(u, v) {
  const a = abs(u);
  const head = min((hypot(a / 3.7, (v - 1.4) / 3.5) - 1) * 3.4, max(a - 2.1 - 0.12 * v, -4.6 - v, v));
  const eyes = min((hypot((a - 1.65) / 1.15, (v - 1 + (a - 1.65) * 0.35) / 1.05) - 1) * 1.05, max(a - 0.62 - (v + 1.6) * -0.35, -2.2 - v, v + 0.7), max(abs((a + 0.45) % 0.95 - 0.5) - 0.17, v + 2.8));
  // Each horn is a crescent out of the side of the brow, up and in.
  const h = atan2(v - 6.2, a - 2.9);
  const r = hypot(v - 6.2, a - 2.9);
  const t = clamp01((h + 1.7) / 2.9);
  const horns = h < -1.7 || h > 1.35 ? 9 : abs(r - 4.1) - 1.05 * (1 - t) ** 0.7;
  return min(max(head, -eyes), horns);
}

/**
 * Standing fire, its foot at the origin, `h` tall and `r` broad: yellow where it is fed, red where a tongue of it parts. Each `seed` is
 * the same fire a moment later: show them by turns and it burns (`flicker`).
 */
export const flame = (h, r, seed) => () => {
  const tau = Math.PI * 2;
  const lean = (k) => [0.22 * h * k * k * sin(seed * 2.1 + k * 4), 0.16 * h * k * k * sin(seed * 3.3 + 1 + k * 3.4)];
  const tongues = [0, 1, 2].map((i) => {
    const a = ((i + seed * 0.37) / 3) * tau;
    const [x, z] = [sin(a) * r * 0.62, Math.cos(a) * r * 0.62];
    const up = h * (0.42 + 0.3 * vnoise(seed * 3.1, i * 2.7, 0, 31));
    return path('tongue', [[x * 0.6, h * 0.08, z * 0.6], [x * 1.25, up * 0.55, z * 1.25], [x * 1.1 + 0.2 * r * sin(seed + i * 2), up, z * 1.1]], r * 0.46, r * 0.14, { hard: true });
  });
  return {
    K: FINE, box: [-r * 1.9 - 0.2 * h, r * 1.9 + 0.2 * h, -r, h + 0.6, -r * 1.9 - 0.2 * h, r * 1.9 + 0.2 * h], blend: 0.1, core: FIRE[4],
    shapes: [
      { tag: 'fire', hard: true, d: (x, y, z) => { const k = clamp01(y / h); const [u, v] = lean(k); return max(hypot(x - u, z - v) - r * (1 - k) ** 0.75 * (0.86 + 0.34 * (vnoise(x * 0.5, y * 0.34 - seed * 1.7, z * 0.5, 32) - 0.5)), -y - r * 0.6, y - h); } },
      ell('fire', [0, 0.1, 0], [r * 0.96, r * 0.72, r * 0.96], { hard: true }), ...tongues,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const k = q.y / h + (vnoise(q.x * 0.7, q.y * 0.5 - seed, q.z * 0.7, 33) - 0.5) * 0.34 + (q.tag === 'tongue' ? 0.12 : 0);
      return FIRE[k < 0.16 ? 5 : k < 0.36 ? 4 : k < 0.6 ? 3 : k < 0.84 ? 2 : 1];
    },
  };
};
/** Shows one of `three` flames at a time, a new one some ten times a second. */
export const flicker = (three, t) => { const n = floor(max(0, t) * 10) % three.length; three.forEach((o, i) => { o.visible = i === n; }); };
