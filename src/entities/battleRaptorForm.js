import { mix, clamp } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { carveForm, carveEven, ell, path, hoop, slab, loft, pair, joinForms, plates, toneAt, vnoise } from './giantForm.js';
import { SOBEK as C } from '../data/sobekar.js';

/**
 * The Battle Raptor: a Sickleclaw broken to the saddle. It has the wild one's joints and colouring (sobekarModel.js),
 * carved finer: feathers laid in rows like shingles and barred in stripes, a scaled face with a live eye, vaned
 * plumes at the crest, the arms and the tail. Over them it wears blued plate edged in gold that follows the body
 * (chanfron, gorget, breast, bracers, greaves, tail guards), a crimson cloth and a stirruped saddle.
 *
 * Design units are the raptor's (SAUR_UNIT); +z forward, +y up, x > 0 its left. Left limbs are carved, right ones mirrored.
 */

const frac = (v) => v - Math.floor(v);
const tri = (v) => 1 - Math.abs(frac(v) * 2 - 1);
const h1 = (i, s) => frac(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const QUILL = [C.quillLo, mix(C.quillLo, C.quill, 0.6), C.quill, mix(C.quill, C.quillMid, 0.6), C.quillMid, mix(C.quillMid, C.quillHi, 0.55), C.quillHi];
const BAR = [0x0d0908, C.quillBar, 0x2c1a12, 0x402416];
const CREAM = [C.rapBellyLo, mix(C.rapBellyLo, C.rapBelly, 0.6), C.rapBelly, 0xefe2bf, 0xf8f0da];
const TEAL = [0x0a4244, C.crestLo, mix(C.crestLo, C.crest, 0.6), C.crest, mix(C.crest, C.crestHi, 0.5), C.crestHi];
const HIDE = [C.rapSkinLo, mix(C.rapSkinLo, C.rapSkin, 0.6), C.rapSkin, 0x7f6d47, 0x988459, 0xb09c6e];
const HORN = [0x0e0c0a, C.sickle, 0x322c25, 0x564d40, C.sickleHi, 0xa89c82];
const BONE = [C.toothLo, C.tooth, C.toothHi];
const STEEL = [0x0f2130, 0x1a3447, 0x244359, 0x33607a, 0x4c8099, 0x7fabbb];
const GOLD = [0x7c5118, 0xb07c2c, 0xd9a244, 0xefbf62, 0xfbe29a];
const HAIDE = [0x2a110d, 0x401b16, 0x5a2a22, 0x74392c, 0x935038];
const CLOTH = [0x5a0f18, 0x7c1722, 0xa52630, 0xc23a42];
const GEM = 0x2ff0cf | GLOW;

const steel = (up, o = 0) => toneAt(STEEL, clamp(0.5 + up * 0.36 + o, 0, 0.999));
const gold = (up, o = 0) => toneAt(GOLD, clamp(0.54 + up * 0.4 + o, 0, 0.999));
const leather = (up, o = 0) => toneAt(HAIDE, clamp(0.5 + up * 0.34 + o, 0, 0.999));

/* ------------------------------------------------------------ feathers ------------------------------------------------------------ */

const LAY = { s: 0, w: 0, tone: 0, tip: 0, under: false };
/**
 * The feather a point of the coat is on: rows laid like shingles. `s` runs the way they lie and `w` across them, each
 * `len` long and `wide` across. Gives the middle of that feather (s, w), its own tone, how far the point is from its
 * rounded tip, and whether it lies in the shadow under the tips of the row above.
 */
function lay(s, w, len, wide) {
  let row = Math.floor(s / len);
  let c = w / wide + (row & 1) * 0.5;
  let i = Math.floor(c);
  let a = c - i - 0.5;
  let b = s / len - row;
  const tip = 1 - 1.7 * a * a;
  LAY.under = false;
  LAY.tip = (tip - b) * len;
  if (b > tip) {
    LAY.under = (b - tip) * len < 0.45;
    row++;
    c = w / wide + (row & 1) * 0.5;
    i = Math.floor(c);
    a = c - i - 0.5;
    b -= 1;
    LAY.tip = (1 - 1.7 * a * a - b) * len;
  }
  LAY.s = (row + 0.5) * len;
  LAY.w = (i + 0.5 - (row & 1) * 0.5) * wide;
  LAY.tone = h1(row * 7 + i * 13, 28) - 0.5;
  return LAY;
}

/**
 * Coat: russet feathers barred in black, cream below. `s`, `w` as `lay`; `under(w)` 0 on the back to 1 on the belly;
 * `bar` how the stripes run (a phase per feather).
 */
function coat(q, s, w, { len = 2.7, wide = 2.4, under = () => 0, bar = (l) => l.s * 0.46, up = q.ny, dark = 0.62 } = {}) {
  const f = lay(s, w, len, wide);
  const lvl = 0.5 + up * 0.26 + f.tone * 0.26 - q.crease * 0.1 + (f.under ? -0.3 : f.tip < 0.42 ? 0.16 : 0);
  const pale = under(f.w);
  if (pale > 0.5) return toneAt(CREAM, clamp(lvl + 0.14, 0, 0.999));
  if (Math.sin(bar(f)) > dark) return toneAt(BAR, clamp(lvl, 0, 0.999));
  return toneAt(QUILL, clamp(lvl + (pale > 0 ? 0.16 : 0), 0, 0.999));
}

/**
 * One great feather, root `a` to tip `b`, `w` across and thin along `n`, bowed by `bow` along `n`. `at` tells the
 * painter how far along it a point is (t), how far from its shaft (u) and its half width there (w).
 */
function vane(tag, a, b, w, n, { bow = 0, th = 0.34, k = 0, cut = 0.82 } = {}) {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.hypot(...v);
  const e = v.map((c) => c / L);
  // Across the feather: square to its length and to the way it is thin.
  let m = [e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]];
  const ml = Math.hypot(...m);
  m = m.map((c) => c / ml);
  const f = [m[1] * e[2] - m[2] * e[1], m[2] * e[0] - m[0] * e[2], m[0] * e[1] - m[1] * e[0]];
  const out = { t: 0, u: 0, w: 0, d: 0 };
  const find = (x, y, z) => {
    const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
    const run = px * e[0] + py * e[1] + pz * e[2];
    const t = clamp(run / L, 0, 1);
    out.t = t;
    out.u = px * m[0] + py * m[1] + pz * m[2];
    out.w = w * Math.sin(Math.min(1, t * 1.5 + 0.22) * Math.PI * 0.5) * (t > cut ? Math.sqrt(Math.max(0, 1 - ((t - cut) / (1 - cut)) ** 2)) : 1);
    const flat = Math.abs(px * f[0] + py * f[1] + pz * f[2] - bow * t * t) - th;
    out.d = Math.max(Math.abs(out.u) - out.w, flat, -run, run - L);
    return out;
  };
  return { tag, k, hard: true, d: (x, y, z) => find(x, y, z).d, at: find };
}
/** A vane's colour: barred russet, a band of teal, a cream tip, the shaft dark; the crest's are teal throughout. */
function vaneTone(q, crest = false) {
  const { t, u, w } = q.shape.at(q.x, q.y, q.z);
  if (Math.abs(u) < 0.24 && t < 0.93) return crest ? TEAL[0] : C.quillLo;
  const own = (h1(q.shape.k, 91) - 0.5) * 0.24 + (u > 0 ? 0.08 : -0.06);
  // The barbs run back from the shaft, so every band across it is a shallow V.
  const v = t - (Math.abs(u) / (w || 1)) * 0.05;
  if (v > 0.9) return own > 0 ? C.quillTip : CREAM[1];
  if (crest) return toneAt(TEAL, clamp(0.44 + v * 0.42 + own + (tri(v * 5) < 0.22 ? -0.32 : 0), 0, 0.999));
  if (v > 0.79) return toneAt(TEAL, clamp(0.6 + own * 2, 0, 0.999));
  if (v > 0.74 || tri(v * 4.2 + 0.1) < 0.34) return BAR[own > 0 ? 2 : 1];
  return toneAt(QUILL, clamp(0.44 + v * 0.42 + own, 0, 0.999));
}

