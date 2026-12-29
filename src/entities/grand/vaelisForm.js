import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, toneAt, vnoise } from '../giantForm.js';
import { cloth, cut, fist, lit, metal, skull, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * Vaelis Twainblade of the Starfall Orrery, carved in pieces over the kit's man: one elf in two halves that never closed. Everything about the
 * middle of him is carved twice, once for the half on +x, which is the sun's (ivory lacquer and gold, hair like fire, half a crown of rays), and once for the
 * half on -x, which is the moon's (midnight and silver, white hair to the waist, one horn of a crescent); and where they were parted there is light in
 * both of them, in rings, as there are in a log. A curved sword for each. One unit is VAELIS_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const VAELIS_U = 0.036;
export const VAELIS_BONES = { hip: 31.4, waist: 1.4, neck: [0, 14, -0.1], shoulder: [5.4, 11.2, -0.2], arm: 10.2, grip: 10.8, wrist: 10.8, leg: [2.5, 0, 0], thigh: 14.8, shin: 13.8, sole: 2.8 };

/* ------------------------------------------------------------ the two of them ------------------------------------------------------------ */

const glow = (list) => list.map((c) => c | GLOW);
/** `lacquer` his plates, `under` what he wears beneath, `trim` his metal; `light` what is inside him, from the heart of it out. */
const SUN = {
  s: 1, sun: true,
  lacquer: [0x4a4038, 0x80756a, 0xb0a698, 0xd8cfc0, 0xf2ecdf, 0xffffff], under: [0x36080a, 0x5e0e0c, 0x8c1a10, 0xb83018, 0xdc542a], trim: [0x261000, 0x522400, 0x844000, 0xb46602, 0xe0900a, 0xffcc40],
  skin: [0x54240e, 0x844020, 0xb06a3c, 0xd49460, 0xecb688, 0xffd8ae], hair: [0x5a1400, 0x962c00, 0xcc5200, 0xf08208, 0xffc03a], light: glow([0xfffdf0, 0xfff0b4, 0xffd25e, 0xffaa2a, 0xe27a12]),
};
const MOON = {
  s: -1, sun: false,
  lacquer: [0x060616, 0x0c0c2a, 0x151644, 0x212462, 0x323884, 0x4c55a4], under: [0x0a1428, 0x132444, 0x1e3862, 0x2e5080, 0x466e9e], trim: [0x161a28, 0x2c3448, 0x4c5870, 0x78879e, 0xacb9cc, 0xe6eef8],
  skin: [0x3c3e5c, 0x606688, 0x8c94b4, 0xb2bcd8, 0xd2dcf0, 0xeef4ff], hair: [0x565e7c, 0x848eac, 0xb0bad2, 0xd6e0f0, 0xf6faff], light: glow([0xffffff, 0xe4f0ff, 0xaacfff, 0x6ca4f4, 0x3c70d0]),
};
export const LIGHT = { sun: SUN.light, moon: MOON.light };
const H = { hard: true };

const wrap = (v, n) => ((v % n) + n) % n;
const wave = (v) => abs(wrap(v, 1) - 0.5) * 2;
const lac = (P, q, more = 0) => toneAt(P.lacquer, lit(q, more, { base: 0.52, top: 0.26, fold: 0.36, mottle: 0.08 }));
const trim = (P, q, more = 0) => metal(P.trim, q, more);
const weave = (P, q, more = 0) => cloth(P.under, q, more);
const skinC = (P, q, more = 0) => toneAt(P.skin, lit(q, more, { base: 0.6, top: 0.14, front: 0.1, fold: 0.3, mottle: 0.03 }));
const hairC = (P, q, more = 0) => toneAt(P.hair, clamp01(0.42 + 0.44 * (vnoise(q.x * 2, q.y * (P.sun ? 1.2 : 0.24), q.z * 2, 1601) - 0.1) + 0.24 * q.ny - 0.4 * q.crease + more));

/** How far from the middle of him each half was cut. */
const GAP = 0.36;
const half = (P) => (o) => cut(o, (x) => GAP - P.s * x);
/** The face of the cut, `deep` under the skin of him. */
const cutC = (P, deep) => P.light[deep < 0.5 ? 1 : wave(deep * 0.5) < 0.3 ? 0 : min(4, 2 + floor(deep / 1.5))];
const onCut = (P, q) => P.s * q.x < GAP + 0.42;

/* ------------------------------------------------------------ suns and moons ------------------------------------------------------------ */

/** Half a sun at the middle of him: how far out of it (u aside, v up) is, under 0 inside; its disc is `r`, and its rays go out to `far`. */
const sunAt = (u, v, r, far, n = 16) => { const w = wave((atan2(u, v) / (PI * 2)) * n * 0.5 + 0.5); const long = wrap(floor((atan2(u, v) / (PI * 2)) * n + 0.5), 2) ? 0.62 : 1; const h = hypot(u, v); return max(-9, min(h - r, (h - (r + 0.5) - (far - r) * long * (1 - w) ** 1.1) * 0.7)); };
/** A crescent: what is in the one circle and not in the other, whose middle is (du, dv) from it. */
const moonAt = (u, v, r, r2, du, dv) => max(hypot(u, v) - r, r2 - hypot(u - du, v - dv));
/** A ray, or a horn's end: a kite from `a` to `b`, flat along `n`, `wide` at its widest, a fifth of the way up. */
const ray = (tag, a, b, n, wide, thick = 0.5, more = {}) => {
  const v = b.map((c, i) => c - a[i]);
  const long = hypot(...v);
  const u = v.map((c) => c / long);
  const w = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
  const wl = hypot(...w);
  for (let i = 0; i < 3; i++) w[i] /= wl;
  const m = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  const into = (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]]; return [w, u, m].map((e) => p[0] * e[0] + p[1] * e[1] + p[2] * e[2]); };
  return { tag, hard: true, ...more, on: (x, y, z) => { const [o, t] = into(x, y, z); return [t / long, o]; }, d(x, y, z) { const [o, t, h] = into(x, y, z); const k = t / long; const e = wide * (k < 0.2 ? 0.6 + 2 * k : 1 - (k - 0.2) / 0.8); return max((abs(o) - e) * 0.9, abs(h) - 0.16 - thick * clamp01((e - abs(o)) / wide), -t, t - long); } };
};
/** A ray's colour: a ridge down it, one side of it lighter than the other. */
const rayC = (P, q, more = 0) => { const [t, o] = q.shape.on(q.x, q.y, q.z); return abs(o) < 0.2 ? P.trim[5] : t > 0.86 ? P.trim[5] : trim(P, q, (o > 0 ? 0.12 : -0.08) + more); };

