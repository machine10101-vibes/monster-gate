import { hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, clamp01, ell, hoop, links, path, shine, slab, toneAt, vnoise } from './giantForm.js';
import { graspForm, hang, hangSkirt, pawForm, ragged, rebody } from './giantBody.js';

/**
 * The dead guard of the Tomb of Riddles, carved on the bodies of src/entities/giantBody.js: a jackal in a gold collar,
 * a priest in his own bandages and the falcon who weighed the hearts. Gold, lapis, turquoise and carnelian, linen gone
 * brown with resin, and eyes with a lamp behind them. Lengths are in the skeleton's units; +z is the way they face.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const GOLD = [0x5c380c, 0x8c5c14, 0xbc861e, 0xe2ae34, 0xfbd460, 0xfff0ac];
export const LAPIS = [0x0b1746, 0x142c74, 0x2044a2, 0x3664cc, 0x6692ea];
export const TURQ = [0x0e5a54, 0x1c867c, 0x2cc0b0, 0x82ecde];
export const CARN = [0x66180c, 0x9a2e18, 0xc84e2c, 0xec8656];
export const LINEN = [0x6c5c40, 0x90805c, 0xb6a47c, 0xd6c8a0, 0xeee4c6, 0xfcf7e4];
const RESIN = [0x3a2c1a, 0x5a4628, 0x7c6440, 0x9e8458, 0xbea476, 0xd8c498];
const FUR = [0x0c0b11, 0x18161f, 0x262430, 0x383644, 0x504e5e, 0x726f80];
const BROWN = [0x3e2616, 0x5c3a22, 0x7c5230, 0x9c6c42, 0xb98656, 0xd2a474];
const PLUME = [0x4a2e16, 0x6e4822, 0x966832, 0xbc8a48, 0xdcb06c, 0xf2d8a0];
const BRONZE = [0x18332c, 0x28524a, 0x3e7462, 0x64987c, 0x9cc49c, 0xdcecc0];
const CEDAR = [0x2a1710, 0x43261a, 0x5e3826, 0x7c4e36, 0x9a6a4c];
const WHITE = 0xfffbe6 | GLOW;
const SUN = 0xffe07a | GLOW;
const LAMP = 0xffb52a | GLOW;
const EMBER = 0xd8701a | GLOW;
const KOHL = 0x0e0c14;

const BUILD = {
  jackal: { W: 12, D: 6.9, belly: 0, arm: 4.3, leg: 5, shoulderX: 16, legX: 5.8, neck: 3.9, K: 1.45 },
  embalmer: { W: 9.8, D: 6.2, belly: 0, arm: 3.6, leg: 4.3, shoulderX: 13.8, legX: 5.2, neck: 3.2, K: 1.45 },
  vizier: { W: 12.2, D: 7.2, belly: 0, arm: 4.3, leg: 5.2, shoulderX: 16.6, legX: 6.2, neck: 4, K: 1.6 },
};

/* ------------------------------------------------------------ cloth, gold and stones ------------------------------------------------------------ */

const LIGHT = { base: 0.52, top: 0.24, front: 0.1, fold: 0.4, mottle: 0.2, size: 4, seed: 501 };
const lit = (ramp, q, more = 0) => toneAt(ramp, shine(q, LIGHT) + more);
export const gold = (q, more = 0) => toneAt(GOLD, 0.5 + q.ny * 0.3 + q.nz * 0.1 + more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 502) - 0.5) * 0.24);
const mod = (v, n) => ((v % n) + n) % n;

/**
 * A broad collar: rows of beads round the neck, `r` out from its edge (0 at the neck to 1 at the hem), `a` round it
 * in beads. Gold at both edges, drops along the hem.
 */
export function collarTone(r, a, more = 0) {
  const row = Math.min(4, Math.floor(r * 5));
  const f = mod(r * 5, 1);
  const bead = mod(a + (row % 2) * 0.5, 1);
  if (f < 0.16) return GOLD[1];
  if (row === 0) return toneAt(GOLD, 0.62 + more);
  if (bead < 0.16) return GOLD[1];
  if (row === 4) return bead > 0.3 && bead < 0.86 ? toneAt(GOLD, 0.7 + more) : TURQ[1];
  return toneAt([LAPIS, TURQ, CARN][row - 1], (row === 1 ? 0.56 : 0.62) + more);
}

/** Pleated linen: `u` round the body in pleats, `t` down it. */
const pleat = (ramp, u, t, more = 0) => toneAt(ramp, 0.62 + Math.sin(u * Math.PI * 2) * 0.24 - t * 0.12 + more);

/** Strips of linen wound round a limb, lapped, coming loose in places over what is dry and black beneath. */
function bandage(q, ramp = RESIN, pitch = 2.1, seed = 511, th = 0.8) {
  const a = Math.atan2(q.x, q.z) / (Math.PI * 2);
  const slant = q.y / pitch + a + Math.sin(a * Math.PI * 4 + q.y * 0.1) * 0.24;
  const i = Math.floor(slant);
  const f = slant - i;
  const r = hash3(i, Math.floor((a + 0.5) * 5), 0, seed);
  if (r > 0.93) return q.d > -0.4 ? 0 : toneAt(FUR, 0.3 + q.ny * 0.2);
  if (q.d > th * (0.3 + 0.7 * f)) return 0;
  if (f < 0.17) return ramp[0];
  // Written on, in small neat letters, from one end to the other.
  if (f > 0.42 && f < 0.72 && hash3(Math.floor(a * 60), i, 1, seed) > 0.72) return ramp[1];
  return toneAt(ramp, 0.42 + f * 0.28 + (r - 0.5) * 0.3 + q.ny * 0.1);
}

