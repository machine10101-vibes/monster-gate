import { both, carveForm, clamp01, ell, hoop, joinForms, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cut, fist, hide, lit, metal, skull, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * Seretha Farshot, the Star Archer of the Starfall Orrery, carved in pieces over the kit's man. An elf in hunting leathers the blue of
 * midnight, laced and piped in silver, and long in the leg: a hood drawn out to a point behind, a star standing on the brow of it and a sighting
 * glass on a hinge at the temple; a comet that comes in over the shoulder she holds the bow with; and down her back a bird's two long tails, every
 * feather of them laid over the next. Her bow is taller than she is, with seven stars along each limb. One unit is SERETHA_U metres; +z is the way she faces, the
 * bow is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const SERETHA_U = 0.036;
export const SERETHA_BONES = { hip: 31, waist: 1.4, neck: [0, 14, -0.1], shoulder: [4.8, 11.2, -0.2], arm: 10.2, grip: 10.8, wrist: 10.8, leg: [2.4, 0, 0], thigh: 14.6, shin: 13.6, sole: 2.8 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const HIDE = [0x040814, 0x091126, 0x101b3c, 0x182954, 0x233a6e, 0x354f86];
const SUEDE = [0x0d1724, 0x17273a, 0x243850, 0x344f69, 0x4c6b87];
const SILVER = [0x141926, 0x2a3245, 0x4a566c, 0x76849a, 0xa9b6c9, 0xe2ebf6];
const SKIN = [0x74402e, 0xa8684a, 0xcf8e68, 0xe8b08a, 0xf8ccaa, 0xffdfc4];
const HAIR = [0x34100a, 0x641f0e, 0x963616, 0xc25422, 0xe67c3a];
const SEAM = 0x04060f;
/** Her feathers, by how far down her back they are: a kingfisher's to begin with, and at the end night. */
const PLUMES = [
  [0x08245c, 0x0d3f8c, 0x1862bc, 0x58a8f0], [0x071d50, 0x0b3278, 0x134ea0, 0x3f86d4], [0x061848, 0x0b2a6a, 0x124490, 0x3270bc], [0x051138, 0x091f58, 0x0f347a, 0x2656a0], [0x040c28, 0x07163e, 0x0c2558, 0x1a3c7c],
];
/** Starlight, from the heart of it out. It takes none from the hall. */
export const STARS = [0xffffff, 0xe2f1ff, 0xa6d4ff, 0x62a8f8, 0x3676d8].map((c) => c | GLOW);
const H = { hard: true };

const wrap = (v, n) => ((v % n) + n) % n;
const wave = (v, n = 1) => abs(wrap(v * n, 1) - 0.5) * 2;
const leather = (q, more = 0) => hide(HIDE, q, more);
const suede = (q, more = 0) => toneAt(SUEDE, lit(q, more, { base: 0.5, top: 0.24, fold: 0.34, mottle: 0.14, size: 1.6 }));
const silver = (q, more = 0) => metal(SILVER, q, more);
const skinC = (q, more = 0) => toneAt(SKIN, lit(q, more, { base: 0.62, top: 0.14, front: 0.1, fold: 0.3, mottle: 0.03 }));

/* ------------------------------------------------------------ stars and feathers ------------------------------------------------------------ */

/** A star with four points, `u` across and `v` up it from its middle: under 0 inside. `rays`: how long it is up, aside and down. */
const four = (u, v, [up, side, down]) => { const q = (abs(u) / side) ** 0.6 + (abs(v) / (v > 0 ? up : down)) ** 0.6; return (q ** 1.4 - 1) * min(up, side, down) * 0.5; };
/** One that stands at `c` and looks along `axis`, thick in the middle and thin at the tips. */
const star = (tag, [cx, cy, cz], rays, thick = 0.8, axis = 'z') => ({
  tag, hard: true, star: true,
  d(x, y, z) {
    const [u, w] = axis === 'z' ? [x - cx, z - cz] : [z - cz, x - cx];
    const e = four(u, y - cy, rays);
    return max(e, abs(w) - (0.24 + thick * clamp01(-e / (0.5 * min(...rays)))));
  },
  at: (x, y, z) => [axis === 'z' ? x - cx : z - cz, y - cy],
});
/** Its colour: lit at the heart of it, and its facets silver. */
const starC = (q, heart = 0.9, all = false) => {
  const [u, v] = q.shape.at(q.x, q.y, q.z);
  const r = hypot(u, v);
  if (r < heart) return STARS[r < heart * 0.55 ? 0 : 1];
  if (all) return STARS[r < heart * 2 ? 1 : r < heart * 3 ? 2 : 3];
  return u * v > 0 ? SILVER[5] : SILVER[3];
};

/** One feather in a sheet: from its root to its tip across (u, v), `wide` at its widest, `t` how far down it a point lies and `o` how far to the side. */
const feather = (tag, [au, av], [bu, bv], wide, more = {}) => {
  const [du, dv] = [bu - au, bv - av];
  const long = hypot(du, dv);
  const [nu, nv] = [du / long, dv / long];
  const half = (t) => wide * min(1, 0.5 + 2 * t) * (1 - max(0, (t - 0.5) / 0.5) ** 2.4) ** 0.62;
  return {
    tag, hard: true, long, wide, tip: [bu, bv], ...more,
    place: (u, v) => [((u - au) * nu + (v - av) * nv) / long, (u - au) * nv - (v - av) * nu],
    flat(u, v) {
      const t = ((u - au) * nu + (v - av) * nv) / long;
      const o = abs((u - au) * nv - (v - av) * nu);
      if (t < 0) return max(o - wide * 0.5, -t * long);
      if (t > 1) return hypot(o, (t - 1) * long);
      return (o - half(t)) * 0.8;
    },
    half,
  };
};
/** What a feather is painted, `ramp` its four blues: one half of it lighter than the other, dark where the next one lies over it, a thin quill, and a pale tip. */
const featherC = (ramp, t, o, half) => {
  if (t > 0.82 && half - abs(o) < 0.62) return ramp[3];
  if (t < 0.22) return ramp[0];
  if (abs(o) < 0.26 && t < 0.86) return ramp[t < 0.5 ? 1 : 0];
  return ramp[(o > 0 ? 2 : 1) - (wave(t * 5 + abs(o) * 0.16, 1) < 0.14 ? 1 : 0)];
};

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const K = 2.2;
const TRUNK = loft('hide', 'y', [[-3.4, 0, 0, 3.7, 2.9, 2.9], [0.4, 0, 0, 3, 2.3, 2.3], [4, 0, 0, 3.55, 2.75, 2.5], [7.4, 0, 0.1, 4.35, 3.55, 2.8], [9.8, 0, 0, 4.7, 3.2, 2.9], [11.8, 0, 0, 4.1, 2.6, 2.6], [13.4, 0, -0.1, 2.4, 1.9, 1.9]]);
/** The comet, head and tail: where its head is on her breast, and five streams from there up over the shoulder. */
const HEART = [-1.7, 7.1];
const streams = [-1, -0.5, 0, 0.5, 1].map((o) => [[HEART[0], HEART[1], 3.6], [0.6 - o * 0.3, 8.5 + o * 0.7, 3.75], [2.6 - o * 0.6, 10.4 + o * 0.9, 3.1], [4 - o * 0.7, 12.2 + o * 0.5, 1.2]]);
const chest = () => ({
  K, box: [-7, 7, -4, 16.4, -4.4, 6.2], blend: 0.6, shell: 0.3, core: HIDE[0],
  shapes: [
    TRUNK, path('skin', [[0, 12.4, -0.3], [0, 15.6, 0]], 1.5, 1.28), pair(path('hide', [[1.4, 12.2, -0.2], [4.8, 11.5, -0.3]], 1.4, 1.85)),
    // A collar that stands open at the throat.
    { tag: 'collar', hard: true, d: (x, y, z) => max(abs(hypot(x / 1.02, z + 0.2) - 2.35 - 0.16 * (y - 12.6)) - 0.4, abs(y - 13.9) - 1.7, z > 0 ? 0.55 + 0.3 * (y - 12.4) - abs(x) : -9) },
    // The strap of her quiver.
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.3) - 0.42, abs((x * 0.86 - (y - 5.6) * 0.62) * 0.94) - 0.86, y - 12.6) },
    ...streams.map((pts, i) => ({ ...path('comet', pts, 0.62, 0.4, H), i })), star('star', [HEART[0], HEART[1], 4], [3.1, 2.3, 2.6], 1),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.5) - 0.5, abs(y + 0.1) - 1.05) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return skinC(q);
    if (tag === 'star') return starC(q, 0.85);
    if (tag === 'comet') { const t = q.shape.along(x, y, z); return t < 0.3 ? STARS[t < 0.16 ? 1 : 2] : q.shape.i % 2 ? toneAt(PLUMES[0], lit(q, 0.2)) : silver(q, 0.14); }
    if (tag === 'collar') return y > 15 ? silver(q, 0.1) : hypot(x, z) < 2.35 + 0.16 * (y - 12.6) ? toneAt(PLUMES[1], lit(q)) : leather(q, 0.12);
    if (tag === 'strap') { const v = abs((x * 0.86 - (y - 5.6) * 0.62) * 0.94); return v > 0.56 ? silver(q) : wave(x + y, 0.5) < 0.26 ? SILVER[4] : HIDE[1]; }
    if (tag === 'belt') return abs(abs(y + 0.1) - 0.86) < 0.26 ? silver(q) : wave(atan2(x, z) * 3, 1) < 0.16 ? SILVER[3] : HIDE[1];
    // Laced before, over a gap that shows the shirt; and cut in panels, with piping down the seams.
    const u = abs(x);
    if (z > 0 && y > 0.8 && y < 11.6) {
      if (u < 1.05) { const v = wrap(y, 2.4) / 2.4; const on = v * 2.1 - 1.05; return min(abs(x - on), abs(x + on)) < 0.27 ? SILVER[4] : SUEDE[0]; }
      if (u < 1.5) return HIDE[4];
    }
    const seam = 2.5 + 0.14 * abs(y - 5);
    if (abs(u - seam) < 0.24 && y > 1) return SILVER[z > 0 ? 3 : 2];
    return leather(q, (u > seam ? 0 : 0.1) + 0.04 * sin(y * 1.3));
  },
});