/* ------------------------------------------------------------ the middle of him ------------------------------------------------------------ */

const K = 2.4;
const TRUNK = loft('lacquer', 'y', [[-3.4, 0, 0, 3.8, 3, 3], [0.4, 0, 0, 3.4, 2.6, 2.5], [4, 0, 0, 4.2, 3.1, 2.8], [7.4, 0, 0.1, 5.1, 3.8, 3.1], [9.8, 0, 0, 5.4, 3.5, 3.2], [11.8, 0, 0, 4.5, 2.8, 2.9], [13.4, 0, -0.1, 2.6, 2, 2]]);
const MID = 8.3;
const under = (x, y, z) => -TRUNK.d(x, y, z);
const chest = (P) => () => {
  const { s } = P;
  const cop = (x, y, z) => TRUNK.d(x, y, z);
  return {
    K, box: s > 0 ? [-0.4, 7.4, -4, 17, -4.6, 6] : [-7.4, 0.4, -4, 17, -4.6, 6], blend: 0.6, core: P.light[3],
    shapes: [
      TRUNK, path('skin', [[0, 12.4, -0.3], [0, 15.8, 0]], 1.55, 1.35), path('lacquer', [[s * 1.4, 12.2, -0.2], [s * 5.2, 11.5, -0.3]], 1.5, 2),
      // The plate of his breast, over three lames; and on it the half of what they would have been between them.
      { tag: 'plate', hard: true, d: (x, y, z) => max(abs(cop(x, y, z) - 0.42) - 0.42, 4.7 + 0.24 * abs(x) - y, y - 12.4) },
      ...[0, 1, 2].map((i) => ({ tag: 'lame', hard: true, i, d: (x, y, z) => { const v = y - (3.5 - i * 1.55) - 0.2 * abs(x); return max(abs(cop(x, y, z) - 0.26 - 0.16 * v) - 0.34, abs(v) - 0.86); } })),
      { tag: 'badge', hard: true, d: (x, y, z) => max(abs(cop(x, y, z) - 0.95) - 0.5, z > 0 ? (P.sun ? sunAt(x, y - MID, 1.7, 4.5) : moonAt(x, y - MID, 4, 3.5, 1.5, 0.5)) : 9) },
      { tag: 'heart', hard: true, d: (x, y, z) => max(abs(cop(x, y, z) - 0.9) - 0.5, z > 0 ? hypot(x, y - MID) - 1.3 : 9) },
      // A collar that stands up behind.
      { tag: 'collar', hard: true, d: (x, y, z) => max(abs(hypot(x / 1.04, z + 0.2) - 2.5 - 0.26 * (y - 12.6)) - 0.36, 12.2 - y, y - 14.4 - 1.6 * clamp01((1.4 - z) / 3), z > 0 ? 1 + 0.3 * (y - 12.4) - abs(x) : -9) },
      { tag: 'belt', hard: true, d: (x, y, z) => max(abs(cop(x, y, z) - 0.46) - 0.46, abs(y + 0.3) - 1.05) },
    ].map(half(P)),
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (onCut(P, q)) return tag === 'skin' ? cutC(P, 1.4 - abs(z)) : cutC(P, under(x, y, z) + 0.9);
      if (tag === 'skin') return skinC(P, q);
      if (tag === 'heart') return P.light[hypot(x, y - MID) < 0.8 ? 0 : 2];
      if (tag === 'badge') return trim(P, q, 0.16);
      if (tag === 'collar') return y > 13.8 + 1.6 * clamp01((1.4 - z) / 3) ? trim(P, q, 0.14) : hypot(x, z) < 2.5 + 0.26 * (y - 12.6) ? weave(P, q) : lac(P, q, 0.06);
      if (tag === 'belt') return abs(abs(y + 0.3) - 0.84) < 0.28 ? trim(P, q) : wave(atan2(x, z) * 2.4) < 0.2 ? P.trim[4] : weave(P, q, -0.1);
      if (tag === 'lame') { const v = y - (3.5 - q.shape.i * 1.55) - 0.2 * abs(x); return v < -0.42 ? trim(P, q, 0.05) : lac(P, q, 0.06); }
      if (tag === 'plate') {
        if (y < 5.5 + 0.24 * abs(x) || y > 11.8) return trim(P, q);
        // Behind, a line down either side of where his back was.
        if (z < 0) return abs(abs(x) - 2.6 - 0.1 * (y - 8)) < 0.24 ? P.trim[3] : lac(P, q, 0.02);
        return abs(hypot(x, y - MID) - 5) < 0.24 ? P.trim[3] : lac(P, q, 0.05);
      }
      return weave(P, q);
    },
  };
};
const PELVIS = loft('under', 'y', [[-5, 0, 0, 4.1, 3.1, 3.2], [-1, 0, 0, 3.8, 2.9, 2.9], [1.8, 0, 0, 3.3, 2.5, 2.5]]);
const hips = (P) => () => ({
  K: 2.4, box: P.s > 0 ? [-0.4, 5.8, -5.6, 2.6, -4.8, 5.2] : [-5.8, 0.4, -5.6, 2.6, -4.8, 5.2], blend: 0.7, core: P.light[3],
  shapes: [
    PELVIS, { tag: 'belt', hard: true, d: (x, y, z) => max(abs(PELVIS.d(x, y, z) - 0.5) - 0.5, abs(y + 0.5 + 0.26 * abs(x)) - 1.05) },
    { tag: 'buckle', hard: true, d: (x, y, z) => max(P.sun ? sunAt(x, y + 0.4, 1.1, 2.6, 12) : moonAt(x, y + 0.4, 2.3, 1.9, 0.9, 0.3), abs(z - 3.8) - 0.55) },
  ].map(half(P)),
  paint: (q) => (q.d > 0 ? 0 : onCut(P, q) ? cutC(P, -PELVIS.d(q.x, q.y, q.z) + 0.8) : q.tag === 'buckle' ? trim(P, q, 0.2) : q.tag === 'belt' ? (abs(abs(q.y + 0.5 + 0.26 * abs(q.x)) - 0.84) < 0.26 ? trim(P, q) : weave(P, q, -0.12)) : weave(P, q)),
});
/** What there is between them: a sheet of light the shape of him, no thicker than a leaf. */
const sheet = (box, d) => () => ({
  K: 2, box: [-0.6, 0.6, ...box], blend: 0.1, core: SUN.light[0], shapes: [{ tag: 'sheet', hard: true, d: (x, y, z) => max(abs(x) - 0.2, d(0, y, z) + 0.55) }],
  paint: (q) => (q.d > 0 ? 0 : (q.x > 0 ? SUN : MOON).light[wave(q.y * 0.21 + q.z * 0.13) < 0.4 ? 0 : 1]),
});

