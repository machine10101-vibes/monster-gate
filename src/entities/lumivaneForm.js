import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, links, loft, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Lumivane, the Gloammoth, carved in pieces. A moth the colour of the moon on slate, wide enough to fill a chapel: a moon with a bite out of
 * it on each of her four wings, and two long tails to the hinder pair; feelers like ferns; and down her back, a ring at a time, the moon
 * from full to new. What she has with her is the lamp that the priests hung at the bottom of the well, so that nobody should fall in the
 * dark. She came down to look at it four hundred years ago.
 *
 * One unit is 0.05 m (the game makes her two and a half times as big); +z is the way she faces. A wing is carved straight out to her left,
 * its thick edge foremost; the rings of her tail run back from their joints, a leg straight down from its hip, a feeler straight up.
 */
const { abs, sin, cos, atan2, hypot, max, min, floor, sqrt, PI } = Math;

const MOTH = [0x2c2a52, 0x434274, 0x605f98, 0x8082b8, 0xa2a6d2, 0xc2c8e8];
const DUSK = [0x0b0a1a, 0x16132e, 0x241f4a, 0x393068, 0x54488c];
const WINE = [0x1c0820, 0x300f36, 0x4a1c52, 0x6a2e70, 0x92508e];
const EYE = [0x05050c, 0x0b0a18, 0x17152e, 0x2a2850];
const MOON = [0x4a6ce0, 0x7ea6ff, 0xb8d8ff, 0xeaf6ff].map((c) => c | GLOW);
const BRONZE = [0x1c1408, 0x382812, 0x5c4420, 0x86682e, 0xb08a3c, 0xdab254];
const GREEN = [0x1c4a42, 0x2e6e60, 0x4a9480];
const FLAME = [0xd87010, 0xffa62c, 0xffcf66, 0xfff0b8].map((c) => c | GLOW);

const K = 1.7;
export const LUMI = {
  body: [0, 17, 0], ruff: [0, 0.8, 6.4], head: [0, 1.4, 9.6], feeler: [1.8, 4.4, 4.2], tongue: [0, -3.2, 6.8], straw: 13,
  wing: [5.2, 4.8, 3.2], hind: [5, 3.6, -3], span: [52, 31], tails: 52,
  /** Where the moon is on a fore wing and on a hind one, from the hinge, and how big. */
  moons: [[28, 5.4, 6.4], [17.4, -10.4, 5.4]],
  waist: [0, -0.4, -7.4], links: [6.6, 7, 6.6, 6],
  legs: [
    { hip: [3.4, 12.2, 5.2], out: 0.62, stand: 13, upper: 10.4, lower: 16.4 },
    { hip: [4, 11.8, 0.6], out: 1.5, stand: 15, upper: 11, lower: 17.4 },
    { hip: [3.6, 12.2, -4], out: 2.4, stand: 16, upper: 11.6, lower: 18.4 },
  ],
  /** The lamp: how high it is, where the light is in it, and where it is held (to the side, and up). */
  lamp: { high: 17, light: 6.4, grip: [5.2, 6] },
};

