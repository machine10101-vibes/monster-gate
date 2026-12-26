import { GAZE, LACQUER, LIGHT, MIDNIGHT, SILK, SILVER, WHITE, joinCourt, lacquer, night, silver, sunC } from './courtForm.js';
import { EAR, FACE, FINE, K, LEAN, SKIN, ear, elfBoot, elfEye, faceC, handOf, neck, skullOf } from './elfForm.js';
import { clamp01, ell, hoop, horn, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, foreArm, lit, palm, rucked, shin, skinC, thigh, upperArm, worked } from './manForm.js';
import { solid } from './plateForm.js';

/**
 * The Sunless Hexer, who stands behind the Blades: the same elf (src/entities/elfForm.js, src/entities/courtForm.js) in plum robes to
 * the ground, open before over a panel with the moon's changes worked down it. A deep hood with a veil under the eyes, raven
 * feathers on the shoulders, sleeves that hang to the knee, silver talons, two poppets stuck with pins at the belt. The black sun
 * that stands behind the hood and the knot of shadow over the left hand are pieces of their own, for they turn.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt, PI } = Math;

const PLUM = [0x0f060d, 0x1e0b1a, 0x32132b, 0x481d3f, 0x602b55, 0x7f4273];
const RAVEN = [0x060509, 0x0e0b14, 0x181320, 0x272032, 0x3d334e, 0x6b6285];
const SACK = [0x33281d, 0x554531, 0x7a664c, 0x9c8868, 0xbda988, 0xdccbaa];
const plum = (q, more = 0) => cloth(PLUM, q, more);

/* ------------------------------------------------------------ the robe ------------------------------------------------------------ */