/* ------------------------------------------------------------ plate ------------------------------------------------------------ */

/**
 * A plate `th` thick at a point `e` inside its edge: gold round the rim, blued steel within. Plates that lap are
 * `deep` from lip to lip, `lap` above the lower one. 0 outside it.
 */
function plate(q, th, e, { up = q.ny, lap = null, deep = 1, rim = 0.85, tone = 0 } = {}) {
  const t = lap == null ? th : th + 0.4 * (1 - lap / deep);
  if (e <= 0 || q.d > t - (e < 0.3 ? 0.3 : 0)) return 0;
  if (e < rim) return gold(up, e > 0.4 ? 0.12 : -0.12);
  if (lap != null) {
    if (lap < 0.55) return gold(up, -0.06);
    if (deep - lap < 0.42) return STEEL[0];
  }
  return steel(up, tone - (e < rim + 0.42 ? 0.24 : 0) - (lap == null ? 0 : (lap / deep) * 0.18));
}

/** Scaled hide: small scales a shade apart, darker in the seams. */
const SCALES = plates(1.15, 61);
const FINE = plates(0.8, 62);
function hide(q, up, o = 0, cell = SCALES) {
  const p = cell(q.x, q.y, q.z);
  return toneAt(HIDE, clamp(0.46 + up * 0.3 + o + (p.id - 0.5) * 0.2 - (p.edge < 0.13 ? 0.22 : 0) - q.crease * 0.1, 0, 0.999));
}
/** A claw's colour, root to tip. */
const claw = (t, up) => toneAt(HORN, clamp(0.12 + (1 - t) * 0.2 + up * 0.34 + (t > 0.75 ? 0.24 : 0), 0, 0.999));

/* ------------------------------------------------------------ trunk ------------------------------------------------------------ */

const K = 2.15;

