import { carveForm, clamp01, ell, hoop, joinForms, lathe, less, loft, path, slab, toneAt } from '../giantForm.js';
import { fist, lit, palm } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { keeled, lapped, plate, solid } from '../plateForm.js';
import { BRASS, ENAMEL, PIT, STEEL, brass, enamel, helix, steel, stuff, wheel } from './clockPaint.js';

/**
 * A Brass Sentinel of the Starfall Orrery, carved in pieces over the kit's man, and nobody in any of them. It is a tall clock that has been
 * stood on two legs: a dial on its breast with the hour on it, a pendulum under that where a man would have a waist, and at each hip a
 * weight on a chain. Its head is the dome of an observatory, with a slit in it and a spyglass that looks out of that; it has a cog at either
 * shoulder, and for a sword the minute hand of a tower clock. One unit is SENT_U metres; +z is the way it faces, the sword is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
const lerp = (a, b, k) => a + (b - a) * k;
export const SENT_U = 0.04;
export const SENT_BONES = { hip: 27.8, waist: 6, neck: [0, 15.6, 0.1], shoulder: [9.7, 11.2, 0], arm: 9.6, grip: 10.8, wrist: 9.4, leg: [4.3, 0, 0], thigh: 12.4, shin: 12.4, sole: 3 };
const K = 1.8;
const FINE = 2.3;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const IVORY = [0x6a5c40, 0xa89468, 0xd8c698, 0xf4e8c8, 0xfffaea];
const HIDE = [0x160c10, 0x2c1820, 0x46262e, 0x633842];
/** The glass it looks out of, from the middle of it to the rim. */
const GLASS = [0xffffff, 0xc4e4ff, 0x6cb0ff, 0x3a74f0].map((c) => c | GLOW);
const ivory = (q, more = 0) => toneAt(IVORY, lit(q, more, { base: 0.74, top: 0.16, front: 0.08, fold: 0.3, mottle: 0.04, size: 4 }));
const silver = (q, more = 0) => steel(q, 0.16 + more);
/** A plate of enamel with its rim turned over in brass, and a dark line inside that; dark where it has been cut across. */
const rimmed = (q, w = 0.6, more = 0) => {
  if (q.shape.deep?.(q.x, q.y, q.z) > 0.9) return PIT;
  const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9;
  return e < w ? brass(q, 0.12) : enamel(q, more - (e < w + 0.4 ? 0.22 : 0));
};
/** A plate of brass, bright along its rim, with a dark line inside that and a panel of enamel let into it where `inlay` is under 0. */
const bronze = (q, w = 0.6, inlay = 9) => {
  if (q.shape.deep?.(q.x, q.y, q.z) > 0.9) return PIT;
  const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9;
  if (e < w) return brass(q, 0.18);
  return e < w + 0.4 ? brass(q, -0.34) : inlay < 0 ? enamel(q, 0.04) : brass(q, inlay < 0.5 ? -0.3 : -0.08);
};
/** How far inside a star of `n` points (u, v) is, `r` from its middle to a point: over 0 inside. */
const starIn = (u, v, r, n = 8, waist = 0.4) => {
  const a = ((atan2(u, v) / (PI * 2)) * n + n + 0.5) % 1;
  // Every other point of eight is a short one.
  const k = abs(a - 0.5) * 2;
  const odd = n === 8 && floor((atan2(u, v) / (PI * 2)) * n + n + 0.5) % 2 ? 0.62 : 1;
  return r * lerp(waist * odd, odd, k ** 1.6) - hypot(u, v);
};
/** Whether one of `list` = [[u, v, r]...] shines at (u, v). */
const sky = (list, u, v) => list.some(([a, b, r]) => abs(u - a) + abs(v - b) < r);
/** A wheel that lies flat, `y` high; and one that faces the way it does. */
const flat = (w, y) => ({ ...w, d: (a, b, c) => w.d(b - y, a, c) });
const facing = (w, x, y, z) => ({ ...w, d: (a, b, c) => w.d(c - z, b - y, a - x) });

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const CUIRASS = loft('cuirass', 'y', [[-1, 0, 0.1, 4.4, 4.2, 4], [0.4, 0, 0.1, 5.2, 4.9, 4.5], [3.4, 0, 0.2, 6.5, 5.8, 5.1], [7.4, 0, 0.2, 8, 6.4, 5.8], [10.8, 0, 0, 7.9, 5.7, 5.6], [13, 0, -0.1, 6.2, 4.6, 4.9], [14.6, 0, 0, 5, 4.1, 4.4], [15.6, 0, 0, 4.7, 4, 4.2]]);
/** The middle of its dial, and where the hands turn; where its pendulum hangs from; and the works behind it. */
export const DIAL = [0, 8.9, 7.3];
const FACE = 4.5;
export const SWING = { at: [0, 6, 5.2], long: 8.2 };
export const TRAIN = [[0.9, 8.9, -5.2], [-2.3, 6.4, -5.8]];
/** Out of the front of it, over the pendulum, as a clock's case is cut; and out of the back, a round window. */
const ARCH = { d: (x, y, z) => max(abs(x) - 2.7, y - 3.6 + x * x * 0.16, 1.4 - z) };
const WINDOW = { d: (x, y, z) => max(hypot(x, y - 8) - 4.4, z + 2.6) };
const LEAVES = [[-5.2, 12.2, 0.8], [-6.4, 9.6, 0.6], [-6.2, 5.4, 0.8], [5.6, 11.4, 0.6], [6.4, 7.4, 0.8], [4.9, 4.2, 0.6]];
const chest = () => ({
  K, box: [-9, 9, -6.4, 19, -7.6, 9], blend: 0.4, core: PIT, skin: 1.5,
  shapes: [
    { ...solid('cuirass', less(CUIRASS, ARCH, WINDOW), 0, (x, y) => max(0.4 - y, y - 15)), face: CUIRASS },
    { ...solid('band', less(CUIRASS, ARCH), 0.6, (x, y) => max(0.2 - y, y - 1.7)), face: CUIRASS },
    { tag: 'band', hard: true, d: (x, y, z) => max(CUIRASS.d(x, y, z) - 0.6, abs(ARCH.d(x, y, 9) - 0.55) - 0.55, 0.2 - y, 2 - z) },
    // A brass rib down either side of it.
    { tag: 'band', hard: true, d: (x, y, z) => max(CUIRASS.d(x, y, z) - 0.5, abs(abs(atan2(x, z + 0.4)) - 1.62) * 5 - 0.8, 1 - y, y - 13) },
    hoop('bright', [0, 8, -5.3], 4.7, 0.75, 'z', { h: 1.2 }),
    { tag: 'dial', hard: true, d: (x, y, z) => max(hypot(x - DIAL[0], y - DIAL[1]) - FACE - 0.3, z - DIAL[2], 4.2 - z) },
    hoop('bright', [0, DIAL[1], DIAL[2]], FACE + 0.5, 0.72, 'z', { h: 1.3 }),
    // What it goes round on, and what turns on that.
    path('steel', [[0, -6, -0.4], [0, 2.4, -0.4]], 1.5, 1.5, { hard: true }),
    flat({ ...wheel('brass', 4.5, 0.6, 14, 0, { deep: 1.1 }) }, -0.7), flat({ ...wheel('copper', 3, 0.5, 9, 0, { deep: 0.9 }) }, -2.6),
    helix('screw', [0, -5.8, -0.4], [0, -3.4, -0.4], 2.1, 0.5, 2),
    // The collar its head is seated in; and in there a wheel on a pin, and nothing else.
    lathe('brass', [0, 16, 0], [[0, 6], [0.8, 5.8], [2.4, 5.2]]), flat(wheel('bright', 6.5, 0.45, 20, 0, { deep: 0.9 }), 15.5),
    path('steel', [[0, 14, 0], [0, 18.4, 0]], 0.8, 0.7, { hard: true }), flat(wheel('copper', 2.4, 0.4, 8, 0, { deep: 0.8 }), 17.4),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'dial') {
      if (z < DIAL[2] - 0.7) return PIT;
      const [u, v] = [x - DIAL[0], y - DIAL[1]];
      const r = hypot(u, v);
      const h = (atan2(u, v) / (PI * 2)) * 12;
      const off = abs(h - Math.round(h)) * ((PI * 2) / 12) * r;
      if (r > 2.7 && r < 4 && off < (Math.round(h + 12) % 3 ? 0.26 : 0.5)) return ENAMEL[1];
      return starIn(u, v, 1.9) > 0 ? BRASS[4] : ivory(q);
    }
    if (q.tag === 'brass' && y > 15.7 && hypot(x, z) < 4.6) return PIT;
    if (q.tag === 'cuirass') {
      if (q.shape.face.d(x, y, z) < -0.8) return PIT;
      if (y > 13.4) return brass(q, y > 14 ? 0.12 : -0.08);
      if (sky(LEAVES, z > 0 ? x : -x, y)) return BRASS[5];
      return enamel(q, z > 0 && abs(x) < 0.4 && y > 13 ? 0.2 : 0);
    }
    if (q.tag === 'band') return q.shape.face?.d(x, y, z) < -1 ? PIT : brass(q, 0.06);
    return stuff(q);
  },
});
/** Its pendulum, and the hands of its dial: the way each points at the hour is up. */
const pendulum = () => ({
  K: FINE, box: [-3.2, 3.2, -SWING.long - 3.4, 0.8, -1.4, 1.4], blend: 0.2, core: BRASS[0],
  shapes: [
    path('steel', [[0, 0, 0], [0, -SWING.long, 0]], 0.42, 0.42, { hard: true }),
    { tag: 'bob', hard: true, d: (x, y, z) => { const r = hypot(x, y + SWING.long); return max(r - 2.6, abs(z) - 0.9 + r * 0.16); } },
    ell('bright', [0, -SWING.long - 2.9, 0], [0.6, 0.7, 0.6], { hard: true }),
  ],
  paint: (q) => { if (q.d > 0) return 0; if (q.tag !== 'bob') return stuff(q); const r = hypot(q.x, q.y + SWING.long); return r > 2 ? brass(q, 0.16) : starIn(q.x, q.y + SWING.long, 2, 4, 0.36) > 0 ? BRASS[5] : enamel(q); },
});
const handOf = (long, wide, moon) => () => ({
  K: 3, box: [-1.5, 1.5, -1.6, long + 0.4, -0.5, 0.6], blend: 0.1, core: ENAMEL[0],
  shapes: [
    { tag: 'hand', hard: true, d: (x, y, z) => max(abs(z) - 0.3, min(max(abs(x) - wide * lerp(1, 0.4, clamp01(y / long)), -1.4 - y, y - long), hypot(x, y) - 0.75, moon ? hypot(x, y - long * 0.68) - 0.85 : 9)) },
  ],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.y) < 0.5 ? BRASS[4] : ENAMEL[0]),
});
/** A wheel of the works in its back. */
const works = (tag, R, n, arms) => () => ({
  K: FINE, box: [-R - 0.4, R + 0.4, -R - 0.4, R + 0.4, -1, 1], blend: 0.2, core: BRASS[0],
  shapes: [facing(wheel(tag, R, 0.45, n, arms, { deep: 0.9, arm: 0.55 }), 0, 0, 0), ell('jewel', [0, 0, -0.3], [0.6, 0.6, 0.7], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : stuff(q)),
});

/** Where a chain comes out of it, on its left; and the front of its belt. */
export const DRUM = [8.6, 0.4, -0.2];
const HUB = loft('hub', 'y', [[-4.8, 0, 0, 4.4, 3.4, 3.6], [-2.4, 0, 0, 5.8, 4.4, 4.6], [0.4, 0, 0, 6.3, 5, 5.1], [2.2, 0, 0, 5.8, 4.7, 4.8], [3.2, 0, 0, 4.4, 3.7, 3.8]]);
const hips = () => ({
  K, box: [-10.4, 10.4, -5.6, 5, -6.6, 7], blend: 0.6, core: PIT, skin: 1.4,
  shapes: [
    lapped({ ...HUB, tag: 'lame' }, 2.2, 0.4, { from: -4.8 }),
    solid('belt', HUB, 0.7, (x, y) => max(-0.5 - y, y - 1.9)),
    flat(wheel('steel', 5.6, 0.5, 18, 0, { deep: 1 }), 3.6),
    ell('knuckle', [4.3, -1.6, 0], [3, 2.9, 3.1], { hard: true }), ell('knuckle', [-4.3, -1.6, 0], [3, 2.9, 3.1], { hard: true }),
    ...[-1, 1].flatMap((s) => [
      { tag: 'drum', hard: true, d: (x, y, z) => max(hypot(y - DRUM[1], z - DRUM[2]) - 1.9 + 0.5 * (abs(x * s - DRUM[0]) < 0.6 ? 1 : 0), abs(x * s - DRUM[0] + 0.6) - 1.9) },
      ell('jewel', [s * (DRUM[0] + 1.3), DRUM[1], DRUM[2]], [0.5, 0.7, 0.7], { hard: true }),
    ]),
    { tag: 'star', hard: true, d: (x, y, z) => max(-starIn(x, y - 0.7, 2.7) * 0.8, abs(z - 5.8) - 0.7) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'belt') return q.shape.deep(q.x, q.y, q.z) > 0.9 ? PIT : q.shape.edge(q.x, q.y, q.z) < 0.5 ? brass(q, 0.1) : enamel(q);
    if (q.tag === 'star') return silver(q, 0.1);
    if (q.tag === 'lame') return brass(q, q.shape.lame(q.x, q.y, q.z) < 0.2 ? 0.14 : -0.12);
    if (q.tag === 'knuckle') return brass(q, abs(q.y + 1.6) < 0.4 ? 0.1 : -0.14);
    return q.tag === 'drum' ? brass(q, 0.04) : stuff(q);
  },
});

/** Half the width of a leaf of its skirts, `t` down it: broadest a third of the way, and drawn out to a point. */
const leafW = (t) => (t < 0.36 ? lerp(0.78, 1, t / 0.36) : t < 0.7 ? lerp(1, 0.74, (t - 0.36) / 0.34) : 0.74 * max(0, 1 - ((t - 0.7) / 0.3) ** 1.25));
const leaf = (on, at, cx, top, long, wide, sx = 1) => plate('leaf', on, at, 0.44, (x, y, z) => { const t = clamp01((top - y) / long); return max((abs(x * sx - cx) - wide * leafW(t)) * 0.86, y - top, top - long - y); });
const leafC = (q, cx, stars) => rimmed(q, 0.62, 0) && (q.shape.edge(q.x, q.y, q.z) < 0.62 ? brass(q, 0.12) : abs(q.x - cx) < 0.34 ? brass(q, -0.02) : sky(stars, q.x - cx, q.y) ? BRASS[5] : enamel(q, 0.02));
/** Before each thigh, hung with the leg: for its left. */
const tasset = () => {
  const on = loft('leaf', 'y', [[-17, 0, 1.6, 4.4, 4.6, 4], [-8, 0, 0.6, 4.3, 4.5, 4], [0, 0, 0, 3.9, 4.6, 4], [2, 0, -0.4, 3.6, 4.4, 4]]);
  return { K, box: [-5.4, 5.4, -15.4, 1.8, 0, 7.4], blend: 0.2, core: PIT, shapes: [{ ...leaf(on, 0.4, 0.3, 1, 15.6, 3.7), d: (x, y, z) => max(leaf(on, 0.4, 0.3, 1, 15.6, 3.7).d(x, y, z), 0.4 - z) }], paint: (q) => (q.d > 0 ? 0 : leafC(q, 0.3, [[1.6, -3.4, 0.7], [-1.4, -6.4, 0.6], [1.3, -9, 0.6]])) };
};
/** Behind it, two together. */
const rear = () => {
  const on = loft('leaf', 'y', [[-19, 0, -1.8, 6.6, 4.6, 4.9], [-8, 0, -0.6, 6.8, 4.6, 4.8], [0, 0, 0, 6.2, 4.6, 4.8], [2, 0, 0, 5.8, 4.4, 4.6]]);
  const one = (s) => { const l = leaf(on, 0.5, 3.4, 1, 17, 3.3, s); return { ...l, s, d: (x, y, z) => max(l.d(x, y, z), z + 0.6) }; };
  return { K, box: [-7.6, 7.6, -17, 1.8, -8.6, 0.6], blend: 0.2, core: PIT, shapes: [one(-1), one(1)], paint: (q) => (q.d > 0 ? 0 : leafC({ ...q, x: q.x * q.shape.s, shape: { edge: (x, y, z) => q.shape.edge(x * q.shape.s, y, z) } }, 3.4, [[1.3, -4, 0.7], [-1.3, -7.6, 0.6]])) };
};
export const APRON_AT = [0, -0.4, 5.6];
const apron = () => ({
  K, box: [-3.4, 3.4, -13, 1, -1.4, 1.8], blend: 0.2, core: PIT,
  shapes: [
    { tag: 'leaf', hard: true, d: (x, y, z) => { const t = clamp01((0.4 - y) / 12.6); return max((abs(x) - 2.5 * leafW(t)) * 0.86, y - 0.4, -12.2 - y, abs(z - 0.5 * (1 - (x / 2.6) ** 2) - t * t) - 0.44); }, edge: (x, y) => 2.5 * leafW(clamp01((0.4 - y) / 12.6)) - abs(x) },
    { tag: 'star', hard: true, d: (x, y, z) => max(-starIn(x, y + 4.6, 1.9, 4, 0.36) * 0.8, abs(z - 1) - 0.6) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'star' ? silver(q, 0.1) : leafC(q, 0, [])),
});

/** What drives it: a weight of brass at the end of a chain; and one link of that, `LINK` from the last. */
export const LINK = 1.5;
export const WEIGHT = { long: 7.4, thick: 1.8 };
const weight = () => ({
  K: FINE, box: [-2.3, 2.3, -WEIGHT.long - 0.6, 1, -2.3, 2.3], blend: 0.2, core: BRASS[0],
  shapes: [hoop('bright', [0, 0.1, 0], 0.55, 0.32, 'z'), lathe('brass', [0, -0.5, 0], [[0, 0.5], [0.7, 1.4], [1.1, 1.75], [4.9, 1.75], [5.2, 1.3], [6.2, 0.6], [6.6, 0.75], [6.9, 0.3]])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'brass' && q.y < -1.7 && q.y > -5.2 ? (abs(q.y + 3.4) < 0.5 ? enamel(q, 0.1) : brass(q, 0.04)) : brass(q, 0.16)),
});
const link = () => ({
  K: FINE, box: [-0.9, 0.9, -1.6, 0.5, -0.9, 0.9], blend: 0.1, core: BRASS[0],
  shapes: [ell('bright', [0, 0, 0], [0.62, 0.62, 0.34], { hard: true }), ell('bright', [0, -LINK / 2, 0], [0.34, 0.62, 0.62], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : brass(q, 0.08)),
});

/* ------------------------------------------------------------ its arms and legs ------------------------------------------------------------ */

/** Over a shoulder, for its left: two shells of enamel; and the cog that stands outside them. */
export const COG_AT = [4.7, 0.7, 0];
const cap = () => {
  const shell = (n) => ell('cap', [0.8 + 0.2 * n, 0.2 - 2 * n, 0], [4.7 - 0.2 * n, 4.6, 5.1 - 0.3 * n]);
  return {
    K, box: [-4.6, 6.4, -7, 5.8, -6, 6], blend: 0.3, core: PIT, skin: 1.2,
    shapes: [solid('cap', shell(0), 0.5, (x, y, z) => max(-1.4 - y + abs(z) * 0.14, (-3.6 - x) * 0.9)), solid('cap', shell(1), 0.3, (x, y, z) => max(-4.6 - y + abs(z) * 0.24, y, (-0.8 - x) * 0.9)), path('steel', [[3, COG_AT[1], 0], [6, COG_AT[1], 0]], 1, 1, { hard: true })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'steel' ? steel(q) : q.y > -1.2 - abs(q.z) * 0.1 ? rimmed(q, 0.7) : bronze(q, 0.7)),
  };
};
const cog = () => ({
  K, box: [-1.6, 2.4, -6.6, 6.6, -6.6, 6.6], blend: 0.3, core: BRASS[0],
  shapes: [
    { ...wheel('brass', 6.2, 0.62, 15, 6, { deep: 1.3, rim: 0.7, hub: 0.38, arm: 0.72 }) },
    ell('boss', [0.5, 0, 0], [1.2, 2.2, 2.2], { hard: true }),
  ],
  paint: (q) => { if (q.d > 0) return 0; const r = hypot(q.y, q.z); return q.tag === 'boss' ? (r > 1.6 ? brass(q, 0.16) : starIn(q.z, q.y, 1.7, 4, 0.36) > 0 ? STEEL[5] : enamel(q)) : brass(q, r > 5 ? 0.12 : r > 4.2 ? -0.02 : -0.14); },
});
/** A rod of steel with a piston either side of it: what all its limbs are. */
const rods = (y, r = 1.35, out = 1.7) => [
  path('steel', [[0, 0, 0], [0, y, 0]], r, r, { hard: true }),
  ...[-1, 1].flatMap((s) => [path('bright', [[s * out, -1.2, -0.6], [s * out, y * 0.52, -0.6]], 0.72, 0.72, { hard: true }), path('steel', [[s * out, y * 0.5, -0.6], [s * out, y, -0.6]], 0.42, 0.42, { hard: true })]),
];
const arm = (side) => () => {
  const on = loft('sleeve', 'y', [[-8, 0, 0, 3.3, 3.3, 3.3], [-5, 0, 0, 3, 3, 3], [-1, 0, 0, 3.1, 3.1, 3.1]]);
  return {
    K, box: [-4.2, 4.2, -11.6, 3.4, -4.2, 4.2], blend: 0.3, core: PIT,
    shapes: [...rods(-9.6), ell('joint', [0, 0, 0], [2.7, 2.7, 2.7], { hard: true }), plate('sleeve', on, 0, 0.42, (x, y) => max(-7.6 - y, y + 1.6, -0.9 - x * side))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'sleeve' ? bronze(q, 0.6, max(abs(q.y + 4.6) - 1.5, abs(q.z) - 1.3)) : q.tag === 'joint' ? brass(q, -0.06) : stuff(q)),
  };
};
/** From the elbow to a cuff that stands open, with the rod that its hand is on coming out of that. */
const fore = (side) => () => {
  const on = loft('gauntlet', 'y', [[-9.6, 0, 0, 3, 3, 3], [-8, 0, 0, 2.5, 2.5, 2.5], [-4.6, 0, 0, 2.7, 2.7, 2.7], [-1.8, 0, 0, 2.1, 2.1, 2.1], [0, 0, 0, 1.7, 1.7, 1.7]]);
  return {
    K, box: [-5, 5, -10.4, 3.6, -4, 4], blend: 0.3, core: PIT,
    shapes: [
      ell('joint', [0, 0, 0], [2.2, 2.2, 2.2], { hard: true }), { ...wheel('bright', 3.1, 0.5, 10, 0, { deep: 1 }), d: (x, y, z) => wheel('bright', 3.1, 0.5, 10, 0, { deep: 1 }).d(x - side * 2.5, y, z) }, ell('screw', [side * 3.1, 0, 0], [0.5, 1, 1], { hard: true }),
      solid('gauntlet', on, 0, (x, y) => max(-9.4 - y, y + 1.5)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'joint') return brass(q, -0.1);
      if (q.tag !== 'gauntlet') return stuff(q);
      if (q.y < -8.9 && q.shape.deep(q.x, q.y, q.z) > 0.8) return PIT;
      return q.y < -8.4 || q.y > -2.5 || abs(q.y + 6.6) < 0.32 ? brass(q, 0.14) : q.y > -6.4 && abs(q.z) < 1.5 ? enamel(q, 0.04) : brass(q, abs(q.y + 6.6) < 0.7 ? -0.3 : -0.1);
    },
  };
};
const hand = (side) => () => ({
  K: FINE, box: [-3.4, 3.4, -5.4, 7.2, -3.6, 3.6], blend: 0.4, core: BRASS[0],
  shapes: [...(side > 0 ? fist(side, 1.36) : palm(side, 1.36)), path('steel', [[0, 1.6, 0], [0, 6.8, 0]], 0.95, 0.95, { hard: true }), hoop('ring', [0, 2.5, 0], 1.3, 0.5, 'y', { h: 1.2 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'steel' ? steel(q) : q.tag === 'finger' ? brass(q, floor((q.y + q.x * 0.5) * 1.1 + 40) % 2 ? 0.1 : -0.16) : brass(q, q.tag === 'ring' ? 0.14 : -0.06)),
});
const thigh = (side) => () => {
  const on = keeled(loft('cuisse', 'y', [[-11, side * 0.1, 0.1, 3, 3.2, 2.8], [-7, side * 0.2, 0.1, 3.7, 3.9, 3.3], [-3, side * 0.1, 0, 3.6, 3.6, 3.2], [-1, 0, 0, 3.2, 3.2, 3]]), 0.45, 1.4);
  return {
    K, box: [-4.8, 4.8, -14, 3.2, -4.4, 5.2], blend: 0.3, core: PIT,
    shapes: [...rods(-12.4, 1.6, 2), ell('joint', [0, -0.4, 0], [2.8, 2.7, 2.8], { hard: true }), solid('cuisse', on, 0, (x, y, z) => max(-10.9 - y + abs(x) * 0.2, y + 2.6 + abs(x) * 0.12, -0.7 - z))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuisse' ? bronze(q, 0.62, max(abs(q.y + 6.8) * 0.5 + abs(q.x - side * 0.3) - 1.8, -q.z)) : q.tag === 'joint' ? brass(q, -0.12) : stuff(q)),
  };
};
const shin = (side) => () => {
  const on = loft('greave', 'y', [[-12, 0, 0.1, 3.3, 3.3, 3.2], [-9, 0, 0.1, 2.5, 2.6, 2.6], [-5, 0, -0.1, 3, 3.1, 3.4], [-2, 0, 0, 2.6, 2.8, 2.7]]);
  const w = wheel('bright', 3.3, 0.5, 11, 0, { deep: 1 });
  return {
    K, box: [-5, 5, -12.2, 4, -4.4, 5.4], blend: 0.3, core: PIT,
    shapes: [
      ell('joint', [0, 0, 0], [2.4, 2.5, 2.4], { hard: true }), { ...w, d: (x, y, z) => w.d(x - side * 2.8, y, z) }, ell('screw', [side * 3.4, 0, 0], [0.5, 1.1, 1.1], { hard: true }),
      solid('greave', keeled(on, 0.4, 1.2), 0, (x, y, z) => max(-11.6 - y, y + 2 + (z > 0 ? 0 : 0.8))),
      { tag: 'cop', hard: true, d: (x, y, z) => max(keeled(ell('cop', [0, 0.3, 1.1], [2.9, 3.6, 2.8]), 0.5, 1.4).d(x, y, z), 0.6 - z), edge: (x, y) => 2.7 - hypot(x, (y - 0.3) * 0.8) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'joint') return brass(q, -0.12);
      if (q.tag === 'cop') return q.shape.edge(q.x, q.y) < 0.6 ? brass(q, 0.14) : starIn(q.x, q.y - 0.3, 1.9, 4, 0.36) > 0 ? STEEL[5] : enamel(q);
      if (q.tag !== 'greave') return stuff(q);
      if (q.y < -10.8 || q.shape.edge(q.x, q.y, q.z) < 0.6 || abs(q.x) < 0.4 || abs(abs(atan2(q.x, q.z)) - 1.5) < 0.16) return brass(q, 0.14);
      return q.z < 0 ? brass(q, floor(q.y * 0.6 + 40) % 2 ? -0.02 : -0.2) : abs(q.x) > 1 && abs(q.y + 7) < 2.6 - abs(q.x) * 0.4 ? enamel(q) : brass(q, -0.1);
    },
  };
};
/** Long in the toe, and that turned up a little, as the elves wear them. */
const foot = (side) => () => ({
  K, box: [-3.4, 3.4, -3, 2.8, -4, 9.6], blend: 0.5, core: PIT,
  shapes: [
    ell('joint', [0, 0.2, 0], [2.3, 2, 2.3], { hard: true }),
    lapped(loft('shoe', 'z', [[-3, 0, -1, 1.7, 1.9, 1.5], [-1, 0, -0.7, 2.5, 2.3, 1.8], [1.6, side * 0.1, -0.9, 2.7, 1.9, 1.6], [4.6, side * 0.15, -1.3, 2.4, 1.3, 1.2], [7, side * 0.1, -1.4, 1.3, 0.9, 1], [9, 0, -0.9, 0.35, 0.4, 0.5]], { hard: true }), 2.1, 0.34, { axis: 'z', from: 9, dip: 0.24 }),
    slab('sole', [side * 0.1, -2.5, 1], [2, 0.3, 4], 0.25),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? BRASS[0] : q.tag === 'joint' ? brass(q, -0.14) : q.shape.lame(q.x, q.y, q.z) > 0.76 ? brass(q, 0.14) : brass(q, -0.1)),
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

/** The dome: how far outside it (x, y, z) is. */
const DOME = { r: 6.3, wall: 4.4, high: 7.6 };
const dome = (x, y, z) => (y < DOME.wall ? hypot(x, z) - DOME.r : (() => { const k = sqrt((x * x + z * z) / DOME.r ** 2 + ((y - DOME.wall) / DOME.high) ** 2); return (k - 1) * DOME.r; })());
/** Half as wide as the slit in it, that goes up over its crown; and where its spyglass lies in that. */
const SLIT = 1.9;
export const EYE = [0, 4.9, 4.4];
/** A leaf of its crest, or of the wing over an ear, in the plane across x: from (y, z) along `a` (0 ahead, a quarter turn up). */
const blade = (tag, x0, y0, z0, a, long, wide, bend = 0, thick = 0.5) => {
  const [c, s] = [cos(a), sin(a)];
  const at = (y, z) => { const [dy, dz] = [y - y0, z - z0]; const t = (dz * c + dy * s) / long; return [t, dy * c - dz * s - bend * t * t]; };
  const w = (t) => wide * (t < 0.42 ? lerp(0.5, 1, t / 0.42) : t < 0.78 ? lerp(1, 0.62, (t - 0.42) / 0.36) : 0.62 * max(0, 1 - (t - 0.78) / 0.22));
  return { tag, hard: true, d: (x, y, z) => { const [t, v] = at(y, z); return max(abs(x - x0) - thick, (abs(v) - w(clamp01(t))) * 0.86, -t * long, (t - 1) * long); }, leaf: (y, z) => { const [t, v] = at(y, z); return [w(clamp01(t)) - abs(v), v, t]; } };
};
const CREST = [[6.8, -6, 2.66, 9.5, 3], [9.4, -4.6, 2.3, 12, 3.1], [11.2, -2.6, 1.96, 13.6, 3.2], [11.6, -0.2, 1.62, 12.6, 3]];
const SKY = [[-3.6, 8.4, 0.6], [-4.8, 6, 0.8], [3.8, 9, 0.8], [5, 6.4, 0.6]];
const head = () => ({
  K: FINE, box: [-8.8, 8.8, -1, 26, -15.4, 7.6], blend: 0.2, core: PIT, skin: 1.3,
  shapes: [
    { tag: 'dome', hard: true, d: (x, y, z) => max(dome(x, y, z) + (abs(x) < SLIT && z > -1.4 && y > 1.8 ? 1.3 : 0), 0.4 - y) },
    // The rails its shutters ran on.
    { tag: 'bright', hard: true, d: (x, y, z) => max(abs(dome(x, y, z)) - 0.55, abs(abs(x) - SLIT - 0.4) - 0.5, -1.8 - z, 1.6 - y) },
    { tag: 'band', hard: true, d: (x, y, z) => max(dome(x, y, z) - 0.55, min(abs(y - DOME.wall - 0.1) - 0.45, y - 1.3), 0.1 - y, -SLIT - 0.8 + (z > 0 && y > 2 ? SLIT * 2 + 1.6 - abs(x) : 0)) },
    flat(wheel('brass', 7.3, 0.5, 22, 0, { deep: 0.9 }), 0.1),
    ...CREST.map(([y, z, a, l, w]) => blade('leaf', 0, y, z, a, l, w, -1.2)),
    ...[-1, 1].flatMap((s) => [
      { ...wheel('bright', 2.7, 0.5, 9, 0, { deep: 0.9 }), d: (x, y, z) => wheel('bright', 2.7, 0.5, 9, 0, { deep: 0.9 }).d(x - s * 6.9, y - 4.4, z + 0.6) }, ell('screw', [s * 7.5, 4.4, -0.6], [0.4, 0.9, 0.9], { hard: true }),
      blade('wing', s * 7, 5, -1.4, 2.5, 8.4, 1.7, -0.8, 0.45), blade('wing', s * 7, 6, -0.6, 2.12, 10.4, 1.9, -1.2, 0.45),
    ]),
    { tag: 'star', hard: true, d: (x, y, z) => max(-starIn(x, y - 10.6, 2, 4, 0.36) * 0.8, abs(z - 3.6) - 1) },
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'leaf') { const [e, v] = q.shape.leaf(y, z); return e < 0.7 ? silver(q, 0.06) : abs(v) < 0.34 ? STEEL[3] : enamel(q, 0.08); }
    if (q.tag === 'wing') { const [e, v] = q.shape.leaf(y, z); return abs(v) < 0.3 ? STEEL[2] : silver(q, e < 0.5 ? 0.12 : 0); }
    if (q.tag === 'star') return silver(q, 0.12);
    if (q.tag === 'band') return brass(q, 0.08);
    if (q.tag !== 'dome') return stuff(q);
    if (abs(x) < SLIT && z > -1.4 && y > 1.8) return PIT;
    // Ribs of brass up to its crown, and midnight between them.
    const a = (atan2(x, z) / (PI * 2)) * 8 + 8.5;
    const w = hypot(x, z) * abs(a - floor(a) - 0.5) * ((PI * 2) / 8);
    return w < 0.45 || hypot(x, z) < 1.4 ? brass(q, 0.06) : sky(SKY, z > 0 ? x : -x, y) ? BRASS[5] : enamel(q, 0.04);
  },
});
/** What it looks through: it runs out and in along the way it looks. The middle of the glass is `GLASS_AT` along it. */
export const GLASS_AT = 4;
const tube = () => ({
  K: FINE, box: [-4.2, 4.2, -4.2, 4.2, -4.6, 5.2], blend: 0.2, core: PIT, skin: 1.2,
  shapes: [
    less(lathe('tube', [0, 0, -4], [[0, 2.6], [4, 2.6], [4.2, 3.1], [6.8, 3.1], [7, 3.7], [8.4, 3.7]], 'z'), { d: (x, y, z) => max(hypot(x, y) - 2.9, 3.1 - z) }),
    hoop('bright', [0, 0, 0.3], 3, 0.42, 'z'), hoop('bright', [0, 0, 4.2], 3.5, 0.5, 'z'),
    { tag: 'glass', hard: true, d: (x, y, z) => max(hypot(x, y) - 3, z - 3.4 - 0.9 * (1 - (x * x + y * y) / 9), 2.6 - z) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'glass') { const r = hypot(q.x + 0.5, q.y - 0.6); return GLASS[r < 0.8 ? 0 : r < 1.7 ? 1 : r < 2.6 ? 2 : 3]; }
    return q.tag === 'tube' ? brass(q, floor(q.z * 0.8 + 40) % 2 ? 0.02 : -0.1) : stuff(q);
  },
});
/** The lid over that; there is one under it as well, turned over. It is hung in the middle of the glass, and shuts down before it. */
const lid = () => ({
  K: FINE, box: [-4.6, 4.6, -0.6, 4.6, -0.8, 4.6], blend: 0.2, core: PIT,
  shapes: [{ tag: 'lid', hard: true, d: (x, y, z) => max(abs(hypot(x, y, z) - 4) - 0.4, -0.1 - y, -0.2 - z), edge: (x, y) => y }, { tag: 'screw', hard: true, d: (x, y, z) => max(hypot(y - 0.4, z) - 0.8, abs(abs(x) - 4.1) - 0.4) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lid' ? (q.y < 0.7 ? brass(q, 0.14) : enamel(q, 0.04)) : stuff(q)),
});

/* ------------------------------------------------------------ the sword ------------------------------------------------------------ */

/** Along it from its fist: the counterpoise, the wheel that is its guard, the moon that is cut through it, and the point. */
export const HAND = { tail: -13, guard: 5.6, moon: 34, point: 47 };
const RING = 5;
/** Half its breadth, `y` along it. */
const broad = (y) => {
  if (y < HAND.moon) return lerp(2.7, 1.5, clamp01((y - HAND.guard) / (HAND.moon - RING - HAND.guard)) ** 0.8);
  const t = (y - HAND.moon) / (HAND.point - HAND.moon);
  return 2.9 * max(0, t < 0.42 ? 1 : 1 - ((t - 0.42) / 0.58) ** 0.85);
};
const sword = () => {
  const ring = (y, z) => RING - hypot(z, y - HAND.moon);
  const hole = (y, z) => hypot(z, y - HAND.moon - 0.9) - 2.7;
  const inside = (y, z) => min(max(broad(y) - abs(z), ring(y, z)), hole(y, z), HAND.point - y, y - HAND.guard);
  return {
    K: 2, box: [-5.4, 5.4, HAND.tail - 3.8, HAND.point + 0.6, -5.6, 5.6], blend: 0.2, core: STEEL[0], skin: 1.1,
    shapes: [
      // Thick down the middle of it, and drawn out to nothing at either edge.
      { tag: 'blade', hard: true, d: (x, y, z) => { const e = inside(y, z); return max(-e, abs(x) - 0.3 - 0.75 * clamp01(e / 1.5)) * 0.9; }, edge: inside },
      flat(wheel('brass', 5, 0.8, 12, 0, { deep: 1.2 }), HAND.guard), lathe('bright', [0, HAND.guard + 3.4, 0], [[0, 1.2], [1.4, 1.8], [2.6, 2.4]]),
      { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.35 - 0.12 * sin(y * 4.6), abs(y) - 5.4) },
      path('steel', [[0, -5, 0], [0, HAND.tail + 2, 0]], 0.9, 0.9, { hard: true }), hoop('bright', [0, -5.6, 0], 1.3, 0.6, 'y', { h: 1.2 }),
      // A crescent to weigh against the rest of it.
      { tag: 'moon', hard: true, d: (x, y, z) => max(hypot(z, y - HAND.tail) - 3.4, 2.7 - hypot(z, y - HAND.tail + 1.5), abs(x) - 0.8) },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'grip') return toneAt(HIDE, lit(q, abs((((y + atan2(x, z) * 0.36) * 0.6 + 40) % 1) - 0.5) < 0.14 ? -0.3 : 0.04));
      if (q.tag === 'moon') return brass(q, 0.1);
      if (q.tag !== 'blade') return stuff(q);
      const e = q.shape.edge(y, z);
      if (e < 0.75) return STEEL[5];
      // Blued, as the hands of a good clock are, with a line of brass let into it.
      return y < HAND.moon - RING - 1 && abs(z) < 0.36 ? BRASS[4] : ring(y, z) > 0 && hole(y, z) < 1.1 ? BRASS[4] : toneAt(ENAMEL, lit(q, 0.2, { base: 0.5, top: 0.2, front: 0.2, mottle: 0.05, size: 5 }));
    },
  };
};

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, hips, rear, apron, pendulum, hour: handOf(2.7, 0.42, true), minute: handOf(3.9, 0.36, false), train: works('brass', 3.5, 14, 5), pinion: works('steel', 2.1, 9, 0), weight, link, head, tube, lid, sword };
const TWINS = { tasset, cap, cog };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function sentinelForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(TWINS)) list.push([`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], SENT_U, list));
}