const chest = () => {
  /** The hood's collar lies about the shoulders in two deep folds, and comes to a point on the breast. */
  const cowl = loft('cowl', 'y', [[6.6, 0, 0, 6.4, 5, 5], [9, 0, -0.1, 7, 4.9, 5], [11.4, 0, -0.2, 6.6, 4.4, 4.6], [13.4, 0, -0.2, 4.9, 3.9, 4], [15.6, 0, -0.2, 3.9, 3.5, 3.9]]);
  const folded = worked(cowl, (x, y, z) => 0.42 * sin(y * 1.9 + abs(atan2(x, z)) * 1.3 + 0.6));
  const hem = (x, z) => 9.2 - max(0, 3.4 - abs(x)) * (z > 0 ? 0.85 : 0.5);
  return {
    K, box: [-7.8, 7.8, -3.4, 16.4, -6.6, 7], blend: 1.1, core: MIDNIGHT[0], skin: 1.3,
    shapes: [
      LEAN, neck(), solid('robe', LEAN, 0.75, (x, y) => max(y - 13, abs(x) - 5.8)),
      { ...folded, hard: true, d: (x, y, z) => max(folded.d(x, y, z), hem(x, z) - y, y - 15.4) },
      // What holds it shut: a crescent, points up, with a black sun hung in it.
      { tag: 'moon', hard: true, d: (x, y, z) => max(hypot(x, y - 8.1) - 3, 2.55 - hypot(x, y - 9.7), abs(z - 5.7) - 0.44) },
      { tag: 'sun', hard: true, d: (x, y, z) => max(hypot(x, y - 9) - 1.3, abs(z - 5.75) - 0.5) },
      pair(path('chain', [[2.7, 9.2, 5.5], [4, 10.6, 4.6], [5.4, 11.4, 2.8]], 0.26, 0.26, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'skin': return skinC(SKIN, q, -0.2);
        case 'moon': case 'chain': return silver(q, 0.12);
        case 'sun': { const r = hypot(x, y - 9); return r < 0.75 ? LACQUER[0] : LIGHT[2]; }
        case 'cowl': {
          const v = y - hem(x, z);
          return v < 0.55 ? silver(q, 0) : v > 1.1 && v < 1.5 ? SILVER[1] : plum(q, 0.02 + 0.16 * sin(y * 1.9 + abs(atan2(x, z)) * 1.3 + 0.6));
        }
        default: {
          // It closes left over right on a line of silver.
          const seam = x - (y - 1) * 0.42;
          if (z > 0 && abs(seam) < 0.34) return silver(q, -0.04);
          if (z < 0) return sunC(x, y - 4.4, 3.3, SILVER[3], LACQUER[0], 14) || plum(q, 0.04);
          return seam > 0 ? night(q, 0.06) : plum(q, 0);
        }
      }
    },
  };
};

/** A poppet of sacking, two crosses for its eyes, stuck through with long silver pins: its hands hang at `p`. */
const poppet = ([x, y, z], s, pins) => [
  ell('doll', [x, y, z], [0.95 * s, 1.05 * s, 0.85 * s]), ell('doll', [x, y - 2 * s, z], [0.8 * s, 1.3 * s, 0.7 * s]),
  path('doll', [[x, y - 1.3 * s, z - 1.7 * s], [x, y - 1.5 * s, z], [x, y - 1.3 * s, z + 1.7 * s]], 0.38 * s, 0.38 * s), path('doll', [[x, y - 2.6 * s, z - 0.4], [x, y - 4.2 * s, z - 0.8 * s]], 0.42 * s, 0.34 * s), path('doll', [[x, y - 2.6 * s, z + 0.4], [x, y - 4.2 * s, z + 0.8 * s]], 0.42 * s, 0.34 * s),
  path('string', [[x, y - 0.8 * s, z], [x - 0.3, y + 2.4 * s, z]], 0.2, 0.2, { hard: true }),
  ...pins.map(([dy, dz, a]) => path('pin', [[x - 0.4, y + dy, z + dz], [x + 1.9 * s, y + dy + a, z + dz * 1.3]], 0.17, 0.22, { hard: true })),
];
const hips = () => ({
  K, box: [-8.6, 9.2, -11, 4, -6.4, 7.4], blend: 0.9, core: MIDNIGHT[0], skin: 1.2,
  shapes: [
    loft('hose', 'y', [[-4.4, 0, 0, 4.6, 2.9, 3.3], [-1, 0, 0, 4.9, 3.3, 3.4], [3.4, 0, 0.1, 4.2, 3.2, 2.9]]),
    // A broad sash of silver silk, wound twice, and a cord with a knot over it.
    worked(loft('sash', 'y', [[-1.8, 0, 0, 5.7, 4.6, 4.5], [0.6, 0, 0, 5.5, 4.4, 4.2], [3.4, 0, 0, 4.9, 4, 3.8]], { hard: true }), (x, y, z) => 0.2 * sin(y * 2.9 + atan2(x, z) * 0.9)),
    { tag: 'cord', hard: true, d: (x, y, z) => { const r = hypot(x / 5.75, z / 4.6); return hypot(abs(r - 1) * 4.6, y - 0.7) - 0.4; } },
    ell('cord', [0, 0.7, 5], [1.05, 0.85, 0.7], { hard: true }), path('cord', [[-0.3, 0.4, 5.3], [-1, -2.4, 6], [-0.8, -6, 6.4]], 0.28, 0.24, { hard: true }), path('cord', [[0.3, 0.4, 5.3], [0.9, -2, 5.9], [0.7, -5, 6.3]], 0.28, 0.24, { hard: true }),
    ell('tassel', [-0.8, -6.9, 6.4], [0.5, 1.3, 0.5], { hard: true }), ell('tassel', [0.7, -5.9, 6.3], [0.5, 1.3, 0.5], { hard: true }),
    ...poppet([6.7, -2.8, 1.4], 1, [[-0.2, 0.4, 0.5], [-1.9, -0.3, 0.9], [-2.6, 0.3, -0.4]]), ...poppet([6.4, -4.6, -2.2], 0.82, [[-1.4, 0.2, 0.7], [0.1, -0.2, 0.3]]),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'sash': return toneAt(SILVER, clamp01(lit(q, 0.02 + 0.2 * sin(y * 2.9 + atan2(x, z) * 0.9 + 1)) * 0.86));
      case 'cord': case 'string': return cloth(SILK, q, floor((atan2(x, z) * 5 + y * 2 + 40) * 1.4) % 2 ? 0.2 : -0.1);
      case 'tassel': return cloth(SILK, q, 0.16 + 0.2 * sin(atan2(x + (x < 0 ? 0.8 : -0.7), z - 6.4) * 4));
      case 'pin': return q.shape.along(x, y, z) > 0.82 ? LIGHT[3] : SILVER[4];
      case 'doll': {
        // Two crosses for eyes, a line of stitches down it.
        const [Y, Z, s] = z > -0.6 ? [-2.8, 1.4, 1] : [-4.6, -2.2, 0.82];
        const [v, w] = [(y - Y) / s, abs(z - Z) / s];
        if (x > 6.5 && v > -0.5 && v < 0.5 && abs(abs(v - 0.05) - abs(w - 0.4)) < 0.13 && abs(w - 0.4) < 0.32) return MIDNIGHT[0];
        if (x > 6.5 && v < -1 && w < 0.12) return floor(v * 4 + 40) % 2 ? PLUM[4] : SACK[1];
        return cloth(SACK, q, -0.06);
      }
      default: return night(q);
    }
  },
});