const hips = () => ({
  K: 1.6, box: [-5.4, 5.4, -5.4, 2.4, -4.6, 5], blend: 0.7, core: HIDE[0],
  shapes: [
    loft('hide', 'y', [[-5, 0, 0, 3.9, 3, 3.1], [-1, 0, 0, 3.6, 2.8, 2.8], [1.8, 0, 0, 3.05, 2.35, 2.35]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.7, z / 3.05) * 3.4 - 3.7 + 0.2 * y) - 0.5, abs(y + 0.3 + 0.18 * x) - 0.9) },
    // A crescent to close it.
    { tag: 'moon', hard: true, d: (x, y, z) => max(hypot(x, y + 0.4) - 1.7, 1.25 - hypot(x - 0.8, y + 0.1), abs(z - 3.6) - 0.5) }, star('star', [0.7, -0.2, 3.7], [0.9, 0.9, 0.9], 0.4),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'moon' ? silver(q, 0.2) : q.tag === 'star' ? STARS[1] : q.tag === 'belt' ? (abs(abs(q.y + 0.3 + 0.18 * q.x) - 0.74) < 0.24 ? silver(q) : HIDE[1]) : leather(q)),
});
/** Leaves of leather cut like flight feathers, that lie over the tops of her legs: the longest of them behind. */
const FLARE = loft('leaf', 'y', [[-14, 0, -0.6, 6.4, 5.2, 5.8], [-7, 0, -0.2, 5.2, 4.3, 4.6], [0.4, 0, 0, 3.75, 3, 3], [1.4, 0, 0, 3.4, 2.7, 2.7]]);
const LEAVES = 9;
const leafAt = (x, z) => { const a = (atan2(x, z) / (PI * 2)) * LEAVES + 0.5; const i = floor(a); return { i: wrap(i, LEAVES), o: (a - i - 0.5) * 2, long: 7 + 5.6 * clamp01(-cos(((i) / LEAVES) * PI * 2) * 0.6 + 0.4) }; };
const skirts = () => ({
  K: 1.7, box: [-7.4, 7.4, -14.4, 1.4, -7, 6.4], blend: 0.2, core: HIDE[0],
  shapes: [{ tag: 'leaf', hard: true, d(x, y, z) { const { i, o, long } = leafAt(x, z); const t = clamp01(-y / long); const half = min(1, 1.15 * (1 - t ** 2.6) ** 0.7); return max(abs(FLARE.d(x, y, z) - (i % 2 ? 0.34 : 0)) - 0.44, y - 0.9, -long - y, (abs(o) - half) * 1.6); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { i, o, long } = leafAt(q.x, q.z);
    const t = clamp01(-q.y / long);
    const e = min(1, 1.15 * (1 - t ** 2.6) ** 0.7) - abs(o);
    if (e < 0.24) return t > 0.62 ? SILVER[3] : HIDE[4];
    if (abs(o) < 0.1) return HIDE[t > 0.8 ? 4 : 0];
    return i % 2 ? HIDE[o > 0 ? 2 : 1] : SUEDE[o > 0 ? 2 : 1];
  },
});

/* ------------------------------------------------------------ what is on her back ------------------------------------------------------------ */

/** Small feathers over the tops of her shoulders, in two rows, from under the collar. */
const CAPELET = loft('down', 'y', [[7.6, 0, -0.5, 7, 4.6, 5.2], [10, 0, -0.4, 6.4, 4.1, 4.6], [12, 0, -0.2, 4.9, 3.2, 3.6], [13.6, 0, -0.1, 2.9, 2.3, 2.4]]);
/** Which feather of it is on top at `a` (round her) and `y`: how far down that one, how far to the side of its quill, and how wide it is there. */
const shingle = (a, y) => {
  for (const [row, top, long, n] of [[0, 14, 3.6, 11], [1, 12.4, 5, 13]]) {
    const t = (top - y) / long;
    if (t < 0) continue;
    const u = (a / (PI * 2)) * n + row * 0.5;
    const o = (u - floor(u) - 0.5) * 2;
    const half = (1 - max(0, (t - 0.5) / 0.5) ** 2.2) ** 0.6;
    if (t < 1 && abs(o) < half * 1.02) return { row, t, o, half, i: floor(u) };
  }
  return null;
};
const mantle = () => ({
  K: 2, box: [-7.8, 7.8, 7.2, 14.4, -6.4, 5.4], blend: 0.2, core: PLUMES[1][0],
  shapes: [{ tag: 'down', hard: true, d(x, y, z) {
    const s = shingle(atan2(x, z), y);
    // Open before, where the comet is.
    return max(abs(CAPELET.d(x, y, z) - (s ? 0.5 * s.t + (s.row ? 0 : 0.35) : 0)) - 0.42, y - 13.9, s ? -9 : 0.6, z > 0 ? 2.6 + 0.32 * (13 - y) - abs(x) : -9);
  } }],
  paint(q) {
    if (q.d > 0) return 0;
    const s = shingle(atan2(q.x, q.z), q.y);
    return s ? featherC(PLUMES[s.row], s.t, s.o * 1.7, s.half * 1.7) : PLUMES[2][0];
  },
});

/** One of the two tails, the one on +x, from between her shoulders to her calves: feathers in five rows, each over the one below it. `TAILS`: where it is held, and what of it would be the first through the floor. */
const TAIL = 35;
export const TAILS = { at: [0, 10.6, 0], long: TAIL, low: [[2.3, -TAIL - 1.8, -4.8], [4.6, -TAIL - 1.8, -4.4], [6.9, -TAIL - 1.6, -3.2], [8.4, -27, -2.6], [0, -27, -4.8]] };
const back = (x, y) => -3.3 - 0.055 * min(24, -y) - 0.5 * sin(clamp01(-y / 14) * PI) + 0.055 * max(0, x - 1) ** 2;
const QUILLS = [];
{
  const row = (n, r, ax, bx, ay, long, wide) => { for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) : 0.5; QUILLS.push(feather('quill', [ax[0] + (ax[1] - ax[0]) * f, ay], [bx[0] + (bx[1] - bx[0]) * f, ay - long * (1 - 0.13 * abs(f - 0.55) * 2)], wide, { row: r, lie: (4 - r) * 0.36 + (i % 2) * 0.18 })); } };
  row(2, 4, [2.4, 4.8], [2.3, 6.8], -13, TAIL - 13, 2.5);
  row(3, 3, [1.6, 5.4], [1.7, 7], -11, 15, 2.1);
  row(3, 2, [1.4, 5], [1.5, 6.4], -6, 11.6, 1.95);
  row(2, 1, [1.4, 4], [1.6, 5.2], -2, 10, 2.2);
  row(2, 0, [1.1, 3], [1.4, 4.2], 1.4, 8.4, 2.1);
  for (const f of QUILLS) f.d = (x, y, z) => { const t = clamp01(f.place(x, y)[0]); return max(f.flat(x, y), abs(z - back(x, y) + f.lie + 0.5 * t * t) - 0.36); };
}
const tail = () => ({
  K: 1.75, box: [-0.6, 9.6, -TAIL - 2.6, 2, -8.2, 0.4], blend: 0.1, core: PLUMES[2][0],
  shapes: [
    ...QUILLS, path('silver', [[-0.4, 0.9, -3.6], [3.4, 0.9, -3.3]], 0.62, 0.62, H),
    // A star at the tip of each of the long ones.
    ...QUILLS.filter((f) => f.row === 4).map(({ tip: [x, y] }) => star('star', [x, y + 0.4, back(x, y) - 0.5], [1.5, 1.1, 1.9], 0.4)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'silver') return silver(q);
    if (q.tag === 'star') return starC(q, 0.6, true);
    const f = q.shape;
    const [t, o] = f.place(q.x, q.y);
    // By the ends of them it is dark out, and there are stars in it.
    if (f.row > 2 && t > 0.35) { const c = vnoise(floor(q.x * 1.6) * 7.3, floor(q.y * 1.6) * 5.1, 3, 1511); if (c > 0.9 && abs(o) > 0.3 && f.half(t) - abs(o) > 0.4) return STARS[c > 0.95 ? 1 : 3]; }
    return featherC(PLUMES[f.row], t, o, f.half(t));
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const FACE = skull({ nose: 0.42, brow: 0.34, wide: 0.82, ears: false });
export const EYE = [1.36, 4.15];
const head = () => ({
  K: 3, box: [-8.4, 8.4, -3.4, 9.6, -4.8, 4.8], blend: 0.6, core: SKIN[1],
  shapes: [
    path('neck', [[0, -2.4, -0.1], [0, 1.6, -0.1]], 1.25, 1.3), ...FACE, ell('skin', [0, 0.95, 2.35], [0.95, 0.85, 1]), path('lip', [[-0.66, 1.92, 3.15], [0, 1.88, 3.4], [0.66, 1.92, 3.15]], 0.3, 0.3),
    // Ears that have never been under a hood and out of the wind: there is a slit for each.
    ...both((s) => [path('ear', [[s * 2.6, 3.7, -0.4], [s * 4.6, 4.8, -1.3], [s * 8, 7.4, -3]], 0.95, 0.14, H), hoop('silver', [s * 5.6, 5.7, -1.8], 0.6, 0.22, 'x', H)]),
    ...both((s) => path('hair', [[s * 1.6, 8, 2.6], [s * 2.6, 5.6, 2.6], [s * 2.75, 2.4, 2.4], [s * 2.3, -0.6, 2.9], [s * 2.7, -3, 2.5]], 0.72, 0.24)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'silver') return silver(q, 0.1);
    if (tag === 'hair') return hairC(q);
    const u = abs(x);
    if (z > 1.5 && tag !== 'ear') {
      if (tag === 'lip' || (u < 0.8 - abs(y - 1.9) * 0.8 && abs(y - 1.9) < 0.34)) return y > 1.94 ? 0x8a3a34 : 0xb85a4c;
      const v = y - EYE[1];
      if (abs(u - 1.42) < 0.84 && abs(v) < 0.4) return abs(u - 1.3) < 0.4 ? STARS[2] : 0xf2f7ff;
      // Narrowed, and lined against the light.
      if (u > 0.5 && u < 2.9 + v * 0.4 && v > 0 && v < 0.62 + 0.24 * max(0, u - 1.8)) return HIDE[1];
      if (u > 0.55 && u < 2.7 && abs(y - 5.5 - 0.3 * min(1.4, u - 0.55)) < 0.24) return HAIR[1];
      // Three stars under the eye she shoots with, that were put there with a needle.
      if (x < 0 && min(hypot(x + 1.2, y - 2.95), hypot(x + 1.95, y - 2.75), hypot(x + 2.45, y - 3.2)) < 0.24) return 0x2a62b8;
    }
    return skinC(q, tag === 'ear' ? 0.04 : 0.1);
  },
});
const hairC = (q, more = 0) => toneAt(HAIR, clamp01(0.4 + 0.4 * vnoise(q.x * 2.4, q.y * 0.3, q.z * 2.4, 1503) + 0.24 * q.ny - 0.4 * q.crease + more));

/** The hood: open before to a point over her brow, drawn out behind to another, and a star that stands over all of it. */
const COWL = [ell('hood', [0, 4.9, -0.9], [3.85, 5, 4.7]), path('hood', [[0, 7.4, -2.6], [0, 9.6, -5.4], [0, 10.6, -8.6], [0, 9.4, -11.6]], 2.9, 0.3), loft('hood', 'y', [[-3.6, 0, -0.4, 4.4, 3.4, 4.2], [-1.4, 0, -0.4, 3.4, 3, 3.8], [1.4, 0, -0.6, 3.5, 3.2, 4.2]])];
const mouthOf = (x, y) => abs(x) - (y > 1.6 ? 2.75 * (1 - clamp01((y - 1.6) / 7.2) ** 2) : 2.75 - 0.2 * (1.6 - y) ** 1.3);
const hood = () => ({
  K: 2.3, box: [-4.8, 4.8, -3.4, 14.4, -12.6, 5.8], blend: 0.8, core: HIDE[0],
  shapes: [
    ...COWL.map((s) => cut(s, (x, y, z) => (z > 0.2 ? -mouthOf(x, y) : -9))),
    { tag: 'edge', hard: true, d: (x, y, z) => { let d = 9; for (const s of COWL) d = min(d, s.d(x, y, z)); return max(abs(d) - 0.42, abs(mouthOf(x, y) - 0.3) - 0.36, 0.4 - z); } },
    path('silver', [[0, 9.8, -11], [0, 8.8, -12.2]], 0.5, 0.34, H), star('star', [0, 9.6, 4.1], [4.4, 2.1, 2.7], 0.9),
    hoop('silver', [-3.9, 5.6, 0.9], 0.62, 0.3, 'x', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'star') return starC(q, 0.8);
    if (tag === 'silver' || tag === 'edge') return silver(q, 0.16);
    if (mouthOf(x, y) < -0.05 && z > -1) return HIDE[0];
    // Piping: over the crown of it, and from each temple round behind.
    if (abs(x) < 0.26 && y > 7) return SILVER[4];
    const s = y - 5.4 - 0.2 * z;
    if (abs(s) < 0.22 && z < 1.6 && z > -5.6) return SILVER[3];
    return leather(q, (s > 0 ? 0.1 : -0.02) + 0.05 * (vnoise(y * 0.8, z * 0.8, 1, 1505) - 0.5));
  },
});
/** Her sighting glass, from its hinge at her temple: down, it is before the eye she shoots with. */
export const GLASS = { up: -1.8, at: [-4.4, 5.6, 0.9], eye: [3.05, -1.35, 4.4], wide: 1.55 };
const glass = () => ({
  K: 3, box: [-0.8, 5, -3.2, 0.8, -0.8, 5.4], blend: 0.1, core: SILVER[1],
  shapes: [
    path('silver', [[0, 0, 0], [-0.1, -0.3, 2.6], [0.9, -0.9, 4.3], [GLASS.eye[0] - GLASS.wide, GLASS.eye[1], GLASS.eye[2]]], 0.34, 0.26, H), ell('silver', [0, 0, 0], [0.6, 0.6, 0.6], H),
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(x - GLASS.eye[0], y - GLASS.eye[1]) - GLASS.wide) - 0.26, abs(z - GLASS.eye[2]) - 0.4) },
    { tag: 'lens', hard: true, d: (x, y, z) => max(min(abs(hypot(x - GLASS.eye[0], y - GLASS.eye[1]) - 0.62) - 0.13, abs(x - GLASS.eye[0]) - 0.13, abs(y - GLASS.eye[1]) - 0.13), hypot(x - GLASS.eye[0], y - GLASS.eye[1]) - GLASS.wide, abs(z - GLASS.eye[2]) - 0.18) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lens' ? STARS[2] : silver(q, 0.2)),
});
/** A length of her plait, and the end of it. */
export const PLAIT = { at: [0, 1.2, -4], long: 4.2, links: 6 };
const strand = (k, y0, y1, r) => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; const a = t * PI * 2 + (k / 3) * PI * 2; pts.push([cos(a) * 0.72 * r, y0 + (y1 - y0) * t, sin(a) * 0.5 * r]); } return path('hair', pts, 0.78 * r, 0.78 * r, H); };
const plait = () => ({ K: 2.4, box: [-1.8, 1.8, -PLAIT.long - 0.8, 0.8, -1.6, 1.6], blend: 0.1, core: HAIR[0], shapes: [0, 1, 2].map((k) => strand(k, 0.2, -PLAIT.long - 0.2, 1)), paint: (q) => (q.d > 0 ? 0 : hairC(q, 0.06)) });
const tuft = () => ({
  K: 2.4, box: [-1.8, 1.8, -6, 0.8, -1.6, 1.6], blend: 0.4, core: HAIR[0],
  shapes: [path('hair', [[0, -0.6, 0], [0.3, -2.8, 0.1], [-0.1, -5.6, -0.1]], 1, 0.18), hoop('silver', [0, -0.4, 0], 0.8, 0.42, 'y', { hard: true, h: 0.8 }), star('star', [0, -0.5, -1.15], [1, 0.9, 1.2], 0.3)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'silver' ? silver(q, 0.1) : q.tag === 'star' ? STARS[1] : hairC(q, 0.1)),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

/** A feather that lies any way at all: from `a` to `b`, the flat of it along `n`, its tip bent `curl` toward that. */
const plume = (tag, a, b, n, wide, more = {}) => {
  const v = b.map((c, i) => c - a[i]);
  const long = hypot(...v);
  const u = v.map((c) => c / long);
  const w = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
  const wl = hypot(...w);
  const m = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]].map((c) => c / wl);
  const f = feather(tag, [0, 0], [0, long], wide, more);
  const into = (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]]; return [(p[0] * w[0] + p[1] * w[1] + p[2] * w[2]) / wl, p[0] * u[0] + p[1] * u[1] + p[2] * u[2], p[0] * m[0] + p[1] * m[1] + p[2] * m[2]]; };
  return { ...f, on: (x, y, z) => { const [s, t] = into(x, y, z); return f.place(s, t); }, d(x, y, z) { const [s, t, h] = into(x, y, z); const k = clamp01(t / long); return max(f.flat(s, t), abs(h - (more.curl || 0) * k * k) - 0.34); } };
};
const plumeC = (q) => { const [t, o] = q.shape.on(q.x, q.y, q.z); const e = q.shape.half(t) - abs(o); return q.shape.blue == null ? (abs(o) < 0.2 ? SILVER[1] : e < 0.4 && t > 0.6 ? SILVER[5] : SILVER[o > 0 ? 4 : 3]) : featherC(PLUMES[q.shape.blue], t, o, q.shape.half(t)); };