function body(at) {
  const shapes = [
    ell('coat', [0, 33.6, -0.5], [6.1, 7.2, 9]),
    path('coat', [[0, 33.4, 2], [0, 35, 12.4]], 7.3, 6.5, { flat: 0.86 }),
    ell('coat', [0, 35.2, 14.6], [5.4, 6.2, 5]),
    path('coat', [[0, 36, 12], [0, 39, 17.4]], 5.2, 4.7, { flat: 0.88 }),
    pair(ell('coat', [4.4, 33.4, 13.2], [3, 4.6, 4.6])),
    pair(ell('coat', [3.9, 32.6, -0.4], [3.8, 6, 6.6])),
    pair(ell('boss', [7.3, 38.2, 12.2], [1.3, 1.9, 1.9], { hard: true })),
    pair(ell('gem', [8.3, 38.2, 12.2], [0.8, 1.05, 1.05], { hard: true })),
  ];
  return carveEven({
    K, pivot: at.body, box: [-10.5, 10.5, 24, 46, -12, 23], shapes, blend: 3.4, shell: 1.4, core: C.quillLo, skin: 1.1,
    paint: (q) => {
      const { x, y, z, d, tag } = q;
      const a = Math.abs(x);
      const up = q.ny;
      if (tag === 'boss') return d > 0 ? 0 : q.crease > 0.55 ? GOLD[0] : gold(up, 0.08);
      if (tag === 'gem') return d > 0 ? 0 : up > 0.35 ? mix(0x149c99, 0xffffff, 0.45) : 0x149c99;
      // Breastplate: lames that wrap the chest, open for each arm.
      const v = y - 27.6 + a * 0.12;
      const e = Math.min(z - 9.2 - ((y - 33) / 7) ** 2 * 1.6 - a * 0.16, v, 40.4 - y - a * 0.1, a > 4 ? Math.hypot(y - 33.5, z - 14.4) - 3 : 9);
      if (e > 0) {
        if (a < 0.5 && e > 0.85 && d < 1.25) return gold(up, 0.1);
        const c = plate(q, 0.8, e, { lap: v % 3.1, deep: 3.1 });
        if (c) return c;
      }
      // Saddle cloth: crimson, bound in gold, a teal line and a run of diamonds above the hem.
      const zb = Math.abs(z - 2.6);
      const hem = 31 + Math.max(0, zb - 6) ** 2 * 0.3 + tri((z - 2.6) / 3.1 + 0.5) * 0.9;
      const w = Math.min(8.6 - zb, y - hem);
      if (w > 0 && d < 0.75 && y > 29) {
        if (w < 0.75) return gold(up, d > 0.3 ? 0.12 : -0.1);
        if (w < 1.2) return CLOTH[0];
        if (w < 1.7) return TEAL[3];
        const dia = Math.abs(frac((z - 2.6) / 3.1 + 0.5) - 0.5) * 3.1 + Math.abs(y - 34.9);
        if (dia < 0.5) return GEM;
        if (dia > 0.75 && dia < 1.35) return GOLD[3];
        return toneAt(CLOTH, clamp(0.5 + up * 0.3 + (vnoise(x / 3, y / 3, z / 3, 5) - 0.5) * 0.3, 0, 0.999));
      }
      // Girth and breast strap.
      if (z > 3.4 && z < 5.6 && y < 32 && d < 0.55) return Math.min(z - 3.4, 5.6 - z) < 0.45 ? HAIDE[0] : a > 5 && Math.abs(y - 29) < 0.8 ? GOLD[3] : leather(up);
      if (d > 0) return 0;
      const ang = Math.atan2(y - 34, a);
      return coat(q, -z * 0.94 - (y - 34) * 0.34 + 40, ang * 6.6 + 30, { under: (m) => clamp((-0.72 - (m - 30) / 6.6) * 3 + 0.5, 0, 1), bar: (f) => f.s * 0.5 + Math.sin(f.w * 0.5) * 0.8 });
    },
  });
}

/** The saddle: where the rider sits (0, 43.7, 4), each foot at (±8, 26, 8). */
const seat = {
  tag: 'seat', hard: true,
  d(x, y, z) {
    const a = Math.abs(x);
    const half = 4.9 - Math.max(0, z - 5) * 0.22 - Math.max(0, 1 - z) * 0.1;
    const top = 43.7 + ((z - 3.6) / 5.4) ** 2 * 1.3 - Math.max(0, a - half + 1.3) ** 2 * 0.6;
    return Math.max((y - top) * 0.9, a - half, 39.4 - y, Math.abs(z - 3.4) - 6.2);
  },
};
function saddle(at) {
  const shapes = [
    seat,
    ell('cantle', [0, 44.6, -2.9], [4.7, 2.9, 0.95], { hard: true }),
    path('bind', [[-4.6, 44, -2.5], [-3.4, 46.7, -3.4], [0, 47.9, -3.8], [3.4, 46.7, -3.4], [4.6, 44, -2.5]], 0.5, 0.5, { hard: true }),
    ell('pommel', [0, 44.4, 9.6], [3.7, 2, 1.2], { hard: true }),
    path('bind', [[-3.6, 43.6, 9.7], [-2.2, 45.7, 10], [0, 46.5, 10.2], [2.2, 45.7, 10], [3.6, 43.6, 9.7]], 0.45, 0.45, { hard: true }),
    ell('gem', [0, 45, 10.9], [0.8, 0.8, 0.5], { hard: true }),
    // A rolled hide behind the cantle, strapped down.
    path('roll', [[-5, 43.6, -5.9], [5, 43.6, -5.9]], 1.85, 1.85, { hard: true }),
    ...[-3, 3].map((x) => hoop('tie', [x, 43.6, -5.9], 1.95, 0.32, 'x')),
    // Skirts, stirrup leathers and irons.
    pair(ell('skirt', [5.9, 39.4, 4.4], [1.1, 4.4, 5], { hard: true, rot: [0, 0, -0.42] })),
    pair(path('strap', [[5.6, 41.2, 5.4], [8.2, 36.6, 6.2], [9, 32, 7.2], [8.3, 28.8, 8]], 0.95, 0.8, { hard: true, flat: 0.42 })),
    pair(slab('buckle', [8.9, 34, 6.7], [0.55, 0.8, 1], 0.2)),
    pair(hoop('iron', [8, 27.4, 8], 1.5, 0.33, 'z', { h: 2 })),
    pair(slab('iron', [8, 26, 8], [1.6, 0.34, 1.2], 0.2)),
  ];
  return carveEven({
    K: 3, pivot: at.body, box: [-11, 11, 25, 49, -9, 13], shapes, blend: 0.3, core: HAIDE[0], skin: 0.9,
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const up = q.ny;
      const a = Math.abs(x);
      switch (tag) {
        case 'seat': {
          const half = 4.9 - Math.max(0, z - 5) * 0.22 - Math.max(0, 1 - z) * 0.1;
          if (up < 0.4) return Math.abs(y - 42.4) < 0.22 ? GOLD[2] : leather(up, -0.1);
          if (Math.abs(half - a - 0.9) < 0.18) return frac(z / 0.9) < 0.6 ? GOLD[3] : HAIDE[1];
          return a < 2.6 ? toneAt(CLOTH, clamp(0.62 - (Math.min(tri((x + z) / 2.2), tri((x - z) / 2.2)) < 0.2 ? 0.34 : 0), 0, 0.999)) : leather(up, 0.12);
        }
        case 'cantle': return z < -3.2 && Math.hypot(x, y - 45) < 1 ? GEM : z < -3.2 && Math.hypot(x, y - 45) < 1.5 ? GOLD[3] : leather(up, 0.02);
        case 'pommel': return leather(up, 0.02);
        case 'bind': return gold(up);
        case 'gem': return GEM;
        case 'roll': {
          const r = Math.hypot(y - 43.6, z + 5.9);
          if (a > 6.2) return frac(r * 0.9 - Math.atan2(y - 43.6, z + 5.9) / 6.283) < 0.4 ? TEAL[0] : TEAL[3];
          return a > 5 ? GOLD[2] : toneAt(TEAL, clamp(0.4 + up * 0.36, 0, 0.8));
        }
        case 'tie': return leather(up, -0.1);
        case 'skirt': {
          const e = 1 - Math.hypot((y - 39.4) / 4.3, (z - 4.4) / 5);
          return e < 0.1 ? HAIDE[0] : e < 0.2 ? (frac((y + z) / 0.9) < 0.6 ? GOLD[3] : leather(up)) : leather(up, 0.1);
        }
        case 'strap': return Math.abs(q.nz) > 0.8 ? HAIDE[0] : leather(up, 0.02);
        case 'buckle': return Math.abs(y - 34) < 0.36 && Math.abs(z - 6.7) < 0.5 ? HAIDE[0] : GOLD[3];
        default: return y < 26.4 && frac(z / 0.7) < 0.4 && up > 0.5 ? STEEL[2] : toneAt([0x6f7a80, 0xa4b0b4, 0xd4dcdc], clamp(0.5 + up * 0.4, 0, 0.999));
      }
    },
  });
}