/** The skirts of his coat, half of them: four leaves from the front of him round to the back, the sun's in points and the moon's round. */
const FLARE = loft('leaf', 'y', [[-17, 0, -0.8, 7.2, 5.8, 6.8], [-8, 0, -0.2, 5.6, 4.6, 5], [0.4, 0, 0, 4, 3.2, 3.2], [1.4, 0, 0, 3.7, 3, 3]]);
const LEAVES = 4;
const leafAt = (P, x, z) => { const a = clamp01(atan2(P.s * x, z) / PI) * LEAVES * 0.9999; const i = floor(a); return { i, o: (a - i - 0.5) * 2, long: [12.5, 9.5, 12, 16][i] }; };
const leafWide = (P, w) => { const t = clamp01(w); return P.sun ? min(1, 1.9 * (1 - t) ** 0.9) : min(1, 1.2 * (1 - t ** 3.4) ** 0.6); };
const skirt = (P) => () => ({
  K: 1.9, box: P.s > 0 ? [-0.6, 8, -17.4, 1.4, -8, 6.8] : [-8, 0.6, -17.4, 1.4, -8, 6.8], blend: 0.2, core: P.lacquer[0],
  shapes: [{ tag: 'leaf', hard: true, d(x, y, z) { const { i, o, long } = leafAt(P, x, z); const t = clamp01(-y / long); return max(abs(FLARE.d(x, y, z) - (i % 2 ? 0.4 : 0)) - 0.44, y - 0.9, -long - y, (abs(o) - leafWide(P, t)) * 1.9, GAP - P.s * x); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { i, o, long } = leafAt(P, q.x, q.z);
    const t = clamp01(-q.y / long);
    const e = leafWide(P, t) - abs(o);
    if (e < 0.22 || t > 0.95) return P.trim[t > 0.5 ? 4 : 3];
    if (FLARE.d(q.x, q.y, q.z) - (i % 2 ? 0.4 : 0) < -0.1) return weave(P, q, -0.1);
    // A flame up the middle of the one, and the moon going through her quarters down the other.
    if (P.sun) return abs(o) < 0.42 * (1 - t) ** 0.6 * clamp01((t - 0.24) * 3) ? P.under[abs(o) < 0.14 ? 4 : 3] : lac(P, q, 0.04);
    const c = wrap(t * 3.2, 1) - 0.5;
    const n = floor(t * 3.2);
    return n > 0 && n < 3 && hypot(o * 1.1, c * 1.5) < 0.42 && hypot(o * 1.1 - 0.3 + n * 0.12, c * 1.5) > 0.36 ? P.trim[4] : lac(P, q, 0.04);
  },
});

/* ------------------------------------------------------------ his two capes ------------------------------------------------------------ */

const LONG = 31;
/** Where each is held, and what of it would be the first through the floor (for the one on +x). */
export const CAPES = { at: [0, 10.9, 0], long: LONG, low: [[1, -LONG, -4.6], [4, -LONG - 1, -4.6], [7, -LONG, -4], [8.6, -LONG + 3, -3]] };
const wideAt = (y) => 5.4 + 3.4 * clamp01(-y / LONG) ** 0.8;
const pleat = (x, y) => 0.55 * clamp01(-y / 12) * sin(x * 1.75 + 0.5);
const back = (x, y) => -3.6 - 0.05 * min(24, -y) - 0.5 * sin(clamp01(-y / 14) * PI) + 0.05 * max(0, x - 1.6) ** 2 + pleat(x, y);
/** How long it is there: the one cut in points, long and short, and the other in bows. */
const hem = (P, x) => (P.sun ? LONG - 7.4 * wave(x / 2.7) - 0.24 * max(0, x - 3) ** 1.5 : LONG - 3.6 * (1 - Math.sqrt(1 - (wrap(x / 4.1, 1) * 2 - 1) ** 2 * 0.98)) - 0.22 * max(0, x - 3) ** 1.5);
const cape = (P) => () => ({
  K: 2, box: P.s > 0 ? [-0.2, 10, -LONG - 1.4, 2, -8, 0.6] : [-10, 0.2, -LONG - 1.4, 2, -8, 0.6], blend: 0.1, core: P.lacquer[1],
  shapes: [
    { tag: 'cape', hard: true, d(x, y, z) { const u = P.s * x; return max((abs(z - back(u, y)) - 0.42) * 0.8, y - 0.6, -hem(P, u) - y, GAP - u, u - wideAt(y)); } },
    path('clasp', [[P.s * 0.7, 0.7, -3.6], [P.s * 5.2, 0.5, -2.8]], 0.7, 0.6, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'clasp') return trim(P, q, 0.1);
    const u = P.s * q.x;
    const e = min(q.y + hem(P, u), wideAt(q.y) - u);
    const t = clamp01(-q.y / LONG);
    // Lined with the other colour.
    if (q.z > back(u, q.y) + 0.1) return weave(P, q, -0.06 - 0.1 * t);
    if (e < 0.8) return P.trim[4];
    if (e < 1.5) return P.trim[2];
    if (P.sun) {
      // Flames up it, from the points.
      const lick = 0.36 + 0.5 * (1 - wave(u / 2.7)) ** 1.4 + 0.12 * (vnoise(u * 0.8, q.y * 0.25, 1, 1607) - 0.5);
      const f = t - (1 - lick * 0.8);
      if (f > 0.14) return P.under[3];
      if (f > 0) return P.under[f > 0.07 ? 4 : 3];
      return lac(P, q, 0.02);
    }
    // Night, and it has its stars; more of them the lower it is.
    const c = vnoise(floor(q.x * 1.5) * 7.3, floor(q.y * 1.5) * 5.1, 3, 1609);
    if (c > 0.985 - 0.09 * t) return c > 0.97 ? MOON.light[1] : c > 0.94 ? MOON.light[3] : P.trim[4];
    return lac(P, q, -0.04);
  },
});

/* ------------------------------------------------------------ one head between them ------------------------------------------------------------ */

const FACE = skull({ nose: 0.5, brow: 0.5, wide: 0.86, ears: false });
export const EYE = [1.4, 4.2];
const head = (P) => () => {
  const { s } = P;
  const hairs = P.sun
    // Swept up and back off his brow, like something burning in a wind.
    ? [ell('hair', [0, 6, -0.9], [3.3, 3.8, 4]), ...[[0.7, 8.6, 1.6, 0.8, 12.6, -3.6, 1], [1.9, 8.2, 1.2, 2.6, 12.2, -4.6, 1.05], [2.8, 6.6, 0.6, 4.4, 10, -5.2, 1], [2.9, 4.8, -0.6, 4.6, 6.6, -6.4, 0.95], [0.8, 8.4, -2.4, 1, 10.6, -7.4, 1.1], [2.2, 6.4, -2.8, 3, 7.4, -7.8, 1.05], [1, 4.4, -3.4, 1.6, 3.4, -7.4, 1]].map(([a, b, c, d, e, f, r]) => path('hair', [[s * a, b, c], [s * (a + d) * 0.56, (b + e) * 0.52, (c + f) * 0.4], [s * d, e, f]], r, 0.12))]
    : [ell('hair', [0, 5.9, -0.7], [3.35, 3.7, 4.1]), path('hair', [[s * 0.8, 8.8, 2], [s * 2.7, 7, 2.4], [s * 3.2, 3.4, 1.9], [s * 3, -1, 2.6]], 0.85, 0.5), path('hair', [[s * 1.6, 6, -3.2], [s * 2.2, 1.4, -3.8], [s * 2.2, -1.2, -3.8]], 1.7, 1.5)];
  return {
    K: 2.8, box: s > 0 ? [-0.4, 9, -3.4, 15.6, -8.8, 5.4] : [-9, 0.4, -3.4, 19, -6.4, 5.4], blend: 0.55, core: P.light[3],
    shapes: [
      path('neck', [[0, -2.4, -0.1], [0, 1.6, -0.1]], 1.35, 1.4), ...FACE, ell('skin', [0, 0.85, 2.4], [1.15, 0.9, 1.05]), ...hairs,
      path('ear', [[s * 2.7, 3.7, -0.4], [s * 4.7, 4.9, -1.3], [s * 7.8, 7.6, -2.8]], 0.95, 0.14, H), hoop('trim', [s * 5.6, 5.8, -1.7], 0.6, 0.24, 'x', H),
      { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x / 1, (z + 0.6) * 0.86) - 3.5) - 0.42, abs(y - 6.9 - 0.12 * z) - 0.62) },
      // Four rays of a sun; or half of a crescent.
      ...(P.sun
        ? [[0.12, 5.6, 1.1], [0.62, 4.6, 1], [1.12, 6, 1.1], [1.62, 4.4, 1]].map(([a, long, w]) => ray('ray', [sin(a) * 3.3, 7, cos(a) * 3.9 - 0.4], [sin(a) * 4.8, 7.4 + long, cos(a) * 5 - 1.2], [sin(a), 0.1, cos(a)], w, 0.5))
        : [{ tag: 'horn', hard: true, d(x, y, z) { const e = moonAt(-x - 0.1, y - 12.4, 5.9, 5.5, -1.7, 1.7); return max(e, abs(z - 3.2 + 0.09 * (y - 8)) - 0.2 - 0.6 * clamp01(-e / 0.9)); } }]),
    ].map(half(P)),
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (onCut(P, q) && tag !== 'ray' && tag !== 'horn') { const r = tag === 'neck' ? 1.3 - abs(z) : 3.8 - hypot(y - 5, z); return z > 2.4 && tag !== 'hair' && y > 0 ? P.light[1] : cutC(P, r); }
      if (tag === 'ray') return rayC(P, q, 0.1);
      if (tag === 'horn') return trim(P, q, 0.2);
      if (tag === 'band' || tag === 'trim') return trim(P, q, tag === 'band' ? 0.02 : 0.1);
      if (tag === 'hair') return hairC(P, q);
      const u = abs(x);
      if (z > 1.5 && tag !== 'ear') {
        // The one of them has the corner of his mouth up, and the other down.
        const lip = 1.95 + (P.sun ? 0.22 : -0.2) * u;
        if (u < 1.25 && abs(y - lip) < 0.3) return y > lip ? P.skin[0] : P.sun ? 0xb8603c : 0x8088ac;
        const v = y - EYE[1];
        if (abs(u - 1.44) < 0.86 && abs(v) < 0.42) return P.light[abs(u - 1.34) < 0.42 ? 0 : 2];
        if (u > 0.5 && u < 2.9 + v * 0.4 && v > 0 && v < 0.66 + 0.24 * max(0, u - 1.8)) return P.sun ? 0x3a1606 : 0x14162e;
        if (u > 0.55 && u < 2.9 && abs(y - 5.55 - 0.32 * min(1.5, u - 0.55)) < 0.28) return P.hair[P.sun ? 1 : 2];
        // What each was marked with.
        if (P.sun ? abs(u - 1.5) < 0.24 && y < 3.5 && y > 2.3 : hypot(u - 2, y - 2.7) < 0.24 || hypot(u - 1.4, y - 2.4) < 0.24) return P.sun ? P.trim[3] : P.under[3];
      }
      return skinC(P, q, tag === 'ear' ? 0.04 : 0.1);
    },
  };
};
/** The moon's hair, from his nape down: it is held at the back of his head. `FALL`: where, and how long. */
export const FALL = { at: [-1.9, 1.4, -3.4], long: 22 };
const fall = () => ({
  K: 2.3, box: [-3.4, 1.9, -FALL.long - 1, 1.6, -3, 2.2], blend: 0.4, core: MOON.hair[0],
  shapes: [[-1.3, 0, 0.6, 1.3], [0.1, -0.5, -0.1, 1.35], [-0.6, 0.6, 0.2, 1.2], [0.9, 0.3, -0.5, 1]].map(([x, z, w, r], i) => path('hair', [[x * 0.6, 0.6, z], [x * 1.2 - 0.3, -7 + i, z - 0.6], [x * 1.1 + w * 0.4, -14, z - 0.2], [x * 0.6 - 0.2, -FALL.long + i * 1.4, z]], r, 0.16)),
  paint: (q) => (q.d > 0 ? 0 : abs(q.y + 15.4) < 0.7 ? MOON.trim[abs(q.y + 15.4) < 0.3 ? 5 : 3] : hairC(MOON, q)),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const arm = (P) => () => ({
  K, box: [-3.4, 3.4, -11.2, 3, -3.2, 3.2], blend: 0.7, core: P.under[0],
  shapes: [
    worked(loft('under', 'y', [[-10.6, 0, 0, 1.5, 1.6, 1.6], [-8.4, 0, 0, P.sun ? 2.1 : 1.65, P.sun ? 2.1 : 1.75, P.sun ? 2.1 : 1.75], [-5, 0, 0, 1.9, 2, 1.95], [-1.6, P.s * 0.1, 0, 2.05, 2.15, 2.15], [1, 0, 0, 1.85, 1.95, 1.95], [2.2, 0, 0, 1.1, 1.3, 1.3]]), (x, y, z) => (P.sun ? 0.16 * sin(atan2(x, z) * 7) * clamp01((-y - 3) / 3) : 0)),
    ...(P.sun ? [hoop('trim', [0, -4, 0], 1.9, 0.36, 'y', { hard: true, h: 0.6 }), hoop('trim', [0, -9.6, 0], 1.62, 0.34, 'y', { hard: true, h: 0.5 })] : [-3, -5, -7, -9].map((y) => hoop('trim', [0, y, 0], 1.78, 0.28, 'y', { hard: true, h: 0.34 }))),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'trim' ? trim(P, q) : weave(P, q, 0.05)),
});
/** On the one shoulder half a sun coming up, on the other a moon lying on her back. */
const pauldron = (P) => () => {
  const { s } = P;
  const dome = (x, y, z) => hypot((x - s * 0.5) / 3.4, (y - 0.3) / 3.1, z / 3.5) * 3.3 - 3.3;
  const box = P.sun ? [-3.4, 10.6, -5, 11.6, -5, 5] : [-10.6, 3.6, -5, 11.6, -5, 5];
  return {
    K: 2.4, box, blend: 0.3, core: P.lacquer[0],
    shapes: [
      { tag: 'dome', hard: true, d: (x, y, z) => max(abs(dome(x, y, z)) - 0.44, -2 - 0.4 * s * x - y) },
      { tag: 'lip', hard: true, d: (x, y, z) => max(abs(dome(x, y, z) - 0.2) - 0.5, abs(y + 1.7 + 0.4 * s * x) - 0.62) },
      ...(P.sun
        ? [[1.2, 0.05, 7.4, 1.15], [0.62, 0, 9.6, 1.4], [0.06, 0, 10.4, 1.5], [-0.5, 0, 8.6, 1.3], [-0.98, -0.05, 6, 1.05]].map(([a, z, long, w]) => ray('ray', [1 + cos(a) * 2.2, 0.6 + sin(a) * 2.2, z], [1 + cos(a) * long, 0.8 + sin(a) * long, z - 1.4], [0, 0.1, 1], w, 0.7))
        : [{ tag: 'horn', hard: true, d(x, y, z) { const u = -x - 3.4; const v = y - 5.2; const e = moonAt(u, v, 5.9, 5.1, -0.9, 2); return max(e, abs(z + 0.2) - 0.2 - 1.05 * clamp01(-e / 0.9)); } }, { tag: 'horn', hard: true, d(x, y, z) { const e = moonAt(-x - 3.6, y - 3, 3.6, 3.1, -0.4, 1.3); return max(e, abs(z - 1.7) - 0.16 - 0.6 * clamp01(-e / 0.6)); } }]),
      // A ball of light in the crook of it.
      ell('orb', P.sun ? [2.2, 1.2, 1.6] : [-3.5, 3.6, 0], P.sun ? [1.5, 1.5, 1.5] : [1.15, 1.15, 1.15], H),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'orb') return P.light[q.nz + q.ny > 1.1 ? 1 : 2];
      if (q.tag === 'ray') return rayC(P, q);
      if (q.tag === 'horn' || q.tag === 'lip') return trim(P, q, 0.08);
      return wave(atan2(q.x - s * 0.5, q.z) * 1.4) < 0.2 ? P.trim[3] : lac(P, q, 0.06);
    },
  };
};
const fore = (P) => () => ({
  K: 2.7, box: [-4.4, 4.4, -11, 3.6, -3.2, 3.2], blend: 0.4, core: P.lacquer[0],
  shapes: [
    loft('under', 'y', [[-9.9, 0, 0, 1.2, 1.3, 1.3], [-6, 0, 0, 1.5, 1.6, 1.6], [0.6, 0, 0, 1.7, 1.8, 1.9], [1.6, 0, 0, 1.4, 1.5, 1.5]]),
    { tag: 'guard', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.72 - 0.075 * (y + 9) - (P.sun ? 0.14 * abs(sin(atan2(x, z) * 4)) : 0)) - 0.34, abs(y + 5) - 4.1) },
    hoop('trim', [0, -9.1, 0], 1.62, 0.4, 'y', { hard: true, h: 0.62 }), hoop('trim', [0, -0.9, 0], 2.36, 0.36, 'y', { hard: true, h: 0.55 }),
    // Rays back past his elbow; or a fin like a new moon.
    ...(P.sun ? [[0, 3.2], [0.62, 1.8], [-0.62, 1.8]].map(([a, y]) => ray('ray', [cos(a) * 2, -5.6, sin(a) * 2], [cos(a) * 3.3, y, sin(a) * 2.8], [cos(a), -0.1, sin(a)], 0.8, 0.4)) : [{ tag: 'horn', hard: true, d(x, y, z) { const e = moonAt(-x + 1.2, y + 3.2, 4.9, 4.7, -1.5, 0.4); return max(e, abs(z) - 0.16 - 0.5 * clamp01(-e / 0.7), x + 1.2); } }]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ray') return rayC(P, q);
    if (q.tag === 'trim' || q.tag === 'horn') return trim(P, q, 0.06);
    if (q.tag === 'guard') return P.sun ? (abs(sin(atan2(q.x, q.z) * 4)) < 0.34 ? P.trim[2] : lac(P, q, 0.08)) : wave(q.y * 0.36) < 0.2 ? P.trim[3] : lac(P, q, 0.08);
    return weave(P, q);
  },
});
/** Plated over the knuckles. */
const hand = (P) => () => ({ K: 3.4, box: [-2.6, 2.6, -2.8, 2.5, -2.8, 2.8], blend: 0.5, core: P.under[0], shapes: fist(P.s, 0.84), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? (q.y < -0.9 ? trim(P, q, 0.1) : lac(P, q, 0.04)) : weave(P, q, 0.08)) });

