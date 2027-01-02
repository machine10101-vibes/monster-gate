import { TALE } from '../../data/midCasBosses.js';
import { carveEven, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, pair, path, toneAt, vnoise } from '../giantForm.js';
import { cloth, cut, lit, metal, sheet, stud, worked } from '../manForm.js';
import { GILT, INK, IRON, LEATHER, PAPER, RED, SHADE, page, paper } from './inkPaint.js';

/**
 * A Jousting Snail, carved: out of the bottom margin of a page, where there has always been one. A real snail, and as big as a cart horse: a foot
 * that runs under all of it, a neck, two horns with an eye at the end of each and two feelers under them. It has a horse's armour on, cut down to fit: a plate
 * for its face with a plume at the top of it, lames down its neck, and a cloth to either side with its edge cut in points. The striped lance is strapped
 * to its cheek, under the one horn. Its shell is wound to the one side, as they are, and on the other there is room for its arms.
 *
 * In units of SNAIL_U metres, the floor at 0 and it facing ahead (z); its left is where x is more than 0.
 */
export const SNAIL_U = 0.05;
export const SNAIL = {
  hind: [0, 0, -2], tail: [0, 0, -14], fore: [0, 1, 2], neck: [0, 6.4, 9], head: [0, 18, 14.6], horn: [2.3, 21.2, 17], tip: [0, 5.2, 0], shell: [0, 9, -5.4], plume: [0, 23.4, 15.6],
  lance: [5.9, 18, 13.6], point: 21.6, butt: -12, eye: [0, 5.4, 0.4], mouth: [0, 15.4, 23], lip: [0, 15, 3], sole: 6.6, leaf: 5,
};
/** How its shell is wound: from the lip of it, which is ahead and looks down, back over the top and round and in. */
const WIND = { r: 8.8, tube: 7, grow: 1.94, end: -0.42, high: 9.2, aside: 5.4 };
const S = SNAIL;
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;

/** It is grey, and wet, and it has a net all over it. */
const FLESH = [0x1c1a18, 0x332e29, 0x4d453c, 0x685e50, 0x857a67, 0xa39882];
const SOLE = [0x2c2620, 0x4a4034, 0x6a5d4a, 0x877860, 0xa09078, 0xb8aa90];
const SHELL = [0x241408, 0x422610, 0x633c1a, 0x865628, 0xa6743c, 0xc4965a];
const RUST = [0x1a0c08, 0x30160c, 0x4a2412, 0x66361c, 0x824a2a, 0x9e643e];
const CREAM = [0x3a2e1e, 0x5c4c32, 0x80704c, 0x9c8a64, 0xb4a47c, 0xcabb96];

const flesh = (q, more = 0) => {
  const a = q.z + q.y * 0.5;
  const net = min(stud(a + q.x * 0.3, (((q.y - q.x * 0.2) / 1.9) % 1 + 1) % 1 - 0.5, 2.1, 1), 1);
  return toneAt(FLESH, lit(q, more, { base: 0.42, top: 0.26, mottle: 0.16, size: 3 }) + (net < 0.36 ? 0.13 : 0));
};
const sole = (q) => toneAt(SOLE, lit(q, 0.1 * sin(q.z * 1.6 + abs(q.x) * 0.5), { base: 0.5 }));

/* ------------------------------ what goes along the ground ------------------------------ */