/* ------------------------------------------------------------ neck and head ------------------------------------------------------------ */

/** Along the neck from `a` to `b` in the (y, z) plane: how far up it a point is, and how far out toward its nape. */
const axis = (a, b) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [cy, cz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return { L, up: (y, z) => (y - a[0]) * cy + (z - a[1]) * cz, out: (y, z) => (y - a[0]) * cz - (z - a[1]) * cy };
};
const NECK_LOW = axis([35.5, 13.5], [45, 23]);
const NECK_HIGH = axis([45, 23], [51.6, 28.6]);
const nape = (q, A, r, base) => coat(q, 40 - (A.up(q.y, q.z) + base), Math.atan2(A.out(q.y, q.z), Math.abs(q.x)) * r + 30, {
  len: 2.2, wide: 1.9, under: (m) => clamp((-0.2 - (m - 30) / r) * 2.4 + 0.5, 0, 1), bar: (f) => f.s * 0.72 + 1.4, dark: 0.58,
});

function neckLow(at) {
  return carveEven({
    K: 2.4, pivot: at.neck1, box: [-7.4, 7.4, 28, 51, 7, 30], blend: 2.6, shell: 1.4, core: C.quillLo, skin: 1,
    shapes: [path('coat', [[0, 36, 14], [0, 40.6, 19], [0, 45, 23]], 4.9, 3.5, { flat: 0.86 })],
    paint: (q) => {
      // Gorget: four lames round the throat and the nape, each flaring over the one below it.
      const v = NECK_LOW.up(q.y, q.z);
      const e = Math.min(v - 3.2 - Math.abs(q.x) * 0.1, 10.8 - v);
      if (e > 0) {
        const c = plate(q, 0.62, e, { lap: (v - 3.2) % 2.5, deep: 2.5 });
        if (c) return Math.abs(q.x) < 0.6 && NECK_LOW.out(q.y, q.z) < 0 ? gold(q.ny, 0.2) : c;
      }
      return q.d > 0 ? 0 : nape(q, NECK_LOW, 4.4, 0);
    },
  });
}
function neckHigh(at) {
  return carveEven({
    K: 2.7, pivot: at.neck2, box: [-5, 5, 39, 57, 17.5, 33.5], blend: 2, core: C.quillLo, skin: 1,
    shapes: [path('coat', [[0, 45, 23], [0, 51.4, 28.4]], 3.55, 3, { flat: 0.88 })],
    paint: (q) => (q.d > 0 ? 0 : nape(q, NECK_HIGH, 3.4, 13.4)),
  });
}

const EYE = [3.1, 52.45, 31.7];
/** Half the width of the upper jaw's lip at z. */
const lipAt = (z) => 2.75 - ((z - 33) / 10.6) * 1.35;

