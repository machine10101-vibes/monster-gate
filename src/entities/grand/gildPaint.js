import { ell, hoop, lathe, path, plates, toneAt, vnoise } from '../giantForm.js';
import { cloth, hide, lit, metal } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the Midnight Carnival is made of, for the carving kit: gilt over brown, wax, limewood painted dapple grey and crazed like an old plate, plum
 * velvet, black silk, bulbs (a third of them gone), coins, tassels and a moon that is pleased about something. Dark to light, and painted low: the
 * light of the game does the rest.
 */
export const GILT = [0x241406, 0x48300e, 0x72501a, 0x9c7228, 0xc49844, 0xe8c67c];
export const BRASS = [0x20160a, 0x423012, 0x6c5220, 0x947434, 0xba9a50, 0xdcc488];
export const TAILCOAT = [0x1c0508, 0x380a10, 0x58101a, 0x781a24, 0x983034, 0xb85850];
export const SCARLET = [0x200507, 0x3e0a0e, 0x601216, 0x7e1c1e, 0x982e2a, 0xb2483e];
export const SILK = [0x08070c, 0x121018, 0x1a1721, 0x26212d, 0x39343f, 0x5a5464];
export const CREAM = [0x443a26, 0x665a3e, 0x887a58, 0xa69872, 0xc2b48e, 0xdcd0ac];
export const CANVAS = [0x3a3222, 0x5a4e36, 0x7c6e4e, 0x9a8a66, 0xb6a680, 0xd0c29c];
export const PLUM = [0x180c20, 0x301a3a, 0x4a2a58, 0x644074, 0x80588e, 0xa07cac];
export const TEAL = [0x081e20, 0x103638, 0x1a5252, 0x28706c, 0x448e86, 0x74b0a4];
export const ROSE = [0x280812, 0x521024, 0x801c38, 0xa63450, 0xc25c70, 0xd88c96];
export const LEAF = [0x0c1a10, 0x18301c, 0x28482a, 0x3c623a, 0x587e50, 0x7c9c70];
export const WAX = [0x4a3020, 0x745038, 0x9a7254, 0xb48c6c, 0xc8a486, 0xdabca0];
export const ENAMEL = [0x4c4a48, 0x706e6a, 0x94918a, 0xb0ada4, 0xc8c5ba, 0xdedbd0];
export const DAPPLE = [0x22242a, 0x40434c, 0x5c6069, 0x7a7e86, 0x989ba0, 0xb2b4b4];
export const TEAK = [0x170d08, 0x2e1b10, 0x4a2e1c, 0x684528, 0x886040, 0xa88462];
export const IRON = [0x0c0c10, 0x1c1c22, 0x32323a, 0x4c4c56, 0x6e6e7a, 0xa0a0ac];
export const NIGHT = [0x080a18, 0x10142c, 0x1a2044, 0x283262, 0x42508a, 0x7284b8];
export const BULB = { hi: 0xfff0c0, mid: 0xffc860, low: 0xd88a28, out: 0x4a4034, glint: 0x9a9080 };

const { abs, cos, floor, hypot, max, PI, sin } = Math;
const TAU = PI * 2;
/** Gold leaf, and the brown through it where it has been rubbed. */
export const gilt = (q, more = 0) => (vnoise(q.x * 1.1, q.y * 1.1, q.z * 1.1, 901) > 0.85 ? toneAt(TEAK, lit(q, more)) : metal(GILT, q, more));
export const brass = (q, more = 0) => metal(BRASS, q, more);
export const iron = (q, more = 0) => metal(IRON, q, more);
export const wool = (ramp, q, more = 0) => cloth(ramp, q, more, { base: 0.48, top: 0.22, fold: 0.4, mottle: 0.1 });
/** Velvet has its light along the edges of it, and none where you would look for it. */
export const velvet = (ramp, q, more = 0) => toneAt(ramp, lit(q, more + 0.2 * (1 - abs(q.nz)) - 0.1, { base: 0.46, top: 0.16, front: 0, fold: 0.4, mottle: 0.12 }));
/** Black silk, and boots: a broad light on the one side of them. */
export const silk = (q, more = 0, ramp = SILK) => toneAt(ramp, lit(q, more + (q.nx * 0.5 + q.nz * 0.5 > 0.5 && q.ny > -0.3 ? 0.16 : 0), { base: 0.36, top: 0.24, front: 0.04, fold: 0.36, mottle: 0.06 }));
export const leather = (q, more = 0, ramp = TEAK) => hide(ramp, q, more);
export const enamel = (q, more = 0) => toneAt(ENAMEL, lit(q, more, { base: 0.58, top: 0.2, front: 0.06, fold: 0.34, mottle: 0.05 }));
/** Stripes of two cloths, `v` across them and `w` the width of one. */
export const striped = (q, v, w, a = SCARLET, b = CANVAS, more = 0) => { const u = v / w - floor(v / w / 2) * 2; return abs(u - 1) < 0.06 || u < 0.06 || u > 1.94 ? a[1] : wool(u < 1 ? a : b, q, more); };