/** The cloth on it: its own colours, in quarters, hemmed with gold and cut in points. `v` is how far up from the bottom of a point. */
const livery = (q, u, v) => {
  if (v < 0) return 0;
  const field = floor((u + 60) / 5.6) & 1;
  if (v < 0.75) return metal(GILT, q, -0.02);
  const s = stud(u + 2.8 + 56, v - 3.2, 5.6, 1);
  if (s < 0.95) return field ? cloth(RED, q, -0.04) : metal(GILT, q);
  return cloth(field ? CREAM : RED, q, field ? -0.06 : -0.06);
};
const points = (u, deep = 2.2) => abs((((u + 60) / 2.8) % 1) - 0.5) * 2 * deep;
const along = (rows) => loft('flesh', 'z', rows);
/** The edge of its foot, that is never still. */
const frill = (rows) => loft('frill', 'z', rows.map(([z, w]) => [z, 0, 0.9, w, 1, 0.9]));
/** A length of it, flat underneath; `hem` is how low the cloth comes, `top` how high, and it is on it between `from` and `to`. */
const length = (shapes, box, z0, { from, to, hem = 2.4, top = 9.6 }) => () => carveEven({
  K: 1.9, blend: 2.2, shell: 0.62, skin: 2.4, core: SHADE, box: [-12, 12, 0, ...box], shapes: shapes.map((s) => cut(s, (x, y) => -y)),
  paint: (q) => {
    const u = q.z + z0;
    const on = u > from && u < to && q.tag !== 'frill' && q.ny > -0.5;
    if (q.d > 0) return on && q.y < top + 0.5 && q.y > hem ? livery(q, u, q.y - hem - points(u)) : 0;
    if (q.ny < -0.6) return sole(q);
    return q.tag === 'frill' ? toneAt(FLESH, lit(q, 0.06, { base: 0.5 }) + (q.y < 0.7 ? 0.16 : 0)) : flesh(q, on ? -0.12 : 0);
  },
});
const hind = length([along([[-14.4, 0, 2.6, 5.4, 3, 3], [-8, 0, 4, 6.6, 4.8, 4.4], [0, 0, 4.8, 7.2, 5.4, 5.2], [5, 0, 4.8, 7, 5.2, 5.2]]), frill([[-14.4, 6.8], [-7, 8.4], [0, 9], [5, 8.8]])], [12, -16.4, 9], S.hind[2], { from: -14, to: 2.2 });
/** The end of it, in a crupper: lames of steel, each over the next. */
const tail = () => {
  const K = { rows: [[-11.6, 0, 0.8, 0.9, 0.6, 1], [-7, 0, 1.5, 2.8, 1.4, 1.7], [-3, 0, 2.3, 4.4, 2.4, 2.5], [2, 0, 2.9, 5.5, 3.1, 3.1]] };
  return carveEven({
    K: 1.9, blend: 1.6, shell: 0.9, skin: 2.4, core: SHADE, box: [-9, 9, 0, 8, -14, 3.4], shapes: [along(K.rows), frill([[-12.4, 1.2], [-7, 4.2], [-3, 5.8], [2, 6.9]])].map((s) => cut(s, (x, y) => -y)),
    paint: (q) => {
      const n = (q.z + 7) / 2.5;
      const lap = n - floor(n);
      if (q.d > 0) return q.tag !== 'frill' && q.z > -7 && q.y > 2.1 && q.d < 0.35 + 0.5 * (1 - lap) ? (lap < 0.2 ? metal(GILT, q, -0.06) : stud(q.x, lap - 0.55, 2.6, 0.24) < 1 ? metal(GILT, q) : metal(IRON, q)) : 0;
      return q.ny < -0.6 ? sole(q) : q.tag === 'frill' ? toneAt(FLESH, lit(q, 0.06, { base: 0.5 }) + (q.y < 0.7 ? 0.16 : 0)) : flesh(q);
    },
  });
};
/** The front of it, that it gets up on the back of itself to show you. Its breast is plated, and there is a boss on that. */
const fore = () => {
  const shapes = [along([[-4, 0, 3.8, 6.9, 5.2, 4.8], [3, 0, 4, 6.6, 5.2, 5], [8, 0, 4.6, 5.8, 5, 5.2], [11.4, 0, 5.2, 4, 4, 4]]), frill([[-4, 8.7], [2, 8.6], [7, 7.6], [11, 5]].map(([z, w]) => [z, w])), ell('flesh', [0, 6.2, 7], [5.6, 5.4, 5])];
  return carveEven({
    K: 1.9, blend: 2.2, shell: 0.72, skin: 2.4, core: SHADE, box: [-12, 12, -1, 13, -6, 16], shapes: shapes.map((s) => cut(s, (x, y) => -1 - y)),
    paint: (q) => {
      const u = q.z + S.fore[2];
      const breast = q.z > 5.4 && q.y > 1.4 + 0.18 * abs(q.x) && q.tag !== 'frill';
      if (q.d > 0) {
        if (q.tag === 'frill') return 0;
        if (breast) return q.z < 6.2 || q.y < 2.1 + 0.18 * abs(q.x) ? metal(GILT, q, -0.04) : hypot(q.x, q.y - 5.4) < 1.7 && q.nz > 0.3 ? metal(GILT, q, 0.06) : metal(IRON, q, abs(q.x) < 0.5 ? 0.3 : 0.16);
        return q.d < 0.62 && q.ny > -0.5 && q.z < 5.6 && q.y > 1.4 && q.y < 9 ? livery(q, u, q.y - 1.4 - points(u)) : 0;
      }
      if (q.ny < -0.55) return sole(q);
      return q.tag === 'frill' ? toneAt(FLESH, lit(q, 0.06, { base: 0.5 }) + (q.y < 0 ? 0.16 : 0)) : flesh(q, breast ? -0.2 : 0);
    },
  });
};
/** Its neck, and the lames down the back of that. */
const neck = () => carveEven({
  K: 1.9, blend: 1.6, shell: 0.95, core: SHADE, box: [-8, 8, -4, 15, -8, 11],
  shapes: [path('flesh', [[0, -1, -0.4], [0, 4, 0.8], [0, 8.4, 3.2], [0, 11.8, 5.8]], 5.3, 3.9)],
  paint: (q) => {
    const t = q.shape.along(q.x, q.y, q.z) * 7 + 0.001;
    const lap = t - floor(t);
    const back = q.z - 0.5 * q.y + 0.9 < 0.9 - 0.06 * q.x * q.x * 0.6;
    if (q.d > 0) return back && t > 0.5 && t < 6.9 && q.d < 0.4 + 0.55 * lap ? (lap > 0.8 ? metal(GILT, q, -0.04) : abs(abs(q.x) - 3.4) < 0.4 && abs(lap - 0.4) < 0.18 ? metal(GILT, q) : metal(IRON, q, abs(q.x) < 0.5 ? 0.16 : 0)) : 0;
    // Mail, where it has to bend.
    return back ? metal(IRON, q, -0.3) : flesh(q, 0.03);
  },
});