function head(at) {
  const shapes = [
    loft('skull', 'z', [[24.6, 0, 51.6, 1.6, 1.6, 2], [27, 0, 52.2, 3, 2.9, 3], [30, 0, 52.4, 3.6, 3, 3.1], [33, 0, 51.9, 3, 2.4, 2.3], [36.4, 0, 51.1, 2.35, 1.75, 1.6], [40, 0, 50.5, 1.85, 1.35, 1.35], [43, 0, 50.05, 1.45, 1.05, 1.1], [45, 0, 49.7, 0.7, 0.6, 0.8]]),
    pair(ell('skull', [2.7, 50.4, 29.6], [1.5, 2.2, 2.7])),
    pair(path('skull', [[2.8, 54.5, 28.4], [3.15, 53.95, 31.4], [2.3, 52.7, 35]], 0.95, 0.5)),
    pair(path('skull', [[1, 51.3, 41.4], [0.8, 50.9, 43.6]], 0.55, 0.45)),
    pair(ell('eye', EYE, [0.7, 0.85, 1.12], { hard: true })),
    pair(ell('rose', [4.15, 50, 31], [0.55, 1.15, 1.15], { hard: true })),
  ];
  for (let i = 0; i < 9; i++) {
    const z = 34.2 + i * 1.08;
    const w = lipAt(z) - 0.2;
    const len = [0.75, 1.15, 0.85, 1.4, 1, 1.25, 0.8, 1.15, 0.8][i];
    shapes.push(pair(path('tooth', [[w, 49.9 - (z - 34) * 0.06, z], [w + 0.06, 49.7 - len * 0.6 - (z - 34) * 0.06, z + 0.02], [w - 0.02, 49.6 - len - (z - 34) * 0.06, z - 0.22]], 0.4, 0.12, { hard: true })));
  }
  // The crest: teal vanes fanned back off the crown, the middle ones longest.
  for (let i = -3; i <= 3; i++) {
    const m = Math.abs(i);
    shapes.push(vane('crest', [i * 0.6, 54.4 - m * 0.2, 29.6 - m * 0.3], [i * 1.35, 60.4 - m * 1.1, 19.4 + m * 1.1], 1.15, [1, 0, 0], { bow: i * 0.3, th: 0.24, k: i + 9 }));
    if (m < 3) shapes.push(vane('crest', [i * 0.8, 54.2 - m * 0.2, 28.4], [i * 1.8, 56.4 - m * 0.8, 20.6 + m * 0.6], 1, [1, 0, 0], { bow: i * 0.2, th: 0.24, k: i + 19 }));
  }
  return carveEven({
    K: 3.6, pivot: at.head, box: [-5.2, 5.2, 46.4, 62.4, 18, 45.4], shapes, blend: 1.5, shell: 0.85, core: C.quillLo, skin: 0.8,
    paint: (q) => {
      const { x, y, z, d, tag } = q;
      const a = Math.abs(x);
      const up = q.ny;
      if (tag !== 'skull' && d > 0) return 0;
      if (tag === 'crest') return vaneTone(q, true);
      if (tag === 'tooth') return toneAt(BONE, q.shape.along(a, y, z) < 0.25 ? 0.1 : 0.45 + up * 0.3 + 0.2);
      if (tag === 'rose') {
        const r = Math.hypot(y - 50, z - 31);
        return r < 0.55 ? GEM : r < 0.85 ? GOLD[1] : GOLD[3];
      }
      if (tag === 'eye') {
        // Amber, slit like a cat's, ringed in black, the light in its upper corner.
        const [u, v] = [z - EYE[2], y - EYE[1]];
        if (Math.hypot(u - 0.36, v - 0.3) < 0.2) return 0xffffff | GLOW;
        if (Math.abs(u) < 0.17 && Math.abs(v) < 0.7) return C.pupil;
        const r = Math.hypot(u / 0.92, v / 0.66);
        return r > 1 ? 0x17120d : r > 0.72 ? 0xd98a1c | GLOW : C.rapEye | GLOW;
      }
      // Chanfron: from the crown down the snout to a point, a ridge along it and a stone at the brow; open at the eyes.
      const eye = Math.hypot(a - EYE[0], (y - EYE[1]) * 1.05, z - EYE[2]);
      const e = Math.min((z - 28) * 0.9, (z < 33.5 ? 2.9 : 2.9 - (z - 33.5) * 0.36) - a, up > -0.1 ? 9 : 0, eye - 1.35, 41.4 - z);
      if (e > 0 && y > 51) {
        const dia = Math.abs(z - 34.6) * 0.62 + a;
        if (dia < 0.62 && d < 0.8) return GEM;
        if (dia < 1.05 && d < 0.75) return GOLD[3];
        if (a < 0.32 && e > 0.5 && d < 0.8) return gold(up, 0.1);
        const c = plate(q, 0.5, e, { rim: 0.36, tone: 0.16, lap: z > 36 ? 1.9 - ((z - 36) % 1.9) : null, deep: 1.9 });
        if (c) return c;
      }
      // Headstall: behind the crest and down to the ring, and a strap round the snout.
      const strap = Math.max(0.5 - Math.abs(z - 28.6 - (54 - y) * 0.56) * 0.9, 0.5 - Math.abs(z - 37.6), z > 31 && z < 37.6 ? 0.42 - Math.abs(y - 50.5 + (z - 31) * 0.02) : -1);
      if (strap > 0 && d < 0.4 && y > 49.2) return strap < 0.14 ? HAIDE[0] : leather(up, 0.1);
      if (d > 0) return 0;
      // The mouth's roof.
      if (up < -0.6 && a < lipAt(z) - 0.75 && z > 32.5) return Math.abs(frac(z / 1.4) - 0.5) < 0.16 ? C.gumLo : C.gum;
      if (Math.hypot((z - 43.2) / 0.62, (y - 50.55) / 0.36) < 1 && a > 0.6) return d > -0.5 ? 0 : 0x1a130c;
      // Bare scaled face, running up into small feathers at the cheek and the crown.
      const edge = 32.4 + (vnoise(x, y / 1.4, z, 66) - 0.5) * 1.6 - (y > 53 ? 1 : 0) + (y < 50 ? -1.6 : 0);
      // A streak of teal skin behind the eye.
      if (z < EYE[2] && z > 27.6 && Math.abs(y - 52.2 - (31.7 - z) * 0.3) < 0.62 - (31.7 - z) * 0.1 && eye > 1.2) return TEAL[4];
      if (z > edge || eye < 1.25) {
        if (eye < 1.25) return 0x241a10;
        if (y < 49.9 - (z - 34) * 0.05 && z > 33) return HIDE[1];
        return hide(q, up, (y > 52 ? -0.18 : 0.06) + (z > 41 ? -0.12 : 0), FINE);
      }
      return coat(q, 40 - z - (y - 52) * 0.1, Math.atan2(y - 51.6, a) * 3.4 + 30, { len: 1.5, wide: 1.4, under: (m) => ((m - 30) / 3.4 < -0.25 ? 1 : 0), bar: (f) => f.s * 1.1, dark: 0.7 });
    },
  });
}
function jaw(at) {
  const rows = [[29, 0, 48.7, 1.9, 0.7, 1.2], [31, 0, 48.7, 2.6, 0.9, 1.5], [34, 0, 48.5, 2.3, 0.85, 1.25], [38, 0, 48.25, 1.75, 0.8, 1], [41.4, 0, 48.2, 1.35, 0.75, 0.9], [43.3, 0, 48.3, 0.7, 0.4, 0.5]];
  const shapes = [loft('jaw', 'z', rows), path('tongue', [[0, 49, 32], [0, 49.25, 37], [0, 49.1, 40.6]], 1, 0.55, { hard: true })];
  for (let i = 0; i < 7; i++) {
    const z = 34.8 + i * 1.12;
    const w = 2.05 - ((z - 34) / 9) * 1.05;
    shapes.push(pair(path('tooth', [[w, 48.9, z], [w - 0.05, 50.1 + (i % 2) * 0.2, z - 0.1]], 0.32, 0.1, { hard: true })));
  }
  return carveEven({
    K: 3.6, pivot: at.jaw, box: [-3.4, 3.4, 46, 51.4, 28, 44.4], shapes, blend: 0.6, core: C.gumLo, skin: 0.7,
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'tooth') return toneAt(BONE, 0.7);
      if (q.tag === 'tongue') return Math.abs(q.x) < 0.16 ? C.gum : C.tongue;
      const w = 2.05 - ((q.z - 34) / 9) * 1.05;
      if (q.ny > 0.45 && Math.abs(q.x) < w + 0.1 && q.z > 32) return C.gum;
      if (q.ny < -0.35) return toneAt(CREAM, clamp(0.5 + (FINE(q.x, q.y, q.z).id - 0.5) * 0.4, 0, 0.999));
      return hide(q, q.ny, 0.06, FINE);
    },
  });
}