const LIGHT = { base: 0.46, top: 0.26, front: 0.06, fold: 0.4, mottle: 0.1, size: 3, seed: 61 };
const flat = (q, ramp, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, clamp01(shine(q, LIGHT) + more)));
/** Fur, in locks that lie back along her. */
const fur = (q, ramp, more = 0) => toneAt(ramp, clamp01(0.24 + 0.46 * vnoise(q.x * 1, q.y * 0.9, q.z * 0.42, 62) + 0.24 * q.ny - 0.2 * q.crease + more));
/** A shape with fur on it: the skin of it goes in and out by `by`. */
const shaggy = (s, by = 0.8, long = 0.4) => ({ ...s, d: (x, y, z) => s.d(x, y, z) - by * vnoise(x * 1.1, y * 1.1, z * long, 63) });
/** The moon at (x, z) of a disc `r` round (0, 0): 0 outside it, 1 the lit part of it, 2 the dark; `age` -1 full to 1 new. */
const moonAt = (x, z, r, age) => (hypot(x, z) > r ? 0 : x > age * sqrt(max(0, r * r - z * z)) ? 1 : 2);

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const trunk = () => ({
  K, box: [-9.6, 9.6, -8.6, 9.6, -10, 9.6], blend: 1.8, core: MOTH[0], skin: 1.6,
  shapes: [
    shaggy(ell('fur', [0, 0.4, 0], [7.2, 6.8, 8.4]), 1), shaggy(ell('fur', [0, 3, -3], [5.6, 4.6, 5]), 0.9),
    pair(ell('root', [5, 4.4, 1.2], [2.6, 1.9, 4.4], { rot: [0, 0.1, -0.4] })), ...[5.2, 0.6, -4].map((z, i) => pair(ell('socket', [[3.4, 4, 3.6][i], [-4.6, -5, -4.6][i], z], [2.3, 2.2, 2.3]))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'socket') return flat(q, WINE);
    if (q.tag === 'root') return fur(q, DUSK, 0.24);
    // On her back, between her wings, a dark saddle with a new moon in it.
    if (y > 1.4 && q.ny > 0) {
      const far = hypot(x, (z + 0.6) * 0.86);
      if (far < 3.5) return far > 2.5 || z < -1.6 - 0.1 * x * x ? MOTH[5] : DUSK[1];
      if (far < 5) return fur(q, DUSK, 0.16);
    }
    return fur(q, MOTH, y < -2 ? -0.1 : 0.06);
  },
});
/** The fur about her neck: longer than the rest, in locks, and it stands up when she is roused. */
const ruff = () => ({
  K, box: [-12, 12, -11.4, 12, -5.4, 5.4], core: MOTH[1], blend: 0.8, skin: 1.6,
  shapes: [{
    tag: 'ruff', hard: true,
    d(x, y, z) {
      const a = atan2(abs(x), y);
      const lock = abs(((a * 3.6 + 0.24 * (z + 4) + 20) % 1) - 0.5) * 2;
      const r = hypot(x, y);
      const out = 9.8 - 0.8 * sin(a) + 1.5 * lock;
      // It lies back from her face like a dish.
      return max(hypot((r - out * 0.56) / (out * 0.46), (z - 0.6 + (r - 5) * 0.34) / (3 + 0.5 * lock)) - 1, 0) * 2.6 || max(-1.4, (hypot((r - out * 0.56) / (out * 0.46), (z - 0.6 + (r - 5) * 0.34) / (3 + 0.5 * lock)) - 1) * 2.6);
    },
  }],
  paint(q) {
    if (q.d > 0) return 0;
    const r = hypot(q.x, q.y);
    const a = atan2(abs(q.x), q.y);
    const lock = abs(((a * 3.6 + 0.24 * (q.z + 4) + 20) % 1) - 0.5) * 2;
    if (r < 5.6 && q.z > 0) return fur(q, DUSK, 0.1);
    return toneAt(MOTH, clamp01(0.42 + 0.44 * lock + 0.16 * q.ny + 0.14 * (r - 7) * 0.4));
  },
});