/* ------------------------------ its head ------------------------------ */

const skull = () => [ell('flesh', [0, 0.5, 1.6], [4.3, 3.8, 4.8]), ell('flesh', [0, -1, 6], [3.5, 2.8, 3.2])];
const head = () => carveForm({
  K: 2.2, blend: 1.8, shell: 0, core: SHADE, box: [-8.4, 8.4, -6.6, 6.4, -5, 13.4],
  shapes: [
    ...skull(), pair(ell('lip', [1.3, -3, 7.4], [1.5, 1, 1.5])), pair(ell('flesh', S.horn.map((v, i) => v - S.head[i] - (i === 1 ? 0.5 : 0)), [1.9, 1.5, 1.9])),
    pair(path('feeler', [[1.9, -2, 7.2], [3.1, -3.2, 9.4], [3.9, -4.8, 10.6]], 1, 0.6)), pair(ell('feeler', [4, -5, 10.7], [0.9, 0.9, 0.9])),
    // What carries the lance: a strap round its chin, and a ring at its cheek for that to go through.
    { ...pair(path('strap', [[0, -4, 2.2], [3, -3.2, 1.8], [4.9, -0.4, 1.2]], 0.8, 0.8)), hard: true }, hoop('steel', [5.9, 0, 0.8], 1.6, 0.55, 'z', { h: 1.9 }),
  ],
  paint: (q) => {
    if (q.tag === 'strap') return toneAt(LEATHER, lit(q, 0, { base: 0.42 }));
    if (q.tag === 'steel') return metal(GILT, q, -0.06);
    if (q.tag === 'feeler') return toneAt(FLESH, lit(q, 0.14));
    return q.tag === 'lip' || (q.z > 7.6 && q.y < -2 && abs(q.x) < 2.4) ? toneAt(SOLE, lit(q, -0.1)) : abs(q.x) < 0.4 && q.z > 8 && q.y < -1.8 ? SHADE : flesh(q, 0.04);
  },
});
/** The plate for its face: a horse's, with no holes for eyes in it, because that is not where they are. It is a door as well, when it goes in. */
const chanfron = () => {
  const on = skull().map((s) => s.d);
  const face = { tag: 'plate', hard: true, d: (x, y, z) => min(on[0](x, y, z), on[1](x, y, z)) - 0.62 - 0.5 * max(0, 1 - abs(x) / 0.7) };
  const rim = (x, y, z) => max(-0.9 - y + 0.1 * z + 0.05 * x * x, -1.6 - z, 1.9 - hypot(x - 2.3, z - 2.4), abs(x) - 3.9);
  return carveEven({
    K: 2.2, blend: 0.4, core: IRON[2], box: [-5.4, 5.4, -3.4, 7.6, -3, 12.4],
    shapes: [cut(sheet(face, 0.5), rim), lathe('gilt', [0, 7, 1], [[0, 0.8], [1.4, 0.7], [1.7, 1.3], [3, 1]], 'y'), pair(ell('gilt', [2.6, -0.2, 8], [0.7, 0.7, 0.7])), path('gilt', [[0, 2.2, 6.8], [0, 2.9, 8.8], [0, 3.1, 11.6]], 0.95, 0.26, { hard: true })],
    paint: (q) => (q.tag === 'gilt' ? metal(GILT, q) : rim(q.x, q.y, q.z) > -0.75 ? metal(GILT, q, -0.08) : metal(IRON, q, abs(q.x) < 0.6 ? 0.2 : 0.06)),
  });
};
/** Three feathers, the middle one the tallest, and all of them going the way the wind would if there were one. */
const plume = () => {
  const one = (x, h, back, tag) => worked(path(tag, [[x * 0.2, 0, 0], [x * 0.7, h * 0.55, -0.6], [x, h * 0.95, -back * 0.5], [x * 1.2, h, -back], [x * 1.3, h - 2.4, -back - 1.8]], 0.75, 1.35, { hard: true }), (px, y, z) => 0.5 * sin(y * 2.4 + z * 2.1));
  const even = (s) => ({ ...s, d: (x, y, z) => min(s.d(x, y, z), s.d(-x, y, z)) });
  return carveEven({ K: 2, blend: 0.5, core: RED[1], box: [-6, 6, -1, 14.6, -12, 3], shapes: [one(0, 12.4, 5.4, 'red'), even(one(2.6, 9.6, 5, 'cream'))], paint: (q) => cloth(q.tag === 'red' ? RED : CREAM, q, -0.02 + 0.1 * sin(q.y * 2.4 + q.z * 2.1)) });
};
/** A horn of it, in two lengths, with a little of the harness at the bottom and an eye at the top. */
const hornA = () => ({ K: 2.4, blend: 0.6, box: [-2.4, 2.4, -1.4, 6.6, -2.4, 2.4], shapes: [path('flesh', [[0, 0, 0], [0, 5.2, 0]], 1.3, 0.95), hoop('ring', [0, 0.6, 0], 1.3, 0.45, 'y')], paint: (q) => (q.tag === 'ring' ? metal(GILT, q) : toneAt(FLESH, lit(q, 0.1 + 0.07 * sin(q.y * 3.4))) ) });
const hornB = () => ({
  K: 2.6, blend: 0.5, box: [-2.4, 2.4, -1, 8, -2.4, 2.8], shapes: [path('flesh', [[0, 0, 0], [0, 4.6, 0]], 0.95, 0.8), ell('eye', [0, 5.4, 0.2], [1.75, 1.8, 1.75]), { ...ell('lid', [0, 5.7, -0.15], [1.9, 1.8, 1.9]), hard: true, d: (x, y, z) => max(ell('lid', [0, 5.7, -0.15], [1.95, 1.9, 1.95]).d(x, y, z), z - 0.1 - 0.9 * (y - 6)) }],
  paint: (q) => {
    if (q.tag === 'lid') return toneAt(FLESH, lit(q, 0.12));
    if (q.tag !== 'eye') return toneAt(FLESH, lit(q, 0.12 + 0.07 * sin(q.y * 3.4)));
    const r = hypot(q.x, q.y - 5.3);
    return q.z < 0.3 ? toneAt(CREAM, lit(q, 0.1)) : r < 0.72 ? (q.x > 0.15 && q.y > 5.4 ? 0xd8d4c8 : INK[1]) : r < 1.12 ? toneAt(GILT, 0.62) : toneAt(CREAM, lit(q, 0.16));
  },
});