/** Feathers in rows down a wing: `u` across it and `v` down it, both in units, `t` 0 at the top to 1 at the tips. */
export function featherTone(u, v, t, k = 1) {
  const row = t < 0.42 ? 2.6 : 7;
  const wide = t < 0.42 ? 2 : 2.7;
  const j = Math.floor(v / row);
  const s = mod(u + (j % 2) * wide * 0.5, wide) / wide - 0.5;
  const f = mod(v, row) / row;
  if (f > 0.9 - Math.abs(s) * 0.5 && f > 0.6) return GOLD[0];
  if (Math.abs(s) < 0.09) return GOLD[4];
  if (t > 0.42) {
    // The long flight feathers: gold, barred in lapis, turquoise at the root.
    const bar = mod(v, 3.5) / 3.5;
    return bar < 0.36 ? toneAt(LAPIS, 0.5 + s * 0.4 * k) : toneAt(GOLD, 0.62 + s * 0.4 * k - (t - 0.42) * 0.2);
  }
  return t > 0.3 ? toneAt(TURQ, 0.6 + s * 0.4) : t > 0.17 ? toneAt(LAPIS, 0.56 + s * 0.4) : toneAt(GOLD, 0.66 + s * 0.4);
}

/** Letters of the tomb: an eye, a wave, a reed, a bird's foot. True on the strokes; `u` across, `v` down, a glyph every 3. */
export function glyph(u, v, s = 0) {
  const i = Math.floor(v / 3);
  const f = mod(v, 3) - 1.5;
  const a = Math.abs(u);
  if (Math.abs(f) > 1.15) return false;
  const kind = Math.floor(hash3(i, s, 0, 521) * 5);
  if (kind === 0) return Math.abs(Math.hypot(u * 0.8, f * 1.3) - 0.9) < 0.3 || Math.hypot(u, f) < 0.3;
  if (kind === 1) return Math.abs(f - Math.abs(mod(u + 8, 1.6) - 0.8) * 0.9 + 0.3) < 0.3 && a < 1.3;
  if (kind === 2) return (Math.abs(u + 0.4) < 0.26) || (Math.abs(f + 0.7) < 0.3 && u > -0.4 && u < 0.9);
  if (kind === 3) return Math.abs(a - (f + 1) * 0.5) < 0.28 || a < 0.2;
  return (Math.abs(f) < 0.26 && a < 1.2) || (Math.abs(f - 0.8) < 0.26 && a < 0.7);
}

/** A scarab about `c`, `r` long: a boss for a belt, a brooch. Shapes, and the paint for them. */
export const scarabShapes = (c, r) => [
  ell('scarab', [c[0], c[1], c[2]], [r * 0.72, r * 0.86, r * 0.5]), ell('scarab', [c[0], c[1] + r * 0.86, c[2]], [r * 0.5, r * 0.3, r * 0.36]),
  ...both((k) => [0.5, 0, -0.5].map((y, i) => path('leg', [[c[0] + k * r * 0.5, c[1] + y * r, c[2]], [c[0] + k * r * 1.05, c[1] + (y + 0.2 * (1 - i)) * r, c[2]], [c[0] + k * r * 1.16, c[1] + (y + 0.34 * (1 - i) - 0.1) * r, c[2]]], r * 0.13, r * 0.08, { hard: true }))),
];
export function scarabPaint(q, c, r) {
  if (q.d > 0) return 0;
  if (q.tag === 'leg') return GOLD[3];
  const x = q.x - c[0];
  const y = q.y - c[1];
  if (Math.abs(x) < r * 0.08 && y < r * 0.4) return GOLD[4];
  if (Math.abs(y - r * 0.44) < r * 0.09) return GOLD[4];
  return toneAt(LAPIS, 0.55 + q.ny * 0.3 + q.nz * 0.1);
}

/* ------------------------------------------------------------ heads ------------------------------------------------------------ */

/** A striped headcloth: two lappets down the front, a tail behind. Shapes. */
const lappets = (long, r = 2.4) => both((k) => path('lappet', [[k * 5.6, 9, -0.6], [k * 6.6, 2, 0.6], [k * 6, -4, 4], [k * 5.2, -long, 6.4]], r, r * 0.86, { hard: true, flat: 1.15 }));

const jackalHead = (K) => carveForm({
  K, box: [-11, 11, -11, 32, -12, 18], blend: 1, shell: 0.6, core: FUR[0],
  shapes: [
    ell('skull', [0, 9, -0.6], [5.4, 5.6, 6.2]),
    path('snout', [[0, 7.6, 3], [0, 5.6, 9], [0, 4.2, 14.4]], 3.9, 1.9),
    path('jaw', [[0, 3.6, 2.4], [0, 2.4, 8], [0, 2, 12.4]], 2.8, 1.2),
    ell('nose', [0, 5, 15.4], [1.5, 1.2, 1.2]),
    path('brow', [[-4.4, 10.4, 2.4], [-1.8, 10, 5], [0, 9, 5.8], [1.8, 10, 5], [4.4, 10.4, 2.4]], 0.9, 0.9),
    ...both((k) => [
      path('ear', [[k * 3.4, 12.6, -1.6], [k * 4.8, 20, -2.2], [k * 5.6, 28.6, -2.6]], 2.9, 0.5, { flat: 0.72, hard: true }),
      ell('cheek', [k * 3.6, 6.8, 2.4], [2, 2.4, 2.8]),
      path('fang', [[k * 1.3, 3.8, 12.4], [k * 1.5, 1.6, 12.8]], 0.56, 0.2, { hard: true }),
    ]),
    ell('cloth', [0, 8.6, -3.6], [6.6, 7.4, 5]),
    ell('cloth', [0, 0.6, -5], [5.8, 6.6, 3.6]),
    ...lappets(8),
    hoop('band', [0, 12.6, -1.6], 5.6, 0.85, 'y', { h: 1.4 }),
    hoop('ring', [6.1, 16.4, -1.7], 1.5, 0.45, 'z'),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (d > 0) return 0;
    const ax = Math.abs(x);
    if (tag === 'band' || tag === 'ring') return gold(q, 0.1);
    if (tag === 'fang') return LINEN[5];
    if (tag === 'lappet' || tag === 'cloth') {
      if (tag === 'lappet' && y < -5.8) return y < -7 ? GOLD[2] : GOLD[4];
      const run = tag === 'lappet' ? y : y * 0.8 + z * 0.7;
      return mod(run, 2.7) < 1.1 ? gold(q, 0.02) : toneAt(LAPIS, 0.4 + q.ny * 0.24 - q.crease * 0.2);
    }
    if (tag === 'ear') return q.nz > 0.35 && ax > 2.6 ? toneAt(CARN, 0.26 + (q.shape.along(x, y, z)) * 0.2) : lit(FUR, q);
    if (z > 1) {
      // Lamps for eyes, rimmed in gold paint drawn out toward the ear.
      const u = ax - 3.1;
      const v = y - 8.6 - u * 0.16;
      const e = Math.abs(v) / (0.95 - Math.min(1, (u / 1.7) ** 2) * 0.7);
      if (Math.abs(u) < 1.6 && e < 1.7 && z > 2.4) return e > 1 ? GOLD[4] : Math.abs(u) < 0.6 ? WHITE : SUN;
      if (u > 1.4 && u < 3.6 && Math.abs(v) < 0.4) return GOLD[4];
      if (tag === 'nose') return FUR[0];
      if (z > 7 && Math.abs(y - 3.5 - (14 - z) * 0.06) < 0.42) return FUR[0];
      if (ax < 0.5 && z > 5 && y > 5) return FUR[4];
    }
    return lit(FUR, q, 0.05);
  },
});