const HEM = -22.6;
/** What the moon is at (u, v), `r` across, at `p` through its month (0 new, 1 full, 2 new again): 'lit', 'dark', or null off it. */
const moon = (u, v, r, p) => {
  if (hypot(u, v) > r) return null;
  const s = p <= 1 ? 1 : -1;
  const k = 1 - 2 * (p <= 1 ? p : 2 - p);
  return u * s > k * sqrt(max(0, r * r - v * v)) ? 'lit' : 'dark';
};
/** Two robes, one over the other: that beneath is midnight silk with the moons down the front of it; that above is open to show them, and trails a little behind. */
const skirts = () => {
  const bell = loft('under', 'y', [[HEM, 0, -0.4, 7, 6, 7], [-15, 0, -0.2, 6.3, 5.4, 6], [-7, 0, 0, 5.6, 4.8, 4.8], [-1.5, 0, 0, 5, 4.2, 4.1], [0.8, 0, 0, 4.8, 3.9, 3.8]]);
  /** Where the upper robe covers it, it is drawn in, so that neither shows through the other. */
  const under = worked(bell, (x, y, z) => { const a = abs(atan2(x, z)); return (abs(x) < 2.8 && z > 0 ? 0.1 : 0.12 * sin(a * 9)) * clamp01(-y / 10) - 0.75 * ramp01(0.7, 1.1, a); });
  const wide = loft('over', 'y', [[HEM, 0, -1.2, 8.6, 7.2, 9.4], [-15, 0, -0.6, 7.5, 6.3, 7.5], [-7, 0, -0.1, 6.4, 5.5, 5.8], [-1.5, 0, 0, 5.6, 4.7, 4.7], [1, 0, 0, 5.2, 4.3, 4.2]]);
  const over = worked(wide, (x, y, z) => 0.42 * sin(atan2(x, z) * 10) * clamp01(-y / 9));
  /** How far inside the front edge of the upper robe a point is, and how far above its hem: it is cut up toward the front. */
  const cut = (x, y, z) => {
    const a = abs(atan2(x, z));
    const from = 0.2 + 0.5 * clamp01(-y / 20) ** 0.8;
    return [(a - from) * max(1, hypot(x, z)), y - (HEM + 0.3 + max(0, 1.5 - a) * 3.4)];
  };
  return {
    K, box: [-9.8, 9.8, HEM - 0.2, 1.2, -11.2, 7.8], blend: 0.2, core: MIDNIGHT[1],
    shapes: [
      { tag: 'under', hard: true, d: (x, y, z) => max(abs(under.d(x, y, z)) - 0.4, y - 0.6, HEM + 0.4 * vnoise(x, 2, z, 3) - y) },
      { tag: 'over', hard: true, d: (x, y, z) => { const [w, v] = cut(x, y, z); return max(abs(over.d(x, y, z)) - 0.42, y - 0.8, -w * 0.9, -v * 0.9); } },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'over') {
        const [w, v] = cut(x, y, z);
        if (over.d(x, y, z) < -0.16) return cloth(SILK, q, -0.12);
        const e = min(w, v);
        if (e < 0.6) return silver(q, 0.02);
        if (e > 1.3 && e < 1.85 && v < w) return LIGHT[1];
        // Along the hem, small moons in silver thread, all of them new.
        const a = atan2(x, z) * 5.4;
        if (v > 2.6 && v < 4.6 && w > 2.4 && moon((((a + 40) % 1) - 0.5) * 2.6, v - 3.6, 0.85, 0.36) === 'lit') return SILVER[4];
        return plum(q, 0.14 * sin(atan2(x, z) * 10) + 0.06);
      }
      if (under.d(x, y, z) < -0.14) return night(q, -0.2);
      const v = y - HEM;
      if (v < 0.6) return silver(q, -0.1);
      if (z > 0) {
        // The moon's changes, from new at the belt to full and to new again at the hem.
        const n = floor((-y - 0.4) / 4.2);
        const m = moon(x, y + 2.5 + n * 4.2, 1.72, 0.3 + n * 0.35);
        if (m && n >= 0) return m === 'lit' ? LIGHT[n === 2 ? 3 : 2] : MIDNIGHT[4];
        if (abs(abs(x) - 2.75 - v * -0.03) < 0.22) return SILVER[2];
      }
      return night(q, 0.02);
    },
  };
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** The hood: `gape` is below zero where it is open before the face. */
const cap = ell('hood', [0, 4.9, -0.9], [4.35, 5.5, 5]);
const gape = (x, y) => hypot(x / 3.05, (y - 3.6) / (y > 3.6 ? 4.7 : 6.6)) - 1;
const head = () => {
  const veil = ell('veil', [0, 1.4, 0.7], [2.95, 4.6, 3.5]);
  return {
    K: FACE, box: [-5.4, 5.4, -6.4, 13.6, -10.4, 7.4], shell: 0.45, blend: 1.4, core: MIDNIGHT[0], skin: 1.6,
    shapes: [
      ...skullOf(false),
      // It stands out before the brow like a beak, and falls to a point behind.
      ...[cap, path('hood', [[0, 8.4, -1], [0, 9.3, 3], [0, 8.9, 6.1]], 2.5, 0.8), path('hood', [[0, 8.6, -3], [0, 7.6, -6.4], [0, 3.6, -8.6], [0, -0.4, -9.2]], 2.6, 0.4), loft('hood', 'y', [[-2.6, 0, -0.7, 4.3, 4.2, 4.4], [1, 0, -0.8, 4.3, 4.4, 4.6], [4, 0, -0.9, 4.3, 4.7, 4.9]])]
        .map((s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), min(-gape(x, y) * 3, z - 0.2), max(-hypot(x / 3.4, (y - 4.6) / 4.6, (z - 0.6) / 4.4) + 1, 0) * 3.4 - 0.02) })),
      { tag: 'veil', hard: true, d: (x, y, z) => max(abs(veil.d(x, y, z) - 0.6 - 0.12 * sin(x * 3.4) * clamp01((1 - y) / 4)) - 0.24, y - 3 - max(0, 1.2 - abs(x)) * 0.32, -5.8 + abs(x) * 1.15 - y, 1.2 - z) },
      // On the hood's brow, a small black sun.
      { tag: 'sun', hard: true, d: (x, y, z) => max(hypot(x, y - 8.5) - 1.15, abs(z - 6.4) - 0.7) },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      switch (q.tag) {
        case 'sun': return d > 0 ? 0 : hypot(x, y - 8.5) < 0.62 ? LACQUER[0] : hypot(x, y - 8.5) < 0.9 ? LIGHT[2] : silver(q, 0.1);
        case 'veil': {
          if (d > 0) return 0;
          const low = y - (-5.8 + abs(x) * 1.15);
          const up = 3 + max(0, 1.2 - abs(x)) * 0.32 - y;
          if (up < 0.42 || low < 0.5) return silver(q, 0);
          return sunC(x, y + 1.1, 1.5, SILVER[3], MIDNIGHT[0], 10) || night(q, 0.16 + 0.1 * sin(x * 3.4));
        }
        case 'hood': {
          if (d > 0) return 0;
          const g = gape(x, y);
          // Inside it, nothing can be seen.
          if (z > -0.4 && g < 0.02) return MIDNIGHT[0];
          if (hypot(x / 3.4, (y - 4.6) / 4.6, (z - 0.6) / 4.4) < 1.1) return MIDNIGHT[0];
          if (z > 0 && g < 0.15) return silver(q, 0.04);
          if (z > 0 && g > 0.27 && g < 0.35) return SILVER[1];
          return plum(q, 0.08 + 0.1 * sin(y * 1.1 + abs(x) * 1.3) - (z < -5 ? 0.06 : 0));
        }
        default: {
          if (d > 0) return 0;
          if (z > 1.4) {
            const e = elfEye(x, y, GAZE, { at: [1.38, 4.34], high: 0.5, wide: 1.12, slant: 0.34, lid: 0x0c0714 });
            if (e) return e;
            // Three thin lines of paint fall from under each eye.
            if (y < 3.7 && y > 2.4 && (abs(abs(x) - 1.4) < 0.15 || (abs(abs(x) - 0.95) < 0.13 && y > 2.9) || (abs(abs(x) - 1.85) < 0.13 && y > 2.9))) return SILK[4];
          }
          return q.tag === 'brow' ? WHITE[0] : faceC(q, -0.2 - 0.16 * clamp01((y - 5) / 2));
        }
      }
    },
  };
};