/** The lance, that was painted by somebody with a steady hand: a grip, a cup of steel before that, and stripes all the way to the point. */
const lance = () => ({
  K: 2.1, blend: 0.3, box: [-3.6, 3.6, S.butt - 0.6, S.point + 0.6, -3.6, 3.6],
  shapes: [
    lathe('wood', [0, S.point - 2.6, 0], [[0, 0.5], [16, 1.12], [17.5, 1.2]], 'y'), path('grip', [[0, 4.6, 0], [0, -4, 0]], 0.82, 0.82, { hard: true }), lathe('wood', [0, -3.4, 0], [[0, 0.9], [2.4, 1.5], [7.6, 1.1], [8.6, 0.8]], 'y'),
    lathe('steel', [0, 7.4, 0], [[0, 1.3], [1, 1.6], [3.2, 3], [3.7, 3.1]], 'y', { wall: 0.6 }), lathe('steel', [0, S.point, 0], [[0, 0.12], [2.2, 0.6], [2.4, 0.95], [3.4, 0.8]], 'y'), hoop('gilt', [0, -3.4, 0], 0.9, 0.42, 'y'),
  ],
  paint: (q) => {
    if (q.tag === 'steel') return metal(IRON, q, 0.08);
    if (q.tag === 'gilt') return metal(GILT, q);
    if (q.tag === 'grip') return toneAt(LEATHER, lit(q, floor(q.y / 0.8) & 1 ? 0.08 : -0.06, { base: 0.46 }));
    const turn = atan2(q.x, q.z) / TAU + q.y / 5;
    return cloth(turn - floor(turn) < 0.5 ? RED : CREAM, q, 0);
  },
});

