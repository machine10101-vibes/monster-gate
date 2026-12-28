import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, loft, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { cellAt } from './hiveGuardForm.js';

/**
 * Vess-Kir, the Hornet Matriarch, carved in pieces. A hornet twice as long as a cart, dressed as a queen in the only thing she can make:
 * paper. She made it out of the temple's library, and she kept the lines in order, so there is writing all over it: on the great pleated
 * collar that stands up behind her head, on the band of her crown, and down the two long strips of her train. The five points of the
 * crown are barbs, and they come out. Her tail is in rings that she can bend right round under her, and there is a sting in the end of it
 * as long as a spear.
 *
 * One unit is 0.05 m (the game makes her two and a half times as big); +z is the way she faces. A wing is carved straight out to her left,
 * its thick edge foremost; the rings of her tail, her sting and her train run back from their joints, and a leg straight down from its hip.
 */
const { abs, sin, cos, atan2, hypot, max, floor } = Math;

const SHELL = [0x070609, 0x100c13, 0x1a141f, 0x261d2e, 0x372a44, 0x514064];
const GOLD = [0x2e1a00, 0x5e3c00, 0x946400, 0xc08a00, 0xdeaa00, 0xf2ca14];
const RUDDY = [0x240a06, 0x421408, 0x68260a, 0x8e3c0c, 0xb45a12];
const VELVET = [0x0e0708, 0x1c0e0c, 0x2e1810, 0x4a2814, 0x6e401c];
const PAPER = [0x4c4438, 0x6c6150, 0x8c806a, 0xaa9d82, 0xc4b796, 0xd8cda8];
const INK = 0x231712;
const EYES = [0x081204, 0x122806, 0x234a0a, 0x3c7410, 0x68ac1c].map((c) => c | GLOW);
const VENOM = [0x3a7a10, 0x74c81e, 0xb4f43c, 0xecffb0].map((c) => c | GLOW);

const K = 1.7;
export const VESS = {
  body: [0, 28, 0], head: [0, 1.8, 9.2], ruff: [0, 2.2, 6.6], jaw: [2.5, -5.4, 5.2], feeler: [1.9, 5, 6.6], scape: 7.4, crown: [0, 8, 1.4],
  wing: [4.8, 6.6, 1], hind: [5, 5.2, -3.6], span: [52, 34],
  waist: [0, -0.6, -8], links: [6, 8.8, 8.4, 7.6, 7], sting: 24,
  train: [4.6, 4.4, -6.2], strip: 46,
  /** The five barbs of her crown, from where that stands: { across, up, back, lean out, how long }. */
  barbs: [[0, 1.6, 0.4, 0, 1], [3.1, 1.2, 0, 0.34, 0.86], [-3.1, 1.2, 0, -0.34, 0.86], [5.4, 0.2, -0.9, 0.74, 0.68], [-5.4, 0.2, -0.9, -0.74, 0.68]],
  legs: [
    { hip: [4, 23.6, 5.4], out: 0.6, stand: 18, upper: 15, lower: 25 },
    { hip: [4.8, 22.8, 0.2], out: 1.5, stand: 21, upper: 16, lower: 27 },
    { hip: [4.2, 23.2, -4.8], out: 2.44, stand: 25, upper: 18.6, lower: 31 },
  ],
};

const LIGHT = { base: 0.46, top: 0.26, front: 0.06, fold: 0.4, mottle: 0.1, size: 3, seed: 51 };
const flat = (q, ramp, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, clamp01(shine(q, LIGHT) + more)));
const velvet = (q, more = 0) => toneAt(VELVET, clamp01(0.2 + 0.44 * vnoise(q.x * 0.9, q.y * 0.5, q.z * 0.9, 52) + 0.26 * q.ny + more));

/* ------------------------------------------------------------ paper ------------------------------------------------------------ */

const dice = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };
/** Is there ink at (`along` a line, `down` the page)? Lines `gap` apart, in words. */
export function written(along, down, gap = 2, seed = 0) {
  const line = floor(down / gap);
  if (down / gap - line > 0.44) return false;
  const at = along * 0.62 + dice(line, seed) * 7;
  const word = floor(at / 2.6);
  return at / 2.6 - word < 0.56 + 0.34 * dice(word + line * 17, seed + 3);
}
/** Chewed wood, laid on a mouthful at a time: every mouthful from some other board. */
const paper = (q, down, more = 0) => toneAt(PAPER, clamp01(0.52 + 0.34 * (vnoise(q.x * 0.07, down * 0.5 + 1.4 * vnoise(q.x * 0.16, down * 0.12, 3, 54), 2, 53) - 0.5) + 0.12 * q.ny + 0.1 * q.nz - 0.2 * q.crease + more));