/** The Embalmer's mask: gold, a king's calm face with kohl round the eyes, and a smile somebody painted on later. */
const embalmerHead = (K) => carveForm({
  K, box: [-11, 11, -10, 22, -13, 10], blend: 1, shell: 0.9, core: RESIN[0],
  shapes: [
    ell('wrap', [0, 9, -2], [6.4, 7, 7]),
    ell('wrap', [0, 1.4, -2], [4.6, 5, 4.8]),
    ell('mask', [0, 8.2, 1.2], [5.3, 6.4, 5.4], { hard: true }),
    ell('mask', [0, 3.4, 2.6], [3.6, 3.6, 4], { hard: true }),
    ell('nose', [0, 6.6, 6.6], [0.85, 2.2, 1.3], { hard: true }),
    path('beard', [[0, -0.2, 5.6], [0, -4, 6.6], [0, -7, 7.6]], 0.95, 1.15, { hard: true }),
    ...both((k) => ell('ear', [k * 5.6, 7.2, 0.4], [0.9, 2, 1.3], { hard: true })),
    hoop('band', [0, 12.8, -0.8], 6, 0.9, 'y', { h: 1.3 }),
    path('cobra', [[0, 12.6, 5.2], [0, 15.4, 6.6], [0, 17.4, 5.4], [0, 18.6, 6.6]], 1.05, 0.7, { hard: true, flat: 1.4 }),
    ...both((k) => path('strip', [[k * 3, 3, -6], [k * 5, -2, -8], [k * 4.4, -8, -8.6]], 1, 0.7, { hard: true, flat: 1.6 })),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    const ax = Math.abs(x);
    if (tag === 'wrap') return bandage(q, RESIN, 2, 512);
    if (d > 0) return 0;
    if (tag === 'strip') return toneAt(RESIN, 0.6 + Math.sin(y * 1.2) * 0.14);
    if (tag === 'band') return Math.abs(y - 12.8) < 0.5 && mod(Math.atan2(x, z) * 5, 2) < 1 ? LAPIS[3] : gold(q, 0.06);
    if (tag === 'cobra') return y > 15.6 && z > 5.8 && ax < 0.6 ? CARN[2] : gold(q, 0.1);
    if (tag === 'beard') return mod(y, 1.6) < 0.6 ? GOLD[1] : LAPIS[2];
    if (tag === 'mask' || tag === 'nose') {
      if (z < 1) return gold(q, -0.1);
      const u = ax - 2.4;
      const v = y - 7.6 - u * 0.1;
      const e = Math.abs(v) / (0.9 - Math.min(1, (u / 1.6) ** 2) * 0.7);
      if (Math.abs(u) < 1.5 && e < 1) return Math.abs(u) < 0.55 ? KOHL : LAMP;
      if ((Math.abs(u) < 1.8 && e < 1.9) || (u > 1.4 && u < 3 && Math.abs(v + 0.1) < 0.36)) return KOHL;
      if (Math.abs(u - 0.2) < 1.7 && Math.abs(y - 9.7 + u * 0.16) < 0.36) return KOHL;
      // The smile, in red, wider than the mouth it was painted over and not quite straight.
      const lip = 3 + ax * ax * 0.16 + x * 0.05;
      if (ax < 3.5 && Math.abs(y - lip) < 0.46) return CARN[1];
      if (ax < 2.6 && Math.abs(y - lip + 0.7) < 0.3) return KOHL;
      // A crack from the brow down.
      if (Math.abs(x - 2.4 - Math.sin(y * 1.4) * 0.5) < 0.2 && y > 8.6) return GOLD[0];
      return gold(q, 0.06);
    }
    return gold(q);
  },
});