/** The black sun behind the hood: a ring of silver, light round the inside of it, and rays by turns long and short. It lies in the plane of x and y. */
const RING = 7.7;
const halo = () => ({
  K: 2.2, box: [-13, 13, -13, 13, -0.9, 0.9], blend: 0.1, core: SILVER[1],
  shapes: [
    { tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - RING) - 0.62, abs(z) - 0.5) },
    { tag: 'light', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - RING + 0.75) - 0.26, abs(z) - 0.34) },
    {
      tag: 'ray', hard: true,
      d(x, y, z) {
        const r = hypot(x, y);
        const t = (atan2(x, y) / (2 * PI)) * 12 + 12.5;
        const n = floor(t);
        const long = n % 2 ? 2.5 : 4.9;
        const k = (r - RING) / long;
        // The long ones are waved like flames.
        const u = ((t - n - 0.5) / 12) * 2 * PI * r - (n % 2 ? 0 : 0.3 * sin((r - RING) * 1.9));
        return max(abs(u) - 1.05 * (1 - clamp01(k)) - 0.05, abs(z) - 0.36 * (1 - 0.5 * clamp01(k)), RING - r, (k - 1) * long) * 0.9;
      },
    },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'light') return LIGHT[3];
    if (q.tag === 'ring') { const a = (((atan2(q.x, q.y) / (2 * PI)) * 24 + 48) % 1); return abs(a - 0.5) < 0.14 ? LACQUER[1] : silver(q, 0.08); }
    return silver(q, 0.16 - 0.3 * clamp01((hypot(q.x, q.y) - RING) / 5));
  },
});