const CRAZE = plates(2.6, 907);
const SPOT = plates(5, 911);
/** Dapple grey on limewood: pale rounds in a darker coat, and the paint cracked all over like an old plate. `k`: how big they are; `dark`: how little white there is in it. */
export function dapple(q, more = 0, { dark = 0, k = 1, craze = 1 } = {}) {
  const { x, y, z } = q;
  const c = CRAZE(x / k, y / k, z / k);
  if (craze && c.edge < 0.1) return c.id > 0.86 ? TEAK[1] : DAPPLE[1];
  // Here and there a piece of it has come away, and there is the wood.
  if (craze && c.id > 0.955) return toneAt(TEAK, lit(q, more + 0.1));
  const s = SPOT(x / k, y / k, z / k);
  return toneAt(DAPPLE, lit(q, more - dark + (s.edge > 1.1 ? 0.2 : s.edge > 0.7 ? 0.06 : -0.12), { base: 0.5, top: 0.18, front: 0.04, fold: 0.34, mottle: 0.05 }));
}

/* ------------------------------ small things, and lights ------------------------------ */

/** A bulb at `p`, `on` or not; for `bulbC`. */
export const bulb = (p, r, on = true, tag = on ? 'bulb' : 'dead') => ell(tag, p, [r, r, r], { hard: true });
export const bulbC = (q) => (q.tag === 'dead' ? (q.ny + q.nz > 0.9 ? BULB.glint : BULB.out) : (q.nz * 0.6 + q.ny * 0.5 > 0.1 ? BULB.hi : q.ny < -0.5 ? BULB.low : BULB.mid) | GLOW);
/** Which of a string of them are out: a third. */
export const lives = (i, seed = 0) => (i * 7 + seed * 5 + (i >> 2)) % 3 !== 1;
/** `n` bulbs round a ring about `c`, in the plane across `axis`. */
export const ringOf = (c, r, n, size, { axis = 'y', seed = 0, sq = 1, from = 0, tag } = {}) => Array.from({ length: n }, (_, i) => {
  const a = from + (i / n) * TAU;
  const [u, v] = [sin(a) * r, cos(a) * r * sq];
  return bulb(axis === 'y' ? [c[0] + u, c[1], c[2] + v] : axis === 'z' ? [c[0] + u, c[1] + v, c[2]] : [c[0], c[1] + u, c[2] + v], size, lives(i, seed), lives(i, seed) ? tag : undefined);
});
/** A coin, flat to `z`. */
export const coin = (tag, [x, y, z], r = 0.8, h = 0.2) => lathe(tag, [x, y, z - h], [[0, r * 0.85], [h, r], [h * 2, r * 0.85]], 'z');
/** A tassel: the knob of it, and `l` of thread. */
export const tassel = (tag, [x, y, z], l, r) => [ell(tag, [x, y, z], [r * 0.9, r * 0.9, r * 0.9], { hard: true }), lathe(tag, [x, y - r * 0.5, z], [[0, r * 0.5], [l * 0.4, r * 0.95], [l, r * 1.1]]), hoop(tag, [x, y - r, z], r * 0.62, r * 0.28, 'y')];
/** A rose, carved: a heart, and two rounds of petals lapped about it, facing `z`. */
export const rose = ([x, y, z], r, tag = 'rose') => [
  ell(tag, [x, y, z], [r * 0.95, r * 0.95, r * 0.5], { hard: true }),
  ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; return ell(tag, [x + sin(a) * r * 0.62, y + cos(a) * r * 0.62, z + 0.1 * r], [r * 0.52, r * 0.52, r * 0.34], { rot: [cos(a) * 0.5, -sin(a) * 0.5, 0], hard: true }); }),
];
/** A scroll, as they carve them: a stem that curls up on itself from `p`, `way` 1 or -1 (x), `s` as big. */
export const scroll = (tag, p, s, way = 1, r = 0.4, turns = 1.6) => path(tag, Array.from({ length: 15 }, (_, i) => { const t = i / 14; const a = t * turns * TAU; const R = s * (1 - 0.8 * t); return [p[0] + way * (sin(a) * R), p[1] + s - cos(a) * R, p[2] + 0.1 * t]; }), r, r * 0.6, { hard: true });