/** The Vizier's: a falcon, dark-moustached, under a nemes of gold and lapis with the sun standing on it. */
const vizierHead = (K) => carveForm({
  K, box: [-15, 15, -11, 36, -12, 15], blend: 1, shell: 0.6, core: PLUME[0],
  shapes: [
    ell('face', [0, 8.6, 0.4], [5.7, 6.2, 6.2]),
    ell('face', [0, 4, 1.6], [4.6, 4, 4.4]),
    path('beak', [[0, 7.8, 5.4], [0, 7.4, 9.4], [0, 5.2, 11.6], [0, 2.6, 11]], 2.4, 0.4, { hard: true }),
    path('beak', [[0, 4.8, 5], [0, 4.2, 8.6]], 1.5, 0.7, { hard: true }),
    path('brow', [[-5, 10.8, 2.6], [-2.6, 10.6, 5.4], [0, 9.4, 6.4], [2.6, 10.6, 5.4], [5, 10.8, 2.6]], 1, 1),
    ell('cloth', [0, 9.6, -3], [7.2, 7.8, 5.8]),
    ell('cloth', [0, 0.4, -5.4], [6.2, 7, 3.6]),
    ...both((k) => ell('cloth', [k * 5.6, 8.4, -1.6], [3, 6, 3.2], { rot: [0, 0, k * 0.16] })),
    ...lappets(9, 2.7),
    hoop('band', [0, 12.6, -0.8], 6.6, 0.95, 'y', { h: 1.4, sq: 1.04 }),
    // The sun on his brow, between two plumes, with a cobra reared in front of it.
    ell('disc', [0, 25, -0.6], [7.2, 7.2, 1.5], { hard: true }),
    hoop('rim', [0, 25, -0.6], 7.2, 1, 'z'),
    path('cobra', [[0, 13, 5.6], [0, 16, 7.4], [0, 18.6, 5.8], [0, 20.4, 7.4]], 1.25, 0.8, { hard: true, flat: 1.5 }),
    ...both((k) => path('plume', [[k * 3, 13, -2.4], [k * 8, 19, -3], [k * 10.6, 27, -3], [k * 9.6, 33.4, -2.4]], 2.1, 1.1, { hard: true, flat: 0.8 })),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (d > 0) return 0;
    const ax = Math.abs(x);
    if (tag === 'disc') { const r = Math.hypot(x, y - 25); return r < 2.6 ? WHITE : r < 5.2 ? SUN : LAMP; }
    if (tag === 'rim' || tag === 'band') return tag === 'band' && Math.abs(y - 12.6) < 0.5 && mod(Math.atan2(x, z) * 5, 2) < 1 ? CARN[2] : gold(q, 0.12);
    if (tag === 'cobra') return y > 16 && z > 6.4 && ax < 0.7 ? TURQ[2] : gold(q, 0.1);
    if (tag === 'plume') { const t = q.shape.along(x, y, z); return mod(t * 7, 1) < 0.4 ? toneAt(LAPIS, 0.6 + q.nz * 0.2) : gold(q, 0.04); }
    if (tag === 'lappet' || tag === 'cloth') {
      if (tag === 'lappet' && y < -7) return y < -8.2 ? GOLD[2] : GOLD[4];
      const run = tag === 'lappet' ? y : y * 0.8 + z * 0.7;
      return mod(run, 2.9) < 1.3 ? gold(q, 0.02) : toneAt(LAPIS, 0.46 + q.ny * 0.26 - q.crease * 0.2);
    }
    if (tag === 'beak') return q.shape.along(x, y, z) > 0.55 ? FUR[1] : toneAt(GOLD, 0.44 + q.ny * 0.3);
    if (z > 1) {
      const u = ax - 3.4;
      const v = y - 8.6;
      const e = Math.hypot(u, v);
      if (e < 1.5) return e < 0.62 ? WHITE : e < 1.15 ? SUN : KOHL;
      // The falcon's mark: a dark stroke down the cheek and a curl run back from it.
      if (ax > 3 && ax < 4.6 && y < 7.4 && y > 1.6) return FUR[1];
      if (u > 1.2 && Math.abs(v + 0.4) < 0.5) return FUR[1];
    }
    // Small feathers, dark over the crown and pale at the throat.
    const f = hash3(Math.floor(Math.atan2(x, z) * 7), Math.floor(y * 0.9), 0, 531);
    return toneAt(PLUME, (y > 9.6 ? 0.2 : y < 5 ? 0.76 : 0.5) + (f - 0.5) * 0.24 + q.ny * 0.12);
  },
});

/* ------------------------------------------------------------ what they carry ------------------------------------------------------------ */

const wrap = (y, a, ramp = LINEN) => {
  const f = mod(y / 1.6 + a / (Math.PI * 2), 1);
  return f < 0.24 ? ramp[0] : toneAt(ramp, 0.3 + f * 0.4);
};

/** The Jackal's khopesh: bronze gone green, straight from the guard and then hooked round, bright along the outside. */
const HOOK = [[0, 9, 0], [0, 19, -0.6], [0, 24, 3.6], [0, 31, 7.2], [0, 38, 5.4], [0, 43, 0], [0, 45, -3.6]];
const paintKhopesh = (K) => carveForm({
  K, box: [-4, 4, -11, 49, -8, 13], shell: 0.4, blend: 0.6, core: BRONZE[1],
  shapes: [
    path('grip', [[0, -8, 0], [0, 7, 0]], 1.35, 1.35), ell('knob', [0, -9, 0], [1.9, 1.6, 1.9], { hard: true }),
    slab('guard', [0, 8, 0], [1.7, 1.1, 3.4], 0.6), hoop('knob', [0, 10.4, 0], 1.6, 0.7),
    path('blade', HOOK, 2.7, 1.7, { hard: true, flat: 0.36 }),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (tag === 'grip') return d > 0.3 ? 0 : wrap(y, Math.atan2(x, z), RESIN);
    if (d > 0) return 0;
    if (tag === 'knob' || tag === 'guard') return gold(q, 0.04);
    // The middle of the blade, to tell the outside of the hook from the inside.
    let mz = 0;
    for (let i = 0; i < HOOK.length - 1; i++) if (y >= HOOK[i][1] && y <= HOOK[i + 1][1]) mz = HOOK[i][2] + ((y - HOOK[i][1]) / (HOOK[i + 1][1] - HOOK[i][1])) * (HOOK[i + 1][2] - HOOK[i][2]);
    if (y > 20 && z > mz + 1.1) return BRONZE[5];
    if (y > 42) return BRONZE[5];
    if (Math.abs(x) > 0.5 && y > 12 && y < 20 && glyph(z, y, 3)) return GOLD[3];
    if (Math.abs(z - mz) < 0.34 && y > 20) return GOLD[2];
    return toneAt(BRONZE, 0.42 + (vnoise(y * 0.3, z * 0.4, 0, 532) - 0.5) * 0.6);
  },
});

