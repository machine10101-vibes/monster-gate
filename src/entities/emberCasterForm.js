import {
  BAKED, CIN_U, CRUST, DEEP, FIRE, HOT, IRON, RED, SCORCHED, WHITE, crust, flame, flameC, ironC, joinCinder, melt, molten,
} from './cinderForm.js';
import { clamp01, ell, hoop, less, links, loft, path, plates, ramp01, toneAt, vnoise } from './giantForm.js';
import { cut, lit } from './manForm.js';

/**
 * The Ember Caster, carved in pieces of the stuff of src/entities/cinderForm.js: whoever used to keep the fires of the deep, burnt
 * down to a wick. A long robe gone to ash and still smouldering along every edge, flakes of it standing up round the shoulders like
 * the pages of a burnt book; long black hands; and where there was a head, an iron fire-basket with a face in the fire.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

/** Each joint from the one it hangs on. */
export const CASTER_BONES = {
  hip: 23.3, waist: 1.4, neck: [0, 14.4, 1.5], shoulder: [6, 12.2, -0.2], arm: 9.8, grip: 9.8, wrist: 9.8, leg: [2.5, 0, 0], thigh: 10.4, shin: 10, sole: 2.6,
};

const ASH = [0x1c1310, 0x3a2a22, 0x5f4a3d, 0x866c5b, 0xac907a, 0xd2b8a0];
const SCALES = plates(4.6, 511, 1.2);
const COALS = plates(3, 512, 1);

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
/** A flake of burnt cloth from `a` along `dir`, its face toward `out`: `L` long, `W` to either side at its widest, bent back by `curl` at the tip. */
function flake(a, dir, out, L, W, curl = 0, s = 0) {
  const w = unit(dir);
  const k = out[0] * w[0] + out[1] * w[1] + out[2] * w[2];
  const n = unit(out.map((v, i) => v - k * w[i]));
  const v = cross(w, n);
  const at = (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]]; return [w, v, n].map((o) => p[0] * o[0] + p[1] * o[1] + p[2] * o[2]); };
  const wide = (t) => W * min(1, 0.72 + t * 0.9, (1.08 - t) * 2) - 0.5 * vnoise(t * L * 0.9, s * 7, 1, 513);
  const rim = (x, y, z) => { const [u, c] = at(x, y, z); return min(L - u - 0.9 * vnoise(c * 0.8, s * 5, 2, 514), wide(clamp01(u / L)) - abs(c)); };
  return {
    tag: 'flake', hard: true, rim, s,
    d(x, y, z) { const [u, c, h] = at(x, y, z); const t = clamp01(u / L); return max(-rim(x, y, z), -u, abs(h - curl * t * t) - 0.46 + 0.16 * t); },
    along: (x, y, z) => clamp01(at(x, y, z)[0] / L),
  };
}
/** Ash, burning along its edge: `rim` units in from it. */
function ashC(q, rim, more = 0, live = 1) {
  if (rim < 0.4 && live > 0.5) return vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 515) > 0.5 ? FIRE : RED;
  if (rim < 0.8) return live > 0.3 ? DEEP : ASH[0];
  if (rim < 1.5) return ASH[0];
  return toneAt(ASH, lit(q, more - max(0, 3.4 - rim) * 0.1, { base: 0.56, top: 0.26, front: 0.08, mottle: 0.22, size: 2.4 }));
}