const arm = (s) => () => ({
  K, box: [-3.2, 3.2, -11.2, 3, -3.2, 3.2], blend: 0.7, shell: 0.3, core: HIDE[0],
  shapes: [
    worked(loft('suede', 'y', [[-10.6, 0, 0, 1.45, 1.55, 1.55], [-6, 0, 0, 1.6, 1.75, 1.7], [-2, s * 0.1, 0, 1.85, 1.95, 1.95], [1, 0, 0, 1.75, 1.85, 1.85], [2.2, 0, 0, 1, 1.2, 1.2]]), (x, y, z) => 0.12 * sin((y + 0.4 * x + 0.3 * z) * 2.4)),
    hoop('silver', [0, -5.4, 0], 1.72, 0.3, 'y', { hard: true, h: 0.5 }), hoop('silver', [0, -6.8, 0], 1.68, 0.3, 'y', { hard: true, h: 0.5 }),
    // Her other shoulder has only leather on it, and two feathers.
    ...(s < 0 ? [ell('hide', [-0.5, 0.2, 0], [2.35, 2.2, 2.5]), plume('plume', [-1.8, 1, 0.8], [-3, -5.6, 1.5], [-1, 0, 0.2], 1.1, { blue: 0 }), plume('plume', [-1.9, 1, -0.9], [-3, -6.6, -1.5], [-1, 0, -0.2], 1.1, { blue: 1 })] : []),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'silver' ? silver(q) : q.tag === 'plume' ? plumeC(q) : q.tag === 'hide' ? leather(q, 0.1) : suede(q)),
});
/** The comet's round head, beaten in flutes that run from the star before it, and its tail streaming out behind: silver and blue by turns. */
const pauldron = () => ({
  K: 2, box: [-3.4, 11.4, -5.4, 9.6, -10, 5], blend: 0.3, core: SILVER[0],
  shapes: [
    { tag: 'dome', hard: true, d: (x, y, z) => max(abs(hypot((x - 0.5) / 3.3, (y - 0.2) / 3.2, z / 3.4) * 3.3 - 3.3) - 0.42, -1.9 - 0.42 * x - y) },
    ...[[[1.2, -0.6, -2], [6.4, -1, -8.4], 1.15, 0], [[1.8, 0.8, -1.8], [8.8, 2, -8], 1.35, null], [[2, 1.8, -1.2], [10, 4.8, -6], 1.4, 0], [[1.6, 2.6, -0.8], [8.6, 7.6, -4.6], 1.35, null], [[0.6, 2.9, -0.8], [5.2, 9, -4.4], 1.1, 0]].map(([a, b, w, blue]) => plume('plume', a, b, [0.5, 0.2, 0.8], w, { blue, curl: 0.8 })),
    star('star', [2.2, 0.3, 3.1], [3, 2.2, 2.4], 0.9),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'plume') return plumeC(q);
    if (q.tag === 'star') return starC(q, 0.85);
    if (-1.9 - 0.42 * q.x - q.y > -0.55) return SILVER[5];
    return SILVER[wave(atan2(q.y - 0.3, (q.x - 2.2) - (q.z - 3.1)) * 1.6) < 0.3 ? 2 : q.ny > 0.3 ? 4 : 3];
  },
});
/** Laced inside the arm; and on the one the string goes by, a guard of silver feathers. */
const fore = (s) => () => ({
  K: 2.5, box: [-3.6, 3.6, -11, 2.4, -3, 3], blend: 0.4, core: HIDE[0],
  shapes: [
    loft('hide', 'y', [[-9.7, 0, 0, 1.15, 1.25, 1.25], [-8.6, 0, 0, 1.3, 1.4, 1.4], [-5, 0, 0, 1.45, 1.55, 1.6], [-0.6, 0, 0, 1.65, 1.75, 1.8], [0.4, 0, 0, 1.8, 1.9, 1.95]]), loft('suede', 'y', [[-0.4, 0, 0, 1.5, 1.6, 1.6], [1.4, 0, 0, 1.4, 1.5, 1.5]], H),
    hoop('silver', [0, -9.2, 0], 1.22, 0.36, 'y', { hard: true, h: 0.6 }), hoop('silver', [0, 0, 0], 1.75, 0.34, 'y', { hard: true, h: 0.55 }),
    ...(s > 0 ? [plume('plume', [1.35, -8.6, 0], [2.3, 0.6, 0], [1, 0.1, 0], 0.95), plume('plume', [1, -8.4, 0.9], [1.5, -2.4, 1.7], [0.7, 0.1, 0.7], 0.7, { blue: 0 }), plume('plume', [1, -8.4, -0.9], [1.5, -2.4, -1.7], [0.7, 0.1, -0.7], 0.7, { blue: 0 })] : [star('star', [-1.6, -4.4, 0], [2, 1.2, 1.7], 0.4, 'x')]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'silver') return silver(q);
    if (q.tag === 'plume') return plumeC(q);
    if (q.tag === 'star') return starC(q, 0.55);
    if (q.tag === 'suede') return suede(q);
    const a = atan2(q.z, -s * q.x) * 1.5;
    if (abs(a) < 0.62) { const v = wrap(q.y, 1.3) / 1.3; const on = v * 1.2 - 0.6; return min(abs(a - on), abs(a + on)) < 0.2 ? SILVER[4] : HIDE[0]; }
    return abs(q.y + 7.4) < 0.24 || abs(q.y + 6.4) < 0.24 ? SILVER[3] : leather(q, 0.06);
  },
});
/** Her shooting gloves, their finger ends capped in silver. */
const hand = (s) => () => ({ K: 2.9, box: [-2.4, 2.4, -2.6, 2.4, -2.6, 2.6], blend: 0.5, core: HIDE[0], shapes: fist(s, 0.78), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.x * s < -0.3 && q.y > -0.7 ? silver(q, 0.16) : q.tag === 'finger' ? suede(q, 0.06) : leather(q, 0.16)) });