/* ------------------------------ its shell ------------------------------ */

/** Where (y, z) off the middle of it comes in the winding: how many turns in from the lip, for the whorl `n`. */
const turnsAt = (y, z, n) => { const k = (atan2(y, z) - WIND.end) / TAU; return k - floor(k) + n; };
const coil = () => {
  const out = { w: 0, side: 0 };
  const find = (x, y, z) => {
    const r = hypot(y, z);
    let best = 1e9;
    for (let n = 0; n < 4; n++) {
      const w = turnsAt(y, z, n);
      const k = WIND.grow ** -w;
      const a = r - WIND.r * k;
      const b = (x + WIND.aside * (1 - k) * 1.1) / 1.14;
      const d = Math.sqrt(a * a + b * b) - WIND.tube * k;
      if (d < best) { best = d; out.w = w; out.side = atan2(a, abs(b)); }
    }
    return best;
  };
  return { tag: 'coil', hard: false, d: (x, y, z) => 0.92 * find(x, y - WIND.high, z), at: (x, y, z) => { find(x, y - WIND.high, z); return out; } };
};
/** Its arms: gules, on a page proper, a snail; in armour; with a lance. */
const ARMS = [
  '.............B..B..', '.............B.B...', '....SSSS....AAA....', '..SSSSSSS...AAAA...', '.SS....SSS..AAABB..', '.S..SS..SS..ABBB...', '.S.S..S.SSRCRCRCRCR', '.S.S.SS.SS.BBB.....', '.SS..S..SS.BBB.....', '..SSSSSSS.BBBB.....', '.BBBBBBBBBBBB......', 'BBBBBBBBBBBB.......',
];
const shell = () => {
  const C = coil();
  const end = [WIND.high + WIND.r * sin(WIND.end), WIND.r * cos(WIND.end)];
  const dome = ell('coil', [3, WIND.high + 1, -0.6], [5.6, 9.4, 9.4]);
  return carveForm({
    K: 1.8, blend: 0.8, shell: 0, core: SHADE, box: [-14, 10.4, -3, 25, -14, 18],
    // The inside of its mouth is dark, and has a thick edge to it.
    shapes: [{ ...C, d: (x, y, z) => max(C.d(x, y, z), -ell('', [0, end[0] - 3.6, end[1] - 0.6], [6.2, 5, 5.6]).d(x, y, z)) }, dome, { ...hoop('lip', [0, end[0] - 0.4, end[1] - 0.1], 6.9, 0.95, 'y', { h: 1.1 }) }],
    paint: (q) => {
      if (q.tag === 'lip') return toneAt(CREAM, lit(q, 0.02));
      if (q.ny < -0.2 && hypot(q.x, q.z - end[1]) < 6 && abs(q.y - end[0] + 1.6) < 5) return toneAt(SHELL, 0.1 + 0.2 * clamp01(-q.ny));
      const [v, u] = [q.y - WIND.high - 1.2, q.z - 0.4];
      if (q.x > 0.6 && q.nx > 0.12) {
        // A shield, flat along the top, and a point at the bottom of it.
        const side = 6.9 * (v > 0.6 ? 1 : Math.sqrt(max(0, 1 - ((v - 0.6) / 7.8) ** 2)));
        const edge = min(side - abs(u), 5.9 - v);
        if (edge > 0) {
          if (edge < 0.8) return metal(GILT, q, -0.02);
          const c = ARMS[floor((4.2 - v) * 1.8)]?.[floor((u + 5.4) * 1.8)];
          if (c && c !== '.') return toneAt({ S: RED, B: INK, A: IRON, R: RED, C: GILT }[c], { S: 0.5, B: 0.5, A: 0.72, R: 0.62, C: 0.72 }[c]);
          return paper(q, -0.02);
        }
        if (edge > -0.5) return SHADE;
      }
      // Bands that go round with it, and the lines where it stopped for the winter.
      const { w, side } = C.at(q.x, q.y, q.z);
      const band = (side > 0.02 && side < 0.52) || side > 1.02;
      const winter = vnoise(w * 26, 1, 1, 1409) > 0.7 ? -0.1 : 0;
      if (side < -0.62 && w > 0.1) return toneAt(SHELL, 0.16);
      return toneAt(band ? RUST : SHELL, lit(q, winter + (band ? 0 : 0.14), { base: 0.46, top: 0.24, fold: 0.5, mottle: 0.12, size: 2.6 }));
    },
  });
};