/* ------------------------------------------------------------ shoulders, arms and legs ------------------------------------------------------------ */

const CAP = [6, 12.6, -0.2];
/** Raven feathers over the shoulder, in four rows that lie one over the next and stand out behind. */
const QUILLS = [[2.1, 4.4, 0], [0, 5.4, 0.5], [-2.2, 6.2, 0], [-4.4, 7, 0.5]];
const feathers = () => {
  /** One row: feathers hung side by side round the shoulder from `top`, each `long`, curved out at its tip. */
  const row = ([top, long, off], i) => {
    const n = 11 + i;
    const at = (x, y, z) => {
      const a = (atan2(z, x + 1.2) / (2 * PI)) * n + n + off;
      const v = (top - y) / long;
      return [a - floor(a) - 0.5, v, floor(a)];
    };
    return {
      tag: 'quill', hard: true, at, i,
      d(x, y, z) {
        const [u, v, k] = at(x, y, z);
        const r = hypot((x + 1.2) * 0.98, z * 0.92);
        const back = clamp01(-z / 4);
        const out = 1.5 + 3.1 * sqrt(clamp01((2.5 - y) / 6)) + 0.95 * max(0, v) ** 2.2 + 0.9 * back * max(0, v) + 0.16 * sin(k * 2.7);
        const end = 1 - (abs(u) * 2) ** 2.4 * 0.42 - 0.08 * sin(k * 4.1);
        return max(abs(r - out + abs(u) * 0.5) - 0.34, (v - end) * long * 0.7, y - top, -3.2 - x, abs(u) * 2 * r * 0.5 - 1.9) * 0.86;
      },
    };
  };
  return {
    K: 2.1, box: [-4, 7.4, -11.6, 5.4, -8, 7.4], blend: 0.2, core: RAVEN[0], skin: 1.2,
    shapes: [...QUILLS.map(row), ell('cap', [-0.4, 0, 0], [3.2, 2.6, 3.2], { hard: true })],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'cap') return toneAt(RAVEN, 0.3 + 0.3 * q.ny);
      const [u, v, k] = q.shape.at(q.x, q.y, q.z);
      if (abs(u) < 0.06 && v > 0.3 && v < 0.84) return SILVER[1];
      // A gloss lies across each, violet where it turns.
      const barb = sin((v * 7 + abs(u) * 5) * 2.4) * 0.07;
      const g = lit(q, -0.12 + barb + 0.1 * sin(k * 3.3) + (v > 0.6 ? 0.18 : 0) - abs(u) * 0.24, { mottle: 0.06 });
      return g > 0.62 && (k + q.shape.i) % 3 === 0 ? SILK[g > 0.76 ? 3 : 2] : toneAt(RAVEN, g);
    },
  };
};