/* ------------------------------------------------------------ tail ------------------------------------------------------------ */

const TAIL = [-7, -20, -33, -46, -60];
const girth = (z) => 5.5 * (1 - clamp((-z - 7) / 56, 0, 1)) ** 1.1 + 0.95;

function tail(at, i) {
  const [z0, z1] = [TAIL[i], TAIL[i + 1]];
  const rows = [];
  for (let z = z1 - 1.4; z <= z0 + (i ? 1.4 : 4); z += 1.4) rows.push([z, 0, 33.6, girth(z) * 0.84, girth(z), girth(z)]);
  const shapes = [loft('coat', 'z', rows)];
  // The fan: vanes laid flat to each side over the last half, longer toward the tip.
  if (i >= 2) {
    const n = i === 2 ? 6 : 8;
    for (let j = 0; j < n; j++) {
      const t = (i - 2) * 0.5 + (j / n) * 0.5;
      const z = z0 - 1 - (j / n) * (z0 - z1 - 1);
      shapes.push(pair(vane('vane', [0.5, 33.9 + j * 0.05, z], [4.8 + t * 5, 33.3 + j * 0.05, z - 7.5 - t * 4], 1.45, [0, 1, 0], { bow: 0.5, k: i * 20 + j })));
    }
    if (i === 3) shapes.push(vane('vane', [0, 34, -55], [0, 33.8, -71.5], 1.9, [0, 1, 0], { k: 99 }), pair(vane('vane', [0.5, 34.1, -56], [3.6, 33.8, -70], 1.6, [0, 1, 0], { k: 98 })));
  }
  const wide = i < 2 ? 7 : 13.5;
  return carveEven({
    K: 2.15, pivot: at[`tail${i}`], box: [-wide, wide, i < 2 ? 26.5 : 30, i < 2 ? 42 : 38, z1 - (i === 3 ? 13 : i === 2 ? 12 : 2), z0 + 5], shapes, blend: 1, shell: i < 3 ? 1 : 0, core: C.quillLo, skin: 1,
    paint: (q) => {
      const { x, y, z, d } = q;
      if (q.tag === 'vane') return d > 0 ? 0 : vaneTone(q);
      if (i < 3) {
        // A guard over the top of each joint: three lapped scales with a teal spine.
        const a = Math.abs(x);
        const g = girth(z);
        const run = z0 - 0.6 - z;
        const e = Math.min(run, 9.6 - i * 1.4 - run - a * 0.5, y - 33.6 - g * 0.12);
        if (e > 0) {
          const deep = 3.2 - i * 0.45;
          const c = plate(q, 0.6, e, { rim: 0.6, lap: deep - ((run + a * 0.5) % deep), deep });
          if (c) return a < 0.5 && e > 0.6 && d > -0.2 ? TEAL[4] : c;
        }
      }
      if (d > 0) return 0;
      return coat(q, -z, Math.atan2(y - 33.6, Math.abs(x)) * girth(z) + 30, { under: (m) => clamp((-0.4 - (m - 30) / girth(z)) * 3 + 0.5, 0, 1), bar: (f) => f.s * 0.62 + 1.2 });
    },
  });
}