/** Horemkhu's staff: gold from end to end, an ankh at its head with a small sun in the loop, wings spread under it. */
const paintSunStaff = (K) => {
  const L = 46;
  return carveForm({
    K, box: [-13, 13, -16, L + 21, -5, 5], shell: 0.4, blend: 0.6, core: GOLD[1],
    shapes: [
      path('rod', [[0, -14, 0], [0, L, 0]], 1.15, 1.3), ell('knob', [0, -14, 0], [1.9, 1.7, 1.9], { hard: true }),
      ...[12, 24, L - 4].map((y) => hoop('ring', [0, y, 0], 1.35, 0.8, 'y', { h: 1.4 })),
      hoop('loop', [0, L + 13, 0], 4.6, 1.15, 'z', { sq: 1 }), path('loop', [[0, L, 0], [0, L + 8, 0]], 1.3, 1.3, { hard: true }), path('loop', [[-6.4, L + 6.6, 0], [6.4, L + 6.6, 0]], 1.2, 1.2, { hard: true }),
      ell('sun', [0, L + 13, 0], [2.9, 2.9, 2.2], { hard: true }),
      ...both((k) => [0, 1, 2, 3].map((i) => path('wing', [[k * 1, L + 0.6 - i * 1.5, 0], [k * (6 - i * 0.5), L + 2.6 - i * 2.2, -0.4], [k * (11.4 - i * 1.6), L + 1.4 - i * 3, -0.8]], 1.15, 0.6, { hard: true, flat: 1.2 }))),
    ],
    paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'sun') return d > 0 ? 0 : Math.hypot(x, y - L - 13) < 1.5 ? WHITE : SUN;
      if (tag === 'rod' && y > -6 && y < 9) return d > 0.35 ? 0 : wrap(y, Math.atan2(x, z), LINEN);
      if (d > 0) return 0;
      if (tag === 'wing') { const t = q.shape.along(x, y, z); return mod(t * 6, 1) < 0.4 ? toneAt(LAPIS, 0.6) : gold(q, 0.04); }
      if (tag === 'rod' && y > 26 && y < 40 && q.nz > 0.3 && glyph(x * 1.2, y, 5)) return LAPIS[1];
      return tag === 'ring' ? toneAt(LAPIS, 0.6 + q.ny * 0.3) : gold(q);
    },
  });
};

/* ------------------------------------------------------------ the three of them ------------------------------------------------------------ */

function entomb(parts, piece, key, { head, worn, bare, ...body }) {
  const B = BUILD[key];
  rebody(parts, piece, B, {
    shell: 1.3,
    core: FUR[0],
    head: () => head(B.K + 0.22),
    paint: (part, k, q) => {
      q.W = B.W;
      const c = worn(part, k, q, B);
      return c < 0 ? 0 : c || (q.d > 0 ? 0 : bare(part, k, q));
    },
    ...body,
  });
  parts.eyes = parts.head;
  parts.flames = [];
  return B;
}
/** A broad collar over the shoulders of a torso: how far out from the neck a point is, 0 to 1. */
function collar(q, r0, r1, th = 1.1, y0 = 15) {
  if (q.y < y0 || q.d > th) return 0;
  const r = Math.hypot(q.x, (q.z + 0.6) * 1.15, (25.4 - q.y) * 0.86);
  if (r < r0 || r > r1) return 0;
  return collarTone((r - r0) / (r1 - r0), Math.atan2(q.x, q.z) * 7, q.ny * 0.2 - 0.06);
}
/** Bands of gold round a limb: `at` the middle of each, `h` half its width; a stone set in the front of it. */
function bands(q, at, h = 1.3, stone = LAPIS, th = 1.1) {
  for (const y of at) {
    const e = Math.abs(q.y - y);
    if (e < h) return q.d > th ? -1 : e < h - 0.5 && mod(Math.atan2(q.x, q.z) * 4, 2) < 1.1 ? toneAt(stone, 0.6 + q.ny * 0.2) : gold(q, 0.06);
  }
  return 0;
}
const handTag = (q) => q.tag === 'finger' || q.tag === 'thumb' || q.tag === 'hand';