/**
 * Her collar: a fan of pleated paper behind her head, from low on the one side, up and over, to low on the other; (0, 0) is her neck, and it leans
 * back as it goes out. It is written on in rings.
 */
const RUFF = { from: 5.4, to: 18.6, round: 2.05, pleats: 13 };
const ruff = () => {
  const find = (x, y, z) => {
    const r = hypot(x, y);
    const a = atan2(abs(x), y);
    const f = (a / RUFF.round) * RUFF.pleats;
    const fold = abs(f - floor(f) - 0.5) * 2;
    // Every pleat ends in a point, and they are shorter down at the sides.
    const reach = RUFF.to - 3.4 * ramp01(0.7, RUFF.round, a) - 1.6 * fold;
    const deep = (0.5 + 1.5 * ramp01(RUFF.from, RUFF.to, r)) * fold;
    return { r, a, fold, reach, d: max(abs(z - deep + 0.34 * (r - RUFF.from)) * 0.8 - 0.62, r - reach, RUFF.from - r, (a - RUFF.round) * r) };
  };
  return {
    K, box: [-20, 20, -10, 20, -7, 3.4], core: PAPER[1], shapes: [{ tag: 'ruff', hard: true, d: (x, y, z) => find(x, y, z).d, at: find }],
    paint(q) {
      if (q.d > 0) return 0;
      const { r, a, fold, reach } = q.shape.at(q.x, q.y, q.z);
      if (reach - r < 0.8) return GOLD[3];
      if (r > 7 && reach - r > 1.8 && written(a * 12, r, 2.3, 5)) return INK;
      return toneAt(PAPER, clamp01(0.44 + 0.4 * fold - 0.24 * (r < 7 ? 1 : 0) + 0.24 * (vnoise(r * 0.8, a * 2, 1, 55) - 0.5)));
    },
  };
};
/** One strip of her train, back from where it is pinned, with its written side up; torn at the end. */
const strip = () => {
  const L = VESS.strip;
  const wide = (z) => 2.5 + 0.9 * ramp01(0, -L, z);
  return {
    K: 1.5, box: [-4.4, 4.4, -1, 1, -L - 0.6, 1], core: PAPER[2],
    shapes: [{ tag: 'strip', hard: true, d: (x, y, z) => max(abs(y) - 0.4, (abs(x) - wide(z)) * 0.8, z - 0.4, -L - z + 2.6 * abs(sin(x * 1.7 + 0.6))) }],
    paint(q) {
      if (q.d > 0) return 0;
      const edge = wide(q.z) - abs(q.x);
      if (edge < 0.6) return PAPER[1];
      if (q.z < -1.4 && q.z > -L + 4 && edge > 0.8 && written(q.x + 3, -q.z, 2.1, 9)) return INK;
      return paper(q, q.z, 0.06);
    },
  };
};
/** A page. `said`: whether there is anything on it. */
const page = (said) => () => carveForm({
  K: 1.6, box: [-3.4, 3.4, -0.8, 1.6, -4.6, 4.6], core: PAPER[3],
  shapes: [{ tag: 'page', hard: true, d: (x, y, z) => max(abs(y - 0.05 * x * x * 0.4 - 0.02 * z * z) - 0.36, (abs(x) - 2.8) * 0.9, (abs(z) - 3.9) * 0.9) }],
  paint: (q) => (q.d > 0 ? 0 : said && abs(q.x) < 2.3 && abs(q.z) < 3.4 && written(q.x + 3, q.z + 4, 1.9, 13) ? INK : toneAt(PAPER, said ? 0.6 + 0.3 * (vnoise(q.x * 0.3, 0, q.z * 0.6, 56) - 0.5) : 0.99)),
});

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const trunk = () => ({
  K, box: [-10.4, 10.4, -9.6, 11, -11, 10.4], blend: 1.8, core: SHELL[0], skin: 1.6,
  shapes: [
    { ...ell('fur', [0, 0.6, 0.6], [7.8, 7.6, 8.6]), d: ((e) => (x, y, z) => e.d(x, y, z) - 0.7 * vnoise(x * 1.1, y * 0.8, z * 1.1, 57))(ell('fur', [0, 0.6, 0.6], [7.8, 7.6, 8.6])) },
    ell('hump', [0, 5, -3.8], [4.8, 3.8, 4.6]), loft('neck', 'z', [[6, 0, 1.6, 4.4, 4.4, 4.2], [8, 0, 1.8, 3.4, 3.4, 3.4], [10, 0, 1.8, 2.4, 2.4, 2.4]]),
    // Two plates of gold on her shoulders, over the roots of her wings; the shield between them; and what her legs are set in.
    pair(ell('plate', [5.6, 5, 2.8], [2.8, 2.3, 4.2], { rot: [0.1, 0.2, -0.6], hard: true })), ell('shield', [0, 7.4, -4.4], [3.8, 1.9, 2.7], { rot: [-0.4, 0, 0], hard: true }),
    ...[5.4, 0.2, -4.8].map((z, i) => pair(ell('socket', [[4, 4.8, 4.2][i], [-4.4, -5.2, -4.8][i], z], [2.6, 2.7, 2.6]))),
    ell('sole', [0, -3.4, 0.4], [5.4, 4.6, 7]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'plate') return flat(q, GOLD, 0.06);
    if (q.tag === 'shield') return abs(q.x) < 0.5 ? SHELL[1] : flat(q, GOLD, 0.04);
    if (q.tag === 'socket') return flat(q, RUDDY, -0.04);
    if (q.tag === 'neck') return flat(q, SHELL);
    if (q.tag === 'sole' && q.ny < 0.1) return flat(q, SHELL, 0.04);
    // A band of gold fur before, where her collar is pinned, and another behind.
    if (q.z > 5 + 0.8 * sin(q.x * 2.1) || (q.z < -5.4 + 0.7 * sin(q.x * 1.7) && q.y < 5.4)) return toneAt(GOLD, clamp01(0.26 + 0.4 * vnoise(q.x * 1.1, q.y * 0.6, q.z, 58) + 0.2 * q.ny));
    return velvet(q);
  },
});