const thigh = (s) => () => ({
  K: 1.8, box: [-3.4, 3.4, -15.2, 2.4, -3.4, 3.4], blend: 0.8, core: HIDE[0],
  shapes: [loft('suede', 'y', [[-14.8, 0, 0, 1.55, 1.7, 1.65], [-12, 0, 0, 1.75, 1.9, 1.8], [-6, s * 0.1, 0, 2.2, 2.35, 2.3], [0, 0, 0, 2.5, 2.7, 2.75], [1.6, 0, 0, 2.2, 2.4, 2.5]]), hoop('hide', [0, -9.4, 0], 2, 0.3, 'y', { hard: true, h: 0.8 }), slab('hide', [s * 2.3, -9.6, 0.2], [0.5, 1.7, 1], 0.4, H)],
  paint: (q) => { if (q.d > 0) return 0; const a = atan2(q.z, s * q.x); return q.tag === 'hide' ? (abs(abs(q.y + 9.4) - 0.6) < 0.2 ? SILVER[3] : HIDE[1]) : abs(a) < 0.1 ? STARS[3] & 0xffffff : abs(a) < 0.26 ? silver(q) : toneAt(HIDE, lit(q, abs(a) > 1.9 ? -0.06 : 0.08)); },
});
/** Soft to the calf and folded over there in points, with a star over the knee. */
const BOOT = loft('boot', 'y', [[-13.8, 0, 0, 1.15, 1.25, 1.25], [-10, 0, 0, 1.3, 1.35, 1.5], [-5, 0, -0.1, 1.75, 1.75, 2.1], [-0.6, 0, 0, 1.75, 1.9, 1.8], [1.2, 0, 0.1, 1.55, 1.8, 1.5]]);
const fold = (x, z) => -6.4 + 2.6 * abs(wrap((atan2(x, z) / (PI * 2)) * 6 + 0.5, 1) - 0.5) * 2;
const shin = (s) => () => ({
  K: 2.3, box: [-3.2, 3.2, -14.4, 4.2, -3.2, 3.9], blend: 0.6, core: HIDE[0],
  shapes: [
    worked(BOOT, (x, y, z) => 0.13 * clamp01((-y - 7) / 3) * sin(y * 2.2 + 0.5 * x + 0.4 * z)), { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(BOOT.d(x, y, z) - 0.55 - 0.1 * (y + 2)) - 0.34, y + 1.6, fold(x, z) - y) },
    star('star', [0, 0.5, 2.2], [3.2, 1.9, 2.9], 0.8),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'star') return starC(q, 0.75);
    if (q.tag === 'cuff') return q.y - fold(q.x, q.z) < 0.5 || q.y > -2.1 ? silver(q, 0.1) : suede(q, 0.1);
    return q.y > -1.4 ? toneAt(HIDE, lit(q, 0.06)) : leather(q, 0.1);
  },
});
/** A long toe, capped in silver; and at the heel a wing. */
const foot = (s) => () => ({
  K: 2.5, box: [-4, 4, -2.9, 6, -5.6, 8], blend: 0.4, core: HIDE[0],
  shapes: [
    ...[path('boot', [[0, 0.9, -0.3], [0, -0.8, -0.2]], 1.2, 1.4), path('boot', [[0, -1.4, -1], [0, -1.4, 1.8], [0, -1.7, 4.4]], 1.3, 0.85), path('silver', [[0, -1.75, 4.2], [0, -1.7, 6], [0, -1, 7.4]], 0.92, 0.2, H)].map((o) => cut(o, (x, y) => -2.79 - y)),
    ...[[[1.3, -0.6, -1.4], [2.2, 1.2, -4.8], 0.75], [[1.3, 0, -1.2], [2.5, 3.2, -4.6], 0.9], [[1.3, 0.5, -0.8], [2.5, 5, -3.4], 0.95]].map(([a, b, w]) => plume('plume', [a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], [s, 0, 0.2], w)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'silver' ? silver(q, 0.1) : q.tag === 'plume' ? plumeC(q) : q.y < -2.4 ? SEAM : leather(q, 0.14)),
});

/* ------------------------------------------------------------ what she carries ------------------------------------------------------------ */

/** Her quiver, from where it hangs at her hip: the mouth of it, and which way it lies. */
export const QUIVER = { at: [-5.1, 1.6, -0.8], top: [-0.9, 1.4, 1], foot: [-1.7, -14.4, -4.6] };
const [QT, QF] = [QUIVER.top, QUIVER.foot];
const QV = QF.map((c, i) => c - QT[i]);
const QL = hypot(...QV);
/** Along it, 0 at the mouth and 1 at the foot; and how far off its middle. */
const inQuiver = (x, y, z) => { const p = [x - QT[0], y - QT[1], z - QT[2]]; const t = (p[0] * QV[0] + p[1] * QV[1] + p[2] * QV[2]) / QL ** 2; return [t, hypot(p[0] - QV[0] * t, p[1] - QV[1] * t, p[2] - QV[2] * t)]; };
const SHAFTS = [[0, 0, 7.4], [0.75, 0.2, 6.4], [-0.6, 0.55, 8.2], [0.3, -0.75, 8.6], [-0.65, -0.5, 6.8], [0.6, 0.85, 7.8]].map(([a, b, long]) => { const n = QV.map((c) => -c / QL); const base = [QT[0] + a, QT[1], QT[2] + b]; return [base, base.map((c, i) => c + n[i] * long)]; });
/** The one of them that is next: its nock, from where the quiver hangs; and the way it lies. */
export const NEXT = { nock: SHAFTS[2][1], way: QV.map((c) => c / QL) };
const quiver = () => ({
  K: 2, box: [-5, 2.4, -16, 11.4, -7.4, 6], blend: 0.1, core: HIDE[0],
  shapes: [
    { tag: 'tube', hard: true, d: (x, y, z) => { const [t, r] = inQuiver(x, y, z); const R = 1.55 - 0.35 * t; return max(t < 0.03 ? abs(r - R) - 0.3 : r - R, -t * QL, (t - 1) * QL); } },
    { tag: 'band', hard: true, d: (x, y, z) => { const [t, r] = inQuiver(x, y, z); let d = 9; for (const [at, h] of [[0.02, 0.6], [0.34, 0.36], [0.9, 1.3]]) d = min(d, max(abs(r - 1.6 + 0.35 * t) - 0.34, abs(t - at) * QL - h)); return d; } },
    { ...star('star', [QT[0] + QV[0] * 0.6 - 1.5, QT[1] + QV[1] * 0.6, QT[2] + QV[2] * 0.6], [2.8, 1.2, 2.8], 0.5, 'x') }, path('strap', [[1.6, 1.6, 0.4], [-0.6, -2.6, -0.6]], 0.5, 0.5, H),
    ...SHAFTS.flatMap(([a, b], i) => [path('shaft', [a, b], 0.26, 0.26, H), ell('nock', b, [0.34, 0.5, 0.34], H), ...[0, 1, 2].map((k) => { const t = (k / 3) * PI * 2 + i; const u = [cos(t), 0.1, sin(t)]; const mid = [0.45, 0.93].map((f) => a.map((c, j) => c + (b[j] - c) * f)); return { tag: 'vane', hard: true, i: k, d(x, y, z) { const p = [x - mid[0][0], y - mid[0][1], z - mid[0][2]]; const v = mid[1].map((c, j) => c - mid[0][j]); const L = hypot(...v); const s = (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]) / L; const o = p[0] * u[0] + p[1] * u[1] + p[2] * u[2] - s * (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / L; const w = sqrt(max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - s * s - o * o)); return max(-s, s - L, -o, o - 0.3 - 0.75 * (1 - clamp01(s / L)) ** 0.7, w - 0.24); } }; })]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    if (tag === 'band') return silver(q, 0.08);
    if (tag === 'star') return starC(q, 0.7);
    if (tag === 'strap') return HIDE[1];
    if (tag === 'shaft') return SILVER[4];
    if (tag === 'nock') return STARS[1];
    if (tag === 'vane') return q.shape.i ? PLUMES[1][2] : PLUMES[0][3];
    const [t] = inQuiver(q.x, q.y, q.z);
    return t < 0.03 ? HIDE[0] : wave(t * 9 + atan2(q.z, q.x) / 6.28) < 0.12 ? SILVER[2] : leather(q, 0.08);
  },
});

/**
 * Her bow, from the grip of it: string to -z. `curve`: how far forward a limb is at each height; where the string is tied; where the arrow goes by; and how far
 * back and in the tips come at the end of a whole draw.
 */
const CURVE = [[0, 0], [4, 0.1], [9, 1.7], [16, 2.3], [23, -0.7], [28, -4.4], [31, -6.9], [33, -6.6], [34.4, -5.2]];
export const BOW = { tip: [31.2, -7.2], rest: 2, long: 34.4, back: 5.2, down: 2.2 };
const curveAt = (y) => { const v = abs(y); let i = 1; while (i < CURVE.length - 1 && CURVE[i][0] < v) i++; const [a, b] = [CURVE[i - 1], CURVE[i]]; const t = clamp01((v - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); };
/** How far a point of a limb, `y` from the grip, goes as it is drawn right back: { out: [x, y, z] in units }. */
export const flex = (x, y, z, out) => { out[0] = 0; const t = min(1.1, abs(y) / BOW.tip[0]); out[1] = -Math.sign(y) * BOW.down * t ** 2.6; out[2] = -BOW.back * max(0, (t - 0.14) / 0.86) ** 2; };
/** The seven stars along a limb: how high, how far before it, how big. */
export const SEVEN = [[7, 2.6, 1.15], [11, 2.2, 0.9], [15, 2.8, 1.3], [19, 2.4, 0.95], [22.6, 3.1, 1.15], [26, 2.7, 0.9], [29.4, 3.2, 1.05]].map(([y, off, big]) => [y, curveAt(y) + off, big]);
const bow = () => ({
  K: 2.8, box: [-2.6, 2.6, -BOW.long - 1.4, BOW.long + 1.4, -9.4, 6.4], blend: 0.1, core: HIDE[0],
  shapes: [
    { tag: 'limb', hard: true, d(x, y, z) { const v = abs(y); const t = v / BOW.long; const slope = (curveAt(v + 0.5) - curveAt(v - 0.5)); const e = (abs(z - curveAt(y)) / sqrt(1 + slope * slope)) - (1.25 - 0.72 * t - (v < 3.4 ? 0.25 : 0)); return max(e, abs(x) - (v < 3.4 ? 0.95 : 1.15 - 0.6 * t), (e + abs(x) - (1.1 - 0.6 * t)) * 0.72, v - BOW.long); } },
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.08, abs(y) - 3.2) },
    ...[-1, 1].flatMap((s) => [
      path('thread', SEVEN.map(([y, z]) => [0, y * s, z]), 0.24, 0.2, H), ...SEVEN.map(([y, z]) => path('silver', [[0, y * s, curveAt(y)], [0, y * s, z]], 0.24, 0.24, H)),
      ...[4.2, 13, 24.4].map((y) => ({ tag: 'silver', hard: true, d: (x, v, z) => max(abs(z - curveAt(v)) - 1.5 + 0.03 * y, abs(x) - 1.5 + 0.03 * y, abs(v - y * s) - 0.42) })),
      // A crescent for the string to be tied to; and a leaf of silver over the riser.
      { tag: 'silver', hard: true, d: (x, y, z) => { const v = y * s; const r = hypot(v - 32, z + 6.6); return max(r - 2.3, 1.7 - hypot(v - 32.7, z + 5.6), abs(x) - 0.62); } }, plume('leaf', [0, 4.4 * s, 0.9], [0, 13 * s, 4.4], [1, 0, 0], 0.9),
    ]),
    // The rest for the arrow, and the glass over it.
    ell('silver', [0.9, BOW.rest - 0.8, 0.7], [0.9, 0.3, 0.9], H), { tag: 'silver', hard: true, d: (x, y, z) => max(abs(hypot(x - 1.1, y - BOW.rest - 1.9) - 1) - 0.24, abs(z - 0.4) - 0.36) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'silver' || tag === 'thread') return silver(q, 0.16);
    if (tag === 'leaf') return plumeC(q);
    if (tag === 'grip') return wave(y * 0.8 + atan2(x, z) / 6.28) < 0.3 ? SILVER[4] : SUEDE[1];
    // Backed in silver; the rest of it yew the blue of midnight, with the grain down it.
    const o = z - curveAt(y);
    if (o > 0.42 - 0.3 * (abs(y) / BOW.long)) return SILVER[abs(x) > 0.5 ? 3 : 4];
    return wave(y * 0.09 + 0.3 * sin(y * 0.3) + z * 0.3) < 0.2 ? PLUMES[2][2] : HIDE[abs(x) > 0.7 ? 3 : 4];
  },
});
/** One of the seven, by itself: they light as she draws. And a thread of its string, one unit long. */
const spark = () => ({ K: 4, box: [-0.8, 0.8, -1.9, 1.9, -1.5, 1.5], blend: 0.1, core: STARS[0], shapes: [star('star', [0, 0, 0], [1.8, 1.35, 1.8], 0.55, 'x')], paint: (q) => (q.d > 0 ? 0 : STARS[hypot(q.y, q.z) < 0.5 ? 0 : hypot(q.y, q.z) < 0.9 ? 1 : 2]) });
const string = () => ({ K: 4, box: [-0.3, 0.3, -1, 0, -0.3, 0.3], blend: 0.1, core: STARS[1], shapes: [{ tag: 'string', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.16, abs(y + 0.5) - 0.6) }], paint: () => STARS[1] });