export function jackalExtras(parts, piece) {
  const B = entomb(parts, piece, 'jackal', {
    head: jackalHead,
    shin: pawForm,
    extra: (part, k) => {
      if (part !== 'foreArm') return [];
      const u = BUILD.jackal.arm / 4.9;
      return [0, 1, 2, 3].map((i) => path('claw', [[k * 3.2 * u, -14, (i - 1.5) * 2.05 * u], [k * 4 * u, -16.4, (i - 1.5) * 2.05 * u]], 0.72 * u, 0.2, { hard: true }));
    },
    bare: (part, k, q) => {
      if (q.tag === 'claw' || (part === 'shin' && q.tag === 'toe' && q.nz > 0.8)) return GOLD[3];
      if (part === 'torso' && Math.abs(q.nx) > 0.45 && q.y > 8 && q.y < 17 && Math.abs(mod(q.y + Math.abs(q.z) * 0.4, 2.6) - 1.3) < 0.38) return lit(FUR, q, -0.14);
      return lit(FUR, q, 0.04);
    },
    worn: (part, k, q) => {
      if (part === 'torso') {
        const c = collar(q, 5, 11.4);
        if (c) return c;
        if (q.y > -0.6 && q.y < 3.6) return q.d > 1.2 ? -1 : q.y > 2.8 || q.y < 0.2 ? GOLD[4] : mod(Math.atan2(q.x, q.z) * 6, 2) < 1.2 ? toneAt(LAPIS, 0.6) : gold(q);
        // Two straps up from the belt to a winged sun over the breastbone.
        if (q.nz > 0 && q.y > 3 && q.y < 15 && Math.abs(Math.abs(q.x) - 2.2 - (q.y - 3) * 0.36) < 0.9) return q.d > 0.7 ? 0 : gold(q, -0.04);
      }
      if (part === 'thigh' && q.y > -13) return q.d > 0 ? 0 : LINEN[3];
      if (part === 'upperArm') return bands(q, [-7.6], 1.7, TURQ);
      if (part === 'foreArm' && !handTag(q) && q.tag !== 'claw') {
        // Bracers of gold plate, ridged, lapis at both ends.
        if (q.y < -10.8 || q.y > -3) return 0;
        if (q.d > 0.95) return -1;
        return q.y > -4 || q.y < -9.8 ? toneAt(LAPIS, 0.6) : mod(q.y, 1.5) < 0.42 ? GOLD[1] : gold(q, 0.04);
      }
      if (part === 'shin') return q.tag === 'leg' || q.tag === 'calf' || q.tag === 'knee' ? bands(q, [-10.6, -2], 1.5, CARN) : 0;
      return 0;
    },
  });
  // A pleated kilt of linen with a gold hem, and a stiff apron of lapis and gold down the front of it.
  hangSkirt(parts, piece, 'kilt', {
    len: 19, flare: 3.4, open: 0, layers: [
      { out: 1, thick: 1, hem: (a) => (Math.abs(a) < 0.5 ? 20 - Math.abs(a) * 7 : 0), paint: (p) => {
        const u = p.a * 9;
        if (p.hem < 1.2 || Math.abs(p.a) > 0.4) return GOLD[4];
        const row = mod(p.h, 3.2);
        return row < 0.6 ? GOLD[1] : mod(u + Math.floor(p.h / 3.2) * 0.8, 1.6) < 0.4 ? GOLD[3] : toneAt([LAPIS, CARN, TURQ][mod(Math.floor(p.h / 3.2), 3)], 0.6);
      } },
      { out: -0.4, thick: 1.1, hem: (a) => 16.6 + Math.cos(a) * 1.4, folds: 26, deep: 0.3, paint: (p) => (p.hem < 1.4 ? (p.hem < 0.5 ? GOLD[2] : GOLD[4]) : pleat(LINEN, p.a * 4.1, p.t)) },
    ],
  });
  // A brush of black tail, tipped with a gold cap.
  parts.cape = hang(parts.body, piece, 'tail', () => carveForm({
    K: B.K, box: [-4, 4, -27, 3, -13, 3], shell: 0.7, core: FUR[0], shapes: [path('tail', [[0, 0, 0], [0, -6, -5], [0, -14, -8], [0, -23, -8.6]], 1.7, 2.3), ell('cap', [0, -24.6, -8.6], [1.6, 1.7, 1.6], { hard: true })],
    paint: (q) => (q.tag === 'cap' ? (q.d > 0 ? 0 : GOLD[4]) : q.d > 0.7 * hash3(Math.floor(q.x), Math.floor(q.y / 2.4), Math.floor(q.z), 541) ? 0 : lit(FUR, q, (hash3(Math.floor(Math.atan2(q.x, q.z + 7) * 5), Math.floor(q.y / 2.4), 0, 542) - 0.5) * 0.3)),
  }), 0, 2, -(B.D * 0.86));
  parts.sword.add(piece('khopesh', () => paintKhopesh(B.K + 0.15)));
}