/** One ring of her tail, back from its joint: it goes in under the edge of the one before it. */
const RINGS = [2.2, 7, 8.6, 7.8, 5.8, 2.4];
const ring = (i) => () => {
  const long = VESS.links[i];
  const [r0, r1] = [RINGS[i], RINGS[i + 1]];
  if (!i) {
    return {
      K: 2, box: [-4.6, 4.6, -4.4, 4.4, -long - 2.4, 2], blend: 1, core: SHELL[0],
      shapes: [loft('waist', 'z', [[-long - 2, 0, 0, 3.6, 3.4, 3.6], [-long * 0.6, 0, 0, 1.7, 1.7, 1.7], [0, 0, 0, 1.9, 1.9, 1.9], [1.8, 0, 0, 2.4, 2.4, 2.4]])],
      paint: (q) => (q.d > 0 ? 0 : q.z < -long + 1 ? flat(q, GOLD) : flat(q, SHELL, 0.1)),
    };
  }
  const [a, b] = [i === 1 ? 3 : r0 * 0.9, r1];
  const mid = i === 1 ? 6.6 : i === 2 ? 8.7 : (r0 + r1) / 2 + 0.5;
  return {
    K, box: [-9.8, 9.8, -9.6, 9.8, -long - 3.4, 2.4], blend: 0.8, core: SHELL[0], skin: 1.4,
    shapes: [
      loft('ring', 'z', [[-long - 0.6, 0, 0, b + 0.5, (b + 0.5) * 0.92, b + 0.4], [-long * 0.5, 0, 0, mid + 0.3, mid * 0.94, mid + 0.4], [-0.4, 0, 0, a, a * 0.92, a], [1.8, 0, 0, a * 0.6, a * 0.6, a * 0.6]]),
      ...(i === 4 ? [ell('cap', [0, 0, -long], [2.9, 2.8, 2.6])] : [ell('ring', [0, 0, -long], [b * 0.88, b * 0.84, 1.8])]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const round = atan2(x, y);
      if (q.tag === 'cap') return flat(q, RUDDY, 0.1);
      if (z < -long - 0.7) return SHELL[0];
      // Where it goes in under the one before, what is in her shows.
      if (z > -1.3 && i > 1) return VENOM[abs(sin(round * 9 + i)) > 0.4 ? 1 : 0];
      const saw = abs(((round * 2.4 + 20) % 1) - 0.5) * 2;
      const at = -z / long;
      if (at < 0.34 + 0.24 * saw) return flat(q, SHELL, 0.06);
      // Two dark spots in the gold of each, and a line down the middle of her back.
      if (hypot((abs(round) - 0.62) * 7, (at - 0.76) * long) < 1.15 || (abs(x) < 0.7 && y > 0)) return SHELL[1];
      return flat(q, GOLD, at > 0.92 ? -0.24 : 0.06);
    },
  };
};
/** Her sting, back from the end of her tail: a blade on edge, with a channel down each side of it, and hooks that point the way it does not go. */
const sting = () => {
  const L = VESS.sting;
  const wide = (z) => { const t = clamp01(-z / L); return t < 0.16 ? 1.5 + t * 5 : 2.4 * (1 - ((t - 0.16) / 0.84) ** 1.7) + 0.12; };
  return {
    K: 2.1, box: [-2.4, 2.4, -4.6, 4.6, -L - 0.4, 2], blend: 0.4, core: RUDDY[0],
    shapes: [
      { tag: 'sting', hard: true, d: (x, y, z) => { const w = wide(z); return max(abs(y) - w, abs(x) - 0.42 - 0.9 * clamp01((w - abs(y)) / 1.9), z - 0.6, -z - L) * 0.86; } },
      ...[0.3, 0.46, 0.62].flatMap((t) => [-1, 1].map((s) => horn('barb', [0, s * (wide(-t * L) - 0.6), -t * L], [0, s * 0.8, 1], 3.8 - t * 2.4, 0.86))),
      ell('root', [0, 0, 0], [2, 2.4, 1.9], { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'root') return flat(q, GOLD, 0.1);
      if (q.tag === 'barb') return q.shape.along(q.x, q.y, q.z) > 0.6 ? GOLD[4] : flat(q, RUDDY);
      const t = -q.z / L;
      if (t > 0.86) return VENOM[t > 0.94 ? 3 : 2];
      if (abs(q.y) < 0.42 && t > 0.1) return VENOM[t > 0.6 ? 2 : 1];
      return wide(q.z) - abs(q.y) < 0.6 ? GOLD[4] : flat(q, SHELL, 0.1);
    },
  };
};

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const FACE = loft('face', 'y', [[-6.4, 0, 3, 2.6, 2.6, 2.4], [-4, 0, 2.9, 4.4, 3.8, 3.4], [-0.6, 0, 2.4, 6, 4.7, 4.2], [3, 0, 2, 6.7, 4.7, 4.6], [6.4, 0, 1.4, 5.8, 3.8, 4.2], [8.8, 0, 0.8, 3.6, 2.4, 3]]);
const head = () => ({
  K: 2.1, box: [-10, 10, -8.4, 11, -5, 9.4], blend: 1, core: SHELL[0], skin: 1.4,
  shapes: [
    FACE, ell('clypeus', [0, -2.6, 5.6], [3.3, 3.4, 2.2], { hard: true }), ell('brow', [0, 5.4, 5.2], [1.8, 1.6, 1.2], { hard: true }),
    // Eyes like two beans, round the sides of it.
    pair(path('eye', [[5, 7.4, 1.8], [6.9, 5, 2.2], [7, 1.8, 2.6], [5.6, -1.2, 3.2]], 2.5, 1.6, { hard: true })),
    ...[[0, 8.6, 4], [1.5, 9.4, 2.8], [-1.5, 9.4, 2.8]].map((c) => ell('bead', c, 0.86, { hard: true })),
  ],
  paint(q) {
    const { x, y, z } = q;
    if (q.d > 0) return 0;
    if (q.tag === 'eye') {
      if (q.d < -0.7) return EYES[0];
      const c = cellAt(atan2(abs(x) - 3.6, z + 1) * 5, y, 1.7);
      const near = hypot(c.i * 1.7 - 2.4, c.j * 2.94 - 5.2);
      if (near < 1.4) return VENOM[near < 0.8 ? 3 : 2];
      return c.wall < 0.24 ? EYES[0] : toneAt(EYES, clamp01(0.42 + 0.3 * q.ny + 0.24 * q.nz + 0.2 * vnoise(c.i, c.j, 4, 59)));
    }
    if (q.tag === 'bead') return VENOM[2];
    if (q.tag === 'clypeus') return abs(x) < 0.4 + 1.1 * ramp01(-4.6, -1, y) ? SHELL[1] : flat(q, GOLD, 0.16);
    if (q.tag === 'brow') return flat(q, SHELL, 0.1);
    // Gold, with a black blaze that opens out as it goes up.
    if (z < 0.6) return flat(q, SHELL);
    return abs(x) < 0.7 + 0.42 * max(0, y - 2) ? flat(q, SHELL, 0.04) : flat(q, GOLD, 0.04 - (y < -4 ? 0.14 : 0));
  },
});
/** Her jaw on the left: hung at the cheek, and it bites across. This is what makes the paper. */
const jaw = () => ({
  K: 2.2, box: [-7, 3.6, -6.4, 2, -2.4, 7.4], blend: 0.6, core: RUDDY[0],
  shapes: [path('jaw', [[0, 0.2, 0], [1.4, -1.4, 2], [0.8, -3, 3.6], [-2.6, -4, 4.4]], 1.7, 0.95, { hard: true }), ...[[0, -2.2, 3], [-0.8, -3.2, 3.9], [-2, -3.9, 4.3]].map((p) => horn('tooth', p, [-1, -0.3, 0.1], 2.6, 0.95))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? RUDDY[1] : q.shape.along(q.x, q.y, q.z) > 0.62 ? flat(q, RUDDY, 0.1) : flat(q, GOLD, 0.08)),
});
/** A feeler, forward from its elbow or from her brow. */
const feeler = (long, r0, r1, tip) => () => ({
  K: 2, box: [-1.6, 1.6, -1.6, 3, -0.9, long + 1], blend: 0.3, core: SHELL[0],
  shapes: [path('feeler', [[0, 0, 0], [0, tip ? 0.9 : 0, long * 0.5], [0, 0, long]], r0, r1, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : !tip ? flat(q, GOLD, 0.08) : q.z > long - 3 ? GOLD[4] : floor(q.z / 2 + 40) % 2 ? SHELL[1] : SHELL[4]),
});
/** Her crown: a band of paper, written round, that comes up in a point under every barb. */
const crown = () => ({
  K: 2.2, box: [-8.4, 8.4, -2.4, 5.4, -5.6, 5.6], core: PAPER[1], blend: 0.2,
  shapes: [
    { tag: 'band', hard: true, d: (x, y, z) => { const r = hypot(x / 1.16, z); const a = atan2(x / 1.16, z); return max(abs(r - 5) - 0.6, -1.4 - y - 0.16 * abs(x), y - 1 - 2.6 * abs(cos(a * 2.5)) ** 3 - 0.1 * abs(x) + 0.34 * abs(x)); } },
    hoop('rim', [0, -1.2, 0], 5.2, 0.62, 'y', { h: 1 }), ell('cap', [0, -0.8, 0], [4.8, 1.8, 4.4], { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rim' ? flat(q, GOLD, 0.1) : q.tag === 'cap' ? flat(q, SHELL) : written(atan2(q.x, q.z) * 5, q.y + 4, 1.7, 21) ? INK : paper(q, q.y, 0.1)),
});
/** One of its points: a thorn of black shell with a gold root, hooked down both sides, and wet at the end. It stands on its joint. */
const barb = () => carveForm({
  K: 2, box: [-2.6, 2.6, -2.4, 16.8, -2, 2], blend: 0.4, core: SHELL[0],
  shapes: [
    path('thorn', [[0, -1.6, 0], [0, 4, 0], [0, 10, 0], [0, 16, 0]], 1.35, 0.22, { hard: true, pow: 1.3 }), hoop('ring', [0, 0.6, 0], 1.35, 0.5, 'y', { h: 1.2 }),
    ...[4.4, 7.6, 10.6].flatMap((y, i) => [-1, 1].map((s) => horn('hook', [s * 0.7, y, 0], [s, -0.9, 0], 2.8 - i * 0.6, 0.66))),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? flat(q, GOLD, 0.14) : q.tag === 'hook' ? GOLD[3] : q.y > 13 ? VENOM[q.y > 14.6 ? 3 : 2] : q.y < 0.4 ? flat(q, GOLD) : flat(q, SHELL, 0.16)),
});

/* ------------------------------------------------------------ her wings ------------------------------------------------------------ */

const WINGC = [0xb06a1c, 0xd49a3e, 0xe8c272, 0xf4e0ac];
const wing = (i) => () => {
  const long = VESS.span[i];
  const [wide, out] = [[12.4, 2.4], [10.4, 1.4]][i];
  const fore = (t) => 0.7 + out * sin(t ** 0.8 * Math.PI) ** 0.8;
  const aft = (t) => 0.6 + wide * sin(clamp01(t * 0.95) ** 1.2 * Math.PI) ** 0.75;
  return carveForm({
    K: 1.7, box: [-1.6, long + 0.6, -1.3, 1.3, -wide - 1.6, out + 2.2], blend: 0.2, core: WINGC[0],
    shapes: [{ tag: 'wing', hard: true, d(x, y, z) { const t = clamp01(x / long); return max(abs(y) - (z > fore(t) - 1.4 || t < 0.06 ? 0.6 : 0.34), max(z - fore(t), -aft(t) - z, -x - 1.2, x - long) * 0.75); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, z } = q;
      const t = clamp01(x / long);
      if (z > fore(t) - 1.1 || t < 0.05) return RUDDY[t < 0.4 ? 1 : 2];
      if (!i && t > 0.6 && t < 0.71 && z > fore(t) - 2.8) return RUDDY[0];
      const full = fore(t) + aft(t);
      const u = (fore(t) - z) / full;
      const ribs = [0.24, 0.5, 0.76].some((r) => abs(u - r * (0.7 + 0.3 * t) - 0.04 * sin(t * 7 + r * 7)) * full < 0.34);
      const cross = t > 0.3 && t < 0.86 && abs(((t * 3.4 + floor(u * 4) * 0.37) % 1) - 0.5) < 0.022;
      return ribs || cross ? 0x3a1a08 : toneAt(WINGC, 0.1 + 0.9 * t + 0.14 * u);
    },
  });
};

/* ------------------------------------------------------------ her legs ------------------------------------------------------------ */

const thigh = (long) => () => ({
  K, box: [-3, 3, -long - 2.4, 3, -3.2, 3.2], blend: 0.8, core: SHELL[0],
  shapes: [loft('leg', 'y', [[-long - 1, 0, 0, 1.5, 1.5, 1.5], [-long * 0.6, 0, 0, 1.9, 2, 2], [-long * 0.24, 0, 0, 2.2, 2.3, 2.3], [1.8, 0, 0, 1.6, 1.7, 1.7]])],
  paint: (q) => (q.d > 0 ? 0 : q.y < -long + 1.4 ? flat(q, GOLD, 0.06) : flat(q, q.y > -2 ? RUDDY : SHELL, 0.1)),
});
const shin = (long) => () => ({
  K, box: [-2.6, 2.6, -long - 1, 2.6, -4, 3.2], blend: 0.6, core: RUDDY[0],
  shapes: [
    ell('knee', [0, 0, 0], [1.9, 2, 1.9]), path('leg', [[0, 0, 0], [0, -long * 0.3, 0.9], [0, -long * 0.62, 0.5], [0, -long, 0]], 1.7, 0.8, { hard: true }),
    ...[0.3, 0.44, 0.58].map((t) => horn('spur', [0, -long * t, -0.8], [0, -0.7, -1], 3, 0.6)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'spur') return RUDDY[1];
    if (q.tag === 'knee') return flat(q, GOLD, 0.1);
    // Gold to below the middle, and in black socks after that.
    const t = -q.y / long;
    return t < 0.56 ? flat(q, GOLD, 0.04) : flat(q, SHELL, floor(t * 14) % 2 ? 0.2 : 0);
  },
});
const foot = () => ({
  K: 2, box: [-2.4, 2.4, -0.2, 4.4, -2, 5], core: SHELL[0], blend: 0.3,
  shapes: [path('toe', [[0, 3.6, 0], [0, 1.4, 0.4], [0, 1, 2]], 0.95, 0.9), ...[-1, 1].map((s) => path('hook', [[0, 1, 1.6], [s * 1, 1.2, 2.8], [s * 1.4, 0.4, 4.2]], 0.7, 0.4, { hard: true }))],
  paint: (q) => (q.d > 0 ? 0 : flat(q, q.tag === 'hook' ? RUDDY : SHELL, 0.1)),
});

/* ------------------------------------------------------------ and what she has made ------------------------------------------------------------ */

/** A piece of comb, its cells opening downward, twelve of them round about: some are shut, with white silk. */
export const COMB = { cell: 6.6, high: 9 };
const comb = () => {
  const s = COMB.cell;
  const has = (i, j) => hypot(i, j * 1.732) < 2.05;
  return carveForm({
    K: 0.95, box: [-15.4, 15.4, -COMB.high - 1.4, 2.4, -15.4, 15.4], core: PAPER[1],
    shapes: [{
      tag: 'comb', hard: true,
      d(x, y, z) {
        const c = cellAt(x, z, s);
        if (!has(c.i, c.j)) return 1;
        const low = -COMB.high + 1.6 * dice(c.i * 3.1, c.j * 5.3);
        const shut = dice(c.i * 7.7, c.j * 2.9) > 0.6;
        const hollow = c.wall > 0.9 && y < (shut ? low : -2);
        return max(y - 1.4 - 0.4 * sin(x * 0.5) * cos(z * 0.5), low - (shut ? 0.8 * c.wall : 0) - y, hollow ? 0.4 : -0.4 - 0.1);
      },
    }],
    paint(q) {
      if (q.d > 0) return 0;
      const c = cellAt(q.x, q.z, s);
      if (dice(c.i * 7.7, c.j * 2.9) > 0.6 && c.wall > 0.9 && q.ny < -0.3) return toneAt(PAPER, 0.99);
      if (q.ny > 0.4) return written(q.x + 20, q.z + 20, 3.4, 31) ? INK : paper(q, q.z, 0.02);
      return paper(q, q.y * 1.4, c.wall > 0.8 ? -0.36 : 0);
    },
  });
};
const drop = () => carveForm({ K: 1.8, box: [-2.4, 2.4, -2.4, 4.4, -2.4, 2.4], core: VENOM[1], shapes: [ell('drop', [0, 0, 0], [1.9, 1.9, 1.9]), horn('drop', [0, 0.8, 0], [0, 1, 0], 3, 1.1)], paint: (q) => (q.d > 0 ? 0 : VENOM[q.ny > 0.3 ? 3 : q.ny > -0.4 ? 2 : 1]) });
/** One word of what she is told, on the floor. */
const word = () => carveForm({ K: 2, box: [-1.6, 1.6, 0, 0.8, -0.6, 0.6], core: VENOM[2], shapes: [ell('word', [0, 0.3, 0], [1.4, 0.36, 0.46], { hard: true })], paint: (q) => (q.d > 0 ? 0 : VENOM[2]) });

let form = null;
export function vesskirForm() {
  if (form) return form;
  const one = (f) => () => carveForm(f());
  const even = (f) => () => carveEven(f());
  form = joinForms([], 0.05, [
    ['body', even(trunk)], ['ruff', even(ruff)], ['head', even(head)], ['crown', one(crown)], ['barb', barb], ['jawL', one(jaw), { twin: 'jawR' }],
    ['scapeL', one(feeler(VESS.scape, 0.95, 0.8, false)), { twin: 'scapeR' }], ['whipL', one(feeler(19, 0.8, 0.5, true)), { twin: 'whipR' }],
    ...VESS.links.map((_, i) => [`tail${i}`, even(ring(i))]), ['sting', one(sting)],
    ['wingL', wing(0), { twin: 'wingR' }], ['hindL', wing(1), { twin: 'hindR' }], ['trainL', one(strip), { twin: 'trainR' }],
    ...VESS.legs.flatMap((l, i) => [[`thighL${i}`, one(thigh(l.upper)), { twin: `thighR${i}` }], [`shinL${i}`, one(shin(l.lower - 3.4)), { twin: `shinR${i}` }]]), ['nail', one(foot)],
    ['page', page(true)], ['blank', page(false)], ['comb', comb], ['drop', drop], ['word', word],
  ]);
  return form;
}
