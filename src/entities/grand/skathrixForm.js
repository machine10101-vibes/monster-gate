import * as THREE from 'three';
import { hash3 } from '../../engine/voxel.js';
import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, lerp, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { STEEL, fract } from './clockPaint.js';

/**
 * Skathrix, the Midnight Sting, carved in pieces. +z is the way it faces, +y up, x > 0 its left; one unit is 0.05 m at its own size, and the game
 * draws it larger (GRAND_BOSSES). The body is carved where it stands; the tail lying straight back from its root, each claw reaching straight
 * ahead from the shoulder, and each leg hanging straight down from the hip with its outer side towards +z (src/entities/crabLegs.js).
 *
 * It is a scorpion as long as a wagon, made because the sky has one, and it is that one star for star: three across the brow, the red heart in the
 * middle of its back, the rest one after another down its hind end and out along the tail, a lens to each with a light behind it, joined by
 * a silver thread as they are on a chart; and the last of them, the violet one, turns loose in a cage of rings and is the root of the sting. Its
 * plates are enamel of the blue there is before midnight, lapped, with gilt edges. A new moon goes round its brow, a star-finder turns on its head,
 * its eyes are a pair of spyglasses, its claws are shears, and it stands on the points of eight pairs of dividers.
 */
const { abs, atan2, hypot, max, min, sin, sqrt, PI } = Math;
const TAU = PI * 2;
export const SKATHRIX_U = 0.05;
const U = SKATHRIX_U;

export const SKATHRIX = {
  body: [0, 14, 6], back: [0, 14.4, -2.6], hind: [0, 14.8, -15.4], tail: [0, 15.6, -27], links: [13, 13.4, 13.8, 14.2, 14.6],
  /** From the last joint of the tail: the star in its cage, and the point of the sting. */
  star: [0, 0, -9.6], point: [0, 5.4, -28],
  finder: [0, 21.8, 2.6], glasses: [0, 20.6, 12.4], fang: [2.7, 11.6, 20.4],
  shoulder: [10.8, 12.4, 16], arm: 12, fore: 10.4, pivot: 12.4, blade: 27,
  /** Where the hips of its legs are, which way each points from straight ahead, and how far out its nail is; from the front. */
  legs: [
    { hip: [10.8, 11.6, 11.4], out: 0.74, stand: 23, upper: 16, lower: 21 },
    { hip: [12.4, 11.8, 5.4], out: 1.22, stand: 23, upper: 16, lower: 21 },
    { hip: [12.4, 11.8, -1], out: 1.78, stand: 24, upper: 16, lower: 21 },
    { hip: [11.4, 11.8, -7], out: 2.36, stand: 26, upper: 16, lower: 21 },
  ],
  /** How high the ankle is off the ground: a nail's length. */
  sole: 5.6,
};
const V = SKATHRIX;

/* ------------------------------------------------------------ what it is made of ------------------------------------------------------------ */

const NIGHT = [0x030410, 0x070820, 0x0d103a, 0x141a58, 0x1f2a7c, 0x3c4eae];
const GILT = [0x1e0e00, 0x432404, 0x7a4a06, 0xb47408, 0xdc9a10, 0xf8c840];
const IRON = [0x0b0d16, 0x171b2a, 0x262c40, 0x3a4258, 0x586280];
const GLASS = [0x3a1470, 0x6a2cc0, 0x9c54f4, 0xc48cff, 0xecd8ff].map((c) => c | GLOW);
const HEART = [0x6a0418, 0xb0122c, 0xee3038, 0xffa078].map((c) => c | GLOW);
const STAR = [0x6a9ae8, 0xa8ccff, 0xe8f4ff, 0xffffff].map((c) => c | GLOW);
const THREAD = 0x7ea4e8 | GLOW;

const cast = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { base: 0.46, top: 0.36, front: 0.1, fold: 0.38, mottle: 0.12, size: 3.4 }));
const brass = (q, more = 0) => cast(GILT, q, more);
const iron = (q, more = 0) => cast(IRON, q, more);
const steel = (q, more = 0) => cast(STEEL, q, more);
/** Enamel: hardly a grain in it, and a hard light along the top. */
const night = (q, more = 0) => toneAt(NIGHT, lit(q, more, { base: 0.36, top: 0.3, front: 0.12, fold: 0.34, mottle: 0.05, size: 6 }));
const solid = (paint) => (q) => (q.d > 0 ? 0 : paint(q));
/** Painted on, where there is no light behind it. */
const painted = (c) => c & ~GLOW;
const bright = (ramp, k) => ramp[max(0, min(ramp.length - 1, Math.floor(k * ramp.length)))];
/** What any part of it may be made of, by the tag of its shape. */
const stuff = (q) => {
  switch (q.tag) {
    case 'plate': return night(q);
    case 'steel': return steel(q, 0.06);
    case 'iron': return iron(q);
    case 'ball': return iron(q, 0.16);
    case 'dark': return IRON[0];
    case 'pale': return 0xe8f4ff;
    case 'star': return STAR[q.crease > 0.5 ? 2 : 3];
    case 'lens': return bright(GLASS, 0.66 + q.nz * 0.3);
    default: return brass(q, 0.05);
  }
};
const plain = solid(stuff);