export function embalmerExtras(parts, piece) {
  const B = entomb(parts, piece, 'embalmer', {
    head: embalmerHead,
    hands: [undefined, graspForm(BUILD.embalmer.arm, 1, 2.4, 2.2)],
    bare: (part, k, q) => bandage(q, RESIN, 2.1, part === 'torso' ? 513 : 514 + k),
    worn: (part, k, q) => {
      if (handTag(q)) return q.d > 0 ? -1 : q.shape.along && q.shape.along(q.x, q.y, q.z) > 0.84 ? GOLD[3] : bandage(q, RESIN, 1.5, 517, 0.4) || -1;
      if (part === 'torso') {
        const c = collar(q, 4.6, 9.8, 1);
        if (c) return c;
        // His own name, on a strip down the front.
        if (q.nz > 0.35 && Math.abs(q.x) < 1.9 && q.y > 3 && q.y < 17) return q.d > 1.1 ? -1 : Math.abs(q.x) > 1.3 ? GOLD[3] : glyph(q.x * 1.3, q.y * 1.2, 7) ? LAPIS[1] : LINEN[4];
        // Bands of red tied across the wrappings, crossing at the back.
        for (const m of [-1, 1]) if (q.nz < 0.2 && Math.abs(q.y - 13 - m * q.x * 0.8) < 0.7) return q.d > 1 ? 0 : CARN[1];
      }
      const c = bandage(q, RESIN, 2.1, part === 'torso' ? 513 : 514 + k);
      return c || (q.d > -0.4 ? -1 : 0);
    },
  });
  // Bandage come loose at the hips, in strips, over an apron with his hooks rolled in it.
  hangSkirt(parts, piece, 'strips', {
    len: 30, flare: 3, open: 0, layers: [
      { out: 1.1, thick: 0.9, hem: (a) => (Math.abs(a) < 0.62 ? 21 - Math.abs(a) * 6 : 0), paint: (p) => {
        if (p.hem < 1 || Math.abs(p.a) > 0.54) return CARN[1];
        const u = mod(p.a * 9 + 40, 1.9) - 0.95;
        // Bronze hooks and knives in a row of loops.
        if (p.h > 5 && p.h < 14 && Math.abs(u) < 0.3) return p.h < 7 ? CEDAR[2] : BRONZE[4];
        return Math.abs(p.h - 7.6) < 0.5 ? LINEN[1] : toneAt(LINEN, 0.4 + (vnoise(p.a * 5, p.h * 0.4, 0, 543) - 0.5) * 0.5);
      } },
      { out: 0, thick: 1.1, hem: (a) => { const i = Math.floor(a * 7 + 40); return hash3(i, 0, 0, 544) > 0.24 ? 14 + hash3(i, 1, 0, 544) * 15 : 8; }, folds: 13, deep: 0.5, paint: (p) => {
        const e = mod(p.a * 7, 1);
        return e < 0.14 ? RESIN[0] : p.hem < 0.7 ? RESIN[5] : mod(p.h + Math.floor(p.a * 7) * 1.7, 2.3) < 0.4 ? RESIN[1] : toneAt(RESIN, 0.56 + p.fold * 0.2 - p.t * 0.14 + (hash3(Math.floor(p.a * 7 + 40), Math.floor(p.h / 5), 0, 545) - 0.5) * 0.3);
      } },
    ],
  });
  hang(parts.body, piece, 'scarab', () => carveForm({ K: B.K + 0.3, box: [-4, 4, -3.4, 4, -1.4, 2.4], blend: 0.5, core: LAPIS[0], shapes: scarabShapes([0, 0, 0], 2.7), paint: (q) => (q.z < -1 ? 0 : scarabPaint(q, [0, 0, 0], 2.7)) }), 0, 2.4, B.D + 1.2);
  // A canopic jar at his hip, its lid somebody's head.
  hang(parts.body, piece, 'jar', () => carveForm({
    K: B.K, box: [-4, 4, -10, 7, -4, 4], blend: 0.7, core: LINEN[1],
    shapes: [ell('jar', [0, -3.6, 0], [2.9, 4.4, 2.9]), ell('jar', [0, -7, 0], [2.2, 2, 2.2]), hoop('band', [0, 0.4, 0], 2.1, 0.6), ell('lid', [0, 2.6, 0], [1.9, 2.1, 2]), ell('lid', [0, 2, 1.8], [0.8, 0.8, 1.4]), ...both((k) => path('lid', [[k * 1, 4, -0.2], [k * 1.4, 6, -0.4]], 0.6, 0.2, { hard: true }))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'lid' ? toneAt(FUR, 0.4 + q.ny * 0.3) : q.tag === 'band' ? GOLD[4] : q.nz > 0.4 && Math.abs(q.x) < 1.2 && glyph(q.x * 1.3, q.y * 1.2, 9) ? LAPIS[2] : toneAt(LINEN, 0.6 + q.ny * 0.24)),
  }), -(B.W * 0.96), 0.4, 1.4);
  // The censer: a pierced ball of gold on three chains, the light in it leaking out as beetles would.
  parts.gun = hang(parts.handL, piece, 'censer', () => carveForm({
    K: B.K + 0.25, box: [-6, 6, -6, 13, -6, 6], blend: 0.5, shell: 0.3, core: LAMP & 0xffffff,
    shapes: [
      ell('ball', [0, 0, 0], [3.5, 3.3, 3.5]), hoop('band', [0, 0.2, 0], 3.5, 0.6), ell('foot', [0, -3.6, 0], [1.6, 0.9, 1.6], { hard: true }), ell('foot', [0, 3.6, 0], [1.3, 0.9, 1.3], { hard: true }),
      ...[0, 1, 2].flatMap((i) => { const a = (i / 3) * Math.PI * 2; return links('link', [Math.sin(a) * 3.4, 0.8, Math.cos(a) * 3.4], [0, 10.8, 0], -0.4, 0.6); }),
      ...both((k) => path('foot', [[k * 1, -4, 0], [k * 2, -5.2, 0]], 0.5, 0.3, { hard: true })),
    ],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag !== 'ball') return gold(q, 0.1);
      // Pierced in rows of eyes.
      const a = mod(Math.atan2(q.x, q.z) * 2.2 + (q.y > 0 ? 0.5 : 0), 1) - 0.5;
      const e = Math.hypot(a * 2.6, (Math.abs(q.y) - 1.7) * 0.9);
      return e < 0.62 ? (e < 0.3 ? WHITE : LAMP) : gold(q);
    },
  }), 0.4, -10.4, 0);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
  parts.sword.visible = false;
}