/** One ring of her tail, back from its joint; and on the top of it, the moon, older by a week on each. */
const RINGS = [4.4, 6.6, 6.2, 5, 2.6];
const AGES = [-1, -0.36, 0.24, 0.72];
const ring = (i) => () => {
  const long = LUMI.links[i];
  const [a, b] = [RINGS[i], RINGS[i + 1]];
  const last = i === LUMI.links.length - 1;
  return {
    K, box: [-8.4, 8.4, -8, 8.4, -long - (last ? 7 : 3), 2.6], blend: 0.8, core: MOTH[0], skin: 1.6,
    shapes: [
      shaggy(loft('ring', 'z', [[-long - 0.8, 0, 0, b, b * 0.94, b], [-long * 0.55, 0, 0, max(a, b) + 0.3, max(a, b) * 0.96, max(a, b)], [0, 0, 0, a * 0.94, a * 0.9, a * 0.94], [2, 0, 0, a * 0.6, a * 0.6, a * 0.6]]), 0.7),
      // It ends in a brush.
      ...(last ? [-1.6, 0, 1.6].flatMap((x) => [-1, 0.8].map((y) => horn('brush', [x, y, -long], [x * 0.24, y * 0.2 - 0.1, -1], 6 - abs(x), 1.5))) : []),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'brush') return toneAt(MOTH, clamp01(0.3 + 0.6 * q.shape.along(x, y, z)));
      const lit = y > 0 ? moonAt(x, z + long * 0.5, last ? 1.9 : 2.3, AGES[i]) : 0;
      if (lit) return lit === 1 ? MOON[2] : DUSK[0];
      if (y > 0 && hypot(x, z + long * 0.5) < 3.2) return DUSK[1];
      return -z > long * 0.86 || z > -0.6 ? fur(q, DUSK, 0.2) : fur(q, MOTH, y < -1 ? -0.14 : 0.04);
    },
  };
};

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const head = () => ({
  K: 2.1, box: [-8, 8, -6, 7.6, -3, 9.6], blend: 1, core: MOTH[0], skin: 1.6,
  shapes: [
    shaggy(ell('face', [0, 0.6, 2.4], [4.9, 4.7, 4.6]), 0.6, 0.9), pair(ell('eye', [3.9, 0.9, 4.6], [2.7, 3.2, 2.7], { hard: true })),
    // The two tufts her tongue is put away between.
    pair(path('palp', [[1.5, -2.4, 5.2], [1.8, -2.8, 7], [1.3, -1.6, 8.4]], 1.3, 0.5)), pair(ell('brow', [1.8, 4.2, 4.2], [1.3, 1.1, 1.3], { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'eye') {
      if (q.d < -0.7) return EYE[0];
      // Black, and whatever way she looks there is a moon in it.
      const m = moonAt(-(abs(x) - 4.6), y - 2.1, 1.2, -0.1);
      if (m === 1 && z > 5) return MOON[3];
      return toneAt(EYE, clamp01(0.2 + 0.34 * q.ny + 0.2 * (hypot(abs(x) - 4.2, y - 0.6) > 2.4 ? 1 : 0)));
    }
    if (q.tag === 'palp') return fur(q, WINE, 0.2);
    if (q.tag === 'brow') return flat(q, WINE, 0.1);
    return hypot(abs(x) - 3.9, y - 0.9) < 4 && z > 3 && abs(x) > 0.9 ? DUSK[2] : fur(q, MOTH, z > 4 ? 0.2 : 0.06);
  },
});
/** Her left feeler: a fern, up from her brow and over outward, flat to whoever she looks at. */
const FROND = [[0, 0, 0], [0.9, 5, 0], [3.4, 9.8, 0], [7.8, 13.8, 0], [13.6, 16, 0]];
const feeler = () => {
  const stem = path('stem', FROND, 0, 0);
  const rod = path('stem', FROND, 0.8, 0.4, { hard: true });
  return carveForm({
    K: 1.9, box: [-5, 19, -0.8, 22, -0.8, 0.8], core: WINE[1], blend: 0.2,
    shapes: [rod, {
      tag: 'comb', hard: true,
      d(x, y, z) {
        const t = stem.along(x, y, z);
        const off = stem.d(x, y, z);
        const wide = 4.8 * sin(PI * clamp01(0.08 + 0.9 * t)) ** 0.8;
        // Each barb of it goes up as it goes out.
        const at = (t * 22 - off * 0.8) / 2;
        return max(off - wide, abs(z) - 0.3, (abs(at - floor(at) - 0.5) - 0.27) * 2);
      },
    }],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'stem' ? WINE[2] : toneAt(MOTH, clamp01(0.5 + 0.1 * stem.d(q.x, q.y, q.z)))),
  });
};
/** Her tongue, as she carries it, and let out. */
const coil = () => carveForm({
  K: 2.4, box: [-0.9, 0.9, -3.4, 2.4, -2.6, 2.8], core: WINE[1],
  shapes: [{ tag: 'coil', hard: true, d(x, y, z) { const r = hypot(y + 0.6, z); const a = (atan2(z, y + 0.6) / (2 * PI) + 1) % 1; const at = r / 0.95 - a; return max(abs(x) - 0.5, r - 2.5, (abs(at - floor(at) - 0.5) - 0.3) * 0.95); } }],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.y + 0.6, q.z) > 1.7 ? WINE[4] : WINE[3]),
});
const straw = () => carveForm({ K: 2.4, box: [-0.7, 0.7, -0.7, 0.7, -0.4, LUMI.straw + 0.4], core: WINE[3], shapes: [path('straw', [[0, 0, 0], [0, 0, LUMI.straw]], 0.5, 0.34, { hard: true })], paint: (q) => (q.d > 0 ? 0 : WINE[floor(q.z / 1.4) % 2 ? 3 : 4]) });