const seg = (u, v, a, b) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = clamp01(((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy));
  return hypot(u - a[0] - dx * t, v - a[1] - dy * t);
};
/** One small star here and there, over a plate looked at flat. */
const speck = (u, v, seed, many = 0.2) => {
  const [a, b] = [Math.floor(u / 2.8), Math.floor(v / 2.8)];
  if (hash3(a, b, seed, 41) > many) return 0;
  const [x, y] = [(a + 0.25 + hash3(a, b, seed, 42) * 0.5) * 2.8, (b + 0.25 + hash3(a, b, seed, 43) * 0.5) * 2.8];
  return abs(u - x) < 0.3 && abs(v - y) < 0.3 ? STAR[hash3(a, b, seed, 44) > 0.6 ? 2 : 0] : 0;
};
/** The chart as it is laid over a plate at (u, v): the thread from star to star, the glint about each of them, and the small ones between. */
function chart(u, v, seed, stars, line, many) {
  for (const [x, y, r] of stars) {
    const [a, b] = [abs(u - x), abs(v - y)];
    if (min(a, b) < 0.3 && max(a, b) < r + 2.6 && max(a, b) > r) return STAR[1];
    if (hypot(a, b) < r + 1.5) return 0;
  }
  for (let i = 1; i < line.length; i++) if (seg(u, v, line[i - 1], line[i]) < 0.32) return THREAD;
  return speck(u, v, seed, many);
}
/** A star set in a plate at `p`, looking along `axis`: the lens of it, and the ring that holds it. */
const lens = (tag, p, r, axis = 'y', high = 0.9) => [
  ell(tag, p, axis === 'y' ? [r, high, r] : axis === 'x' ? [high, r, r] : [r, r, high], { hard: true }), hoop('brass', p, r + 0.3, 0.55, axis),
];

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const HEAD = [[-4.4, 14.2, 11.4, 5.6, 4.6], [1, 14.2, 12.9, 7, 5], [7, 14, 13.2, 7.2, 5], [13, 13.6, 11.8, 6, 4.4], [18, 13, 9.2, 4, 3.4], [21.4, 12.8, 6.4, 2.2, 2.2]];
/** How high the top of the head is over (x, z). */
const brow = (x, z) => {
  const i = max(1, HEAD.findIndex((r) => r[0] >= z));
  const [a, b] = [HEAD[i - 1], HEAD[i]];
  const k = clamp01((z - a[0]) / (b[0] - a[0]));
  const [y, w, up] = [1, 2, 3].map((n) => lerp(a[n], b[n], k));
  return y + up * sqrt(max(0, 1 - (x / w) ** 2));
};
/** The three across its brow. */
const BROW = [[8, 9.4, 1.35], [0, 17, 1.35], [-8, 9.4, 1.35]];
const head = () => carveEven({
  K: 2.4, pivot: V.body, box: [-18, 18, 6, 26, -6.4, 30], blend: 2, shell: 1, core: NIGHT[0],
  shapes: [
    loft('head', 'z', HEAD.map(([z, y, w, up, down]) => [z, 0, y, w, up, down])),
    // The new moon round its brow, horns forward.
    pair(path('moon', [[12.6, 16.4, -2.6], [14, 16.8, 5], [13.2, 16.6, 12.6], [10, 16, 19.6], [6, 15.6, 24.6], [4, 15.6, 27]], 1.9, 0.42, { hard: true })),
    // The star-finder's well, and the glass over it.
    lathe('brass', [0, 22.4, V.finder[2]], [[0, 6.2], [0.7, 7], [3.4, 7.2]], 'y'), ell('sky', [0, 21.6, V.finder[2]], [5.6, 1.4, 5.6], { hard: true }),
    // The post its spyglasses turn on.
    lathe('brass', [0, V.glasses[1], V.glasses[2]], [[0, 2], [1.2, 2.6], [3, 4]], 'y'),
    ...[BROW[0]].flatMap(([x, z, r]) => lens('star', [x, brow(x, z) - 0.1, z], r).map(pair)), ...lens('star', [0, brow(0, 17) - 0.1, 17], 1.35),
    // Three small eyes at each corner of its face.
    ...[[9.4, 13.8, 16.6, 1.1], [8, 13.4, 18.8, 0.95], [6.4, 13, 20.6, 0.8]].flatMap(([x, y, z, r]) => [pair(ell('lens', [x, y, z], r, { hard: true })), pair(hoop('brass', [x - 0.3, y, z - 0.3], r + 0.3, 0.4, 'z'))]),
    ell('dark', [0, 10.8, 19.4], [4.4, 2.6, 3], { hard: true }), slab('brass', [0, 8.8, 9], [3, 1, 9], 0.8),
    ...V.legs.map(({ hip: [x, y, z] }) => pair(ell('ball', [x - 1, y, z], [3, 2.8, 2.8], { hard: true }))), pair(ell('ball', [V.shoulder[0] - 1, V.shoulder[1], V.shoulder[2]], [3.4, 3.2, 3.2], { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const x = q.x;
    if (q.tag === 'moon') { const t = q.shape.along(abs(x), q.y, q.z); return fract(t * 13) < 0.13 && t < 0.86 ? GILT[1] : brass(q, 0.16); }
    if (q.tag === 'sky') return speck(x * 1.3, q.z * 1.3, 5, 0.34) || (hypot(x, q.z - V.finder[2]) < 1 ? STAR[3] : GLASS[vnoise(x * 0.4, 2, q.z * 0.4, 61) > 0.52 ? 1 : 0]);
    if (q.tag !== 'head') return stuff(q);
    if (q.y < 11.2) return fract(q.z / 3) < 0.26 ? brass(q, 0.02) : iron(q, 0.02);
    if (q.y < 12.4) return brass(q, 0.02);
    if (q.ny > 0.3) {
      const s = chart(x, q.z, 3, BROW, [[8, 9.4], [4.6, 6.2]], 0.16) || chart(x, q.z, 3, [], [[-8, 9.4], [-4.6, 6.2]], 0);
      if (s) return s;
    }
    return night(q, q.z > 16 ? 0.1 : 0);
  },
});

/** The star-finder: a plate cut away until there is nothing left of it but a ring, the sun's road, and a claw for every star that matters. */
const finder = () => carveEven({
  K: 2.6, box: [-7, 7, -0.8, 2, -7, 7], core: GILT[1],
  shapes: [
    hoop('brass', [0, 0, 0], 5.8, 0.6, 'y'), hoop('brass', [0, 0, 2], 3.4, 0.5, 'y'), slab('brass', [0, 0, 0], [5.6, 0.45, 0.5], 0.2), ell('jewel', [0, 0.4, 0], [1, 1, 1], { hard: true }),
    ...[0.5, 1.5, 2.6, 3.7, 4.6, 5.6].map((a, i) => horn('brass', [sin(a) * 5.4, 0.2, Math.cos(a) * 5.4], [-sin(a + 0.4), 0.15, -Math.cos(a + 0.4)], 2 + (i % 3) * 0.7, 0.6)),
  ],
  paint: solid((q) => (q.tag === 'jewel' ? 0xd42448 : fract((atan2(q.x, q.z) / TAU) * 24) < 0.3 && hypot(q.x, q.z) > 5.4 ? GILT[1] : brass(q, 0.14))),
});

/** Its eyes: two spyglasses side by side, three draws each, the big end to the front. */
const glasses = () => carveEven({
  K: 2.4, box: [-7, 7, -3.4, 6, -5.4, 12], core: GILT[1], blend: 0.6,
  shapes: [
    ell('ball', [0, 0, 0], 2.4, { hard: true }), slab('brass', [0, 1.9, 0.4], [3.4, 1.1, 1.5], 0.6), pair(slab('brass', [0, 1.9, 6], [2, 0.7, 0.8], 0.4)),
    pair(lathe('tube', [3.2, 2, -4.4], [[0, 1.5], [0.5, 2.1], [1.4, 2.1], [1.6, 1.7], [5, 1.8], [5.2, 2.4], [6, 2.4], [6.2, 2], [10.4, 2.3], [10.6, 3], [15, 3.1]], 'z')), pair(ell('lens', [3.2, 2, 10], [2.4, 2.4, 1.3], { hard: true })),
    pair(ell('dark', [3.2, 2, -4.6], [0.9, 0.9, 0.5], { hard: true })),
  ],
  paint: solid((q) => {
    if (q.tag === 'lens') { const r = hypot(abs(q.x) - 3.2, q.y - 2); return r < 0.9 ? GLASS[4] : r < 1.6 ? GLASS[2] : GLASS[1]; }
    if (q.tag === 'tube') return q.z > 1.8 && q.z < 5.9 && q.d > -0.8 && hypot(abs(q.x) - 3.2, q.y - 2) < 2.4 ? night(q, 0.1) : brass(q, 0.1);
    return stuff(q);
  }),
});

/** One of the two small shears it eats with. The left one. */
const fang = () => carveForm({
  K: 2.4, box: [-2.4, 2.4, -3.4, 2, -1.4, 7.4], blend: 0.4, core: NIGHT[0],
  shapes: [ell('plate', [0, 0, 1.4], [1.7, 1.7, 2.4]), hoop('brass', [0, 0, 2.8], 1.4, 0.5, 'z'), horn('steel', [0.6, -0.2, 3], [0.1, -0.3, 1], 4, 0.8, [-0.8, 0, 0]), horn('steel', [-0.6, -0.2, 3], [-0.05, -0.3, 1], 3.2, 0.7)],
  paint: plain,
});

/* ------------------------------------------------------------ the back ------------------------------------------------------------ */

/** Its plates from the front: [where the hinder edge is, how long, how wide, how high]. Each stands proud of the next. */
const LAMES = [[-8.6, 6, 13.2, 7.4], [-15, 6.4, 14, 8], [-21.2, 6.2, 12.8, 7.4], [-27, 5.8, 9.6, 5.8]];
const LINE = 14.2;
const topOf = (x, z) => {
  const [, , w, up] = LAMES.find(([rear]) => z >= rear) || LAMES[3];
  return LINE + (up + 0.4) * sqrt(max(0, 1 - (x / (w + 0.4)) ** 2));
};
/** The rest of it as the sky has it, from the brow back: [across, along, how big]. */
const SPINE = [[3.4, -5, 1.4], [0.4, -11, 2.9], [-3.4, -17.8, 1.4], [-0.4, -24, 1.5]];
const ROAD = [[4.6, -1], ...SPINE];
const lames = (rows, stars, box, extra) => () => carveEven({
  K: 2.4, pivot: extra.pivot, box, blend: 0.6, shell: 1, core: NIGHT[0],
  shapes: [
    ...rows.flatMap(([rear, long, w, up], i) => [
      loft('plate', 'z', [[rear, 0, LINE, w + 0.9, up + 0.9, 5], [rear + 1.1, 0, LINE, w + 0.8, up + 0.8, 5], [rear + long * 0.7, 0, LINE, w, up, 4.8], [rear + long + 1.2, 0, LINE, w - 0.8, up - 0.9, 4.6]], { hard: true }),
      pair(horn('brass', [w + 0.2, LINE + 0.6, rear + 1.6], [1, 0.24, -0.9], 4.4 - i * 0.2, 1.3)), pair(horn('brass', [w * 0.72, LINE + up * 0.74, rear + 1], [0.3, 0.6, -1], 2.4, 0.9)),
    ]),
    ...stars.flatMap(([x, z, r]) => lens(r > 2 ? 'heart' : 'star', [x, topOf(x, z) + (r > 2 ? 0.5 : 0.1), z], r, 'y', r > 2 ? 2 : 0.9)),
    ...(extra.shapes || []),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'heart') {
      const [u, v] = [q.x - SPINE[1][0], q.z - SPINE[1][1]];
      const r = hypot(u, v);
      return HEART[r < 0.8 || min(abs(u), abs(v)) < 0.34 ? 3 : r < 1.9 ? 2 : q.ny > 0.3 ? 1 : 0];
    }
    if (q.tag !== 'plate') return stuff(q);
    const [rear, long] = rows.find(([r]) => q.z >= r - 0.2) || rows[rows.length - 1];
    const t = (q.z - rear) / long;
    if (q.y < LINE - 1.6) return q.ny < -0.3 ? (fract(q.z / 2.1) < 0.3 ? brass(q, 0) : iron(q, 0.04)) : iron(q, t < 0.2 ? 0.2 : 0);
    // Gilt along the edge that laps the next, black where it comes out from under the one before.
    if (t < 0.15) return brass(q, 0.12);
    if (q.ny > 0.25) { const s = chart(q.x, q.z, 1, stars, ROAD, 0.14); if (s) return s; }
    return t < 0.22 || t > 0.96 ? NIGHT[0] : night(q, 0.02 + 0.1 * clamp01(abs(q.x) / 13));
  },
});
const back = lames(LAMES.slice(0, 2), SPINE.slice(0, 2), [-21, 21, 7, 27, -19.4, 0], { pivot: V.back });
const hind = lames(LAMES.slice(2), SPINE.slice(2), [-20, 20, 7, 26, -31, -13.4], { pivot: V.hind, shapes: [hoop('brass', [0, V.tail[1], -27.4], 4.9, 1.1, 'z'), ell('iron', [0, V.tail[1], -26.4], [4.6, 4.6, 2.4], { hard: true })] });

/* ------------------------------------------------------------ the tail ------------------------------------------------------------ */

const ROUND = [4.7, 4.5, 4.3, 4.1, 4];
/** A link of the tail: gilt keels at its four corners, a star on every face of it, and hooks at the end. */
const link = (i) => () => {
  const [L, r] = [V.links[i], ROUND[i]];
  const mid = -L * 0.5;
  const keel = (y) => pair(path('keel', [[r * 0.6, y * r * 0.6, -1.4], [r * 0.78, y * r * 0.78, mid], [r * 0.8, y * r * 0.8, -L + 1]], 0.9, 1, { hard: true }));
  return carveEven({
    K: 2, box: [-r - 3.4, r + 3.4, -r - 3.6, r + 4.4, -L - 2.4, r], blend: 0.8, core: NIGHT[0],
    shapes: [
      ell('ball', [0, 0, 0], r * 0.8, { hard: true }),
      loft('plate', 'z', [[-L + 0.4, 0, 0, r * 0.96, r * 0.96, r * 0.96], [-L + 2.4, 0, 0, r * 1.06, r * 1.06, r * 1.06], [mid, 0, 0, r * 0.94, r * 0.94, r * 0.94], [-3, 0, 0, r * 0.98, r * 0.98, r * 0.98], [-1.2, 0, 0, r * 0.78, r * 0.78, r * 0.78]]),
      keel(1), keel(-1), hoop('brass', [0, 0, -L + 0.7], r * 0.98, 1, 'z'), hoop('brass', [0, 0, -1.8], r * 0.84, 0.7, 'z'),
      ...lens('star', [0, r * 0.94, mid], 1.5), ...lens('star', [0, -r * 0.94, mid], 1.5), ...lens('star', [r * 0.94, 0, mid], 1.5, 'x').map(pair),
      pair(horn('brass', [r * 0.72, r * 0.8, -L + 2.6], [0.34, 1, -0.5], 3.4 + i * 0.14, 1.15)), pair(horn('brass', [r * 0.7, -r * 0.8, -L + 2.4], [0.4, -0.8, -0.7], 2.2, 0.9)),
    ],
    paint: solid((q) => {
      if (q.tag !== 'plate') return stuff(q);
      const [side, top] = [abs(q.nx) > 0.7, abs(q.ny) > 0.7];
      if (side || top) { const s = chart(side ? q.y : q.x, q.z, 20 + i, [[0, mid, 1.5]], [[0, 0], [0, -L]], 0.1); if (s) return s; }
      return q.z > -3 ? NIGHT[0] : night(q, 0.04);
    }),
  });
};
/** The cage its last star turns in, three rings of it with the degrees marked, and the sting. */
const cage = () => carveEven({
  K: 2.2, box: [-10, 10, -10, 10, -30, 4], core: GILT[0], blend: 0.6,
  shapes: [
    ell('ball', [0, 0, 0], 3.2, { hard: true }), lathe('brass', [0, 0, -3.4], [[0, 4.4], [1, 4.4], [1.4, 3.4], [3, 2.6]], 'z'),
    hoop('ring', V.star, 7.6, 0.8, 'x'), hoop('ring', V.star, 7.6, 0.8, 'y'), hoop('ring', V.star, 7.6, 0.8, 'z'), pair(ell('brass', [7.6, 0, V.star[2]], 1.4, { hard: true })), ell('brass', [0, 7.6, V.star[2]], 1.4, { hard: true }), ell('brass', [0, -7.6, V.star[2]], 1.4, { hard: true }),
    lathe('brass', [0, 0, -19.6], [[0, 2.4], [0.6, 3.3], [2.4, 3.3], [3.2, 2.2]], 'z'), path('sting', [[0, -0.2, -18.4], [0, -0.8, -21.6], [0, 1.2, -25.4], V.point], 2.5, 0.28, { hard: true }), pair(path('steel', [[2, 0, -19], [1.9, -0.8, -22], [0.9, 0.6, -25]], 0.8, 0.3, { hard: true })),
  ],
  paint: solid((q) => {
    if (q.tag === 'ring') return fract(((atan2(q.y, q.z - V.star[2]) + atan2(q.x, q.z - V.star[2])) / TAU) * 18) < 0.24 ? GILT[1] : brass(q, 0.14);
    if (q.tag !== 'sting') return stuff(q);
    const t = q.shape.along(q.x, q.y, q.z);
    return t > 0.84 ? GLASS[4] : t > 0.5 ? GLASS[3] : abs(q.nx) < 0.5 ? GLASS[2] : t > 0.2 ? GLASS[1] : steel(q, 0.1);
  }),
});
/** The star itself: violet glass with something moving in it, and rays every way. */
const star = () => {
  const rays = [];
  for (const [x, y, z] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) for (const s of [1, -1]) rays.push(horn('ray', [x * s * 2.4, y * s * 2.4, z * s * 2.4], [x * s, y * s, z * s], 4.2, 1.5));
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) rays.push(horn('ray', [x * 1.8, y * 1.8, z * 1.8], [x, y, z], 2.4, 1));
  return carveEven({
    K: 2.6, box: [-7, 7, -7, 7, -7, 7], core: GLASS[3], shapes: [ell('glass', [0, 0, 0], 3.7, { hard: true }), ...rays],
    paint: solid((q) => {
      if (q.tag === 'ray') return GLASS[hypot(q.x, q.y, q.z) > 5 ? 4 : 3];
      const swirl = vnoise(q.x * 0.5 + q.y * 0.3, q.y * 0.5 - q.x * 0.3, q.z * 0.6, 12);
      return GLASS[swirl > 0.6 ? 4 : swirl > 0.44 ? 3 : 2];
    }),
  });
};

/* ------------------------------------------------------------ the claws ------------------------------------------------------------ */

const arm = () => carveEven({
  K: 2, box: [-4.6, 4.6, -4.6, 6, -3.6, V.arm + 2.6], blend: 0.8, core: NIGHT[0],
  shapes: [
    ell('ball', [0, 0, 0], 2.7, { hard: true }), loft('plate', 'z', [[0.4, 0, 0, 2.4, 2.6, 2.4], [3, 0, 0, 3.2, 3.6, 3], [V.arm * 0.6, 0, 0.2, 3, 3.2, 2.8], [V.arm - 0.6, 0, 0, 2.2, 2.4, 2.2]]),
    hoop('brass', [0, 0, 2.4], 3, 0.8, 'z'), hoop('brass', [0, 0, V.arm - 1.4], 2.6, 0.8, 'z'), horn('brass', [0, 3, 5], [0, 1, 0.2], 2.6, 1), path('steel', [[0, -2.6, 2], [0, -3, V.arm - 1.4]], 0.7, 0.7, { hard: true }),
  ],
  paint: solid((q) => (q.tag === 'plate' && q.ny > 0.3 && painted(speck(q.x, q.z, 31, 0.2))) || stuff(q)),
});
const fore = () => carveEven({
  K: 2, box: [-5.4, 5.4, -5.4, 7, -4, V.fore + 2.4], blend: 0.8, core: NIGHT[0],
  shapes: [
    // The elbow is a wheel with its teeth showing.
    lathe('cog', [0, 1.9, 0], [[0, 3.4], [3.8, 3.4]], 'y'), lathe('brass', [0, 2.6, 0], [[0, 1.4], [5.2, 1.4]], 'y'),
    loft('plate', 'z', [[1.6, 0, 0, 2.4, 2.6, 2.4], [5, 0, 0.2, 3.9, 4.1, 3.5], [V.fore - 1.4, 0, 0, 3.4, 3.4, 3.2], [V.fore + 0.4, 0, 0, 2.4, 2.4, 2.4]]), hoop('brass', [0, 0, V.fore - 1], 3.2, 0.9, 'z'),
    horn('brass', [2.6, 3, 4.6], [0.6, 1, 0], 3.2, 1.1), horn('brass', [3.6, 0, 5.6], [1, 0.2, -0.4], 2.6, 1),
  ],
  paint: solid((q) => (q.tag === 'cog' ? (fract((atan2(q.x, q.z) / TAU) * 14) < 0.42 && hypot(q.x, q.z) > 2.7 ? IRON[0] : brass(q, 0.08)) : (q.tag === 'plate' && q.ny > 0.3 && painted(speck(q.x, q.z, 32, 0.2))) || stuff(q))),
});
/** What holds the shears: a fist of plate, and the screw they turn on. */
const hand = () => carveEven({
  K: 2, box: [-7, 7, -6.4, 7.4, -3, V.pivot + 4], blend: 1, core: NIGHT[0],
  shapes: [
    ell('ball', [0, 0, 0], 2.4, { hard: true }), loft('plate', 'z', [[0.6, 0, 0, 2.4, 2.4, 2.4], [3.4, 0.3, 0, 5.2, 4.4, 4], [8, 0.3, 0, 5.4, 4.2, 3.9], [V.pivot, 0, 0, 3.8, 3, 3]]), hoop('brass', [0, 0, 1.6], 2.6, 0.8, 'z'),
    path('brass', [[-4, 2.4, 3], [0.3, 4.6, 5.4], [4.6, 2.4, 3]], 0.7, 0.7, { hard: true }), lathe('screw', [0, 4.6, V.pivot], [[0, 2.1], [0.4, 2.7], [9, 2.7], [9.4, 2.1]], 'y'),
    horn('brass', [4.8, 1.4, 5], [1, 0.4, -0.6], 3.6, 1.2), horn('brass', [0.4, 4, 3.4], [0, 1, -0.7], 2.8, 1), ...lens('pale', [0.3, 4.1, 7.8], 1.3),
  ],
  paint: solid((q) => {
    if (q.tag === 'screw') return q.y > 3.9 && abs(q.x * 0.8 + (q.z - V.pivot) * 0.6) < 0.4 ? GILT[0] : brass(q, 0.14);
    return (q.tag === 'plate' && q.ny > 0.3 && painted(speck(q.x, q.z, 33, 0.2))) || stuff(q);
  }),
});
/** A blade of the shears, from its screw: straight along the edge, bowed along the back, blue at the root and ground to a point. The left one. */
const EDGE = (t) => 0.7 * sin(t * PI) - 0.2;
const WIDE = (t) => (t < 0.24 ? lerp(3.4, 5, t / 0.24) : lerp(5, 0.3, ((t - 0.24) / 0.76) ** 1.5));
const shear = () => carveForm({
  K: 2.2, box: [-3, 8, -2.4, 2.4, -6.6, V.blade + 1.4], core: STEEL[1], blend: 0.4,
  shapes: [
    { tag: 'blade', hard: true, d(x, y, z) {
      const t = clamp01(z / V.blade);
      const e = EDGE(t);
      const w = WIDE(t);
      return max(e - x, x - e - w, abs(y) - lerp(0.35, 1.25, clamp01((x - e) / 2.6)) * (1 - 0.3 * t), z - V.blade, -z) * 0.86;
    } },
    path('brass', [[0.4, 0, 0.6], [1.8, 0, -3], [1.4, 0, -6]], 1.7, 1.2, { hard: true }), pair(ell('steel', [0, 0, 0], [2.6, 1.2, 2.6], { hard: true })),
    // Teeth, back by the screw, for what will not be cut.
    ...[4.6, 6.8, 9].map((z) => horn('steel', [EDGE(z / V.blade) + 0.4, 0, z], [-1, 0, 0.5], 1.7, 0.75)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'blade') return stuff(q);
    const t = clamp01(q.z / V.blade);
    const [u, w] = [q.x - EDGE(t), WIDE(t)];
    if (u < 1) return STEEL[5];
    if (t > 0.72 || u < 2) return steel(q, 0.12);
    if (u < 2.5 || w - u < 0.6) return GILT[4];
    return painted(speck(q.x * 1.2, q.z * 1.2, 34, 0.3)) || night(q, 0.08);
  },
});

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const { upper: UPPER, lower: LOWER } = V.legs[0];
/** One arm of a pair of dividers, blue, and at the knee the brass arc that shows how far they are open. */
const thigh = () => carveEven({
  K: 2, box: [-3.2, 3.2, -UPPER - 5, 3, -4.6, 6.4], blend: 0.6, core: NIGHT[0],
  shapes: [
    loft('plate', 'y', [[-UPPER, 0, 0, 1.5, 2, 1.8], [-UPPER * 0.78, 0, 0.2, 2, 2.9, 2.2], [-UPPER * 0.4, 0, 0.4, 2.2, 3.1, 2.4], [-1.4, 0, 0, 1.8, 2.2, 2], [1.2, 0, 0, 1.3, 1.5, 1.5]], { hard: true }),
    hoop('brass', [0, -2.4, 0.1], 2.2, 0.75, 'y'), hoop('brass', [0, -UPPER + 3.6, 0.2], 2.4, 0.75, 'y'),
    { tag: 'arc', hard: true, d: (x, y, z) => { const r = hypot(y + UPPER, z); return max(abs(x) - 0.7, r - 4.2, min(2.9 - r, r - 2)); } }, lathe('brass', [-2.2, -UPPER, 0], [[0, 1.5], [0.4, 2], [4, 2], [4.4, 1.5]], 'x'),
    horn('brass', [0, -UPPER * 0.46, 3], [0, -0.5, 1], 2.8, 1),
  ],
  paint: solid((q) => {
    if (q.tag === 'arc') return fract((atan2(q.y + UPPER, q.z) / TAU) * 20) < 0.3 ? GILT[1] : brass(q, 0.14);
    if (q.tag === 'plate' && q.nz > 0.4 && speck(q.x, q.y, 35, 0.16)) return 0xc8daf4;
    return stuff(q);
  }),
});
const shin = () => carveEven({
  K: 2.2, box: [-2.8, 2.8, -LOWER - 2, 3, -3, 4.4], blend: 0.5, core: NIGHT[0],
  shapes: [
    loft('plate', 'y', [[-LOWER * 0.58, 0, 0.3, 1.2, 1.4, 1.2], [-LOWER * 0.3, 0, 0.5, 1.7, 2.1, 1.6], [-0.4, 0, 0, 1.4, 1.5, 1.4], [1, 0, 0, 1, 1.1, 1.1]], { hard: true }), path('steel', [[0, -LOWER * 0.56, 0.3], [0, -LOWER, 0]], 1.15, 0.95, { hard: true }),
    lathe('brass', [0, -LOWER * 0.54, 0.3], [[0, 1.4], [0.5, 1.9], [1.7, 1.9], [2.2, 1.4]], 'y'), hoop('brass', [0, -LOWER + 0.4, 0], 1.1, 0.7, 'y'), pair(ell('brass', [1.4, -LOWER * 0.54 - 1, 0.3], [1.1, 0.8, 0.8], { hard: true })),
    horn('brass', [0, -LOWER * 0.3, 2], [0, -0.6, 1], 2.4, 0.9),
  ],
  paint: plain,
});
/** The needle it stands on. */
const nail = () => carveEven({
  K: 2.6, box: [-1.6, 1.6, -V.sole, 1.6, -1.6, 2.4], core: STEEL[1], shapes: [path('nail', [[0, 0.6, 0], [0, -2.4, 0.5], [0, -V.sole + 0.3, 0.3]], 1.15, 0.3, { hard: true })],
  paint: solid((q) => toneAt(STEEL, clamp01(0.34 + q.shape.along(q.x, q.y, q.z) * 0.44 + q.nz * 0.16 + q.ny * 0.1))),
});

let made = null;
export const skathrixForm = () => (made ||= joinForms([], U, [
  ['head', head], ['finder', finder], ['glasses', glasses], ['fangL', fang, { twin: 'fangR' }], ['back', back], ['hind', hind],
  ...V.links.map((_, i) => [`tail${i}`, link(i)]), ['cage', cage], ['star', star],
  ['armL', arm, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', hand, { twin: 'handR' }], ['shearL', shear, { twin: 'shearR' }],
  ['thigh', thigh], ['shin', shin], ['nail', nail],
]));

/* ------------------------------------------------------------ what it does to a floor ------------------------------------------------------------ */

const FLAG = [0x10162c, 0x1e2848, 0x34436a, 0x556a92, 0x8296b8, 0xb4c4da];
/** The floor where it is going along underneath: flags stood up on edge round a hole, with its light coming out of it. */
const heap = () => {
  const shapes = [ell('hole', [0, -1.9, 0], [6.4, 2.6, 7.6], { hard: true })];
  const r = (i, k) => hash3(i, k, 0, 51);
  // Whole flags thrown up any way they would go, and one on another; and bits of them further out.
  for (let i = 0; i < 11; i++) {
    const a = (i * 0.618 + r(i, 1) * 0.12) * TAU;
    const far = 6.6 + r(i, 2) * 9;
    shapes.push(slab('flag', [sin(a) * far, 0.6 + r(i, 3) * 3, Math.cos(a) * far], [2 + r(i, 4) * 3.6, 0.8 + r(i, 8) * 0.5, 2 + r(i, 9) * 3], 0.2, { rot: [(r(i, 5) - 0.6) * 1.9, a + (r(i, 6) - 0.5) * 2.4, (r(i, 7) - 0.5) * 1.5] }));
  }
  for (let i = 0; i < 14; i++) { const [a, far] = [r(i, 11) * TAU, 11 + r(i, 12) * 10]; shapes.push(slab('flag', [sin(a) * far, 0.3, Math.cos(a) * far], [0.5 + r(i, 13), 0.4 + r(i, 14) * 0.6, 0.6 + r(i, 15)], 0.1, { rot: [r(i, 16), r(i, 17) * 6, r(i, 18)] })); }
  return carveForm({
    K: 1.4, box: [-24, 24, -3, 12, -24, 24], shapes, core: FLAG[1],
    paint: (q) => {
      if (q.d > 0 || q.y < -2.4) return 0;
      if (q.tag === 'hole') return q.ny > 0.3 ? (vnoise(q.x * 0.5, 1, q.z * 0.5, 9) > 0.62 ? GLASS[2] : hypot(q.x, q.z) < 4 ? GLASS[1] : GLASS[0]) : FLAG[0];
      return toneAt(FLAG, lit(q, 0, { base: 0.4, top: 0.32, front: 0.05, fold: 0.2, mottle: 0.2, size: 4 }));
    },
  });
};
let things = null;
export const skathrixThings = () => (things ||= joinForms([], U, [['heap', heap]]));

/**
 * What it draws on the floor when there is nobody to see: the Scorpion, as it is on a chart, in light. `DRAWN` are its stars in the order it
 * makes them, [to its left, ahead, how big] in units from where it stands; the drawing is boxes in the order of the line, so that a part of it is as
 * far as it has got (`drawn(k)`: how many of its triangles' corners are there, k 0 to 1).
 */
export const DRAWN = [[-18, 61, 1.8], [-14, 55, 2], [-16, 48, 1.8], [-6, 53, 3.1], [-1, 48, 1.8], [4, 42, 1.9], [7, 36, 1.8], [15, 34, 1.9], [22, 38, 1.8], [21, 45, 1.9], [15, 47, 2.7]];
/** How far along the line each star is, of the whole of it. */
export const ALONG = (() => {
  const out = [0];
  for (let i = 1; i < DRAWN.length; i++) out.push(out[i - 1] + hypot(DRAWN[i][0] - DRAWN[i - 1][0], DRAWN[i][1] - DRAWN[i - 1][1]));
  return out.map((v) => v / out[out.length - 1]);
})();
/** Where the point of the pen is, `k` of the way along the line. */
export const penAt = (k) => {
  const i = max(1, ALONG.findIndex((v) => v >= k - 1e-6));
  const u = clamp01((k - ALONG[i - 1]) / (ALONG[i] - ALONG[i - 1]));
  return [lerp(DRAWN[i - 1][0], DRAWN[i][0], u), lerp(DRAWN[i - 1][1], DRAWN[i][1], u)];
};
let lines = null;
export function drawing() {
  if (!lines) {
    const [at, col, idx] = [[], [], []];
    const ends = [];
    const box = (x, z, w, l, c, k) => {
      const n = at.length / 3;
      const [r, g, b] = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => (v / 255) ** 2.2);
      for (const y of [0.3, 0.9]) for (const [a, d] of [[-w, -l], [w, -l], [w, l], [-w, l]]) { at.push((x + a) * U, y * U, (z + d) * U); col.push(r, g, b); }
      idx.push(...[4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4].map((v) => v + n));
      ends.push([k, idx.length]);
    };
    const sparkle = ([x, z, r], i, k) => {
      const c = i === 3 ? 0xff5a6c : i === DRAWN.length - 1 ? 0xc48cff : 0xe8f4ff;
      box(x, z, r * 0.6, r * 0.6, c, k);
      for (const s of [1, -1]) { box(x + s * r * 1.1, z, r * 0.5, r * 0.24, c, k); box(x, z + s * r * 1.1, r * 0.24, r * 0.5, c, k); }
    };
    sparkle(DRAWN[0], 0, 0);
    for (let i = 1; i < DRAWN.length; i++) {
      const long = hypot(DRAWN[i][0] - DRAWN[i - 1][0], DRAWN[i][1] - DRAWN[i - 1][1]);
      const n = Math.round(long / 1.1);
      for (let j = 3; j < n - 2; j++) {
        const k = lerp(ALONG[i - 1], ALONG[i], j / n);
        const [x, z] = penAt(k);
        if (j % 4) box(x, z, 0.46, 0.46, 0x7ea4e8, k);
      }
      sparkle(DRAWN[i], i, ALONG[i]);
    }
    lines = { at: new THREE.Float32BufferAttribute(at, 3), col: new THREE.Float32BufferAttribute(col, 3), idx, ends };
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', lines.at);
  g.setAttribute('color', lines.col);
  g.setIndex(lines.idx);
  g.setDrawRange(0, 0);
  return g;
}
export const drawn = (k) => { let n = 0; for (const [at, to] of lines.ends) if (at <= k + 1e-6) n = to; return n; };