/** An arrow, its nock at (0, 0, 0) and its point along +z: three blue feathers, and a star for a head. */
export const ARROW = 28.6;
const arrow = () => ({
  K: 3, box: [-2.2, 2.2, -2.2, 2.2, -0.6, ARROW + 0.6], blend: 0.1, core: SILVER[2],
  shapes: [
    path('shaft', [[0, 0, 0], [0, 0, ARROW - 4]], 0.27, 0.27, H), ell('nock', [0, 0, 0], [0.4, 0.4, 0.5], H),
    ...[0, 1, 2].map((k) => { const a = (k / 3) * PI * 2 + PI / 2; const [c, s] = [cos(a), sin(a)]; return { tag: 'vane', hard: true, i: k, d: (x, y, z) => { const o = x * c + y * s; const w = abs(y * c - x * s); const t = (z - 1) / 6; return max(-t * 6, (t - 1) * 6, -o, o - 0.3 - 1.4 * (1 - clamp01(t)) ** 0.7 * min(1, 0.4 + t * 4), w - 0.2); } }; }),
    { tag: 'head', hard: true, d: (x, y, z) => { const v = z - (ARROW - 4.2); const r = min(hypot(x, y * 2.4), hypot(y, x * 2.4)); return max((((r / 2) ** 0.6 + (abs(v) / (v > 0 ? 4.2 : 2.4)) ** 0.6) ** 1.4 - 1) * 1, -9); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'head' ? STARS[hypot(q.x, q.y) < 0.5 ? 0 : 1] : q.tag === 'nock' ? STARS[0] : q.tag === 'vane' ? PLUMES[0][q.shape.i ? 2 : 3] : SILVER[q.ny > 0 ? 5 : 3]),
});
/** The light one leaves behind it, from its nock back; and a star that lies on the floor, a metre to its points. */
const wake = () => ({
  K: 1, box: [-6, 6, -6, 6, -70, 2], blend: 0.1, core: STARS[1],
  shapes: [[0, 0, 2, 68], [2.2, 1.2, 1.2, 46], [-2, 1.6, 1.1, 40], [0.4, -2.4, 1.1, 34]].map(([x, y, r, long]) => path('wake', [[0, 0, 1], [x, y, -long * 0.4], [x * 1.6, y * 1.6, -long]], r, 0.3, H)),
  paint(q) { if (q.d > 0) return 0; const t = -q.z / 68; return STARS[t < 0.12 ? 0 : t < 0.3 ? 1 : t < 0.55 ? 2 : t < 0.8 ? 3 : 4]; },
});
const mark = () => ({
  K: 1, box: [-28, 28, -0.6, 0.8, -28, 28], blend: 0.1, core: STARS[1],
  shapes: [{ tag: 'mark', hard: true, d: (x, y, z) => max(min(four(x, z, [27, 27, 27]), abs(hypot(x, z) - 17) - 0.7), abs(y) - 0.5) }],
  paint: (q) => { if (q.d > 0.2) return 0; const r = hypot(q.x, q.z); return STARS[r < 4 ? 0 : r < 9 ? 1 : r < 16 ? 2 : 3]; },
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, mantle, head, hood, glass, plait, tuft, pauldron, quiver, bow, spark, string, arrow, wake, mark };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function serethaForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  list.push(['tailR', () => carveForm(tail()), { twin: 'tailL' }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], SERETHA_U, list));
}