const thigh = (P) => () => ({
  K: 2.4, box: [-3.8, 3.8, -15.4, 2.4, -3.8, 3.8], blend: 0.8, core: P.under[0],
  shapes: [worked(loft('under', 'y', [[-15, 0, 0, 1.6, 1.75, 1.7], [-12, 0, 0, P.sun ? 2.4 : 1.85, P.sun ? 2.5 : 2, P.sun ? 2.4 : 1.9], [-6, P.s * 0.1, 0, 2.5, 2.6, 2.5], [0, 0, 0, 2.6, 2.8, 2.85], [1.6, 0, 0, 2.3, 2.5, 2.6]]), (x, y, z) => (P.sun ? 0.16 * sin(atan2(x, z) * 6) * clamp01((-y - 5) / 5) : 0)),
    // A plate down the outside of it.
    { tag: 'plate', hard: true, d: (x, y, z) => { const a = abs(atan2(z, P.s * x)); return max(abs(hypot(x, z) - 2.75) - 0.36, abs(y + 5) - 3.6 + (P.sun ? 2 * a : 1.2 * a * a), a - 0.9); } }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' ? (abs(q.y + 5) > 2.6 - (P.sun ? 2 : 1) * abs(atan2(q.z, P.s * q.x)) ? trim(P, q) : lac(P, q, 0.08)) : weave(P, q, 0.02)),
});
const SHIN = loft('greave', 'y', [[-14, 0, 0, 1.25, 1.35, 1.35], [-10, 0, 0, 1.45, 1.55, 1.7], [-5, 0, -0.1, 1.9, 2, 2.2], [-0.6, 0, 0, 1.9, 2.1, 1.9], [1.2, 0, 0.1, 1.6, 1.9, 1.5]]);
const shin = (P) => () => ({
  K: 2.4, box: [-3.4, 3.4, -14.6, 5.4, -3.4, 4.6], blend: 0.5, core: P.lacquer[0],
  shapes: [
    SHIN, { tag: 'edge', hard: true, d: (x, y, z) => max(abs(SHIN.d(x, y, z) - 0.2) - 0.36, min(abs(y + 12.8) - 0.5, abs(y + 1.9 - 0.3 * z) - 0.5, max(abs(x) - 0.34, -z, abs(y + 7) - 5.6))) },
    // The knee: the one of them kneels on a sun and the other on a moon.
    { tag: 'knee', hard: true, d: (x, y, z) => { const e = P.sun ? sunAt(x, y - 0.6, 1.6, 4.4, 12) : moonAt(x, y - 0.8, 3, 2.5, 0, 1.4); return max(e, abs(z - 2.5 + 0.12 * x * x) - 0.3 - 0.5 * clamp01(-e)); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'knee' ? (P.sun && hypot(q.x, q.y - 0.6) < 1 ? P.light[1] : trim(P, q, 0.14)) : q.tag === 'edge' ? trim(P, q) : q.y > -0.8 ? weave(P, q) : lac(P, q, 0.06)),
});
/** Shoes turned up at the toe. */
const foot = (P) => () => ({
  K: 2.7, box: [-2.6, 2.6, -2.9, 2.4, -4.4, 8.6], blend: 0.4, core: P.lacquer[0],
  shapes: [
    ...[path('shoe', [[0, 0.9, -0.3], [0, -0.8, -0.2]], 1.45, 1.6), path('shoe', [[0, -1.35, -1.4], [0, -1.35, 1.8], [0, -1.6, 4.4]], 1.45, 1), path('trim', [[0, -1.65, 4.1], [0, -1.5, 6.2], [0, 0, 7.6]], 1.06, 0.2, H)].map((o) => cut(o, (x, y) => -2.79 - y)),
    hoop('trim', [0, 0.7, -0.2], 1.55, 0.34, 'y', { hard: true, h: 0.5 }), path('trim', [[0, -1.2, -2.4], [0, -0.4, -4]], 0.6, 0.12, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'trim' ? trim(P, q, 0.06) : q.y < -2.4 ? P.lacquer[0] : lac(P, q, 0.08)),
});

/* ------------------------------------------------------------ a sword for each ------------------------------------------------------------ */

/** Dawn, and Dusk: the grip through the fist along y, the point up, the edge to +z and the whole of it swept back. `TIP`: how far up, and back, the point is. */
export const TIP = [34, -4.6];
const SPINE = [[2, 0], [10, 1], [19, 1.3], [27, -0.5], [TIP[0], TIP[1]]];
const spineAt = (y) => { let i = 1; while (i < SPINE.length - 1 && SPINE[i][0] < y) i++; const [a, b] = [SPINE[i - 1], SPINE[i]]; const t = clamp01((y - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); };
/** How wide it is there, behind the middle of it and before. */
const girth = (y) => { const t = clamp01((y - 2) / (TIP[0] - 2)); const end = max(0.004, clamp01((1 - t) / 0.24)); return [1.05 * end ** 0.9, (1.15 + 0.95 * clamp01(t / 0.68) ** 2) * end ** 0.7]; };
const blade = { tag: 'blade', hard: true, d(x, y, z) { const v = z - spineAt(y); const [b, f] = girth(y); const e = v > 0 ? v / f : -v / b; return max((e - 1) * 0.9 * (v > 0 ? f : b), abs(x) - 0.12 - 0.5 * clamp01((1 - e) * 1.3), 2 - y, y - TIP[0]); } };
const sword = (P) => () => ({
  K: 3.2, box: [-3, 3, -6, TIP[0] + 0.6, -6.4, 7], blend: 0.1, core: P.trim[1],
  shapes: [
    // With the half of a star cut out of the back of it, that wants the other half.
    { ...blade, d: (x, y, z) => max(blade.d(x, y, z), -sunAt(z + 0.4, y - 8.4, 0.5, 1.9, 8)) },
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.8 - 0.08 * sin(y * 2.6), abs(y + 0.6) - 3.2) },
    { tag: 'cross', hard: true, d: (x, y, z) => { const e = P.sun ? max(sunAt(z, y - 2.6, 1.9, 5.8, 14), -0.6 - z) : moonAt(z - 0.4, y - 3.4, 4.6, 4.1, 0.2, 1.7); return max(e, abs(x) - 0.3 - 0.8 * clamp01(-e / 0.8)); } },
    ell('cross', [0, 2.3, 0], [1.3, 0.7, 1.5], H), P.sun ? ell('pommel', [0, -4.6, 0], [1, 1, 1], H) : { tag: 'pommel', hard: true, d: (x, y, z) => max(moonAt(z, y + 5, 1.6, 1.2, 0, -0.9), abs(x) - 0.6) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'grip') return wave(y * 0.7 + atan2(x, z) / 6.28) < 0.34 ? P.trim[4] : P.under[1];
    if (tag === 'pommel') return P.sun ? P.light[q.nz > 0.4 ? 0 : 2] : trim(P, q, 0.1);
    if (tag === 'cross') return P.sun && hypot(z, y - 2.6) < 1.2 ? P.light[1] : trim(P, q, 0.12);
    const v = z - spineAt(y);
    const [b, f] = girth(y);
    // Its edge is alight; a line of inlay goes up the back of it.
    if (v > f - 0.5 || y > TIP[0] - 1.6) return P.light[y > 24 ? 0 : 1];
    if (v < -b + 0.55 && y < 26) return P.trim[4];
    if (abs(v) < 0.24 && y < 24) return P.light[3];
    return P.sun ? (v > 0.7 ? 0xf6f0e0 : v > 0 ? 0xcfc6b0 : 0xa39a86) : v > 0.7 ? 0x5668b8 : v > 0 ? 0x2c3a80 : 0x18204e;
  },
});

/* ------------------------------------------------------------ what they make between them ------------------------------------------------------------ */

/** Half of a star of eight points, 18 units to the four long ones, across the way it looks (+z). */
export const STAR = 18;
const starHalf = (P) => () => ({
  K: 1.5, box: P.s > 0 ? [-0.4, STAR + 0.6, -STAR - 0.6, STAR + 0.6, -2.4, 2.4] : [-STAR - 0.6, 0.4, -STAR - 0.6, STAR + 0.6, -2.4, 2.4], blend: 0.1, core: P.light[1],
  shapes: [{ tag: 'star', hard: true, d(x, y, z) { const r = hypot(x, y); const a = (atan2(x, y) / (PI * 2)) * 8; const w = wave(a + 0.5); const e = 3 + (wrap(floor(a + 0.5), 2) ? 6.6 : STAR - 3) * (1 - w) ** 2.2; return max((r - e) * 0.6, abs(z) - 0.3 - 1.8 * clamp01(1 - r / (e + 0.01)), GAP - P.s * x); } }],
  paint: (q) => { if (q.d > 0) return 0; const r = hypot(q.x, q.y); return P.light[r < 3.4 ? 0 : r < 6.4 ? 1 : r < 11 ? 2 : 3]; },
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const TWICE = { chest, hips, skirt, cape, head, arm, pauldron, fore, hand, thigh, shin, foot, sword, starHalf };
const FACE_D = (x, y, z) => min(hypot(y - 5.4, z + 0.35) - 3.6, hypot(y - 3, z - 0.9) - 2.7);
let form = null;
export function vaelisForm() {
  if (form) return form;
  const list = [['fall', () => carveForm(fall())]];
  for (const [k, box, d] of [['lightC', [-3, 13.6, -4, 4.6], TRUNK.d], ['lightH', [-5, 2, -4, 4], PELVIS.d], ['lightF', [0, 9.6, -5, 4.6], FACE_D]]) list.push([k, () => carveForm(sheet(box, d)())]);
  // (The kit's names: what is on +x is its right.)
  for (const [k, f] of Object.entries(TWICE)) for (const P of [SUN, MOON]) list.push([`${k}${P.sun ? 'R' : 'L'}`, () => carveForm(f(P)())]);
  return (form = joinForms([], VAELIS_U, list));
}