/* ------------------------------------------------------------ her wings ------------------------------------------------------------ */

/** A leaf: how far a point (x, z) is outside the line that goes round through `pts`, softly (inside, under 0). */
function leaf(pts, fine = 5) {
  const ring = pts.flatMap((_, i) => {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + pts.length) % pts.length]);
    return Array.from({ length: fine }, (_n, j) => {
      const t = j / fine;
      return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
    });
  });
  const n = ring.length;
  return (x, z) => {
    let best = 1e9;
    let inside = false;
    for (let i = 0; i < n; i++) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[(i + 1) % n];
      const [vx, vz, px, pz] = [bx - ax, bz - az, x - ax, z - az];
      const k = clamp01((px * vx + pz * vz) / (vx * vx + vz * vz || 1e-6));
      best = min(best, (px - vx * k) ** 2 + (pz - vz * k) ** 2);
      if (az > z !== bz > z && x < (vx * (z - az)) / vz + ax) inside = !inside;
    }
    return inside ? -sqrt(best) : sqrt(best);
  };
}
/** Round the outside of her fore wing, from the hinge along its front edge to the tip and home again; and of her hind wing, tail and all. */
const FORE = [[-1, 2.4], [8, 7.4], [20, 13.6], [32, 17.4], [43, 17], [51, 11.6], [47, 6.6], [45.6, 0.6], [47, -5], [43.4, -9.6], [36, -10], [24, -8.6], [11, -7], [0, -4]];
const HIND = [[-1, 2.4], [9, 3.4], [19, 2], [26.6, -2.4], [30.4, -9.6], [28, -17], [23, -23], [21.6, -31], [23.4, -40], [26.4, -47], [25, -51.6], [21, -50.6], [18.6, -44], [16.6, -35], [13.6, -27], [8, -22.6], [3, -15], [0, -6]];
const FINE = 1.8;
const CELL = 1 / FINE;
const wing = (i) => () => {
  const edge = leaf([FORE, HIND][i]);
  const [mx, mz, mr] = LUMI.moons[i];
  const far = LUMI.span[i];
  return carveForm({
    K: FINE, box: i ? [-2, 33, -1.5 * CELL, 1.5 * CELL, -53, 5] : [-2, 53, -1.5 * CELL, 1.5 * CELL, -12, 19], blend: 0.2, core: DUSK[1],
    // One sheet, and along the front of it a rib as thick as an arm.
    shapes: [{ tag: 'wing', hard: true, d(x, y, z) { const e = edge(x, z); return max(e, abs(y) - (e > -1.5 && z > (i ? 0 : 3) + (i ? 0 : x * 0.05) && x < far * 0.9 ? 0.9 : 0.34)); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, z } = q;
      const e = -edge(x, z);
      const out = hypot(x, z * 0.8);
      const turn = atan2(z, x);
      if (e < 1.7 && z > (i ? 0 : 3 + x * 0.05) && x < far * 0.92) return WINE[x > far * 0.5 ? 3 : 2];
      // The moon.
      const m = hypot(x - mx, z - mz) / mr;
      if (m < 0.62) return moonAt(-(x - mx), z - mz, mr * 0.62, -0.34) === 1 ? (m < 0.4 ? MOON[3] : MOON[2]) : DUSK[0];
      if (m < 0.76) return DUSK[0];
      if (m < 0.92) return WINE[3];
      if (m < 1.14) return DUSK[1];
      if (m < 1.3) return MOTH[5];
      if (i && z < -24) {
        // Down its tail: dark at the edges and pale along the middle; and at the end of it, one more.
        const tip = hypot(x - 23.6, z + 47.6);
        if (tip < 2.2) return tip < 1.3 ? MOON[1] : DUSK[0];
        return e < 1.3 ? DUSK[2] : toneAt(MOTH, 0.62 + 0.3 * ramp01(-24, -46, z));
      }
      // A dark hem, scalloped, with a pale thread through it.
      const hem = e + 1.1 * abs(sin(turn * (i ? 9 : 26)));
      if (hem < 1.6) return DUSK[1];
      if (hem < 2.6) return MOTH[5];
      if (hem < 4.4) return DUSK[2];
      const line = (at, amp) => out - far * at - amp * sin(turn * (i ? 14 : 24));
      const [l1, l2] = [line(0.27, 0.8), line(i ? 0.82 : 0.76, 1.1)];
      if (abs(l1) < 0.7 || abs(l2) < 0.6) return DUSK[2];
      if ((l1 > 0 && l1 < 1.7) || (l2 < 0 && l2 > -1.7)) return MOTH[5];
      const vein = abs((((turn + 3) * (i ? 3.4 : 6.6)) % 1) - 0.5) * out * (i ? 0.3 : 0.15) < 0.34 && out > 8;
      return l1 < 0 ? toneAt(DUSK, 0.5 + 0.5 * (out / (far * 0.27)) + 0.2 * (vnoise(x * 0.4, 1, z * 0.7, 64) - 0.5)) : toneAt(MOTH, clamp01(0.4 + 0.3 * ramp01(far * 0.27, far, out) + 0.24 * (vnoise(x * 0.3, 2, z * 0.5, 65) - 0.5) - (vein ? 0.24 : 0)));
    },
  });
};

/* ------------------------------------------------------------ her legs ------------------------------------------------------------ */

const thigh = (long) => () => ({
  K, box: [-3, 3, -long - 1.8, 2.6, -3.2, 3.2], blend: 0.8, core: MOTH[0], skin: 1.6,
  shapes: [shaggy(loft('leg', 'y', [[-long - 0.6, 0, 0, 1.3, 1.3, 1.3], [-long * 0.4, 0, 0, 1.9, 2, 2], [1.4, 0, 0, 1.6, 1.7, 1.7]]), 0.5)],
  paint: (q) => (q.d > 0 ? 0 : fur(q, MOTH, 0.02)),
});
const shin = (long) => () => ({
  K, box: [-2.2, 2.2, -long - 0.8, 2.2, -2.6, 2.6], blend: 0.5, core: WINE[0],
  shapes: [ell('knee', [0, 0, 0], [1.5, 1.6, 1.5]), path('leg', [[0, 0, 0], [0, -long * 0.4, 0.7], [0, -long, 0]], 1.3, 0.7, { hard: true }), ...[0.24, 0.44].map((t) => horn('tuft', [0, -long * t, -0.6], [0, -1, -0.5], 3.6, 0.9))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tuft' || q.tag === 'knee' ? fur(q, MOTH, 0.2) : flat(q, WINE, floor((-q.y / long) * 9) % 2 ? 0.16 : -0.1)),
});
const foot = () => ({
  K: 2, box: [-1.8, 1.8, -0.2, 3.4, -1.6, 3.4], core: WINE[0], blend: 0.3,
  shapes: [path('toe', [[0, 3, 0], [0, 1.1, 0.3], [0, 0.9, 1.6]], 0.8, 0.8), ...[-1, 1].map((s) => path('hook', [[0, 0.8, 1.2], [s * 0.9, 0.8, 2.2], [s * 1.1, 0.4, 3]], 0.55, 0.4, { hard: true }))],
  paint: (q) => (q.d > 0 ? 0 : flat(q, WINE, 0.1)),
});

/* ------------------------------------------------------------ the lamp ------------------------------------------------------------ */

/** How far out (x, z) is, for a thing with six sides. */
const six = (x, z) => max(abs(x), abs(x) * 0.5 + abs(z) * 0.866);
const lamp = () => carveForm({
  K: 1.9, box: [-7, 9.4, -0.3, 20.4, -7, 7], core: BRONZE[0], blend: 0.2,
  shapes: [
    { tag: 'foot', hard: true, d: (x, y, z) => { const r = six(x, z); return max(r - (y < 1.2 ? 5.2 : y < 2.2 ? 4.3 : 4.7), y - 3, -y); } },
    { tag: 'glass', hard: true, d: (x, y, z) => max(six(x, z) - 4, y - 10.4, 2.6 - y) },
    { tag: 'post', hard: true, d: (x, y, z) => { const a = Math.round(atan2(z, x) / (PI / 3) - 0.5) + 0.5; return max(hypot(x - 4.6 * cos((a * PI) / 3), z - 4.6 * sin((a * PI) / 3)) - 0.56, y - 11, 1 - y); } },
    // A roof like a bell, with a lip, a knob on it, the ring that it hung from, and as much of the chain as came down with it.
    { tag: 'roof', hard: true, d: (x, y, z) => { const t = clamp01((y - 10.4) / 4.6); return max(six(x, z) - (y < 11.4 ? 5.8 : 5 * (1 - t) ** 0.7 + 0.9), y - 15.2, 10.4 - y) * 0.8; } },
    hoop('hoop', [0, 17, 0], 1.7, 0.56, 'z', { h: 1 }), ...links('chain', [1.6, 17.6, 0], [7.2, 10.4, 0.4], 0.6, 1),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'glass') { const r = hypot(x, z) * 0.12 + abs(y - LUMI.lamp.light) * 0.17; return FLAME[r < 0.7 ? 3 : r < 0.92 ? 2 : r < 1.1 ? 1 : 0]; }
    if (q.tag === 'chain' || q.tag === 'hoop') return flat(q, BRONZE, -0.16);
    // Four hundred years under water: green in the corners.
    if (vnoise(x * 0.5, y * 0.4, z * 0.5, 66) + 0.4 * q.crease > 0.8) return toneAt(GREEN, clamp01(0.4 + 0.4 * q.ny + 0.3 * vnoise(x, y, z, 67)));
    // Stars, cut through the roof of it.
    if (q.tag === 'roof' && y > 11.8 && y < 13.2 && abs(((atan2(z, x) / (PI / 3) + 6.5) % 1) - 0.5) < 0.13) return FLAME[2];
    return flat(q, BRONZE, q.tag === 'roof' ? 0.06 : 0.1);
  },
});

/* ------------------------------------------------------------ and what comes off her ------------------------------------------------------------ */

/** The dust of her wings is scales, and a scale is a leaf with three teeth: one as it falls all the time, and one as it falls when she means it. */
const scale = (long, k, thick) => () => carveForm({
  K: k, box: [-long * 0.36, long * 0.36, -1.5 / k, 1.5 / k, -long * 0.54, long * 0.54], core: MOON[1],
  shapes: [{ tag: 'scale', hard: true, d(x, y, z) { const t = clamp01(z / long + 0.5); const wide = long * (0.05 + 0.27 * sin(clamp01(t * 1.15) * PI * 0.62)); return max(abs(x) - wide, abs(y) - thick, -z - long * 0.5, z - long * (0.36 + 0.13 * abs(cos((x / (long * 0.3)) * PI * 1.5)))); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.z / long + 0.5;
    return MOON[long < 5 ? 2 : abs(q.x) < 0.5 || t < 0.16 ? 3 : abs((q.x * 0.9 + 20) % 2) < 0.6 ? 1 : 2];
  },
});
/** Half of one of the small ones, white, and with a light in it: its left wings and its left side. */
const PALE = [0x8c96d0, 0xc6d0f4, 0xeef2ff].map((c) => c | GLOW);
const wee = () => carveForm({
  K: 2, box: [0, 5.2, -0.75, 1.25, -4, 4], core: MOTH[4],
  shapes: [{ tag: 'wing', hard: true, d: (x, y, z) => max(abs(y) - 0.24, min(hypot((x - 2) / 2.8, (z - 1.2) / 1.9) - 1, hypot((x - 1.5) / 2, (z + 1.3) / 2) - 1) * 1.9) }, ell('body', [0, 0.2, 0], [0.7, 0.7, 2.6], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'body' ? PALE[0] : hypot(q.x - 2.4, q.z - 1.2) < 0.7 ? PALE[0] : hypot(q.x - 1, q.z) < 1.4 ? PALE[1] : PALE[2]),
});
/** Light that has a side to it: a shaft of it, narrow where it begins; a hoop of it; and the front of a wind. */
const SHAFT = 40;
const beam = () => carveForm({
  K: 0.9, box: [-5.2, 5.2, -5.2, 5.2, 0, SHAFT], core: MOON[2],
  shapes: [{ tag: 'beam', hard: true, d: (x, y, z) => max(hypot(x, y) - (1 + (3.9 * z) / SHAFT), -z, z - SHAFT) }],
  paint: (q) => (q.d > 0 ? 0 : MOON[floor((atan2(q.y, q.x) / PI + 1) * 9) % 3 ? 1 : 2]),
});
const halo = () => carveForm({ K: 1, box: [-21.5, 21.5, 0, 3, -21.5, 21.5], core: MOON[2], shapes: [{ tag: 'halo', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(abs(r - 20) - 0.9 + 0.3 * y, y - 2.6, -y); } }], paint: (q) => (q.d > 0 ? 0 : MOON[q.y < 1.2 ? 2 : 1]) });
const gale = () => carveForm({
  K: 1, box: [-21, 21, 0, 12, 2, 21.5], core: MOON[1],
  shapes: [{ tag: 'gale', hard: true, d(x, y, z) { const a = abs(atan2(x, z)); const r = hypot(x, z); const high = 10 * cos(min(PI / 2, a * 1.35)); return max(abs(r - 20 + 0.03 * y * y) - 0.5, y - high, -y, (a - 1.16) * r, 0.34 - abs(((y * 0.34 + a * 0.9 + 9) % 1) - 0.5)); } }],
  paint: (q) => (q.d > 0 ? 0 : MOON[1]),
});

let form = null;
export function lumivaneForm() {
  if (form) return form;
  const one = (f) => () => carveForm(f());
  const even = (f) => () => carveEven(f());
  form = joinForms([], 0.05, [
    ['body', even(trunk)], ['ruff', even(ruff)], ['head', even(head)], ['feelerL', feeler, { twin: 'feelerR' }], ['coil', coil], ['straw', straw],
    ...LUMI.links.map((_, i) => [`tail${i}`, one(ring(i))]), ['wingL', wing(0), { twin: 'wingR' }], ['hindL', wing(1), { twin: 'hindR' }],
    ...LUMI.legs.flatMap((l, i) => [[`thighL${i}`, one(thigh(l.upper)), { twin: `thighR${i}` }], [`shinL${i}`, one(shin(l.lower - 2.8)), { twin: `shinR${i}` }]]), ['nail', one(foot)],
    ['lamp', lamp], ['dust', scale(2.4, 2, 0.24)], ['scale', scale(20, 1.1, 0.42)], ['weeL', wee, { twin: 'weeR' }], ['beam', beam], ['halo', halo], ['gale', gale],
  ]);
  return form;
}
