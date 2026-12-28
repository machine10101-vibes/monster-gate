import { carveForm, clamp01, ell, hoop, horn, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { fist, lit, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';
import { keeled, lapped, plate, solid, steel } from './plateForm.js';

/**
 * A Hive Guard of the Loomdeep, carved in pieces over the kit's man: a hornet that stands like one. It has a hornet's broad gold face, its
 * eyes and its jaws, a ruff of fur, a waist no thicker than its neck, and behind that its tail, black and gold in rings. Its arms and legs
 * are the plates it was hatched in; the pair it has no work for is folded over its belly. Its wings lie down its back. The spear was a sting
 * before somebody straightened it, and there is a bandage on the end of its tail. One unit is HIVE_U metres; +z is the way it faces, the
 * spear is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt } = Math;
const lerp = (a, b, k) => a + (b - a) * k;
export const HIVE_U = 0.0335;
export const HIVE_BONES = { hip: 26.4, waist: 2, neck: [0, 16, 1.1], shoulder: [8.9, 11.6, -0.2], arm: 9, grip: 10, wrist: 8.4, leg: [3.9, -0.6, 0.2], thigh: 11.8, shin: 11.4, sole: 2.6 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const SHELL = [0x070609, 0x0e0b12, 0x17121d, 0x211a2a, 0x2f253c, 0x443654, 0x685682];
const GOLD = [0x301600, 0x5c3000, 0x8e5200, 0xb87400, 0xdc9800, 0xf6bc00];
const RUDDY = [0x240a06, 0x421408, 0x68260a, 0x8e3c0c, 0xb45a12];
const FUR = [0x2a1206, 0x4a240a, 0x74400e, 0xa46418];
const SILK = [0x4a4852, 0x6c6a76, 0x8e8c98, 0xaeacb6, 0xccc9d0];
const EYE = [0x12060a, 0x2a0c10, 0x4c1614, 0x7e2a18];
/** What catches the light in its eyes; and what is still in the sting. */
const SHINE = [0xffe6a8, 0xff9c34].map((c) => c | GLOW);
const VENOM = [0xe6ffc0, 0x9cf850, 0x4cc030].map((c) => c | GLOW);

const shell = (q, more = 0) => steel(SHELL, q, more);
const gold = (q, more = 0) => toneAt(GOLD, lit(q, more, { base: 0.52, top: 0.26, front: 0.08, fold: 0.36, mottle: 0.08, size: 1.8 }));
const ruddy = (q, more = 0) => toneAt(RUDDY, lit(q, more, { base: 0.52, top: 0.26, front: 0.1, fold: 0.34, mottle: 0.1, size: 1.6 }));
const silk = (q, u) => toneAt(SILK, lit(q, abs(((u + 60) % 1) - 0.5) < 0.16 ? -0.3 : 0.08, { base: 0.62, mottle: 0.06 }));
const fur = (q, more = 0) => { const a = atan2(q.x, q.z) * 5; return toneAt(FUR, 0.18 + 0.5 * vnoise(a * 1.4, q.y * 0.45, 3, 911) + 0.24 * clamp01(q.ny * 0.6 + 0.4) + more); };
/** Shell with its rim in gold, and a dark line inside that. */
const rimmed = (q, w = 0.6, more = 0) => {
  if (q.shape.deep?.(q.x, q.y, q.z) > 0.9) return SHELL[0];
  const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9;
  return e < w ? gold(q, 0.06) : shell(q, more - (e < w + 0.45 ? 0.2 : 0));
};
/** A comb of cells `s` across: how far (u, v) is from the wall of the one it is in, and which that is. */
export function cellAt(u, v, s) {
  const h = s * sqrt(3);
  const near = (a, b) => { const [i, j] = [Math.round(a / s), Math.round(b / h)]; return [a - i * s, b - j * h, i, j]; };
  const [p, q] = [near(u, v), near(u - s / 2, v - h / 2)];
  const one = p[0] ** 2 + p[1] ** 2 < q[0] ** 2 + q[1] ** 2;
  const [a, b, i, j] = one ? p : q;
  return { wall: s / 2 - max(abs(a), abs(a) * 0.5 + abs(b) * 0.866), i: i + (one ? 0 : 0.5), j: j + (one ? 0 : 0.5) };
}
const K = 1.8;
const FINE = 2.3;

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const TRUNK = [[-3.6, 0, -0.6, 1.9, 1.8, 1.8], [-1.2, 0, -0.5, 2.1, 2, 2.1], [1.4, 0, -0.2, 3.7, 3.2, 3.4], [4.6, 0, 0, 5.9, 4.9, 5], [8, 0, 0, 7.3, 5.8, 5.9], [11.2, 0, -0.2, 7.1, 5.1, 5.8], [13.6, 0, -0.4, 5, 3.8, 4.6], [15.4, 0, 0, 3, 2.8, 3.2]];
const BREAST = keeled(loft('breast', 'y', TRUNK), 0.6, 1.8);
/** The guard's mark: seven cells of comb. */
const MARK = [0, 8.8];
const chest = () => ({
  K, box: [-9.6, 9.6, -4, 18.6, -9.4, 9.6], blend: 1.1, core: SHELL[0], skin: 1.4,
  shapes: [
    loft('trunk', 'y', TRUNK),
    // The plates of its belly, each under the last.
    lapped(loft('lame', 'y', [[-1.6, 0, -0.4, 2.5, 2.5, 2.4], [1.2, 0, -0.1, 3.9, 3.6, 3.5], [4.4, 0, 0, 6, 5.1, 5.1], [5.6, 0, 0, 6.4, 5.4, 5.4]], { hard: true }), 1.8, 0.5, { from: -1.6, dip: 0.24 }),
    solid('breast', BREAST, 0.7, (x, y, z) => max((3.4 + abs(x) * 0.42 - y) * 0.9, y - 13.4 + abs(x) * 0.12, 0.6 - z)),
    // The hump its wings are worked from.
    ell('back', [0, 9.6, -3.6], [5.4, 4.8, 3.9], { hard: true }), ell('bar', [0, 5.2, -5], [3.4, 1.3, 1.7], { hard: true }),
    { tag: 'fur', hard: true, d: (x, y, z) => { const r = hypot(x, (z + 0.7) * 1.08); const a = atan2(x, z); const long = 1.5 * vnoise(a * 7, 1, 2, 913); return max(hypot(r - 4.2, (y - 14.4) * 0.86) - 1.7 - long * 0.6, y - 17.6, 2.2 - r); } },
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'fur') return d < -1.2 ? FUR[0] : fur(q);
    if (q.tag === 'lame') { const l = q.shape.lame(x, y, z); return d < -0.9 ? SHELL[0] : l < 0.3 && z > -3 ? gold(q) : shell(q, l > 0.8 ? -0.3 : 0.02); }
    if (q.tag === 'bar') return gold(q, 0.08);
    if (q.tag === 'back') return abs(x) < 0.5 ? SHELL[1] : abs(abs(x) - 2.6) < 0.5 && y > 7 && y < 12.6 ? gold(q, -0.06) : shell(q, 0.04);
    if (q.tag === 'breast') {
      if (d < -0.95) return SHELL[0];
      const c = cellAt(x - MARK[0], y - MARK[1], 3);
      const r = hypot(c.i, c.j * 1.732);
      if (z > 2 && r < 1.3) return c.wall < 0.36 ? gold(q, 0.12) : r < 0.4 ? toneAt(GOLD, 0.3) : SHELL[1];
      return rimmed(q, 0.7);
    }
    return shell(q);
  },
});

/** What its legs, its waist and its tail are all hung on. */
export const TAIL_AT = [0, 0.8, -3.9];
const hips = () => ({
  K, box: [-8, 8, -5, 5, -6.8, 6.4], blend: 1.2, core: SHELL[0],
  shapes: [
    ell('hub', [0, 0.2, -0.2], [5, 3.4, 4.2]), ell('hub', [0, 3, -0.6], [2.3, 1.8, 2.3]), ell('hub', [0, 0.8, -4], [2.3, 2.3, 2.2]),
    ell('coxa', [4, -1.6, 0.2], [2.9, 2.7, 3.1]), ell('coxa', [-4, -1.6, 0.2], [2.9, 2.7, 3.1]),
    hoop('ring', [0, 1.7, -0.3], 4.1, 0.75, 'y', { sq: 0.86, h: 1.3 }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? gold(q, 0.04) : q.tag === 'coxa' ? ruddy(q, -0.1) : shell(q)),
});

/** The plates that hang before it, one under the next, down to a point. */
export const APRON_AT = [0, 0.2, 3.9];
const apron = () => {
  const on = loft('lame', 'y', [[-13, 0, -1.2, 5.4, 2.4, 2.6], [-6, 0, -1.1, 4.8, 2.4, 2.6], [1, 0, -1, 4, 2, 2.4]]);
  const row = (i) => plate('lame', keeled(on, 0.5, 1.4), 0.7 - i * 0.24, 0.42, (x, y, z) => max((-4.6 - i * 3.9 + abs(x) * (0.55 + i * 0.12) - y) * 0.86, y - 0.9 + i * 3.2, abs(x) - 3.7 + i * 0.35, -0.2 - z));
  return { K, box: [-4.6, 4.6, -13.4, 1.6, -1.8, 3.6], blend: 0.2, core: SHELL[0], shapes: [row(0), row(1), row(2)], paint: (q) => (q.d > 0 ? 0 : rimmed(q, 0.6, abs(q.x) < 0.4 ? 0.16 : 0)) };
};
/** And over its hips, for its left (+x here, and turned over for the other). */
const tasset = () => {
  const on = loft('case', 'y', [[-11, 0, -0.4, 3.9, 4.6, 4.8], [-5, 0, -0.3, 4.3, 4.8, 5], [0, 0, 0, 4, 4.4, 4.6], [2, 0, 0, 3.4, 3.8, 4]]);
  return {
    K, box: [-2.6, 6.4, -11.8, 3, -6.4, 6.2], blend: 0.2, core: SHELL[0],
    shapes: [plate('case', on, 0.5, 0.46, (x, y, z) => max((hypot((y + 4.4) * 0.72, z + 0.2) - 4.9 - y * 0.04) * 0.9, -x - 0.6, y - 1.8))],
    paint: (q) => (q.d > 0 ? 0 : rimmed(q, 0.65, abs(((atan2(q.z, -q.y + 6) * 9 + 30) % 2) - 1) < 0.22 ? -0.22 : 0.02)),
  };
};

/* ------------------------------------------------------------ its tail ------------------------------------------------------------ */

/** Its tail, from where it is hung, in three: how long each is; every one goes up into the one above, and in and out as it breathes. */
export const TAIL = [8.4, 7.4, 8.6];
/** One ring of it: black where it comes out from under the last, a wave, and gold to its edge. */
const ringed = (q, u, wave = 1) => {
  const a = atan2(q.x, -q.z);
  const w = 0.44 + 0.1 * cos(a * 3) * wave - 0.1 * clamp01(1 - abs(a) * 1.6);
  if (u > 0.93) return GOLD[1];
  return u > w ? gold(q, u > 0.8 ? 0.04 : 0.1) : u > w - 0.08 ? SHELL[0] : shell(q, 0.04);
};
/** `rows` by how far down; each ring `step` long and standing out a little at its lower edge. */
const tailPart = (rows, step, n, box, more = []) => () => {
  const s = loft('tail', 'y', rows.map(([y, r, z = 0]) => [y, 0, z, r, r * 0.92, r]));
  const at = (y) => min(0.999, clamp01(-y / (step * n))) * n;
  return {
    K, box, blend: 0.6, core: SHELL[0], skin: 1.3,
    shapes: [{ ...worked(s, (x, y) => (y < 0 ? 0.5 * (at(y) % 1) ** 2 : -0.35)), at }, ...more],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'bandage') return silk(q, q.y * 0.8 + q.x * 0.24);
      if (q.tag === 'end') return SHELL[0];
      return q.y > 0 ? shell(q, -0.16) : ringed(q, at(q.y) % 1);
    },
  };
};
const tail1 = tailPart([[-9, 5.1], [-8.4, 5.3], [-5, 4.7], [-2.4, 3], [0, 1.9], [1.6, 1.5]].slice().sort((a, b) => a[0] - b[0]), 4.2, 2, [-6.6, 6.6, -9.6, 2.4, -6.8, 6.4]);
const tail2 = tailPart([[-8, 4.4], [-7.4, 4.6], [-4, 5.2], [0, 5], [2.6, 4.2]], 3.7, 2, [-6.6, 6.6, -8.6, 3, -6.8, 6.4]);
const tail3 = tailPart([[-8.8, 1.2], [-7.4, 1.9], [-4.4, 3.2], [0, 4.2], [2.4, 3.6]], 3, 2, [-5.6, 5.6, -10, 3, -5.8, 5.4], [
  // Where the sting was.
  ell('bandage', [0, -7.6, 0], [2.3, 1.9, 2.3], { hard: true }), hoop('bandage', [0, -5.9, 0], 2.4, 0.55, 'y', { h: 1.5 }), path('bandage', [[1.7, -7.4, -1.4], [2.6, -8.6, -1.9], [2.5, -9.8, -2.2]], 0.5, 0.42, { hard: true }), ell('end', [0, -9.5, 0], [0.8, 0.5, 0.8], { hard: true }),
]);