const arm = (side) => () => ({
  K, box: [-3.6, 3.6, -10.2, 3, -3.6, 3.6], shell: 0.5, blend: 1.2, core: PLUM[1],
  shapes: upperArm('sleeve', side, 0.92).map((s) => rucked(s, -9, 3, 0.26)),
  paint: (q) => (q.d > 0 ? 0 : plum(q, 0.02)),
});
/** Wide sleeves that hang from the forearm to the knee, lined with midnight; in them the arm is bare, and bound with silver to the wrist. */
const fore = () => () => {
  const bell = loft('sleeve', 'y', [[-8.6, 0, -0.6, 2.7, 2.3, 9.4], [-6, 0, -0.3, 2.6, 2.3, 7.4], [-3, 0, 0, 2.6, 2.3, 4.4], [0.2, 0, 0, 2.4, 2.3, 2.6], [2, 0, 0, 2, 2, 2.1]]);
  const low = (z) => -5.4 - max(0, -z - 1) * 0.34;
  return {
    K, box: [-3.7, 3.7, -9.4, 2.6, -10.8, 3.4], blend: 0.8, core: MIDNIGHT[0],
    shapes: [
      ...foreArm('skin', 0.72), hoop('cuff', [0, -7.3, 0], 1.3, 0.4, 'y'), hoop('cuff', [0, -6, 0], 1.4, 0.28, 'y'),
      { tag: 'sleeve', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.22 * sin(atan2(x, z) * 7) * clamp01(-y / 6)) - 0.4, low(z) - y) },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'skin') return skinC(SKIN, q, 0);
      if (q.tag === 'cuff') return silver(q, 0.06);
      if (bell.d(x, y, z) < -0.12) return cloth(SILK, q, -0.12);
      const v = y - low(z);
      if (v < 0.6) return silver(q, 0);
      return v > 1.1 && v < 1.55 ? LIGHT[1] : plum(q, 0.06 + 0.1 * sin(atan2(x, z) * 7));
    },
  };
};
/** Long hands with a talon of silver on every finger. `up`: how far above the joint the hand hangs. */
const claw = (side, up) => () => {
  const lift = (s) => (up ? { ...s, d: (x, y, z) => s.d(x, y - up, z) } : s);
  return {
    K: FINE, box: [-2.8, 2.8, -6.6 + up, 2.8 + up, -2.4, 3.2], blend: 0.5, core: SKIN[1],
    shapes: [
      ...palm(side, 0.94),
      ...[-1.02, -0.34, 0.34, 1].map((z, i) => path('talon', [[-side * 0.5, -3 + abs(i - 1.6) * 0.24, z], [-side * 0.9, -4.3 + abs(i - 1.6) * 0.3, z * 1.05], [-side * 1.7, -5.8 + abs(i - 1.6) * 0.5, z * 1.1]], 0.46, 0.1, { hard: true })),
      path('talon', [[-side * 0.7, -1.5, 1.62], [-side * 1.1, -2.6, 1.8], [-side * 1.8, -3.5, 1.7]], 0.46, 0.1, { hard: true }),
    ].map(lift),
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'talon' ? silver(q, 0.16) : skinC(SKIN, q, q.tag === 'finger' ? 0.16 : 0.1)),
  };
};
const LIFT = 1.4;

