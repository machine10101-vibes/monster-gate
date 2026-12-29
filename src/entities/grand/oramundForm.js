import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, links, loft, path, slab, table, toneAt, vnoise } from '../giantForm.js';
import { cloth, cut, fist, lit, metal, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { glyph } from './wear/weigher.js';

/**
 * Justicar Oramund, the Weigher of the Starfall Orrery, carved in pieces over the kit's man: a dwarf as broad as he is tall, and a judge.
 * He has a judge's scarlet on, with ermine to it, and a judge's wig, and over that everything is square: brass plate with blue enamel let into it, a feather on
 * the one breast and a heart on the other, and the weights he goes by, from the greatest to the least, on a shelf across his back. There is a band of
 * steel over his eyes. A balance stands on the crown of his helm, and he has another in his hand, with the heart in the one pan of that and the feather in the other;
 * and in the other hand a gavel, which was a barrel. One unit is ORAMUND_U metres; +z is the way he faces, and the gavel's hand is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const ORAMUND_U = 0.048;
export const ORAMUND_BONES = { hip: 17, waist: 1.4, neck: [0, 13.4, 1.5], shoulder: [10.2, 10.4, 0.2], arm: 8.8, grip: 9.4, wrist: 9.4, leg: [4.5, 0, 0], thigh: 7.4, shin: 6.8, sole: 2.8 };

const glow = (list) => list.map((c) => c | GLOW);
const BRASS = [0x261000, 0x522400, 0x844000, 0xb46602, 0xe0900a, 0xffcc40];
const BLUE = [0x050a26, 0x0a1444, 0x122070, 0x1c3298, 0x2c4cbe, 0x5078dc];
const ROBE = [0x2a0408, 0x4c080e, 0x760e16, 0xa0181e, 0xc62c2c, 0xe25444];
const FUR = [0x6e6a74, 0xa09ca6, 0xccc8ca, 0xe8e4de, 0xfcf8ee];
const STEEL = [0x0c1220, 0x1a263c, 0x2c3e5e, 0x456086, 0x6e8cb0, 0xb4cce4];
const WOOD = [0x1a0c06, 0x301808, 0x4c280e, 0x6a3a16, 0x8a5022, 0xaa6a34];
const HAIR = [0x5c6072, 0x8a8e9e, 0xb6b9c4, 0xdadadc, 0xf6f4ee];
const SKIN = [0x4a1e12, 0x7c3a22, 0xa85a38, 0xcc7e54, 0xe6a074, 0xf8c49a];
export const LAMP = glow([0xfffdf0, 0xfff0b4, 0xffd25e, 0xffaa2a, 0xe27a12]);
const HEART = glow([0xffe2c4, 0xff8a5e, 0xf03a30, 0xb8121e]);
const H = { hard: true };

const wrap = (v, n) => ((v % n) + n) % n;
const wave = (v) => abs(wrap(v, 1) - 0.5) * 2;
/** (Where the light falls straight on it brass goes to cream: it is kept down there.) */
const brass = (q, more = 0) => metal(BRASS, q, more - 0.3 * max(0, q.ny - 0.45));
const steel = (q, more = 0) => metal(STEEL, q, more);
const blue = (q, more = 0) => toneAt(BLUE, lit(q, more, { base: 0.5, top: 0.26, fold: 0.34, mottle: 0.16, size: 1.6 }));
const robe = (q, more = 0) => cloth(ROBE, q, more);
/** White, and a black tail to every so much of it. */
const ermine = (q, u, v) => { const n = floor(v / 2.1); const a = wrap(u + (n % 2) * 1.5, 3) - 1.5; const b = wrap(v, 2.1) - 1.2; return abs(a) < 0.3 + 0.16 * (b < 0 ? 1 : 0) && abs(b) < 0.62 ? 0x16121a : toneAt(FUR, lit(q, 0.1 + (vnoise(q.x * 1.6, q.y * 1.6, q.z * 1.6, 61) - 0.5) * 0.4)); };
/** Hair combed along `u`, the same number all down a strand. */
const hair = (q, u, more = 0) => toneAt(HAIR, lit(q, more + 0.2 * sin(u) + 0.08 * sin(u * 2.7 + 1), { base: 0.56, top: 0.24, fold: 0.42, mottle: 0.05 }));
const skinC = (q, more = 0) => toneAt(SKIN, lit(q, more, { base: 0.56, top: 0.16, front: 0.1, fold: 0.42, mottle: 0.08, size: 1.8 }));

/* ------------------------------------------------------------ square things ------------------------------------------------------------ */

/** A body with corners to it, up y through `rows`: [y, how far ahead its middle is, half as wide, to the front, to the back]. */
const squared = (tag, rows, { pow = 4.4, ...o } = {}) => {
  const T = table(rows, 0.25);
  return {
    tag, hard: true, ...o,
    d(x, y, z) {
      const [a, b, f] = T.at(y);
      const g = (j) => a[j] + (b[j] - a[j]) * f;
      const v = z - g(1);
      const [w, l] = [g(2), v > 0 ? g(3) : g(4)];
      return max((((abs(x) / w) ** pow + (abs(v) / l) ** pow) ** (1 / pow) - 1) * min(w, l), T.from - y, y - T.to);
    },
  };
};
/** What of `s` is between `in` and `out` of its skin, and where `f` is under zero. */
const over = (tag, s, a, b, f, o) => ({ tag, hard: true, ...o, d: (x, y, z) => { const e = s.d(x, y, z); return max(e - b, a - e, f(x, y, z)); } });
/** How far inside the oblong between (u0, v0) and (u1, v1). */
const inside = (u, v, u0, v0, u1, v1) => min(u - u0, u1 - u, v - v0, v1 - v);
/** A plate with a bright lip to it, `e` in from its edge, and blue in the middle. */
const panelC = (q, e, more = 0) => (e < 0.62 ? brass(q, 0.16 + more) : e < 1 ? BRASS[1] : blue(q, more));
/** One of his marks, `n`, `w` units to a cell, its middle at (u, v). */
const mark = (n, u, v, w) => glyph(n, u / w + 1.5, v / w + 2.5);

/** A weight off his bench, its foot on (x, y, z). */
const weightAt = (tag, [x, y, z], r, h, more = {}) => [
  { ...lathe(tag, [x, y + h, z], [[0, r * 0.84], [0.34, r], [h - 0.3, r], [h, r * 0.92]]), of: [x, y, z, r, h], ...more },
  lathe(`${tag}2`, [x, y + h + r * 0.44, z], [[0, r * 0.32], [r * 0.5, r * 0.32]]), ell(`${tag}2`, [x, y + h + r * 0.78, z], [r * 0.54, r * 0.42, r * 0.54], H),
];

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const K = 3;
const TRUNK = squared('robe', [[-3.4, 0.2, 7.2, 6, 5.2], [0, 0.4, 7.5, 6.3, 5.2], [3.4, 0.3, 8.2, 6.5, 5.4], [7, 0, 9, 6.2, 5.8], [10, -0.2, 9, 5.5, 5.8], [11.8, -0.4, 7.6, 4.8, 5.2], [13.6, -0.2, 4.8, 3.8, 4]], { pow: 3.4 });
/** A heart `r` across, 1 at its edge; and a feather, 0 where there is none. */
const heartAt = (u, v, r) => { const x = abs(u) / r; const y = v / r; return x * x + (y - 0.62 * Math.sqrt(x)) ** 2; };
const featherAt = (u, v) => {
  const s = (v + 3.3) / 6.6;
  const o = u + 0.9 * (s - 0.5) + 0.42 * sin(s * 3) - 0.2;
  if (s < 0 || s > 1) return 0;
  if (abs(o) < 0.24) return 2;
  const w = s < 0.2 ? 0 : 1.42 * sin(min(1, (s - 0.2) / 0.8) * PI * 0.86 + 0.24);
  return abs(o) > w ? 0 : wrap(v - abs(o) * 0.9, 1.3) < 0.36 ? 0 : 1;
};
const SHELF = 2.6;
const RACK = [[4.6, 2.5, 6], [-0.7, 2, 4.8], [-5, 1.5, 3.6]];
const chest = () => ({
  K, box: [-11, 11, -3.4, 14.8, -12.4, 9], blend: 0.4, core: ROBE[0], shell: 0.5,
  shapes: [
    TRUNK,
    // A breastplate and a backplate, each cut square, with a rim; two lames under them.
    over('plate', TRUNK, -0.4, 0.95, (x, y) => max(2.1 - y, y - 11 - 0.24 * max(0, 6 - abs(x)))),
    over('rim', TRUNK, 0.2, 1.45, (x, y, z) => { const e = inside(abs(x), y, z > 0 ? 2.5 : -9, 2.1, 8.6, 11); return max(e - 0.62, -e, abs(z) < 2.4 ? 1 : -1); }),
    ...[0, 1].map((i) => over('lame', TRUNK, -0.3, 0.7 - 0.25 * i, (x, y) => abs(y - 0.9 + i * 2) - 0.92, { i })),
    { tag: 'heart', hard: true, d: (x, y, z) => max((heartAt(x - 5.6, y - 6.1, 2.1) - 1) * 0.9, abs(TRUNK.d(x, y, z) - 1.2) - 0.62, -z) },
    // Fur round his neck.
    worked(hoop('fur', [0, 12.6, -0.2], 5.2, 1.75, 'y', { hard: true, sq: 0.86, h: 0.92 }), (x, y, z) => 0.5 * (vnoise(x * 1.1, y * 1.1, z * 1.1, 62) - 0.4)),
    // And across his back a shelf, with a rail to it.
    slab('shelf', [0, SHELF, -8.6], [8, 0.62, 3.2], 0.2), slab('shelf', [0, SHELF - 1.5, -7], [6.4, 1, 1.4], 0.3), slab('rail', [0, SHELF + 3, -11], [8, 0.36, 0.4], 0.1), ...both((s) => slab('rail', [s * 7.6, SHELF + 1.6, -11], [0.4, 1.6, 0.4], 0.1)),
    ...RACK.flatMap(([x, r, h], i) => weightAt('weight', [x, SHELF + 0.6, -8.9], r, h, { i })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'fur') return ermine(q, atan2(x, z) * 5.4, y - hypot(x, z) + 10);
    if (tag === 'heart') return HEART[heartAt(x - 5.6, y - 6.1, 2.1) < 0.3 ? 1 : 2];
    if (tag === 'rim') return brass(q, 0.14);
    if (tag === 'lame') return y - 0.9 + q.shape.i * 2 < -0.46 ? brass(q, 0.1) : wrap(atan2(x, z) * 7, 2.4) < 0.4 ? BRASS[1] : brass(q, -0.12);
    if (tag === 'shelf') return q.ny < 0.5 && abs(y - SHELF) < 0.34 ? (wrap(x, 1) < 0.34 ? BRASS[1] : brass(q, 0.1)) : brass(q);
    if (tag === 'rail' || tag === 'weight2') return brass(q, 0.1);
    if (tag === 'weight') {
      const [wx, wy, , r, h] = q.shape.of;
      if (z < -8.9 && mark(q.shape.i * 3 + 2, wx - x, y - wy - h * 0.5, r * 0.26)) return LAMP[2];
      const e = min(y - wy, wy + h - y);
      return e < 0.5 ? brass(q, 0.16) : q.shape.i === 1 ? steel(q) : brass(q, -0.04);
    }
    if (tag !== 'plate') return robe(q);
    // Blue let into it: with a heart on the one side of the front and a feather on the other; and nothing behind, where no one looks.
    if (abs(z) > 2.4) {
      const e = inside(abs(x), y, z > 0 ? 3.1 : -9, 2.7, 8, 10.4);
      if (e > 0) {
        const f = z > 0 && x < 0 ? featherAt(x + 5.6, y - 6.6) : 0;
        return f ? STEEL[f === 2 ? 5 : 4] : e < 0.4 ? BRASS[1] : blue(q, z > 0 ? 0.04 : 0);
      }
    }
    if (z > 0 && abs(x) < 2.4) return abs(x) < 0.3 ? BRASS[5] : wrap(y, 1.1) < 0.34 && abs(x) > (wrap(y, 5.5) < 1.1 ? 0.8 : 1.5) ? BRASS[1] : brass(q);
    return brass(q, y > 10.4 ? 0.14 : 0);
  },
});

/** His hips, with a belt that is a rule, and a dial for a buckle: the needle of it is a piece of its own (`NEEDLE`: where that turns). */
const PELVIS = squared('robe', [[-5, 0.2, 6.6, 5.4, 5], [-2, 0.3, 7.2, 6, 5.2], [2.4, 0.4, 7.4, 6.2, 5.2]], { pow: 3.2 });
const DIAL = [0, -0.7, 7.6];
export const NEEDLE = [0, -2.2, 8.7];
const hips = () => ({
  K, box: [-9.4, 9.4, -5.4, 3.6, -7.4, 9.6], blend: 0.4, core: ROBE[0], shell: 0.4,
  shapes: [
    PELVIS, over('belt', PELVIS, -0.4, 1.1, (x, y) => abs(y + 0.5) - 1.7),
    { ...lathe('dial', [DIAL[0], DIAL[1], DIAL[2] - 1.6], [[0, 3.5], [1.9, 3.5], [2.3, 3.1]], 'z') }, hoop('ring', [DIAL[0], DIAL[1], DIAL[2] + 0.5], 3.2, 0.5, 'z'),
    // Something to hang the balance from, when he wants both his hands.
    path('hook', [[-7.6, 0.2, 4.4], [-9, 0.4, 5.6], [-9, -1, 6.6], [-8.4, -0.4, 7.2]], 0.5, 0.36, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'ring' || tag === 'hook') return brass(q, 0.16);
    if (tag === 'dial') {
      const [u, v] = [x - NEEDLE[0], y - NEEDLE[1]];
      const [r, a] = [hypot(u, v), atan2(u, v)];
      if (hypot(x - DIAL[0], y - DIAL[1]) > 2.9 || q.nz < 0.5) return brass(q);
      if (r < 0.7) return BRASS[4];
      // Marks off either side of level.
      return r > 2.9 && r < 4 && abs(a) < 1 && wave(a * 3.2) > 0.62 ? (abs(a) < 0.1 ? 0xb8121e : 0x2a1a18) : v < 0.6 ? FUR[2] : FUR[q.x > -0.5 && q.y > 0 ? 4 : 3];
    }
    if (tag === 'belt') { const e = 1.7 - abs(y + 0.5); const n = wrap(atan2(x, q.z) * 7.4, 5); return e < 0.5 ? brass(q, 0.12) : wrap(n, 1) < 0.34 && y > (n < 1 ? -1.4 : -0.3) ? BRASS[5] : WOOD[1]; }
    return robe(q);
  },
});
const needle = () => ({
  K: 4, box: [-0.8, 0.8, -1.2, 4.2, -0.5, 0.6], blend: 0.1, core: ROBE[0],
  shapes: [path('needle', [[0, -0.8, 0], [0, 0.6, 0], [0, 3.8, 0]], 0.42, 0.14, H), ell('boss', [0, 0, 0.1], [0.62, 0.62, 0.4], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'boss' ? BRASS[5] : 0xb8121e | GLOW),
});

/** The skirts of his robe: ermine round the hem, and down the front a strip of blue with a rule on either edge of it. */
const LONG = 10.8;
const FLARE = loft('robe', 'y', [[-LONG - 0.4, 0, 0.3, 11.2, 10, 9], [-6, 0, 0.3, 10, 8.9, 7.8], [-1.4, 0, 0.3, 7.8, 6.8, 5.7], [1, 0, 0.3, 7, 5.9, 5]]);
const flute = (x, z, y) => 0.5 * clamp01((-y - 1) / 6) * sin(atan2(x, z) * 13);
const skirt = () => ({
  K: 2.6, box: [-12.6, 12.6, -LONG - 0.6, 1, -10.4, 11.4], blend: 0.2, core: ROBE[0],
  shapes: [
    { tag: 'robe', hard: true, d: (x, y, z) => max(abs(FLARE.d(x, y, z) - flute(x, z, y)) - 0.44, y - 0.6, -LONG + 0.6 - y) },
    { tag: 'fur', hard: true, d: (x, y, z) => max(abs(FLARE.d(x, y, z) - flute(x, z, y)) - 0.95 + 0.2 * abs(y + LONG - 1), abs(y + LONG - 1.1) - 1.3) },
    { tag: 'strip', hard: true, d: (x, y, z) => max(abs(FLARE.d(x, y, z) - 0.8) - 0.42, y - 0.4, -LONG - y, abs(x) - 2.7 - 0.05 * -y, -z) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'fur') return ermine(q, atan2(x, z) * 10, y);
    if (tag === 'robe') return robe(q, 0.02 - 0.2 * clamp01(0.5 - flute(x, z, y) * 2) * clamp01(-y / 6));
    const e = 2.7 - 0.05 * y - abs(x);
    if (y < -LONG + 0.9 || e < 0.34) return brass(q, 0.12);
    if (e < 1) return wrap(y, 1) < 0.4 ? BRASS[5] : BRASS[1];
    // Three weights, from the greatest to the least.
    return [[-3, 1.15], [-5.8, 0.9], [-8, 0.65]].some(([v, r]) => (abs(x) < r && abs(y - v) < r * 0.8) || hypot(x, y - v - r * 1.3) < r * 0.52) ? BRASS[5] : blue(q);
  },
});
/** A square plate that hangs by his thigh, with one of his marks. `TASSET`: where, on +x. */
export const TASSET = [7.4, -0.8, 1];
const tasset = () => ({
  K, box: [-1, 4.6, -7.6, 1, -5, 5], blend: 0.2, core: BRASS[0],
  shapes: [slab('plate', [2, -3.4, 0], [0.6, 3.8, 3.7], 0.3, { rot: [0, 0, 0.24] }), slab('rim', [2.4, -6.6, 0], [0.7, 0.6, 3.9], 0.3, { rot: [0, 0, 0.24] })],
  paint: (q) => { if (q.d > 0) return 0; if (q.tag === 'rim') return brass(q, 0.14); const e = inside(q.z, q.y, -3.7, -6.2, 3.7, 0.4); return e > 1 && mark(5, q.z, q.y + 3, 0.6) ? LAMP[2] : panelC(q, e); },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const FACE = [ell('skin', [0, 5, -0.4], [3.8, 3.9, 3.9]), ell('skin', [0, 2.6, 0.8], [3.5, 2.6, 3])];
export const EYE = [1.65, 4.5];
const HELM = squared('helm', [[5.9, 0, 4.9, 4.7, 5], [9.6, 0, 4.7, 4.5, 4.8], [10, 0, 5.2, 5, 5.3], [10.7, 0, 5.2, 5, 5.3], [11.2, 0, 3.9, 3.7, 4], [12.2, 0, 3.1, 2.9, 3.1], [12.8, 0, 2, 1.9, 2]], { pow: 5 });
/** Where the beam of the balance on his crown turns, and how far out its pans hang. */
export const CROWN = { at: [0, 16, 0], out: 7.4, low: 5 };
/** Curls, in rows: from his ear to his collar on either side, and across the back. */
const CURLS = [
  ...both((s) => [[4.6, 3.6, 1.05], [5, 1.5, 1.2], [5.4, -0.8, 1.3], [5.5, -3.2, 1.35]].map(([x, y, r]) => path('curl', [[s * x, y, 1.8 + 0.12 * (4 - y)], [s * (x + 0.1), y + 0.1, -1.4], [s * (x - 0.8), y, -3.8]], r, r, H))),
  ...[[3.4, -4.9, 1.2], [1.1, -5.3, 1.3], [-1.3, -5.6, 1.35], [-3.8, -5.8, 1.4]].map(([y, z, r]) => path('curl', [[-3.8, y, z + 0.6], [0, y - 0.2, z], [3.8, y, z + 0.6]], r, r, H)),
];
const head = () => ({
  K: 3.2, box: [-7.4, 7.4, -5.4, 17.8, -8.2, 7], blend: 0.4, core: SKIN[0], shell: 0.3,
  shapes: [
    ...FACE.map((s) => cut(s, (x, y, z) => (z > 0 ? 1.4 - y : -9))), path('skin', [[0, -3, -0.6], [0, 1.4, -0.4]], 3, 3),
    ...both((s) => ell('cheek', [s * 2.2, 2.7, 2.7], [1.35, 1, 1.1])),
    path('nose', [[0, 4.6, 3.6], [0, 3.6, 4.6], [0, 2.7, 5.3]], 0.7, 1), ell('nose', [0, 2.4, 5.1], [1.35, 1.1, 1.1]), ...both((s) => ell('nose', [s * 1.05, 2.1, 4.4], [0.7, 0.58, 0.66])),
    // Moustaches, out to either side and down.
    ...both((s) => path('lip', [[s * 0.3, 1.1, 4.5], [s * 2, 0.7, 4.5], [s * 3.5, -0.6, 4], [s * 4.1, -2.4, 4.2]], 0.95, 0.35)),
    ...CURLS, ell('curl', [0, 6, -1.2], [4.3, 4, 4.2]),
    HELM, over('band', HELM, 0, 0.6, (x, y) => abs(y - 6.6) - 0.6), over('band', HELM, 0, 0.5, (x, y, z) => max(5.9 - y, y - 9.8, 3.4 - min(abs(x), abs(z)))),
    ...both((s) => slab('cheeks', [s * 4.8, 3.6, 1.6], [0.55, 2.7, 2.1], 0.4)),
    // The knife's edge that the balance goes on.
    slab('post', [0, 13.4, 0], [1.5, 0.9, 1.5], 0.3), slab('post', [0, 14.7, 0], [0.7, 1.1, 0.9], 0.2),
    // And what is over his eyes is knotted behind.
    ell('knot', [0, 4.4, -6.6], [1.5, 1.15, 0.9], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'helm') {
      if (y > 9.7) return y < 10.8 ? brass(q, wrap(x + z, 1.2) < 0.36 && abs(y - 10.3) < 0.3 ? -0.4 : 0.1) : brass(q, 0.04);
      if (y < 6) return BRASS[1];
      // Blue, with a rule across it, and level in the middle of that a mark for nothing at all.
      const u = abs(z) > abs(x) ? x : z;
      const n = wrap(floor(u / 0.62 + 0.5), 5);
      return abs(u) + abs(y - 8.4) < 0.9 ? BRASS[5] : abs(u) > 1 && abs(u) < 3.3 && wrap(u + 0.31, 0.62) < 0.24 && abs(y - 8.4) < (n ? 0.4 : 0.9) ? BRASS[5] : blue(q, 0.04);
    }
    if (tag === 'band') return brass(q, 0.14);
    if (tag === 'cheeks') return panelC(q, inside(z, y, -0.5, 0.3, 3.7, 6), 0.04);
    if (tag === 'post') return brass(q, 0.08);
    if (tag === 'knot') return steel(q, 0.05);
    if (tag === 'lip') return hair(q, (x > 0 ? 1 : -1) * y * 3 + x * 2 + z, 0.04);
    if (tag === 'curl') {
      if (!q.shape.along) return hair(q, x * 4);
      const t = q.shape.along(x, y, z);
      return t < 0.012 ? HAIR[1] : hair(q, t * 26, 0.02);
    }
    if (z > 1.8 && tag === 'skin') {
      const [u, v] = [abs(x) - EYE[0], y - EYE[1]];
      if (abs(u) < 1.05 && abs(v) < 0.56) return u * u + v * v * 2.4 < 0.7 ? LAMP[u * u + v * v < 0.2 ? 0 : 2] : 0x2a120c;
      if (v > 0.6 && v < 1.4 && abs(u) < 1.5) return hair(q, x * 6);
    }
    return skinC(q, tag === 'nose' || tag === 'cheek' ? 0.14 : 0.04);
  },
});
/** The steel over his eyes, from the one cheek-piece to the other, folded like a cloth. An eye is cut in it on either side, shut; there is a light behind them. */
export const BLIND = [0, 4.5, 0];
const BAND = squared('band', [[-2, 0, 4.7, 5.3, 5], [2, 0, 4.8, 5.4, 5]], { pow: 3.4 });
const blind = () => ({
  K: 3.4, box: [-5.6, 5.6, -2, 2, 0.4, 6.4], blend: 0.1, core: STEEL[0],
  shapes: [{ tag: 'band', hard: true, d: (x, y, z) => max(abs(BAND.d(x, y, z) - 0.12 * sin(y * 3.4 + x * 0.3)) - 0.36, abs(y - 0.12 * sin(x)) - 1.72, 0.8 - z) }],
  paint(q) {
    if (q.d > 0) return 0;
    const u = abs(q.x) - EYE[0];
    const v = q.y + 0.24 - 0.34 * u * u;
    if (q.nz > 0.3 && abs(u) < 1.05 && (abs(v) < 0.24 || (v < 0 && v > -0.62 && wave(u * 1.4 + 0.25) < 0.34))) return LAMP[2];
    const f = sin(q.y * 3.4 + q.x * 0.3);
    return 1.72 - abs(q.y) < 0.34 ? STEEL[5] : steel(q, f > 0.3 ? 0.1 : f < -0.5 ? -0.24 : 0);
  },
});
/** The ends of it, from the knot down his back. */
export const TAILS = { at: [0, 4, -7.4], long: 9.5 };
const tails = () => ({
  K: 3, box: [-3.6, 3.6, -TAILS.long - 0.6, 1, -1.4, 1], blend: 0.1, core: STEEL[0],
  shapes: both((s) => ({ tag: 'tail', hard: true, s, d: (x, y, z) => { const t = clamp01(-y / TAILS.long); const u = s * x - 0.5 - 1.3 * t; return max(abs(u) - 0.6 - 0.75 * t, abs(z + 0.4 + 0.1 * s + 0.24 * sin(u * 2)) - 0.3, y - 0.4, -TAILS.long + (s > 0 ? 0 : 1.8) + 0.9 * abs(u) - y); } })),
  paint: (q) => { if (q.d > 0) return 0; const t = clamp01(-q.y / TAILS.long); const u = abs(q.shape.s * q.x - 0.5 - 1.3 * t); return u > 0.32 + 0.75 * t ? STEEL[5] : steel(q, sin(u * 4) * 0.1); },
});

/** His jaw, about its hinge, with the top of the beard on it; and the three locks of that, each with a band and a weight. */
export const JAW = [0, 1.8, 0.6];
const jaw = () => ({
  K: 3.2, box: [-5, 5, -6, 1.4, -2.4, 7], blend: 0.8, core: HAIR[0],
  shapes: [
    loft('beard', 'y', [[-5.6, 0, 4, 2, 1.8, 1.6], [-3.6, 0, 3.2, 3.6, 2.6, 2.4], [-1.6, 0, 2.4, 4.2, 2.6, 3], [0.2, 0, 1.2, 3.9, 2, 3]]), path('lips', [[-1.3, -0.5, 4.1], [0, -0.62, 4.6], [1.3, -0.5, 4.1]], 0.42, 0.42, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lips' ? 0x8c3c34 : q.y > -0.3 && abs(q.x) < 1.7 && q.z > 1 ? 0x1c090c : hair(q, atan2(q.x, q.z - 0.6) * 11 + q.y * 0.35, 0.02)),
});
export const LOCKS = { M: { at: [0, -3.4, 4.2], long: 9, r: 1.75 }, S: { at: [2.7, -2.8, 3.6], long: 7.2, r: 1.45 } };
const lockOf = ({ long, r }) => () => ({
  K: 3.2, box: [-2.6, 2.6, -long - 2.6, 1.6, -2, 4.6], blend: 0.2, core: HAIR[0],
  shapes: [
    path('beard', [[0, 0.6, -0.4], [0, -2, 1.4], [0, -5, 2], [0, -long, 1.9]], r, r * 0.72), hoop('brass', [0, -long * 0.56, 2], r * 0.92, 0.5, 'y', { hard: true, h: 1.4 }), hoop('brass', [0, -long + 0.6, 1.9], r * 0.78, 0.42, 'y', { hard: true, h: 1.2 }),
    lathe('brass', [0, -long - 0.2, 1.9], [[0, r * 0.4], [0.5, r * 0.86], [1.5, r * 0.8], [2.2, 0.2]]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'brass' ? brass(q, 0.1) : hair(q, atan2(q.x, q.z - 1.6) * 5 + q.y * 0.7, 0.03)),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const arm = () => ({
  K, box: [-4.4, 4.4, -10.4, 3.8, -4.4, 4.4], blend: 0.5, core: ROBE[0],
  shapes: [
    worked(loft('robe', 'y', [[-9.4, 0, 0, 2.6, 2.7, 2.7], [-7.6, 0, 0, 3.4, 3.5, 3.5], [-5, 0, 0, 3.3, 3.4, 3.4], [-2, 0, 0, 2.7, 2.8, 2.8], [0.6, 0, 0, 1.9, 2, 2]]), (x, y, z) => 0.26 * sin(atan2(x, z) * 9) * clamp01((-y - 1) / 5)),
    worked(hoop('fur', [0, -8.4, 0], 2.7, 1.05, 'y', { hard: true, h: 1.1 }), (x, y, z) => 0.3 * (vnoise(x * 1.3, y * 1.3, z * 1.3, 63) - 0.4)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fur' ? ermine(q, atan2(q.x, q.z) * 3.4, q.y) : robe(q)),
});
const fore = () => ({
  K, box: [-4, 4, -9.2, 3.2, -4.4, 4], blend: 0.3, core: BRASS[0],
  shapes: [
    loft('robe', 'y', [[-8.6, 0, 0, 1.8, 1.9, 1.9], [0, 0, 0, 2.4, 2.5, 2.5], [2, 0, 0, 2, 2.1, 2.1]]),
    squared('guard', [[-8.4, 0, 2.1, 2.2, 2.2], [-1.4, 0, 2.9, 3, 3]], { pow: 3.6 }), ...[-8, -1.6].map((y) => hoop('rim', [0, y, 0], y < -5 ? 2.2 : 2.9, 0.5, 'y', { hard: true, h: 1.2 })),
    slab('elbow', [0, 0.6, -2.4], [1.9, 1.9, 1.1], 0.5),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'robe') return robe(q, -0.1);
    if (q.tag !== 'guard') return brass(q, 0.12);
    const u = abs(q.nz) > abs(q.nx) ? q.x : q.z;
    return panelC(q, inside(u, q.y, -2.5, -7.4, 2.5, -2.2) + 0.3);
  },
});
const hand = (s) => () => ({ K: 3.4, box: [-3, 3, -3.4, 2.9, -3.2, 3.2], blend: 0.5, core: WOOD[0], shapes: fist(s, 1.12), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? (q.y < -1.1 ? brass(q, 0.1) : blue(q, 0.1)) : blue(q, 0)) });

/** Three weights, the one on the other, on the shoulder over the balance (carved for +x, as everything is that there are two of). */
const stack = () => ({
  K, box: [-4.6, 7.4, -3, 11.4, -5.8, 5.8], blend: 0.1, core: BRASS[0],
  shapes: [
    slab('tier', [1.4, -0.4, 0], [4.8, 1.5, 5], 0.4, { rot: [0, 0, 0.16] }), slab('tier', [1.2, 2.4, 0], [3.8, 1.3, 4], 0.4), slab('tier', [1, 4.8, 0], [2.9, 1.1, 3.1], 0.4),
    lathe('knob', [1, 7.2, 0], [[0, 0.9], [1.6, 0.9]]), ell('knob', [1, 8.2, 0], [1.7, 1.35, 1.7], H),
  ].map((o, i) => ({ ...o, i })),
  paint(q) {
    if (q.d > 0) return 0;
    const { i } = q.shape;
    if (q.tag === 'knob') return brass(q, 0.14);
    if (q.ny > 0.7) return brass(q, 0.1);
    const side = abs(q.nx) > abs(q.nz);
    const u = side ? q.z : q.x - 1.2;
    const v = q.y - [-0.4, 2.4, 4.8][i] + (i ? 0 : 0.16 * (q.x - 1.4));
    const e = inside(u, v, -[5, 4, 3.1][i], -[1.5, 1.3, 1.1][i], [5, 4, 3.1][i], [1.5, 1.3, 1.1][i]);
    if (i === 1) return e < 0.5 ? brass(q, 0.1) : abs(wrap(u, 2.4) - 1.2) < 0.66 && mark(floor(u / 2.4) + 9, wrap(u, 2.4) - 1.2, v, 0.32) ? LAMP[2] : blue(q);
    return e < 0.45 ? brass(q, 0.14) : wrap(u, 1.2) < 0.36 && v < (wrap(u, 6) < 1.2 ? 0.5 : -0.2) ? BRASS[1] : brass(q, -0.06);
  },
});
/** And on the other a plate with a fork to it, for the gavel to lie in, worn bright. `CRADLE`: where that is, from the shoulder. */
export const CRADLE = [3.2, 7.8, -1.6];
const cradle = () => ({
  K, box: [-4.6, 7.4, -3.4, 10.4, -5.8, 5.8], blend: 0.1, core: BRASS[0],
  shapes: [
    slab('tier', [1.4, -0.4, -0.2], [4.8, 1.5, 4.7], 0.4, { rot: [0.06, 0, -0.16] }), slab('tier', [2.6, 1.6, -1.9], [2.9, 1.2, 2.7], 0.4), slab('tier', [3.1, 4, -1.8], [1.7, 1.7, 1.6], 0.4),
    { tag: 'fork', hard: true, d: (x, y, z) => { const [u, v] = [x - CRADLE[0], y - CRADLE[1]]; return max(v > 0 ? abs(abs(u) - 2) - 0.62 : abs(hypot(u, v) - 2) - 0.62, y - CRADLE[1] - 1.7, abs(z - CRADLE[2]) - 1.6); } },
  ].map((o, i) => ({ ...o, i })),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fork') return hypot(q.x - CRADLE[0], min(0, q.y - CRADLE[1])) < 1.7 ? STEEL[5] : steel(q, 0.1);
    if (q.ny > 0.7) return brass(q, 0.1);
    const u = abs(q.nx) > abs(q.nz) ? q.z + 0.2 : q.x - 1.4;
    const v = q.y + 0.4 - 0.16 * (q.x - 1.4);
    if (q.shape.i) return brass(q, 0);
    const e = inside(u, v, -4.7, -1.5, 4.7, 1.5);
    return e < 0.45 ? brass(q, 0.14) : abs(wrap(u, 2.6) - 1.3) < 0.7 && mark(floor(u / 2.6) + 4, wrap(u, 2.6) - 1.3, v, 0.34) ? LAMP[2] : blue(q);
  },
});

const thigh = () => ({
  K: 2.6, box: [-4.6, 4.6, -8.6, 2.6, -4.6, 4.8], blend: 0.8, core: ROBE[0],
  shapes: [worked(loft('robe', 'y', [[-8.2, 0, 0.1, 3, 3.1, 2.9], [-5, 0, 0.1, 3.7, 3.8, 3.6], [-1, 0, 0, 3.9, 4, 4.1], [1.8, 0, 0, 3.2, 3.4, 3.6]]), (x, y, z) => 0.24 * sin(atan2(x, z) * 8))],
  paint: (q) => (q.d > 0 ? 0 : robe(q, 0.02)),
});
const shin = () => ({
  K, box: [-4.4, 4.4, -7.8, 3.6, -4.4, 5.6], blend: 0.3, core: BRASS[0],
  shapes: [
    squared('guard', [[-7.4, 0, 3, 3.1, 3.1], [-4, 0, 3.3, 3.4, 3.6], [-2.2, 0, 3.1, 3, 3.3]], { pow: 4.6 }), slab('rim', [0, -7, 0], [3.4, 0.6, 3.5], 0.4), slab('rim', [0, -2, 0], [3.3, 0.5, 3.3], 0.4),
    // (Over the knee there is only his robe.)
    ell('cloth', [0, 0, 0], [2.9, 3, 3.1]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cloth') return robe(q, 0.02);
    if (q.tag === 'rim') return brass(q, 0.12);
    const u = abs(q.nz) > abs(q.nx) ? q.x : q.z;
    return panelC(q, inside(u, q.y, -2.7, -6.2, 2.7, -2.6), 0.02);
  },
});
const foot = () => ({
  K, box: [-4, 4, -2.9, 2.4, -4.4, 7.4], blend: 0.2, core: BRASS[0],
  shapes: [
    path('robe', [[0, 1.8, 0], [0, -0.4, 0]], 2.5, 2.7), slab('sole', [0, -2.4, 1.3], [3.5, 0.4, 5.5], 0.2), slab('step', [0, -1.2, 0.8], [3.2, 1, 4.4], 0.4), slab('step', [0, 0.2, -0.4], [2.9, 0.9, 2.9], 0.4), slab('toe', [0, -1.4, 5], [3.3, 0.9, 1.5], 0.4),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? BRASS[0] : q.tag === 'toe' ? steel(q, 0.1) : q.tag === 'step' ? (q.ny > 0.6 ? brass(q, 0.06) : wrap(q.nz ** 2 > 0.5 ? q.x : q.z, 1.6) < 0.32 ? BRASS[1] : brass(q, -0.04)) : robe(q, -0.1)),
});

/* ------------------------------------------------------------ what he has in his hands ------------------------------------------------------------ */

/** The Verdict: the haft up y through his fist, and a barrel across the end of it, its two heads along z. `GAVEL`: how far up the middle of that is, how long and how thick; and the other end. */
export const GAVEL = { up: 26, half: 9.4, r: 6.3, butt: -9.6 };
const staves = (z) => GAVEL.r - 1.15 * (z / GAVEL.half) ** 2;
const gavel = () => ({
  K, box: [-7.6, 7.6, GAVEL.butt - 0.4, GAVEL.up + 9.6, -10.4, 10.4], blend: 0.1, core: WOOD[0],
  shapes: [
    path('haft', [[0, GAVEL.butt + 1.6, 0], [0, 5, 0], [0, GAVEL.up - 5, 0]], 0.95, 1.25, H), lathe('cap', [0, GAVEL.butt + 2.6, 0], [[0, 1.1], [0.6, 1.6], [2, 1.5], [2.6, 0.7]]), hoop('cap', [0, 4.4, 0], 1.1, 0.42), hoop('cap', [0, -4.6, 0], 1, 0.4),
    // (Its staves have seams between them, and each of its heads is let in a little.)
    { tag: 'stave', hard: true, d: (x, y, z) => { const r = hypot(x, y - GAVEL.up); return max(r - staves(z) + 0.22 * clamp01(1 - wave((atan2(x, y - GAVEL.up) / (PI * 2)) * 18) * 5), abs(z) - GAVEL.half + (r < 4.4 ? 0.9 : 0)); } },
    ...both((s) => ({ tag: 'hoop', hard: true, d: (x, y, z) => { const r = hypot(x, y - GAVEL.up); return max(r - staves(z) - 0.55, 3 - r, abs(s * z - 6.9) - 0.95); } })),
    ...both((s) => ({ tag: 'head', hard: true, s, d: (x, y, z) => { const r = hypot(x, y - GAVEL.up); return max(r - 5.5, 4.2 - r, abs(s * z - GAVEL.half) - 0.6); } })),
    { tag: 'belt', hard: true, d: (x, y, z) => { const r = hypot(x, y - GAVEL.up); return max(r - staves(z) - 0.5, 3 - r, abs(z) - 2.3); } },
    lathe('cap', [0, GAVEL.up - GAVEL.r + 1, 0], [[0, 2.6], [2, 2.4], [2.6, 1.7]]), lathe('cap', [0, GAVEL.up + GAVEL.r + 2.4, 0], [[0, 0.4], [1.2, 1.3], [2.4, 2.2]]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'cap' || tag === 'hoop') return brass(q, 0.06);
    if (tag === 'head') return brass(q, 0.16);
    if (tag === 'haft') return y < 4.4 && y > -4.6 ? (wave(y * 0.55 + atan2(x, z) / 6.28) < 0.3 ? BRASS[4] : BLUE[1]) : toneAt(WOOD, lit(q, 0.1 + (vnoise(x * 2, y * 0.3, z * 2, 64) - 0.5) * 0.4));
    const [v, a] = [y - GAVEL.up, atan2(x, y - GAVEL.up)];
    const r = hypot(x, v);
    if (tag === 'belt') {
      if (2.3 - abs(z) < 0.4) return brass(q, 0.16);
      const u = (a / (PI * 2)) * 14;
      return mark(floor(u) * 5 + 1, (u - floor(u) - 0.5) * 2.8, z, 0.62) ? LAMP[1] : blue(q);
    }
    if (abs(z) > GAVEL.half - 1.2 && r < 4.4) {
      // The scales, level, on either head of it.
      const u = abs(x);
      const pic = (u < 0.34 && v < 2.6 && v > -2.8) || (u < 1.5 && abs(v + 2.8) < 0.34) || (u < 3 && abs(v - 2) < 0.34) || (abs(u - 2.7) < 1.2 && v < -0.2 && hypot(u - 2.7, v + 0.2) < 1.15) || (abs(u - 2.7) < 0.24 && v < 2 && v > -0.2);
      return pic ? LAMP[2] : WOOD[abs(wrap(x, 1.6)) < 0.24 ? 0 : 2 + (floor(x / 1.6) & 1)];
    }
    return wave((a / (PI * 2)) * 18) < 0.16 ? WOOD[0] : toneAt(WOOD, lit(q, 0.12 * sin(floor((a / (PI * 2)) * 18 + 0.5) * 2.4) + (vnoise(x * 1.4, y * 1.4, z * 0.3, 65) - 0.5) * 0.5));
  },
});

/** The balance: what he holds it by, the beam, which turns (`beam`), and its two pans, which hang (`low`) under the ends of that, `out` from the middle. */
export const SCALES = { beam: -5.4, out: 9.6, low: 8.6, r: 3.7 };
const hanger = () => ({
  K: 3.2, box: [-3.2, 3.2, -8.4, 2.6, -1.6, 1.9], blend: 0.1, core: BRASS[0],
  shapes: [hoop('brass', [0, 0, 0], 1.5, 0.5, 'z'), path('brass', [[0, -1.6, 0], [0, -7.4, 0]], 0.6, 0.6, H), slab('brass', [0, -5.6, 0], [1.6, 1.7, 0.7], 0.3), lathe('dial', [0, -5.4, 0.5], [[0, 1.6], [0.8, 1.6]], 'z')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'dial' && q.nz > 0.5 ? (hypot(q.x, q.y + 5.4) > 1.15 ? BRASS[5] : abs(q.x) < 0.24 ? 0xb8121e : FUR[4]) : brass(q, 0.08)),
});
/** A beam `out` to either side, thick in the middle. */
const beamOf = (out, h, w) => () => ({
  K: 3.2, box: [-out - 1.2, out + 1.2, -h - 0.8, h + 1.4, -1.4, 1.4], blend: 0.1, core: STEEL[0],
  shapes: [
    { tag: 'beam', hard: true, d: (x, y, z) => { const t = abs(x) / out; return max(abs(y - 0.7 * (0.5 - t * t)) - h * (1 - 0.62 * t), abs(z) - w * (1 - 0.4 * t), abs(x) - out); } }, ...both((s) => ell('brass', [s * out, -0.3, 0], [0.9, 0.9, 0.9], H)), ell('brass', [0, 0.3, 0], [1.2, 1.2, w + 0.4], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'brass' ? brass(q, 0.12) : wrap(abs(q.x) + 0.3, 1.9) < 0.44 ? STEEL[1] : steel(q, 0.16)),
});
/** A pan `r` across on three chains, `low` under where it hangs from; and maybe something in it. */
const panOf = (r, low, k = 3, load = [], paint = null) => () => ({
  K: k, box: [-r - 0.8, r + 0.8, -low - r * 0.5 - 0.6, 0.8, -r - 0.8, r + 0.8], blend: 0.1, core: BRASS[0],
  shapes: [
    { tag: 'pan', hard: true, d: (x, y, z) => { const e = hypot(x, z); const v = y + low + r * 0.34 * (1 - (e / r) ** 2); return max(abs(v) - 0.42, e - r); } }, hoop('rim', [0, -low + 0.1, 0], r, 0.4),
    ...[0, 1, 2].flatMap((i) => { const a = (i / 3) * PI * 2 + PI / 6; return links('chain', [0, -0.3, 0], [cos(a) * r * 0.96, -low + 0.2, sin(a) * r * 0.96], 0, min(r * 0.13, 1.1)); }), ...load,
  ],
  paint: (q) => (q.d > 0 ? 0 : paint?.[q.tag] ? paint[q.tag](q) : q.tag === 'pan' ? (q.ny > 0.4 ? blue(q, 0.06) : brass(q)) : q.tag === 'weight' ? steel(q, 0.1) : q.tag === 'chain' ? BRASS[4] : brass(q, 0.14)),
});
/** The heart, about its own middle. */
export const HEART_AT = [0, -SCALES.low + 1.5, 0];
const heart = () => ({
  K: 3.4, box: [-3, 3, -3, 3, -2, 2], blend: 0.1, core: HEART[1],
  shapes: [{ tag: 'heart', hard: true, d: (x, y, z) => (Math.sqrt(heartAt(x, y - 0.1, 2.1) + (z / 1.4) ** 2) - 1) * 1.3 }, path('vein', [[0.3, 1, 0], [0.7, 2.6, 0]], 0.5, 0.4, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'vein' ? HEART[3] : HEART[q.ny > 0.5 ? 1 : q.crease > 0.3 || vnoise(q.x * 1.6, q.y * 1.6, q.z * 1.6, 66) > 0.72 ? 3 : 2]),
});
/** And the feather, which weighs nothing, and is never still. */
export const FEATHER_AT = [-1.4, -SCALES.low, 0];
const quill = () => {
  const spine = path('quill', [[-1.2, 0, 0], [0, 1.6, 0], [2.4, 4.6, 0.3], [4.2, 8.8, 0.2]], 0.32, 0.12, H);
  return {
    K: 3.4, box: [-2.8, 7, -0.6, 10.4, -1.2, 1.4], blend: 0.1, core: HAIR[1],
    shapes: [spine, { tag: 'vane', hard: true, d: (x, y, z) => { const t = spine.along(x, y, z); return max(spine.d(x, y, z) - 1.95 * sin(clamp01((t - 0.14) / 0.86) ** 0.8 * PI) ** 0.7 - 0.1, abs(z - 0.2) - 0.24, 0.14 - t); } }],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'quill' ? 0xfff4d8 : wrap(q.y - 0.7 * q.x, 1.1) < 0.3 ? HAIR[2] : q.shape.d(q.x, q.y, q.z) > -0.36 ? 0xffffff : HAIR[4]),
  };
};

/* ------------------------------------------------------------ and what he calls down ------------------------------------------------------------ */

/** Round the side of a weight, a band with his marks in it, `m` the metal of the rest. */
const branded = (m, n) => (q) => {
  const { of: [cx, y0, cz, r, h] } = q.shape;
  if (q.ny > 0.6) return m(q, 0.06);
  const v = q.y - y0 - h * 0.5;
  if (abs(v) > h * 0.3) return m(q, abs(v) < h * 0.36 ? -0.5 : 0.06);
  const cell = r * 0.5;
  const u = atan2(q.x - cx, q.z - cz) * r + 40 * cell * 2;
  return abs(wrap(u, cell * 2) - cell) < cell * 0.9 && mark(floor(u / (cell * 2)) + n, wrap(u, cell * 2) - cell, v, h * 0.1) ? LAMP[1] : blue(q, 0.1);
};
/** `GREAT`: how far out the pans of the hall's own scales go, how far down from where their chains meet, how high the chain of one is, and how high all of it hangs, for the pan to stand on the floor; `BLOCK`: how far out a weight is, and how high; `RULE`: half as long as the rule is. */
export const GREAT = { r: 12.6, low: 27, chain: 58, high: 31.6 };
export const BLOCK = { r: 6.4, h: 9.4 };
export const RULE = { long: 34, high: 4 };
/** One of those pans, standing on its own floor with a heap on it. */
const great = () => {
  const { r, low, chain } = GREAT;
  const heap = [[-4.2, 2.8, 4.2, 5.4], [4.6, 2.2, 3.4, 4.2], [0.4, -4.8, 3.7, 4.8], [-7.2, -3.8, 2.3, 2.8], [7.6, -3.8, 2.4, 3], [0.8, 7.6, 2.5, 3]];
  const f = panOf(r, low, 1.7, [...heap.flatMap(([x, z, R, h], i) => weightAt(i % 2 ? 'gold' : 'weight', [x, -low - 4.2 * (1 - (x * x + z * z) / (r * r)) + 0.2, z], R, h)), ...links('chain', [0, 0, 0], [0, chain - low, 0], 0, 1.4), ell('rim', [0, -0.2, 0], [1.9, 1.6, 1.9], H)],
    { weight: branded(steel, 3), gold: branded(brass, 7), chain: (q) => brass(q, 0.06), pan: (q) => (q.ny > 0.4 ? blue(q, 0.06) : wrap(atan2(q.x, q.z) * 7, 2) < 0.5 ? BRASS[1] : brass(q)) })();
  return { ...f, box: [-r - 1, r + 1, -low - r * 0.5, chain - low + 1, -r - 1, r + 1] };
};
const block = (tag, m, n) => () => {
  const { r, h } = BLOCK;
  return { K: 2.4, box: [-r - 0.6, r + 0.6, -0.4, h + r * 1.4, -r - 0.6, r + 0.6], blend: 0.1, core: STEEL[0], shapes: weightAt(tag, [0, 0, 0], r, h), paint: (q) => (q.d > 0 ? 0 : q.tag === tag ? branded(m, n)(q) : m(q, 0.1)) };
};
/** The rule, on its edge: fifths and tens of it cut down either face. */
const rule = () => ({
  K: 1.9, box: [-RULE.long - 0.6, RULE.long + 0.6, -0.4, RULE.high + 0.6, -1.4, 1.4], blend: 0.1, core: BRASS[0],
  shapes: [slab('rule', [0, RULE.high / 2, 0], [RULE.long, RULE.high / 2, 0.9], 0.2)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.y > RULE.high - 0.6 || RULE.long - abs(q.x) < 0.7) return brass(q, 0.1);
    if (q.y < 0.6) return BRASS[1];
    const n = floor((q.x + RULE.long) / 1.7);
    return wrap(q.x + RULE.long, 1.7) < 0.55 && q.y > (n % 5 ? 2.2 : 1.1) ? (n % 5 ? BRASS[5] : LAMP[1]) : blue(q, 0.08);
  },
});
/** What the gavel leaves: his seal, lying flat, the scales level in the middle of it. */
export const SEAL = 13;
const seal = () => ({
  K: 1.9, box: [-SEAL - 0.4, SEAL + 0.4, -0.2, 1, -SEAL - 0.4, SEAL + 0.4], blend: 0.1, core: BRASS[0], shapes: [lathe('seal', [0, 0.6, 0], [[0, SEAL], [0.6, SEAL]])],
  paint(q) {
    if (q.d > 0) return 0;
    const [x, z] = [q.x, q.z];
    const d = hypot(x, z);
    if (d > SEAL - 0.6 || abs(d - 9.4) < 0.32) return BRASS[5];
    if (d > 9.4) { const u = (atan2(x, z) / PI) * 9 + 9; return mark(floor(u), (wrap(u, 1) - 0.5) * 3.4, d - 11, 0.42) ? LAMP[2] : brass(q, floor(u) % 2 ? -0.1 : 0.06); }
    const u = abs(x);
    const beam = abs(z + 4.6 - u * 0.03) < 0.5 && u < 6.6;
    const cord = abs(abs(u - 6) - (z + 4.4) * 0.3) < 0.3 && z > -4.2 && z < 1;
    return (u < 0.6 && z > -6 && z < 6.2) || (abs(z - 6) < 0.6 && u < 3.2) || beam || cord || (z > 0.8 && hypot(u - 6, z - 0.8) < 2.1) || hypot(x, z + 6) < 1 ? LAMP[2] : blue(q, 0.12);
  },
});
/** One letter of a sentence, cut in brass and alight, flat on the floor: whoever stands in its way can read it. */
export const LETTER = 7.6;
const letter = (n) => () => ({
  K: 1.7, box: [-2.9, 2.9, -0.2, 1.2, -4.4, 4.4], blend: 0.1, core: BRASS[1], shapes: [{ tag: 'letter', hard: true, d: (x, y, z) => (glyph(n, 1.5 - x / 1.5, z / 1.5 + 2.5) ? max(-y, y - 0.9) : 0.6) }],
  paint: (q) => (q.d > 0 ? 0 : q.ny > 0.5 ? LAMP[2] : BRASS[3]),
});
export const LETTERS = [0, 1, 2, 5, 7, 9];
let things = null;
/** (None of it is carved before he first calls for it.) */
export function oramundThings() {
  return (things ||= joinForms([], ORAMUND_U, [['great', great], ['iron', block('weight', steel, 3)], ['gold', block('gold', brass, 7)], ['least', block('weight', steel, 8)], ['rule', rule], ['seal', seal], ...LETTERS.map((n, i) => [`letter${i}`, letter(n)])].map(([k, f]) => [k, () => carveForm(f())])));
}

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = {
  hips, needle, chest, head, blind, tails, jaw, skirt, gavel, hanger, beam: beamOf(SCALES.out, 1.15, 0.8), pan: panOf(SCALES.r, SCALES.low), heart, quill,
  crownBeam: beamOf(CROWN.out, 0.95, 0.7), crownPanR: panOf(2.2, CROWN.low, 3, weightAt('weight', [0, -CROWN.low - 0.5, 0], 0.95, 1.4)), crownPanL: panOf(2.2, CROWN.low, 3, [ell('rim', [0.4, -CROWN.low + 0.2, 0], [0.8, 0.8, 0.8], H), ell('rim', [-0.8, -CROWN.low, 0.4], [0.6, 0.6, 0.6], H)]),
  lockM: lockOf(LOCKS.M), pauldronR: cradle, handR: hand(1), handL: hand(-1),
};
const TWICE = { tasset, lockS: lockOf(LOCKS.S), arm, fore, thigh, shin, foot };
let form = null;
export function oramundForm() {
  if (form) return form;
  const carved = (f) => () => carveForm(f());
  const list = Object.entries(ONCE).map(([k, f]) => [k, carved(f)]);
  for (const [k, f] of Object.entries(TWICE)) list.push([`${k}R`, carved(f), { twin: `${k}L` }]);
  // (The stack is for his other shoulder, and is only wanted turned over.)
  list.push(['spare', carved(stack), { twin: 'pauldronL' }]);
  return (form = joinForms([], ORAMUND_U, list));
}