/* ------------------------------------------------------------ limbs ------------------------------------------------------------ */

function upperArm(at) {
  const bone = path('coat', [[6, 33.5, 14], [7.6, 27.5, 10.5]], 2.6, 2.05);
  return carveForm({
    K: 2.4, pivot: at.uL, box: [2, 12, 23, 38, 6, 19], shapes: [bone, ell('coat', [7, 33.2, 13.8], [2.4, 2.7, 2.7])], blend: 1, shell: 0.9, core: C.quillLo, skin: 0.9,
    paint: (q) => {
      // Two lames over the shoulder.
      const t = bone.along(q.x, q.y, q.z);
      const e = Math.min(4.2 - t * 6.7, q.x - 5.4);
      const c = e > 0 ? plate(q, 0.7, e, { rim: 0.5, lap: 2.1 - ((t * 6.7) % 2.1), deep: 2.1, tone: 0.3 }) : 0;
      return c || (q.d > 0 ? 0 : coat(q, 40 - q.y, Math.atan2(q.x - 7, q.z - 12) * 2.2 + 30, { len: 1.9, wide: 1.7, bar: (f) => f.s * 0.9 }));
    },
  });
}
function foreArm(at) {
  const shapes = [path('coat', [[7.6, 27.5, 10.5], [7.6, 25, 17.5]], 2.05, 1.5)];
  // Flight feathers off the back of the arm, longest at the wrist.
  for (let j = 0; j < 7; j++) {
    const t = j / 6;
    shapes.push(vane('vane', [8 + t * 0.2, 27.2 - t * 2.4, 10.4 + t * 6.6], [9.6 + t * 1.3, 21.8 - t * 2.4, 1.4 + t * 1.6], 1.5, [1, 0, 0.16], { bow: 0.5, k: 40 + j }));
  }
  return carveForm({
    K: 2.4, pivot: at.fL, box: [4.6, 12.6, 17.6, 30, -0.4, 20], shapes, blend: 0.6, shell: 0.7, core: C.quillLo, skin: 0.9,
    paint: (q) => {
      if (q.tag === 'vane') return q.d > 0 ? 0 : vaneTone(q);
      const v = q.z - 10.5;
      const e = Math.min(v - 1.6, 6.4 - v);
      const c = e > 0 ? plate(q, 0.5, e, { rim: 0.6, tone: 0.08 }) : 0;
      if (c) return Math.hypot(q.y - 26.6, v - 4) < 0.7 && q.x > 8 ? GEM : c;
      return q.d > 0 ? 0 : coat(q, 40 - q.z, Math.atan2(q.x - 7.6, q.y - 26.3) * 1.8 + 30, { len: 1.8, wide: 1.6, bar: (f) => f.s * 0.9 });
    },
  });
}
function hand(at) {
  const shapes = [ell('hide', [7.6, 24.4, 18.9], [1.6, 1.35, 2.1])];
  for (const [dx, dy, long] of [[-1.3, 0.3, 0.86], [0, 0, 1], [1.3, 0.1, 0.94]]) {
    const x = 7.6 + dx;
    shapes.push(path('hide', [[x, 24.2 + dy, 19.8], [x + dx * 0.22, 23.4 + dy, 21.8 * 0.5 + 11.2 + long], [x + dx * 0.3, 21.7 + dy, 23.4 + long * 0.4]], 0.72, 0.56));
    shapes.push(path('claw', [[x + dx * 0.3, 21.9 + dy, 23.4 + long * 0.4], [x + dx * 0.34, 20.2 + dy, 24.6 * 1 + long * 0.3], [x + dx * 0.34, 18.2 + dy, 23.9 + long * 0.2]], 0.62, 0.12, { hard: true }));
  }
  return carveForm({
    K: 3, pivot: at.hL, box: [4.4, 10.8, 17.4, 27, 16, 26.4], shapes, blend: 0.7, core: HIDE[0], skin: 0.7,
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? claw(q.shape.along(q.x, q.y, q.z), q.ny) : hide(q, q.ny, 0.04)),
  });
}