const leg = (side) => () => ({ K: 1.6, box: [-3.9, 3.9, -13.2, 2.8, -3.9, 3.9], shell: 0.45, blend: 1.1, core: MIDNIGHT[0], shapes: thigh('hose', side, 0.8), paint: (q) => (q.d > 0 ? 0 : night(q)) });
const calf = () => () => ({ K: 1.6, box: [-3, 3, -11.8, 3, -3.4, 3.4], blend: 0.8, core: MIDNIGHT[0], skin: 1.3, shapes: shin('wrap', 0.86), paint: (q) => (q.d > 0 ? 0 : night(q, 0.04)) });
const foot = (side) => () => ({
  K, box: [-2.8, 2.8, -3, 2.6, -3.2, 7], blend: 0.8, core: LACQUER[0], shapes: elfBoot(side, { toe: 6.2, wide: 0.9 }), skin: 1.4,
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? LACQUER[0] : q.z > 4.3 ? silver(q, 0) : lacquer(q, abs(q.y - 0.2 + q.z * 0.3) < 0.32 ? 0.3 : 0.02)),
});

/* ------------------------------------------------------------ what is thrown ------------------------------------------------------------ */

/** The knot of shadow: a ball of night, cords of it drawn tight round and round, light in the cracks between them. */
const knot = () => {
  const cord = (x, y, z) => {
    const r = max(0.001, hypot(x, y, z));
    const a = atan2(z, x);
    const b = Math.asin(max(-1, min(1, y / r)));
    return sin(b * 5 + 1.4 * sin(a * 2)) * cos(a * 3 + b * 2.2);
  };
  return {
    K: 2.8, box: [-2.9, 2.9, -2.9, 2.9, -2.9, 2.9], blend: 0.1, core: LIGHT[2],
    shapes: [{ tag: 'knot', hard: true, d: (x, y, z) => hypot(x, y, z) - 1.95 - 0.55 * abs(cord(x, y, z)) }],
    paint(q) {
      if (q.d > 0) return 0;
      const c = abs(cord(q.x, q.y, q.z));
      return c < 0.13 ? LIGHT[3] : c < 0.26 ? LIGHT[1] : toneAt(MIDNIGHT, 0.12 + 0.3 * c + 0.2 * q.ny);
    },
  };
};
/** A loose end of it that goes round it: three parts of a ring, thin at either end. */
const wisp = () => {
  const pts = [];
  for (let i = 0; i <= 8; i++) { const a = -2 + (i / 8) * 4; pts.push([sin(a) * 3.5, cos(a) * 3.5, 0.5 * sin(a * 1.5)]); }
  const s = path('wisp', pts, 0.5, 0.06, { hard: true });
  return { K: 2.8, box: [-4.4, 4.4, -4.2, 4.4, -1.4, 1.4], blend: 0.1, core: SILK[2], shapes: [s], paint: (q) => (q.d > 0 ? 0 : LIGHT[q.shape.along(q.x, q.y, q.z) < 0.45 ? 1 : 2]) };
};

const RINGS = [path('ring', [[2.4, 0.4, -1.2], [2.9, -0.4, -0.9], [2.8, -1.8, -0.8]], 0.2, 0.18, { hard: true }), horn('ring', [2.8, -1.7, -0.8], [0, -1, 0.05], 1.6, 0.36), slab('ring', [1.5, 1.6, -1.2], [0.24, 1.3, 1], 0.1)];

/** Where the pieces that are the hexer's own hang; `palm`: over the open left hand, from its joint. */
export const HEXER_AT = { ear: EAR, cap: CAP, halo: [0, 20.4, -6.4], palm: [3.6, -2.4, 0.4] };
export const HEXER_PIECES = {
  chest, hips, skirts, head, halo, knot, wisp, feathers, ear: ear(RINGS, (q) => silver(q, 0.12)), arm, fore, thigh: leg, shin: calf, foot, handR: claw(1, LIFT), handL: claw(-1, 0),
};

let form = null;
export function sunlessHexerForm() {
  return (form ||= joinCourt(HEXER_PIECES, ['chest', 'hips', 'skirts', 'head', 'halo', 'knot', 'wisp'], ['ear', 'feathers']));
}