/* ------------------------------ paper ------------------------------ */

const leaf = () => ({ K: 1.7, blend: 0.2, box: [-4.6, 4.6, -0.3, 1.8, -5.6, 5.6], shapes: [{ tag: 'leaf', hard: true, d: (x, y, z) => max(abs(y - 0.5 - 0.35 * sin(z * 0.6 + x * 0.3)) - 0.3, abs(x) - 4.1 - 0.3 * sin(z * 2), abs(z) - 5.1) }], paint: (q) => page(q, q.x + 20, q.z + 20, { line: 2.3, seed: 31 }, -0.04) });
/** What it puts out in the end. */
const flag = () => ({
  K: 1.8, blend: 0.1, box: [-1, 9.4, -0.6, 15, -1.6, 1.6], shapes: [path('pole', [[0, 0, 0], [0, 14, 0]], 0.42, 0.36, { hard: true }), { tag: 'leaf', hard: true, d: (x, y, z) => max(abs(z - 0.5 * sin(x * 0.8)) - 0.34, 0.1 - x, x - 8.6, abs(y - 10.4) - 3.1) }],
  paint: (q) => (q.tag === 'pole' ? toneAt(LEATHER, 0.6) : paper(q, 0.1, PAPER)),
});

let grown = null;
export const joustsnailForm = () => (grown ||= joinForms([], SNAIL_U, [
  ['hind', hind], ['tail', tail], ['fore', fore], ['neck', neck], ['head', head], ['chanfron', chanfron], ['plume', plume], ['hornAL', () => carveForm(hornA()), { twin: 'hornAR' }], ['hornBL', () => carveForm(hornB()), { twin: 'hornBR' }],
  ['lance', () => carveForm(lance())], ['shell', shell], ['leaf', () => carveForm(leaf())], ['flag', () => carveForm(flag())],
]));
export const GLINTS = [0xdce8f0, TALE.paperHi, 0xb8ccd8];