/** A whole flake: it burns from the tip back. */
const flakeC = (q) => { const t = q.shape.along(q.x, q.y, q.z); return ashC(q, q.shape.rim(q.x, q.y, q.z), (vnoise(q.shape.s, 1, 1, 516) - 0.5) * 0.2 - 0.22 * (1 - t) + 0.08, ramp01(0.4, 0.8, t)); };

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const BULK = loft('crust', 'y', [[-2.4, 0, 0, 3, 2.4, 2.4], [1, 0, 0, 2.8, 2.3, 2.3], [5, 0, 0.1, 4, 3.3, 3], [9, 0, 0, 5, 3.7, 3.5], [12, 0, -0.3, 5, 2.9, 3.3], [14, 0, 0.2, 2.4, 1.9, 2], [16.4, 0, 0.9, 1.5, 1.4, 1.4]]);
/** How far (x, y, z) is from it, in the space of its chest: what an arm must stay out of. */
export const girth = (x, y, z) => BULK.d(x, y, z) - 1.6;
/** How far the robe is open down the front of it, by height. */
const gape = (y) => 1.1 + clamp01((y - 1) / 12) * 3.1;
const ROBE = {
  tag: 'ash', hard: true,
  rim: (x, y, z) => (z > 0 ? abs(x) - gape(y) : 9),
  d(x, y, z) { return max(abs(BULK.d(x, y, z) - 1.15 - 0.3 * sin(atan2(x, z) * 9 + y * 0.12)) - 0.5, y - 13.2, -2.4 - y, z > 0 ? gape(y) - abs(x) : -9); },
};
/** Round the shoulders in two rows, and a collar of the longest standing up behind the fire. */
const MANTLE = [
  ...[-2.36, -1.3, 1.3, 2.36, PI].map((a, i) => flake([sin(a) * 2.6, 13.8 + 0.4 * (i % 2), cos(a) * 1.9 - 0.4], [sin(a) * 1, -0.95, cos(a) * 0.9], [sin(a) * 0.6, 1, cos(a) * 0.6], [8.4, 7.4, 7.8, 8.8, 9.6][i], 3.4, -1, i + 1)),
  ...[-1.05, -0.42, 0.42, 1.05].map((k, i) => flake([sin(k) * 3.4, 12, -cos(k) * 2.8], [sin(k) * 0.42, 1, -cos(k) * 0.5], [-sin(k) * 0.6, 0.2, cos(k)], [9.4, 12.6, 11.4, 8.6][i], 3, -1.9, i + 11)),
];
const chest = () => ({
  K: 1.85, box: [-9.6, 9.6, -2.6, 25, -10, 6.4], blend: 1, shell: 0.5, core: CRUST[0],
  shapes: [BULK, ROBE, ...MANTLE],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (tag === 'ash') return d > 0 ? 0 : ashC(q, ROBE.rim(x, y, z), -0.04 + 0.1 * sin(atan2(x, z) * 9 + y * 0.12), 0.4);
    if (tag === 'flake') return d > 0 ? 0 : flakeC(q);
    // Its ribs, with the fire behind them.
    if (z > 0.6 && y > 1.6 && y < 11.6 && abs(x) > 0.55) {
      const row = (((y + abs(x) * 0.45) / 1.9) % 1 + 1) % 1;
      if (row < 0.42) return d > -0.3 ? 0 : melt(q, 0.86 - abs(y - 6) * 0.07 - abs(x) * 0.06);
      return d > 0.3 ? 0 : row < 0.56 ? BAKED[2] : toneAt(CRUST, 0.46 + q.ny * 0.3 + q.nz * 0.1);
    }
    return crust(q, SCALES, y > 12.6 ? 0.2 : 0.5, { rise: 0.5 });
  },
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const BOWL = 4;
/** The bars of the basket: [round it, how long]; there is a wide place in front, for the face to look out of. */
const BARS = [[0.72, 12.2], [1.42, 14.4], [2.3, 13], [3.14, 15.4], [-2.3, 13.8], [-1.42, 13.2], [-0.72, 11.6]];
const head = () => ({
  K: 2.1, box: [-8, 8, -3.6, 16.6, -8, 8], blend: 0.4, core: IRON[0],
  shapes: [
    path('iron', [[0, -3.4, -0.6], [0, -1, -0.2], [0, 1.6, 0]], 1.5, 1.1, { hard: true }), hoop('iron', [0, -0.6, -0.1], 1.6, 0.6),
    // A shallow bowl with the coals heaped in it, and a hoop above and below the face.
    { tag: 'bowl', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(abs(r - 1.2 - (y - 1) ** 0.62 * 2.05) - 0.5, 1 - y, y - BOWL - 0.2); } },
    ell('coal', [0, 2.8, 0], [3.4, 1.5, 3.4]), ell('coal', [-1.8, 3.9, 1.8], [1.2, 0.9, 1.1]), ell('coal', [1.9, 3.8, 1.5], [1.3, 1, 1.1]), ell('coal', [0.2, 4, -2], [1.6, 1, 1.4]),
    hoop('iron', [0, BOWL, 0], 4.5, 0.62, 'y', { h: 1.5 }), hoop('iron', [0, 10.9, 0], 4.9, 0.5, 'y', { h: 1.4 }),
    ...BARS.map(([a, h]) => path('bar', [[4.4, BOWL - 0.6], [5.3, 7.4], [4.9, 10.9], [5.2, h], [6.9, h + 1.2]].map(([r, y]) => [sin(a) * r, y, cos(a) * r]), 0.6, 0.3, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'coal') { const { edge, id } = COALS(q.x, q.y, q.z); return edge < 0.4 ? HOT : id > 0.7 ? FIRE : CRUST[id > 0.35 ? 2 : 1]; }
    // Whatever faces the fire is red with it.
    const r = hypot(q.x, q.z);
    const inside = q.y > BOWL + 0.5 && q.y < 12 && r < 5 && (q.nx * q.x + q.nz * q.z) / (r || 1) < -0.3;
    return inside ? RED : ironC(q, q.tag === 'bar' && q.y > 11.6 ? 0.1 : 0);
  },
});
export const FACE_AT = [0, 7.4, 0.3];
/** One eye, seen from the front: a slit that burns through from the outer corner up. */
const eye = (x, y) => { const [u, v] = [abs(x) - 2, y - 0.9 - (abs(x) - 2) * 0.6]; return abs(v) / 0.95 + (u / 1.45) ** 2 - 1; };
/** The face there is in the fire: two holes in it, and one below that opens (`maw`). */
const face = () => ({
  K: 2.4, box: [-4.6, 4.6, -4.6, 5, -4, 4.6], blend: 1.2, core: WHITE & 0xffffff,
  shapes: [less(loft('fire', 'y', [[-4.2, 0, 0, 2.4, 2, 2.4], [-1.6, 0, 0, 3.8, 3.4, 3.6], [1, 0, 0, 3.9, 3.7, 3.6], [3.6, 0, 0, 3, 2.7, 3], [4.8, 0, 0, 1.6, 1.4, 1.8]]), { d: (x, y, z) => max(eye(x, y) * 0.8, 1.9 - z) })],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (z > 0.6 && eye(x, y) < 0.26) return 0x1a0402;
    if (z > 1 && eye(x, y) < 0.7) return FIRE;
    const h = 1.08 - hypot(x / 4.4, (y + 0.8) / 5.4) * 0.5 + (vnoise(x * 0.5, y * 0.3, z * 0.5, 517) - 0.5) * 0.34;
    return h > 0.84 ? WHITE : h > 0.6 ? HOT : FIRE;
  },
});
export const MAW_AT = [0, -2, 2.9];
const maw = () => ({
  K: 2.4, box: [-2.6, 2.6, -1.6, 1.6, -1.2, 1.2], blend: 0.1, core: 0x1a0402,
  shapes: [{ tag: 'hole', hard: true, d: (x, y, z) => max(abs(y + 0.14 * x * x - 0.2) - max(0.2, 1.3 - 0.36 * abs(x) - 0.5 * (floor(x * 1.2 + 40.5) % 2)), abs(x) - 2.5, abs(z + 0.16 * x * x) - 0.8) }],
  paint: (q) => (q.d > 0 ? 0 : 0x1a0402),
});