/* ------------------------------------------------------------ its arms and legs ------------------------------------------------------------ */

/** The cap of a shoulder, for its left: three shells, one under the next, and a thorn. */
const pauldron = () => {
  const cap = (n) => ell('cap', [1 + 0.3 * n, 0 - 1.9 * n, 0], [4.9 - 0.2 * n, 4.2, 5 - 0.25 * n]);
  return {
    K, box: [-5, 9.4, -9, 6.8, -7.2, 6.8], blend: 0.3, core: SHELL[0], skin: 1.2,
    shapes: [
      solid('cap', cap(0), 0.7, (x, y, z) => max(-1.1 - y + abs(z) * 0.14, (-3.4 - x) * 0.9)),
      { ...solid('cap', cap(1), 0.5, (x, y, z) => max(-3.9 - y + abs(z) * 0.24, y + 0.3, (-0.6 - x) * 0.9)), plain: true },
      solid('cap', cap(2), 0.35, (x, y, z) => max(-6.8 - y + abs(z) * 0.4, y + 3, (0.2 - x) * 0.9)),
      horn('thorn', [3, 3.2, -1.2], [0.7, 0.7, -0.5], 4.6, 1.2, [0.3, 0.2, -0.7]),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'thorn' ? gold(q, q.shape.along(q.x, q.y, q.z) * 0.3 - 0.16) : q.shape.plain ? (q.shape.edge(q.x, q.y, q.z) < 0.5 ? SHELL[0] : shell(q)) : rimmed(q, 0.75)),
  };
};
const arm = (side) => () => ({
  K, box: [-4.2, 4.2, -10.6, 3.2, -4.2, 4.2], blend: 0.9, core: SHELL[0],
  shapes: [
    loft('shell', 'y', [[-9, 0, 0, 1.6, 1.7, 1.7], [-6.6, side * 0.1, 0, 2.5, 2.5, 2.6], [-3.4, side * 0.3, 0, 2.7, 2.7, 2.8], [0, side * 0.2, 0, 2.2, 2.2, 2.2], [2, 0, 0, 1.7, 1.7, 1.7]]),
    hoop('ring', [0, -8.3, 0], 1.9, 0.6, 'y', { h: 1.3 }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? gold(q) : shell(q, abs(q.x) < 0.4 && q.z > 0 ? 0.14 : 0)),
});
/** From the elbow: a gold plate down the outside of it, and thorns along that. */
const fore = (side) => () => ({
  K, box: [-5.4, 5.4, -10, 3, -5, 4.6], blend: 0.8, core: SHELL[0],
  shapes: [
    loft('shell', 'y', [[-8.6, 0, 0, 1.4, 1.5, 1.5], [-6, 0, 0, 2, 2, 2], [-2.4, 0, 0, 2.6, 2.6, 2.6], [0, 0, 0, 2.1, 2.1, 2.2], [1.6, 0, 0, 1.5, 1.5, 1.6]]),
    solid('guard', loft('guard', 'y', [[-8.8, 0, 0, 2, 2.1, 2.1], [-5, 0, 0, 2.6, 2.6, 2.6], [-2, 0, 0, 3, 3, 3], [1.6, 0, 0, 2.6, 2.6, 2.6]]), 0.4, (x, y, z) => max(-8.2 - y, y - 1.4 + abs(z) * 0.3, 0.5 - x * side + abs(z) * 0.12)),
    ...[-0.6, -3.4, -6].map((y, i) => horn('thorn', [side * 2.6, y, -1], [side, 0.5, -0.7], 3.4 - i * 0.6, 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'thorn' ? gold(q, 0.1) : q.tag === 'guard' ? (q.shape.edge(q.x, q.y, q.z) < 0.5 ? gold(q, 0.1) : ruddy(q, 0.06)) : shell(q)),
});
/** Three fingers and a thumb, and each of them ends in a hook. */
const hand = (side) => () => ({
  K: FINE, box: [-3.6, 3.6, -3.2, 3.4, -3.8, 3.8], blend: 0.5, core: SHELL[0],
  shapes: [...fist(side, 1.3), hoop('ring', [0, 1.9, 0], 1.6, 0.55, 'y', { h: 1.4 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? gold(q) : q.tag === 'finger' ? (-q.x * side > 1 && q.y > -0.9 ? gold(q, 0.1) : ruddy(q, floor((q.y + q.x * 0.6) * 1.3 + 40) % 2 ? 0.06 : -0.16)) : shell(q)),
});

const thigh = (side) => () => ({
  K, box: [-4.8, 4.8, -13.4, 3.2, -4.8, 5], blend: 0.9, core: SHELL[0],
  shapes: [
    loft('shell', 'y', [[-12, 0, 0.1, 1.8, 2, 1.9], [-9, side * 0.1, 0.2, 2.9, 3, 2.9], [-5, side * 0.2, 0.1, 3.5, 3.6, 3.4], [-1, side * 0.1, 0, 3, 3.1, 3.1], [2, 0, 0, 2.2, 2.4, 2.4]]),
    solid('guard', keeled(loft('guard', 'y', [[-11, 0, 0.1, 2.8, 2.8, 2.6], [-7, side * 0.1, 0.1, 3.6, 3.8, 3.4], [-2, side * 0.2, 0, 3.7, 3.7, 3.5]]), 0.4, 1.3), 0.35, (x, y, z) => max(-10.4 - y + abs(x) * 0.3, y + 3 + abs(x) * 0.2, 0.8 - z)),
    hoop('ring', [0, -11.4, 0.1], 2.3, 0.7, 'y', { h: 1.3 }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? gold(q, 0.04) : q.tag === 'guard' ? rimmed(q, 0.55) : shell(q)),
});
/** Long, gold and thorned behind, with the two spurs a hornet has above its foot. */
const shin = (side) => () => ({
  K, box: [-4.4, 4.4, -12.4, 3.6, -6.4, 5.4], blend: 0.8, core: RUDDY[0],
  shapes: [
    loft('shank', 'y', [[-11.4, 0, 0, 1.5, 1.6, 1.6], [-8.6, 0, 0, 1.7, 1.8, 1.9], [-4, 0, -0.1, 2.3, 2.3, 2.7], [-1, 0, 0, 2.6, 2.6, 2.6], [1.4, 0, 0, 2, 2.1, 2]]),
    solid('knee', keeled(ell('knee', [0, 0.4, 0.9], [2.9, 3, 2.7]), 0.6, 1.3), 0.5, (x, y, z) => max(0.2 - z, abs(y - 0.4) - 2.9)),
    solid('greave', keeled(loft('greave', 'y', [[-10.6, 0, 0, 2.2, 2.4, 2.2], [-6, 0, 0, 2.4, 2.6, 2.4], [-1.6, 0, 0, 2.8, 3, 2.8]]), 0.5, 1.2), 0.3, (x, y, z) => max(-10.2 - y, y + 2 + abs(x) * 0.3, 0.6 - z)),
    ...[-1.6, -4.6, -7.4].map((y, i) => horn('thorn', [side * 0.6, y, -2], [side * 0.3, -0.2, -1], 3 - i * 0.3, 0.8)),
    ...[-1, 1].map((s) => horn('thorn', [s * 1.4, -10.2, -0.4], [s * 0.8, -0.7, -0.5], 2.4, 0.6)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'thorn') return RUDDY[q.shape.along(q.x, q.y, q.z) > 0.6 ? 0 : 1];
    if (q.tag === 'knee') return rimmed(q, 0.6);
    if (q.tag === 'greave') return q.shape.edge(q.x, q.y, q.z) < 0.5 ? SHELL[1] : gold(q, 0.02);
    return ruddy(q, q.y < -9.4 ? -0.24 : 0);
  },
});
/** Its foot goes on two hooks, with a pad between them. */
const foot = (side) => () => ({
  K, box: [-4, 4, -2.6, 2.6, -4.6, 9], blend: 0.7, core: SHELL[0],
  shapes: [
    lapped(loft('toe', 'z', [[-2.4, 0, -0.7, 1.3, 1.5, 1.7], [-0.6, 0, -0.4, 1.9, 2, 2.1], [2, side * 0.1, -0.9, 2.1, 1.6, 1.6], [5, side * 0.15, -1.3, 2, 1.1, 1.2], [6.2, side * 0.15, -1.4, 1.5, 0.8, 1]], { hard: true }), 2, 0.34, { axis: 'z', from: 6.4, dip: 0.2 }),
    ell('toe', [0, 0.6, 0], [1.9, 1.8, 2]),
    ...[-1, 1].map((s) => path('hook', [[side * 0.15 + s * 1.1, -1, 5.4], [side * 0.15 + s * 1.9, -0.7, 7.2], [side * 0.15 + s * 1.7, -2.1, 8.6]], 0.85, 0.35, { hard: true })),
    horn('hook', [0, -1.6, -1.8], [0, -0.16, -1], 2.4, 0.7),
    slab('sole', [side * 0.12, -2.3, 1.8], [1.6, 0.3, 4], 0.25),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sole') return SHELL[0];
    if (q.tag === 'hook') return gold(q, 0.1);
    return q.shape.lame ? (q.shape.lame(q.x, q.y, q.z) > 0.76 ? gold(q, -0.1) : ruddy(q, -0.08)) : ruddy(q, -0.1);
  },
});

/** The pair it has no work for: from the shoulder to the elbow of one, and from there to its hook. */
export const MID = { at: [4.9, 3.4, 3.6], arm: 6.6, fore: 7.4 };
const midArm = () => ({
  K: FINE, box: [-2.4, 2.4, -MID.arm - 1.4, 2.2, -2.4, 2.4], blend: 0.6, core: SHELL[0],
  shapes: [ell('coxa', [0, 0.2, 0], [1.6, 1.7, 1.6]), loft('shell', 'y', [[-MID.arm, 0, 0, 0.9, 0.9, 0.9], [-4, 0, 0, 1.45, 1.4, 1.4], [-1, 0, 0, 1.1, 1.1, 1.1]]), ell('ring', [0, -MID.arm, 0], [1.15, 0.9, 1.15], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? gold(q) : q.tag === 'coxa' ? ruddy(q) : shell(q, 0.06)),
});
const midFore = () => ({
  K: FINE, box: [-2.4, 2.4, -MID.fore - 1.8, 1.4, -2.4, 2.8], blend: 0.4, core: RUDDY[0],
  shapes: [
    loft('shank', 'y', [[-5, 0, 0, 0.8, 0.8, 0.8], [-3, 0, 0, 1.15, 1.1, 1.1], [0, 0, 0, 0.9, 0.9, 0.9]]), path('toe', [[0, -5, 0], [0, -MID.fore, 0.3]], 0.75, 0.6),
    ...[-1, 1].map((s) => path('hook', [[s * 0.3, -MID.fore + 0.2, 0.3], [s * 0.9, -MID.fore - 0.8, 0.9], [s * 0.7, -MID.fore - 1.1, 1.8]], 0.5, 0.32, { hard: true })),
    horn('hook', [0, -4.6, -0.6], [0, -0.4, -1], 1.7, 0.45),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hook' ? gold(q, 0.1) : q.tag === 'toe' ? (floor(q.y * 0.9 + 40) % 2 ? RUDDY[1] : RUDDY[2]) : ruddy(q, 0.12)),
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

/** Broad across the eyes and narrow at the jaws, as a hornet's is. */
const FACE = loft('face', 'y', [[-1.4, 0, 0.6, 2.9, 2.6, 2.4], [0.6, 0, 0.4, 4.3, 3.6, 3.2], [3.6, 0, 0.1, 5.8, 4.4, 4], [6.6, 0, -0.1, 6.6, 4.5, 4.4], [9.2, 0, -0.4, 6, 3.7, 4], [11.2, 0, -0.7, 3.8, 2.2, 2.8]]);
/** Where a feeler is set in, and a jaw; the right ones. */
export const FEELER_AT = [1.5, 7, 4.3];
export const JAW_AT = [2.7, 0.2, 3.1];
/** From the seat of a feeler: to its elbow, on to where it bends, and to its end. */
export const FEELER = [5.4, 7.6, 8];
/** Half the width of the shield of its face, over the jaws: narrow below, and notched. */
const shieldAt = (y) => lerp(1.9, 3.3, clamp01((y + 0.6) / 5.6));
const shieldEdge = (x, y) => min(shieldAt(y) - abs(x), 5.7 - y, y + 0.7 - 0.9 * max(0, 1 - abs(x) / 1.2));
const head = () => ({
  K: FINE, box: [-9, 9, -3.4, 13.4, -6.4, 7], blend: 0.9, core: SHELL[0], skin: 1.2,
  shapes: [
    FACE,
    path('neck', [[0, -2.4, -0.6], [0, 2, -0.8]], 2.3, 2.6),
    // Its eyes come round the sides of its face like two beans.
    ...[-1, 1].map((s) => path('eye', [[s * 4.5, 9.7, 1.1], [s * 5.9, 7.6, 1.3], [s * 6, 5, 1.4], [s * 4.9, 2.7, 1.8]], 2, 1.45, { hard: true })),
    // The shield of its face, over the jaws.
    { tag: 'shield', hard: true, d: (x, y, z) => max(FACE.d(x, y, z) - 0.65, -shieldEdge(x, y) * 0.9, 1 - z) },
    ell('brow', [0, 8.6, 3.2], [1.5, 1.7, 1.1], { hard: true }),
    ...[-1, 1].map((s) => hoop('seat', [s * FEELER_AT[0], FEELER_AT[1], 4.2], 0.9, 0.5, 'z', { h: 1.2 })),
    ...[[0, 10.4, 2.1], [1.4, 11.3, 0.9], [-1.4, 11.3, 0.9]].map((c) => ell('bead', c, 0.72, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'eye') {
      if (d < -0.7) return EYE[0];
      const c = cellAt(atan2(abs(x) - 3.4, z + 1) * 4.4, y, 1.3);
      // A patch of it, up where the light is.
      const near = hypot(c.i * 1.3 - 2.6, c.j * 2.25 - 8);
      if (near < 1.5) return SHINE[near < 0.9 && c.wall > 0.17 ? 0 : 1];
      if (c.wall < 0.17) return EYE[0];
      return toneAt(EYE, 0.3 + 0.3 * q.ny + 0.3 * q.nz + 0.16 * vnoise(c.i, c.j, 4, 917));
    }
    if (q.tag === 'bead') return SHINE[1];
    if (q.tag === 'seat') return SHELL[1];
    if (q.tag === 'brow') return gold(q, 0.14);
    if (q.tag === 'shield') return abs(x) < 0.25 + 0.8 * clamp01((y - 1.6) / 2.4) - 0.5 * clamp01((y - 4) / 2) && y > 1.4 ? SHELL[1] : shieldEdge(x, y) < 0.36 ? GOLD[0] : gold(q, 0.12);
    if (z < -1.6 || q.tag === 'neck') return shell(q);
    // A black seam up the middle of its forehead, and round behind its eyes.
    if (z < -0.6 || (abs(x) < 0.45 && y > 9.4)) return SHELL[1];
    return gold(q, y < 0 ? -0.12 : 0.02);
  },
});
/** A jaw, for its left: it is hung at the cheek, and bites across. */
const mandible = () => ({
  K: FINE, box: [-6, 3.4, -6.4, 1.8, -2.2, 7], blend: 0.5, core: RUDDY[0],
  shapes: [
    path('jaw', [[0, 0.3, 0], [1.1, -1.4, 1.6], [0.6, -3.1, 2.8], [-2.4, -4.3, 3.4]], 1.4, 0.75, { hard: true }),
    ...[[-0.1, -2.3, 2.3], [-0.6, -3.4, 3]].map((p) => horn('tooth', p, [-1, -0.2, 0.1], 2.1, 0.85)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' || q.shape.along(q.x, q.y, q.z) > 0.66 ? RUDDY[q.ny + q.nz > 0.6 ? 3 : 2] : q.shape.along(q.x, q.y, q.z) > 0.58 ? RUDDY[0] : gold(q, 0.08)),
});
const feeler = (i) => () => {
  const long = FEELER[i];
  const [a, b] = [[0.8, 0.66], [0.66, 0.58], [0.58, 0.44]][i];
  return {
    K: FINE, box: [-1.4, 1.4, -0.9, long + 0.8, -1.4, 1.4], blend: 0.3, core: SHELL[0],
    shapes: [path('feeler', [[0, 0, 0], [0, long, 0]], a, b)],
    paint: (q) => (q.d > 0 ? 0 : i === 0 ? gold(q, 0.04) : i === 2 && q.y > long - 2.2 ? gold(q, 0.1) : floor(q.y * 0.6 + 40) % 2 ? SHELL[1] : SHELL[3]),
  };
};

/* ------------------------------------------------------------ its wings ------------------------------------------------------------ */

/** Where a wing is set in, on its left; the hind one lies under it. */
export const WING_AT = [2.8, 11, -6.6];
export const WING = [35, 23];
const WINGC = [0x7a3c10, 0xa8641e, 0xcc9040, 0xe6bc74];
/** From its root down, as it lies folded: the thick edge of it is outward, and goes foremost when it is spread. */
const wing = (i) => () => {
  const long = WING[i];
  const [wide, out] = [[7.8, 1.7], [6.4, 1]][i];
  const fore = (t) => 0.5 + out * sin(t ** 0.8 * Math.PI) ** 0.8;
  const aft = (t) => 0.4 + wide * sin(clamp01(t * 0.94) ** 1.25 * Math.PI) ** 0.8;
  return {
    K: 1.5, box: [-wide - 1.4, out + 2, -long - 0.6, 1.8, -1.2, 1.2], blend: 0.2, core: WINGC[0],
    shapes: [{
      tag: 'wing', hard: true,
      d(x, y, z) {
        const t = clamp01(-y / long);
        const edge = max(x - fore(t), -aft(t) - x, y - 1.2, -y - long);
        return max(abs(z) - (x > fore(t) - 1.2 || t < 0.06 ? 0.5 : 0.3), edge * 0.75);
      },
    }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const t = clamp01(-y / long);
      if (x > fore(t) - 0.9 || t < 0.05) return RUDDY[t < 0.3 ? 1 : 2];
      // The dark cell along its edge that every wasp has.
      if (!i && t > 0.6 && t < 0.72 && x > fore(t) - 2.2) return RUDDY[0];
      const u = (fore(t) - x) / (fore(t) + aft(t));
      const ribs = [0.26, 0.5, 0.74].some((r) => abs(u - r - 0.05 * sin(t * 9 + r * 7)) * (fore(t) + aft(t)) < 0.34);
      const cross = t > 0.24 && t < 0.86 && abs(((t * 6 + floor(u * 4) * 0.37) % 1) - 0.5) < 0.05;
      return ribs || cross ? 0x4e220c : toneAt(WINGC, 0.2 + 0.7 * t - 0.2 * u);
    },
  };
};

/* ------------------------------------------------------------ the spear ------------------------------------------------------------ */

/** Along it from its fist: the butt, the bag that is still on it, where the barbs begin, and the point. */
export const SPEAR = { butt: -25, bag: -17, head: 23, point: 48 };
const wide = (y) => { const t = (y - SPEAR.head) / (SPEAR.point - SPEAR.head); return t < 0 ? 0 : 2.7 * sin(Math.PI * min(1, 0.3 + t * 0.7)) ** 0.8 + 0.1; };
const spear = () => ({
  K: 2, box: [-3.6, 3.6, SPEAR.butt - 0.6, SPEAR.point + 0.6, -7, 7], blend: 0.5, core: RUDDY[0], skin: 1.1,
  shapes: [
    { tag: 'sting', hard: true, d: (x, y, z) => { const w = wide(y); return max(abs(z) - w, abs(x) - 0.35 - 0.8 * clamp01((w - abs(z)) / 2.2), SPEAR.head - y, y - SPEAR.point) * 0.9; } },
    ...[0, 1, 2].flatMap((i) => [-1, 1].map((s) => { const y = SPEAR.head + 3 + i * 6.6; return horn('barb', [0, y + 1.8, s * (wide(y) - 0.8)], [0, -1, s * 0.9], 5.6 - i * 1.1, 1.2 - i * 0.16, [0, -0.5, 0]); })),
    loft('haft', 'y', [[SPEAR.butt + 1, 0, 0, 0.9, 0.9, 0.9], [-12, 0, 0, 1.1, 1.1, 1.1], [0, 0, 0, 1.05, 1.05, 1.05], [16, 0, 0, 1.15, 1.15, 1.15], [22, 0, 0, 1.6, 1.8, 1.8], [25, 0, 0, 1.2, 2.2, 2.2]], { hard: true }),
    // What was in it, and is still.
    ell('bag', [0, SPEAR.bag, 0], [2.7, 4.6, 2.7], { hard: true }), hoop('net', [0, SPEAR.bag + 2, 0], 2.35, 0.4, 'y'), hoop('net', [0, SPEAR.bag - 2, 0], 2.35, 0.4, 'y'),
    horn('shoe', [0, SPEAR.butt + 3.4, 0], [0, -1, 0], 3.4, 1.3),
    // The splints that took the bend out of it, and what they are tied with.
    ...[0, 2.09, 4.19].map((a) => path('splint', [[1.45 * sin(a), -11, 1.45 * cos(a)], [1.45 * sin(a), 21, 1.45 * cos(a)]], 0.42, 0.42, { hard: true })),
    ...[-9.4, 11, 19.6].map((y) => hoop('tie', [0, y, 0], 1.6, 0.6, 'y', { h: 2 })),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.75 - 0.12 * sin(y * 5), abs(y) - 5.6) },
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'tie' || q.tag === 'grip') return silk(q, y * 0.7 + atan2(x, z) / 6.28);
    if (q.tag === 'splint') return gold(q, 0.04);
    if (q.tag === 'shoe' || q.tag === 'net') return shell(q, 0.1);
    if (q.tag === 'bag') return hypot(x, z) > 2.2 && abs(((atan2(x, z) * 1.6 + y * 0.2 + 40) % 1) - 0.5) < 0.2 ? VENOM[2] : 0x2c4a1c;
    if (q.tag === 'barb') return q.shape.along(q.x, q.y, q.z) > 0.6 ? GOLD[4] : ruddy(q);
    if (q.tag === 'haft') return ruddy(q, -0.14);
    const w = wide(y);
    // The channel the venom runs down, to a hand's breadth from the point.
    if (abs(z) < 0.36 && y < SPEAR.point - 6) return VENOM[y > SPEAR.point - 10 ? 0 : 1];
    if (abs(z) < 0.86 && y < SPEAR.point - 5) return RUDDY[0];
    return w - abs(z) < 0.7 || y > SPEAR.point - 5 ? GOLD[4] : ruddy(q, 0.1);
  },
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, hips, apron, tail1, tail2, tail3, head, spear };
const TWINS = { pauldron, tasset, midArm, midFore, mandible, scape: feeler(0), whip: feeler(1), tip: feeler(2), wing: wing(0), hind: wing(1) };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function hiveGuardForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(TWINS)) list.push([`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], HIVE_U, list));
}