export function vizierExtras(parts, piece) {
  const B = entomb(parts, piece, 'vizier', {
    head: vizierHead,
    hands: [graspForm(BUILD.vizier.arm, -1, 3, 4.4)],
    bare: (part, k, q) => {
      if (part === 'foreArm' && handTag(q) && q.shape.along && q.shape.along(q.x, q.y, q.z) > 0.8) return GOLD[4];
      return lit(BROWN, q, 0.04);
    },
    worn: (part, k, q) => {
      if (part === 'torso') {
        const c = collar(q, 5.4, 13.6, 1.3);
        if (c) return c;
        if (q.y > -1 && q.y < 4) return q.d > 1.3 ? -1 : q.y > 3.2 || q.y < -0.2 ? GOLD[4] : mod(Math.atan2(q.x, q.z) * 6, 2) < 1.2 ? toneAt(CARN, 0.6) : gold(q);
        // A close robe of white linen, pleated fine, crossed over the chest.
        if (q.y < 25 && q.tag !== 'neck') {
          if (q.d > 0.7) return -1;
          const cross = Math.abs(q.y - 13 - q.x * 0.9);
          if (q.nz > 0 && cross < 0.6) return LAPIS[2];
          if (q.nz > 0 && cross < 1.2) return GOLD[4];
          return pleat(LINEN, (q.y * 0.5 + q.x * 0.5) * 0.7, 0, 0.08 + q.ny * 0.1 - q.crease * 0.2);
        }
      }
      if (part === 'thigh') return q.d > 0 ? 0 : LINEN[3];
      if (part === 'upperArm') return bands(q, [-9], 1.8, TURQ, 1.2) || (q.y > -7 ? (q.d > 0.7 ? -1 : pleat(LINEN, q.y * 0.4, 0, 0.08 - q.crease * 0.2)) : 0);
      if (part === 'foreArm' && !handTag(q)) {
        if (q.y < -11 || q.y > -2.4) return 0;
        if (q.d > 1) return -1;
        return q.y > -3.4 || q.y < -10 ? toneAt(LAPIS, 0.6) : q.nz > 0.3 && Math.abs(q.x) < 1.4 && glyph(q.x, q.y, 8) ? LAPIS[2] : gold(q, 0.04);
      }
      if (part === 'shin') return q.tag === 'toe' || q.tag === 'foot' || q.tag === 'heel' ? (q.d > 0 ? -1 : q.y < -20.4 || Math.abs(q.z - 3.4) < 0.9 ? GOLD[3] : 0) : 0;
      return 0;
    },
  });
  parts.head.scale.setScalar(1.1);
  // White linen to the ankle in fine pleats, a lapis sash, and a gold apron with the weighing cut into it.
  hangSkirt(parts, piece, 'robe', {
    len: 38, flare: 4, open: 0.5, layers: [
      { out: 1.2, thick: 1.1, hem: (a) => (Math.abs(a) < 0.46 ? 30 - Math.abs(a) * 8 : 0), paint: (p) => {
        if (p.hem < 1.4 || Math.abs(p.a) > 0.38) return GOLD[4];
        if (p.hem < 3.4) return mod(p.a * 12, 1) < 0.5 ? TURQ[2] : CARN[2];
        return glyph(mod(p.a * 9 + 1.6, 3.2) - 1.6, p.h, Math.floor((p.a * 9 + 1.6) / 3.2) + 12) ? GOLD[4] : toneAt(LAPIS, 0.46 + (vnoise(p.a * 4, p.h * 0.3, 0, 546) - 0.5) * 0.3);
      } },
      { out: -0.4, thick: 1.2, hem: (a) => 36 + Math.sin(a * 3) * 0.8, folds: 30, deep: 0.35, paint: (p) => (p.hem < 2.6 ? (p.hem < 0.7 ? GOLD[2] : p.hem < 1.5 ? GOLD[4] : LAPIS[2]) : pleat(LINEN, p.a * 4.8, p.t, 0.06)) },
    ],
  });
  hang(parts.body, piece, 'scarab', () => carveForm({ K: B.K + 0.3, box: [-5, 5, -4, 5, -1.6, 3], blend: 0.5, core: LAPIS[0], shapes: scarabShapes([0, 0, 0], 3.4), paint: (q) => (q.z < -1.2 ? 0 : scarabPaint(q, [0, 0, 0], 3.4)) }), 0, 1.8, B.D + 1.4);
  // Gold wings folded down his back, the long feathers barred in lapis.
  parts.cape = hang(parts.body, piece, 'wings', () => carveForm({
    K: B.K, box: [-(B.shoulderX + 7), B.shoulderX + 7, -37, 11, -(B.D + 9), 5], shell: 0, blend: 1.2, core: GOLD[0],
    shapes: both((k) => [
      path('shoulder', [[k * 5, 3, -(B.D - 1)], [k * 11, 7.4, -(B.D + 0.4)], [k * (B.shoulderX + 1), 5, -(B.D - 1)], [k * (B.shoulderX + 3.4), -1, -(B.D - 1.6)]], 2.6, 2),
      ell('wing', [k * 11.4, -5, -(B.D + 0.8)], [7.6, 13, 2.1], { rot: [0.06, 0, -k * 0.12] }),
      ...[0, 1, 2, 3, 4, 5].map((i) => path('long', [[k * (17.6 - i * 2.4), -6 - i, -(B.D + 0.6 + (i % 2) * 0.5)], [k * (16.6 - i * 2.2), -20 - i * 1.4, -(B.D + 2.4 + (i % 2) * 0.6)], [k * (14 - i * 1.7), -29 - i * 1.2, -(B.D + 3.6 + (i % 2) * 0.6)]], 1.9, 0.9, { hard: true, flat: 1.1 })),
    ]),
    paint: (q) => {
      if (q.d > 0) return 0;
      const k = Math.sign(q.x);
      if (q.tag === 'shoulder') return gold(q, 0.06);
      if (q.tag === 'long') {
        const t = q.shape.along(q.x, q.y, q.z);
        return t > 0.95 ? TURQ[2] : mod(t * 6.4, 1) < 0.4 ? toneAt(LAPIS, 0.56 + q.nx * k * 0.3) : toneAt(GOLD, 0.56 + q.nx * k * 0.3 + q.ny * 0.1);
      }
      return featherTone(q.x, 9 - q.y, clamp01((9 - q.y) / 46), k);
    },
  }), 0, 20, 0);
  for (const k of [-1, 1]) {
    // A falcon's folded wing over each shoulder.
    const g = hang(parts.body, piece, `spaulder${k}`, () => carveForm({
      K: B.K, box: [-9, 9, -10, 7, -8, 8], shell: 0, blend: 1, core: GOLD[0],
      shapes: [ell('cap', [k * 0.6, 0.4, 0], [6, 4.4, 6]), ...[-2, -1, 0, 1, 2].map((i) => path('long', [[k * 3.4, 0.6, i * 2], [k * 6.2, -4, i * 2.4], [k * 5.8, -8 + Math.abs(i) * 0.8, i * 2.6]], 1.5, 0.8, { hard: true }))],
      paint: (q) => (q.d > 0 || (q.tag === 'cap' && q.y < -1.6) ? 0 : q.tag === 'long' ? (q.shape.along(q.x, q.y, q.z) > 0.9 ? TURQ[2] : mod(q.shape.along(q.x, q.y, q.z) * 4, 1) < 0.4 ? LAPIS[2] : gold(q)) : Math.hypot(q.x - k * 1, q.z) < 2 && q.ny > 0.3 ? CARN[2] : gold(q, 0.08)),
    }), k * (B.shoulderX - 0.4), 23.4, 0);
    if (k > 0) parts.pauldron = g;
    else parts.pauldronL = g;
  }
  parts.sword.add(piece('staff', () => paintSunStaff(B.K)));
  parts.staff = 20;
  // Noon, over his open left hand; it goes down the line he has marked.
  parts.gun = hang(parts.handL, piece, 'noon', () => carveForm({
    K: B.K, box: [-8, 8, -8, 8, -8, 8], core: WHITE & 0xffffff,
    shapes: [ell('sun', [0, 0, 0], [2.9, 2.9, 2.9]), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; const L = i % 2 ? 5 : 7; return path('ray', [[Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0], [Math.cos(a) * L, Math.sin(a) * L, 0]], 0.8, 0.2, { hard: true }); }), hoop('ring', [0, 0, 0], 4.6, 0.42, 'z')],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? GOLD[4] : q.tag === 'ray' ? (q.shape.along(q.x, q.y, q.z) > 0.6 ? LAMP : SUN) : vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 547) > 0.62 ? SUN : WHITE),
  }), 0, -4.6, 0.5);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
}