/** What goes up from it: one great tongue and the small ones round it, each blown about by itself. None of them comes down before the face, or it would show through the eyes. */
const blaze = (list) => () => ({
  K: 1.95, box: [-7, 7, -3, 17, -6, 6], blend: 1, core: WHITE & 0xffffff, shapes: list.map((f) => cut(flame(...f), (x, y, z) => min(2.6 - y, z + 1.4))), paint: (q) => flameC(q, -0.05),
});
export const BLAZE_AT = [[0, 9.4, -0.4], [-2, 9, -0.6], [2, 9, -0.8]];
const blazeA = blaze([[0, -1.4, 0, 18, 3.8, 0.6, -2, 1], [-1.5, 0, 1.8, 10, 2.1, -1.2, 0.4, 2], [1.7, 0, 1.4, 12.4, 2.3, 1.4, -0.4, 3]]);
const blazeB = blaze([[0, -1.4, -0.4, 13, 2.8, -2.2, -1.2, 4], [-1.4, -1.8, 1, 7.6, 1.8, -2, 0.4, 5]]);
const blazeC = blaze([[0, -1.4, -0.8, 11.4, 2.7, 2.4, -1.4, 6], [1.2, -2, 1, 6.8, 1.8, 2, 0.4, 7]]);

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const hips = () => ({
  K: 1.8, box: [-6.4, 6.4, -5, 2.6, -6, 6], blend: 1, shell: 0.4, core: CRUST[0],
  shapes: [
    loft('crust', 'y', [[-4.4, 0, 0, 3.6, 2.6, 2.6], [-1, 0, 0, 3.9, 3, 3], [2.4, 0, 0, 3, 2.4, 2.4]]),
    // A chain for a belt.
    ...Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * PI + 0.2; return ell('iron', [sin(a) * 4.9, 0.7 + 0.35 * cos(a) + (i % 2 ? 0.2 : -0.1), cos(a) * 4.2], i % 2 ? [1.3, 0.62, 1.3] : [0.95, 1.05, 0.95], { hard: true }); }),
  ],
  paint: (q) => (q.tag === 'iron' ? (q.d > 0 ? 0 : ironC(q, 0.06)) : crust(q, SCALES, 0.4, { rise: 0.4 })),
});