/* ------------------------------ the moon ------------------------------ */

/** The crescent that is on all of it, `r` across, in the plane of x and y about `c` and `h` half thick; it looks along +x by `way`. There is a face in the hollow: brow, nose, lips and chin. */
export const moonShape = (tag, [cx, cy, cz], r, h, way = 1) => {
  const bump = (v, at, w, k) => k * max(0, 1 - ((v - at) / w) ** 2);
  return { tag, hard: true, d(x, y, z) {
    const [u, v] = [((x - cx) * way) / r, (y - cy) / r];
    const hollow = 0.78 - hypot(u - 0.52, v) - bump(v, 0.02, 0.2, 0.26) - bump(v, 0.36, 0.2, 0.08) - bump(v, -0.26, 0.08, 0.08) - bump(v, -0.52, 0.14, 0.14);
    const rim = hypot(u, v) - 1;
    return max(max(rim, hollow) * r, abs(z - cz) - h * (1 - 0.4 * max(0, hypot(u + 0.45, v) - 0.3)));
  } };
};
/** What is painted on it at (u, v), one to the rim: an eye nearly shut with pleasure, the brow over it, and the smile; or the enamel. */
export function moonC(q, [cx, cy], r, way = 1, more = 0) {
  const [u, v] = [((q.x - cx) * way) / r, (q.y - cy) / r];
  const e = (u + 0.44) / 0.2;
  if (abs(q.nz) > 0.4) {
    if (abs(e) < 1 && abs(v - 0.16 - 0.1 * (1 - e * e)) < 0.055) return SILK[1];
    if (abs(e) < 1.2 && abs(v - 0.4 - 0.08 * (1 - e * e)) < 0.04) return GILT[2];
    const m = (u + 0.34) / 0.3;
    if (abs(m) < 1 && abs(v + 0.42 - (m < 0 ? m * m * 0.26 : 0)) < 0.06) return SCARLET[2];
    if (hypot(u + 0.66, v + 0.1) < 0.12) return WAX[3];
  }
  return hypot(u, v) > 0.93 ? gilt(q, 0.1) : enamel(q, more);
}

/* ------------------------------ what its blows are made of ------------------------------ */

const look = (stuff, hi, hue, deep, chips, dust = 0x8a7c70, mark = 0) => ({ stuff, hi, hue, deep, chips, dust, mark });
export const LIME_LOOK = look('light', 0xfff0b8, 0xffc860, 0xb86a1c, [0xfff0b8, 0xffc860, 0xa82830, 0xe0d0a8]);
export const FIRE_LOOK = look('fire', 0xfff0b8, 0xff9a34, 0xa83410, [0xfff0b8, 0xffc860, 0xff7a24, 0x8a2414], 0x6a5a50);
export const MOON_LOOK = look('light', 0xeaf6ff, 0xb8d8ff, 0x3a5aa0, [0xeaf6ff, 0xb8d8ff, 0x7c94d0, 0xffd880]);
export const MAGENTA_LOOK = look('spark', 0xffc8e4, 0xff4a9a, 0x8a1c50, [0xffc8e4, 0xff4a9a, 0xffc860, 0xe0d0a8]);
export const TEAL_LOOK = look('light', 0xd8fff4, 0x3ad8c8, 0x146a68, [0xd8fff4, 0x3ad8c8, 0xffd880, 0x7c5094]);
export const WOOD_LOOK = look('rock', 0xe0d0a8, 0xa4a7ac, 0x5c6069, [0xb2b4b4, 0x7a7e86, 0xa88462, 0xc49844], 0xa09a90);
export const COIN_LOOK = look('spark', 0xfff0b8, 0xffd880, 0x9c7228, [0xfff0b8, 0xffd880, 0xc89438, 0x946c30]);
export const SHOW = [LIME_LOOK, MAGENTA_LOOK, TEAL_LOOK, MOON_LOOK];