function thigh(at) {
  return carveForm({
    K: 2.15, pivot: at.tL, box: [-0.5, 12, 15.4, 40, -7.4, 13.4], blend: 2.4, core: C.quillLo, skin: 1.1,
    shapes: [
      path('coat', [[4.8, 33, 0.5], [5.2, 27.4, 3.2], [5.6, 21.5, 6.3]], 5.1, 3.1, { flat: 0.78, pow: 1.2 }),
      ell('coat', [5.4, 28.4, -0.4], [3, 5.6, 3.6], { rot: [-0.5, 0, 0] }), // the ham
    ],
    paint: (q) => (q.d > 0 ? 0 : coat(q, 60 - q.y * 0.94 - q.z * 0.2, Math.atan2(q.x - 4.4, q.z - 2) * 4 + 30, { len: 2.5, wide: 2.2, bar: (f) => f.s * 0.62 + Math.sin(f.w * 0.4) + 0.6 })),
  });
}
function shin(at) {
  return carveForm({
    K: 2.4, pivot: at.sL, box: [1.6, 9.8, 7, 26, -8, 11], blend: 1.6, core: C.quillLo, skin: 1,
    shapes: [path('coat', [[5.6, 21.5, 6.5], [5.6, 16, 0.6], [5.6, 10, -4.5]], 3.15, 1.6, { flat: 0.86 }), ell('coat', [5.6, 17.4, 0], [2.3, 4.2, 2.6], { rot: [0.72, 0, 0] })],
    paint: (q) => {
      if (q.d > 0) return 0;
      // Feathers run out in a ragged hem above the hock; the hide below is scaled.
      const s = 60 - q.y * 0.76 - (5 - q.z) * 0.64;
      if (q.y < 12.6 + (vnoise(q.x * 1.2, 3, q.z * 1.2, 7) - 0.5) * 3) return hide(q, q.ny, 0.02);
      return coat(q, s, Math.atan2(q.x - 5.6, q.z - 1) * 2.6 + 30, { len: 2, wide: 1.8, bar: (f) => f.s * 0.8 });
    },
  });
}
function shank(at) {
  return carveForm({
    K: 2.6, pivot: at.mL, box: [2.6, 8.8, 0.4, 13, -7.6, 4.4], blend: 0.8, shell: 0.75, core: HIDE[0], skin: 0.8,
    shapes: [path('hide', [[5.6, 10, -4.5], [5.6, 2.8, 1]], 1.72, 1.45), ell('hide', [5.6, 10.4, -5.3], [1.5, 1.7, 1.5])],
    paint: (q) => {
      const front = (q.z + 4.5) * 0.8 + (q.y - 10) * 0.6; // how far to the front of the bone
      const v = 10 - q.y;
      const e = Math.min(v - 0.8, 5.2 - v, front + 0.7);
      const c = e > 0 ? plate(q, 0.55, e, { rim: 0.55, tone: 0.06 }) : 0;
      if (c) return e > 0.55 && Math.abs(q.x - 5.6) < 0.3 ? gold(q.ny, 0.2) : c;
      if (q.d > 0) return 0;
      // Scutes down the front, like a bird's.
      if (front > 0.6) return frac(q.y / 1.1) < 0.3 ? HIDE[1] : HIDE[4];
      return hide(q, q.ny, 0);
    },
  });
}
function foot(at) {
  const shapes = [ell('hide', [5.7, 2.3, 1.9], [2.2, 1.65, 2.7]), ell('hide', [5.6, 1.5, -1.2], [1.2, 1.1, 1.3])];
  for (const dx of [0.2, 2.3]) {
    const x = 5.6 + dx;
    shapes.push(path('toe', [[x, 1.9, 3], [x + dx * 0.16, 1.9, 6.2], [x + dx * 0.26, 1.35, 9.4]], 1.2, 0.95));
    shapes.push(path('claw', [[x + dx * 0.26, 1.7, 9.4], [x + dx * 0.3, 1.5, 11.4], [x + dx * 0.3, 0.35, 13.2]], 0.86, 0.16, { hard: true }));
  }
  return carveForm({
    K: 2.8, pivot: at.ftL, box: [2.6, 11, 0, 5, -3.2, 14], shapes, blend: 0.8, core: HIDE[0], skin: 0.8,
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'claw') return claw(q.shape.along(q.x, q.y, q.z), q.ny);
      if (q.tag === 'toe' && q.ny > 0.35) return frac(q.z / 1.25) < 0.3 ? HIDE[1] : HIDE[4];
      return hide(q, q.ny, 0);
    },
  });
}
/** The sickle: the inner toe held up off the ground, its claw a hook twice the length of the others, ringed in gold. */
function sickle(at) {
  const hook = path('claw', [[3.5, 4.5, 5.8], [3.5, 7.2, 8.2], [3.5, 8.2, 10.8], [3.5, 7.2, 13.4], [3.5, 4.4, 15]], 1.25, 0.14, { hard: true, flat: 0.72, pow: 1.3 });
  return carveForm({
    K: 3, pivot: at.kL, box: [1.6, 5.4, 1, 10.4, 0.6, 16], blend: 0.6, core: HIDE[0], skin: 0.7,
    shapes: [path('hide', [[3.5, 2.6, 2.4], [3.5, 4.5, 5.6]], 1.3, 1.1), hook],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag !== 'claw') return hide(q, q.ny, 0.04);
      const t = hook.along(q.x, q.y, q.z);
      return t > 0.1 && t < 0.2 ? gold(q.ny, 0.1) : claw(t, q.ny);
    },
  });
}

/* ------------------------------------------------------------ assembly ------------------------------------------------------------ */

/** Carves the raptor on the wild one's joints: `spec` as sobekarModel.js lists them, `size` a design unit in metres. */
export function battleRaptorForm(spec, size) {
  const at = Object.fromEntries(spec.map((p) => [p.id, p.pivot]));
  return joinForms(spec, size, [
    ['body', body(at)], ['body', saddle(at)], ['neck1', neckLow(at)], ['neck2', neckHigh(at)], ['head', head(at)], ['jaw', jaw(at)],
    ...[0, 1, 2, 3].map((i) => [`tail${i}`, tail(at, i)]),
    ...Object.entries({ u: upperArm, f: foreArm, h: hand, t: thigh, s: shin, m: shank, ft: foot, k: sickle }).map(([id, make]) => [`${id}L`, make(at), { twin: `${id}R` }]),
  ]);
}