/** The robe from the belt down: long, longest behind, open in front, and burnt away along the hem. */
const HEM = -20.6;
const FOLDS = 11;
const hem = (x, z) => {
  const a = atan2(x, z) / (2 * PI) + 0.5;
  const k = a * 13;
  const back = clamp01(-z / 8);
  return HEM + 1.4 - 1.4 * back + 6.4 * vnoise(k * 0.9, 3, 0, 518) ** 1.6 + (abs(k - floor(k) - 0.5) < 0.1 ? 3.4 * vnoise(floor(k) * 3.1, 1, 4, 519) : 0);
};
const slit = (y) => 0.5 + clamp01(-y / 20) * 3;
const BELL = loft('ash', 'y', [[HEM - 1, 0, -1.4, 9.4, 8.2, 9.8], [-14, 0, -0.8, 8, 7.4, 7.8], [-7, 0, -0.1, 6.8, 6.1, 6], [-2, 0, 0.1, 5.7, 4.9, 4.6], [1, 0, 0, 4.6, 3.9, 3.8]]);
/** Where a spark has gone through it. */
const HOLES = [[-6.8, -12.4, -1, 1.1], [6.4, -14.6, -4, 1.3], [1.6, -13.6, -8, 1], [-3.4, -10, -6.6, 0.8]];
const skirts = () => {
  const rim = (x, y, z) => min(y - hem(x, z), z > 0 ? (abs(x) - slit(y)) * 0.9 : 9, ...HOLES.map(([a, b, c, r]) => hypot(x - a, (y - b) * 0.75, z - c) - r));
  return {
    K: 1.62, box: [-11, 11, HEM - 0.6, 1.4, -12, 10], blend: 0.2, core: ASH[0],
    shapes: [{ tag: 'ash', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - (0.15 + clamp01(-y / 14) * 0.6) * sin(atan2(x, z) * FOLDS)) - 0.56, y - 1, -rim(x, y, z)) }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const down = clamp01(-y / 20);
      // Up the front it only smoulders.
      return ashC(q, rim(x, y, z), 0.06 - down * 0.3 + 0.17 * sin(atan2(x, z) * FOLDS) + (vnoise(x * 0.25, y * 0.12, z * 0.25, 520) - 0.5) * 0.3, z > 0 && y > -14 && abs(x) - slit(y) < 1.4 ? 0.4 : 1);
    },
  };
};
/** The marks of the deep down the stole, a row of them to a letter. */
const MARKS = ['10101', '11111', '00100', '01110', '00000', '00000', '00000', '00000', '01110', '10001', '10101', '01110', '00000', '00000', '00000', '00000', '11011', '01110', '00100', '11111', '00000', '00000', '00000', '00000'];
export const STOLE_AT = [0, 0.4, 4.5];
const STOLE = 16.4;
const stole = () => ({
  K: 1.8, box: [-3.4, 3.4, -STOLE - 0.6, 1, -1.6, 1.2], blend: 0.1, core: SCORCHED[0],
  shapes: [{ tag: 'hide', hard: true, d: (x, y, z) => max(abs(x) - 2.7 + 0.5 * vnoise(y * 0.7, x > 0 ? 2 : 7, 0, 521) , abs(z + 0.13 * x * x - 0.02 * y) - 0.5, y - 0.6, -STOLE + 3.6 * vnoise(x * 0.9, 1, 1, 522) - y) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const up = y + STOLE - 3.6 * vnoise(x * 0.9, 1, 1, 522);
    if (up < 0.5) return RED;
    if (up < 1.1) return DEEP;
    const [r, c] = [floor((-y - 1.6) / 0.62), floor((x + 1.55) / 0.62)];
    if (q.nz > 0.4 && c >= 0 && c < 5 && r >= 0 && MARKS[r % MARKS.length][c] === '1' && y < -1.6) return y < -5 ? FIRE : RED;
    if (abs(x) > 2 && q.nz > 0) return IRON[abs(y * 1.1 % 1) < 0.3 ? 4 : 2];
    return toneAt(SCORCHED, lit(q, -0.1, { mottle: 0.2, size: 2 }));
  },
});

const thigh = (s) => ({
  K: 1.7, box: [-3.4, 3.4, -11.8, 2.6, -3.6, 3.6], blend: 1, shell: 0.5, core: CRUST[0],
  shapes: [loft('crust', 'y', [[-11, 0, 0.1, 1.8, 1.9, 1.7], [-6, s * 0.1, 0, 1.9, 2, 1.9], [1.6, s * -0.4, 0, 2, 2.1, 2.1]])],
  paint: (q) => crust(q, SCALES, 0.46, { rise: 0.5 }),
});
const shin = () => ({
  K: 1.8, box: [-3.2, 3.2, -10.6, 2.6, -3.4, 3.4], blend: 0.8, shell: 0.5, core: CRUST[0],
  shapes: [loft('crust', 'y', [[-10, 0, 0, 1.3, 1.4, 1.5], [-6, 0, 0, 1.6, 1.6, 1.9], [-2, 0, 0, 1.9, 1.8, 2.3], [0.6, 0, 0.2, 2, 2.1, 1.9]]), ell('crust', [0, 0.2, 1.3], [1.6, 1.9, 1.2])],
  paint: (q) => crust(q, SCALES, 0.62 + q.y * 0.02, { rise: 0.5 }),
});
/** Bare, and long in the toe. */
const foot = (s) => ({
  K: 2, box: [-3.2, 3.2, -2.6, 1.6, -3, 7], blend: 0.8, core: CRUST[0],
  shapes: [
    ell('crust', [0, -0.9, -1], [1.7, 1.7, 1.9]), ell('crust', [0, -1.2, 1.6], [1.9, 1.2, 2.6]),
    ...[-1, 0, 1].map((i) => path('toe', [[i * 1.15, -1.5, 3], [i * 1.4 + s * 0.1, -1.4, 4.7 - abs(i - s * 0.4) * 0.4], [i * 1.5 + s * 0.1, -2.05, 6 - abs(i - s * 0.4) * 0.6]], 0.8, 0.5, { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.crease > 0.75 && q.y < -0.6 ? RED : toneAt(CRUST, 0.4 + q.ny * 0.32 + q.nz * 0.1 - q.crease * 0.2 + (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 523) - 0.5) * 0.3)),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const arm = (s) => ({
  K: 1.75, box: [-6.8, 6.8, -11, 4.4, -5.6, 5.6], blend: 1, core: ASH[0],
  shapes: [
    { ...loft('ash', 'y', [[-10.4, 0, -0.3, 2.7, 2.5, 3.1], [-5, 0, 0, 2.3, 2.3, 2.5], [0, 0, 0, 2.7, 2.7, 2.8], [2.4, -s * 0.4, 0, 1.8, 2, 2]]), hard: true },
    ...[[-0.9, 7], [0.1, 8.2], [1, 6.6]].map(([k, L], i) => flake([-s * 0.6, 2.7, sin(k) * 1.2], [s * cos(k) * 0.95, -0.8, sin(k) * 0.9], [s * cos(k), 1, sin(k)], L, 2.9, -1.5, i + 21 + s)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'flake' ? flakeC(q) : ashC(q, q.y + 10.4 > 0.4 ? 9 : 0, -0.12 + 0.14 * sin(atan2(q.x, q.z) * 6 + q.y * 0.3))),
});
/** Burnt to the bone, hotter toward the hand. */
const fore = () => ({
  K: 2, box: [-2.8, 2.8, -10.6, 2, -2.8, 2.8], blend: 0.8, shell: 0.4, core: CRUST[0],
  shapes: [loft('crust', 'y', [[-10.2, 0, 0, 1.1, 1.3, 1.3], [-7, 0, 0, 1.2, 1.4, 1.4], [-3, 0, 0, 1.6, 1.8, 1.7], [1.4, 0, 0, 1.6, 1.6, 1.6]])],
  paint: (q) => crust(q, SCALES, 0.44 + clamp01(-q.y / 10) * 0.42, { rise: 0.4, gap: 0.3 }),
});
/** The sleeve, open and hanging from the elbow: a sheet folded round the arm. */
const sleeve = (s) => {
  const deep = (y) => 1.8 + clamp01(-y / 8.4) * 6.2;
  const end = (z) => -8.8 - clamp01(-z / 8) * 1.6 + 2.4 * vnoise(z * 0.55, s * 3, 0, 524);
  const wall = (x, y, z) => { const w = 2.5 + clamp01(-y / 9) * 0.5; const lo = -deep(y); const zc = max(z, lo + w * 0.8) === z ? min(0, z - 0.6) : z - lo - w * 0.8; return hypot(x, zc) - w; };
  return {
    K: 1.75, box: [-4, 4, -11.4, 2.2, -9.4, 4.4], blend: 0.1, core: ASH[0],
    shapes: [{ tag: 'ash', hard: true, d: (x, y, z) => max(abs(wall(x, y, z) + 0.45 - 0.25 * sin(z * 1.7 + y * 0.5)) - 0.5, y - 1.6, end(z) - y) }],
    paint: (q) => (q.d > 0 ? 0 : wall(q.x, q.y, q.z) < -0.55 ? (q.y - end(q.z) < 0.5 ? RED : ASH[0]) : ashC(q, q.y - end(q.z), 0.02 - clamp01(-q.z / 9) * 0.16 + 0.16 * sin(q.z * 1.7 + q.y * 0.5))),
  };
};
/** The palm of either faces in, its fingers half shut round what is not there. They are white hot at the ends. */
const hand = (s) => {
  const p = -s;
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((i) => path('finger', [[0, -2.6, i * 1], [p * 0.1, -4.4, i * 1.25], [p * 0.8, -6.1 + abs(i) * 0.25, i * 1.45], [p * 1.9, -7.4 + abs(i) * 0.5, i * 1.5]], 0.72, 0.46, { hard: true }));
  return {
    K: 2.3, box: [-3.4, 3.4, -8.4, 1.2, -3.2, 4.4], blend: 0.8, core: CRUST[0],
    shapes: [ell('palm', [0, -1.5, 0], [0.95, 2.2, 1.9]), path('finger', [[p * 0.2, -0.9, 1.5], [p * 0.8, -2.2, 2.9], [p * 1.8, -3.6, 3.3]], 0.8, 0.5, { hard: true }), ...fingers],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'finger') { const t = q.shape.along(q.x, q.y, q.z); if (t > 0.6) return molten(0.3 + (t - 0.6) * 1.7); if (t > 0.52) return BAKED[2]; }
      if (q.tag === 'palm' && q.nx * p > 0.5 && hypot(q.y + 1.7, q.z) < 1.1) return FIRE;
      return toneAt(CRUST, 0.4 + q.ny * 0.24 + q.nz * 0.14 - q.crease * 0.2 + (vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 525) - 0.5) * 0.3);
    },
  };
};

/* ------------------------------------------------------------ what it carries ------------------------------------------------------------ */

/** The ball of fire: white, with darker bands of it turning in the light, and flakes of crust afloat on them. */
export const ORB_R = 3.1;
const orb = () => ({
  K: 2.3, box: [-3.6, 3.6, -3.6, 3.6, -3.6, 3.6], blend: 1, shell: 0.4, core: WHITE & 0xffffff,
  shapes: [ell('fire', [0, 0, 0], [ORB_R, ORB_R, ORB_R])],
  paint(q) {
    const { x, y, z, d } = q;
    const { edge, id } = COALS(x * 0.8, y * 0.8, z * 0.8);
    if (id > 0.62 && edge > 0.42) return d > 0.35 ? 0 : CRUST[id > 0.82 ? 2 : 1];
    if (d > 0) return 0;
    const w = sin(atan2(z, x) * 2 + y * 1.3) + (vnoise(x * 0.7, y * 0.7, z * 0.7, 526) - 0.5) * 1.4;
    return edge < 0.3 && id > 0.5 ? RED : w > 0.35 ? WHITE : w > -0.35 ? HOT : FIRE;
  },
});
/** And what goes up from that: these lean back as it is moved. */
const licks = () => ({
  K: 2, box: [-5, 5, -2.6, 9, -5, 5], blend: 1, core: WHITE & 0xffffff,
  shapes: [[0, 1.4, 0, 6.6, 2, 0, 0, 1], ...[0, 1, 2, 3].map((i) => { const a = i * 1.57 + 0.5; return [sin(a) * 2.2, -0.4, cos(a) * 2.2, 4 + (i % 2) * 1.1, 1.15, sin(a) * 0.7, cos(a) * 0.7, i + 2]; })].map((f) => flame(...f)),
  paint: (q) => flameC(q, 0.12),
});
/** A pinch of fire. */
const mote = () => ({ K: 2, box: [-2, 2, -2, 4.4, -2, 2], blend: 1, core: WHITE & 0xffffff, shapes: [flame(0, -1, 0, 4.8, 1.2, 0.2, -0.3, 3)], paint: (q) => flameC(q, 0.1) });
/** A pot of coals on a chain, to start a new fire from. */
export const POT_AT = [5.6, -0.4, 1.6];
const pot = () => ({
  K: 2.1, box: [-2.6, 2.6, -9.8, 0.6, -2.6, 2.6], blend: 0.3, core: DEEP & 0xffffff,
  shapes: [
    ...links('chain', [0, 0, 0], [0, -4.4, 0], 0, 0.72), ell('fire', [0, -7, 0], [1.5, 1.5, 1.5]),
    less({ ...ell('iron', [0, -7, 0], [2.1, 2.1, 2.1]), hard: true }, ell('in', [0, -7, 0], [1.6, 1.6, 1.6]), { d: (x, y, z) => max(abs(y + 7) - 0.8, 0.42 - abs(sin(atan2(x, z) * 3)) * hypot(x, z) * 0.5) }),
    hoop('iron', [0, -5, 0], 0.9, 0.4), ell('iron', [0, -9.2, 0], [0.5, 0.6, 0.5], { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fire' ? melt(q, 0.8) : ironC(q, q.tag === 'chain' ? 0.1 : 0)),
});

/** Where the pieces that are its own hang. */
export const CASTER_AT = { face: FACE_AT, maw: MAW_AT, blaze: BLAZE_AT, stole: STOLE_AT, pot: POT_AT };
const PIECES = { chest, hips, skirts, stole, head, face, maw, blazeA, blazeB, blazeC, orb, licks, mote, pot, arm, fore, sleeve, hand, thigh, shin, foot };

let form = null;
export function emberCasterForm() {
  return (form ||= joinCinder(PIECES, ['chest', 'hips', 'skirts', 'stole', 'head', 'face', 'maw', 'blazeA', 'blazeB', 'blazeC', 'orb', 'licks', 'mote', 'pot'], ['arm', 'fore', 'sleeve', 'hand', 'thigh', 'shin', 'foot']));
}
export { CIN_U };
