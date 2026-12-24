import { hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, clamp01, ell, hoop, path, plates, slab, toneAt, vnoise } from './giantForm.js';
import { carveAt, graspForm, hang, hangSkirt, ragged, rebody } from './giantBody.js';

/**
 * The cinderkin of the Emberdeep, carved on the bodies of src/entities/giantBody.js: plates of basalt that stand proud
 * of the molten rock inside them, so fire shows only down in the cracks. It is brightest by the heart and cools
 * outward, until the last cracks are dark. Lengths are in the skeleton's units; +z is the way they face.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const BASALT = [0x14101a, 0x221d26, 0x332c35, 0x474049, 0x5f5761, 0x7d747d];
const SLAG = [0x1a1413, 0x2b2220, 0x3f3330, 0x554642, 0x6e5d57, 0x8b7871];
const IRON = [0x1d1f24, 0x30333a, 0x474b53, 0x636871, 0x868c96];
const GLASS = [0x0c0812, 0x181020, 0x281c36, 0x40305a, 0x6f5a98];
const ASH = [0x2a2628, 0x3d383a, 0x534d4f, 0x6b6466, 0x857d7e];
const SKULL = [0x3a2c28, 0x5c4a42, 0x86725f, 0xae9a80, 0xcfbd9e];
const WHITE = 0xfff4c8 | GLOW;
const HOT = 0xffd05a | GLOW;
const FIRE = 0xff8a1e | GLOW;
const RED = 0xe8480c | GLOW;
const DEEP = 0x9c1e04 | GLOW;
const CHAR = 0x0a0709;

const BUILD = {
  thrall: { W: 11.4, D: 7, belly: 0, arm: 4.3, leg: 4.9, shoulderX: 15.6, legX: 5.8, neck: 3.9, K: 1.45 },
  caster: { W: 9.4, D: 5.9, belly: 0, arm: 3.4, leg: 4, shoulderX: 13.5, legX: 5, neck: 3.2, K: 1.45 },
  warden: { W: 13.8, D: 8.8, belly: 0.7, arm: 5.5, leg: 6.3, shoulderX: 19, legX: 7.2, neck: 5, K: 1.55 },
  caller: { W: 9.2, D: 5.9, belly: 0, arm: 3.4, leg: 4.1, shoulderX: 13.5, legX: 5, neck: 3, K: 1.55 },
  lord: { W: 14.4, D: 9, belly: 0, arm: 5.8, leg: 6.5, shoulderX: 20, legX: 7.6, neck: 5.2, K: 1.65 },
};

/* ------------------------------------------------------------ rock and fire ------------------------------------------------------------ */

/** The colour of molten rock at the heat `h`, 0 (cold) to 1. */
const molten = (h) => (h > 0.86 ? WHITE : h > 0.62 ? HOT : h > 0.4 ? FIRE : h > 0.22 ? RED : h > 0.08 ? DEEP : CHAR);

/**
 * Cracked rock over a body: `at` breaks it into plates, `gap` is how wide the cracks run and `rise` how far the plates
 * stand up from them; `heat` is how hot it is inside there. Nothing is drawn beyond the plates.
 */
function rock(q, at, ramp, heat, { gap = 0.36, rise = 1.1 } = {}) {
  const { x, y, z, d } = q;
  if (d > rise) return 0;
  let { edge, id } = at(x, y, z);
  if (edge < gap + 0.3) {
    // Where the side of a plate lies along the skin it would open a wide sheet of fire: look a step in and a step out.
    const { nx, ny, nz } = q;
    for (const s of [-1.1, 1.1]) {
      const c = at(x + nx * s, y + ny * s, z + nz * s);
      if (c.edge > edge) ({ edge, id } = c);
    }
  }
  const lift = edge < gap ? 0 : Math.min(1, 0.45 + (edge - gap) * 0.7) * (0.7 + id * 0.3) * rise;
  if (d > lift) return 0;
  if (edge < gap) return molten(heat * (0.75 + vnoise(x * 0.3, y * 0.3, z * 0.3, 301) * 0.5) + (d < -0.6 ? 0.08 : 0));
  // Each plate is one stone: its own shade, lit from above, worn pale along the edge that catches the light.
  const lit = 0.34 + (id - 0.5) * 0.34 + q.ny * 0.24 + q.nz * 0.05;
  return toneAt(ramp, edge < gap + 0.62 ? lit + (q.ny > 0.1 ? 0.24 : -0.12) : lit);
}

/** A tongue of fire standing at (x, y, z): `h` tall and `r` thick at the foot, leaning (`lx`, `lz`) by its tip. */
export function tongue(x, y, z, h, r, lx = 0, lz = 0, s = 0) {
  const w = (i) => (hash3(i, s, 0, 311) - 0.5) * r * 1.1;
  const pts = [0, 0.3, 0.6, 0.82, 1].map((t, i) => [x + lx * t ** 1.4 + (i ? w(i) : 0), y + h * t, z + lz * t ** 1.4 + (i ? w(i + 9) : 0)]);
  return path('flame', pts, r, 0.22, { hard: true, pow: 1.35 });
}
/** Fire: white at the foot, red at the tips, in long licks. */
function blaze(q, shift = 0) {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z) + (vnoise(q.x * 0.55, q.y * 0.22, q.z * 0.55, 312) - 0.5) * 0.55 + shift;
  return t < 0.14 ? WHITE : t < 0.4 ? HOT : t < 0.68 ? FIRE : t < 0.88 ? RED : DEEP;
}
/** Black glass: long flat faces, one edge catching the light. */
const glass = (q, seed = 0) => (q.d > 0 ? 0 : toneAt(GLASS, 0.24 + Math.max(0, q.ny) * 0.34 + Math.abs(q.nx) * 0.14 + (vnoise(q.x * 0.5, q.y * 0.3, q.z * 0.5, 313 + seed) - 0.5) * 0.7));
const iron = (q, more = 0) => toneAt(IRON, 0.42 + q.ny * 0.28 + q.nz * 0.08 + more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 314) - 0.5) * 0.3);

/** Marks of the deep, cut into plate and stone: short strokes, up, across and slant. */
function rune(u, v, s = 0) {
  const i = Math.floor(v / 3);
  const f = (((v % 3) + 3) % 3) - 1.5;
  const kind = Math.floor(hash3(i, s, 0, 315) * 4);
  if (Math.abs(f) > 1.1) return false;
  return kind === 0 ? Math.abs(u) < 0.4 : kind === 1 ? Math.abs(Math.abs(u) - 0.95) < 0.36 : kind === 2 ? Math.abs(u - f * 0.8) < 0.4 : Math.abs(f) < 0.4 ? Math.abs(u) < 1.2 : Math.abs(u) < 0.4;
}

/** A shard of rock or glass thrust out from `a` along `v`, `L` long and `r` thick. */
export const shard = (tag, a, v, L, r) => path(tag, [a, [a[0] + v[0] * L * 0.55, a[1] + v[1] * L * 0.55, a[2] + v[2] * L * 0.55], [a[0] + v[0] * L, a[1] + v[1] * L * 1.06, a[2] + v[2] * L]], r, 0.2, { hard: true });

/** How hot the body is at a point: by the heart it is white, in the hands and at the knees it glows, elsewhere it cools. */
function heatOf(B, part, q) {
  const { x, y, z } = q;
  if (part === 'torso') return 0.92 - Math.hypot(x, y - 15, (z - B.D) * 0.6) / (B.W * 1.25);
  if (part === 'upperArm') return 0.36 - Math.abs(y + 6) * 0.024;
  if (part === 'foreArm') return 0.16 + clamp01(-y / 14) * 0.42;
  if (part === 'thigh') return 0.36 + y * 0.014;
  return 0.06 + clamp01(1 - Math.abs(y) / 9) * 0.26 + clamp01((-y - 15) / 6) * 0.3;
}

/* ------------------------------------------------------------ heads ------------------------------------------------------------ */

/** A burnt skull: sockets with coals in them, a split cheek and long teeth with fire behind. */
const skullForm = () => [
  ell('skull', [0, 9, -1], [6.3, 6.4, 6.9]),
  ell('skull', [0, 11.2, -1.4], [5.9, 5.7, 6.4]),
  ell('jaw', [0, 1.6, 1.7], [4.5, 2.6, 4.7]),
  path('brow', [[-4.9, 9.2, 3.7], [-2.6, 9.7, 5.5], [0, 8.6, 6], [2.6, 9.7, 5.5], [4.9, 9.2, 3.7]], 1.25, 1.25),
  ell('snout', [0, 4.9, 4.6], [2.6, 2.4, 2.6]),
  ...both((k) => [ell('cheek', [k * 4.4, 5.2, 2.9], [2, 1.5, 2.7], { rot: [0, k * 0.4, k * 0.3] }), path('jawbone', [[k * 5, 5.4, -0.6], [k * 4.6, 1.6, 0.2], [k * 2.4, 0.2, 4.6]], 1.35, 1.2)]),
];
function skullPaint(q, ramp) {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  const ax = Math.abs(x);
  if (z > 1.5) {
    const eye = Math.hypot((ax - 2.75) * 0.9, y - 7.1 + ax * 0.14);
    if (eye < 1.75) return eye < 0.75 ? WHITE : eye < 1.2 ? HOT : RED;
    if (y > 3.9 && y < 6 && ax < 1.3 && ax > 0.24 && z > 4) return CHAR;
    if (y > 0.9 && y < 3.9 && ax < 4) return y > 2.2 && y < 2.8 ? FIRE : Math.floor((x + 20.4) / 1.18) % 2 ? toneAt(ramp, y > 2.5 ? 0.86 : 0.7) : RED;
  }
  // A crack down from the crown.
  if (z > 0 && y > 9.6 && Math.abs(x - 1.8 - Math.sin(y * 1.3) * 0.7) < 0.34) return DEEP;
  return toneAt(ramp, 0.5 + q.ny * 0.26 + q.nz * 0.08 - q.crease * 0.34 + (vnoise(x * 0.4, y * 0.4, z * 0.4, 321) - 0.5) * 0.4);
}

const thrallHead = (K) => carveForm({
  K, box: [-13, 13, -4, 27, -14, 11], blend: 0.9, shell: 1, core: BASALT[1],
  shapes: [
    ...skullForm(),
    ell('hood', [0, 9.8, -3.4], [7.2, 6.8, 6.4]),
    // Splinters of its crust stand back from the crown, fire between them.
    ...[-2, -1, 0, 1, 2].map((i) => shard('spine', [i * 2.6, 13.4 - Math.abs(i) * 1.1, -2.6], [i * 0.17, 0.72, -0.62], 8 - Math.abs(i) * 1.5, 1.7)),
    tongue(-2, 13, -3, 9, 2.1, -1.4, -4, 1), tongue(2, 13, -3.4, 11, 2.2, 1.2, -5, 2), tongue(0, 11, -6.4, 8, 2.2, 0, -5, 3),
  ],
  paint: (q) => {
    if (q.tag === 'flame') return blaze(q);
    if (q.tag === 'spine') return q.d > 0 ? 0 : toneAt(BASALT, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.4 + q.ny * 0.2);
    if (q.tag === 'hood') return rock(q, FINE, BASALT, 0.42);
    return skullPaint(q, SKULL);
  },
});

const casterHead = (K) => carveForm({
  K, box: [-13, 13, -4, 33, -13, 11], blend: 0.9, shell: 0, core: SKULL[0],
  shapes: [
    ...skullForm(),
    tongue(0, 9, -3, 22, 4.6, 0.6, -3, 1), tongue(-4.6, 8, -2.4, 15, 3.2, -2.4, -2, 2), tongue(4.6, 8, -2.4, 16, 3.3, 2.6, -2.2, 3), tongue(-2.6, 12.4, 0.8, 11, 2.2, -1, -1, 4),
    tongue(2.8, 12.4, 0.6, 12, 2.2, 1.2, -1.2, 5), tongue(-6, 3, -2, 9, 2, -2.2, -1, 6), tongue(6, 3, -2, 9, 2, 2.2, -1, 7), tongue(0, 4, -6, 14, 3.6, 0, -4, 8),
  ],
  paint: (q) => (q.tag === 'flame' ? blaze(q) : skullPaint(q, SKULL)),
});

/** Skorr's helm: a furnace door for a face, riveted, a chimney standing on the crown of it. */
const wardenHead = (K) => carveForm({
  K, box: [-12, 12, -5, 30, -12, 12], blend: 0.8, shell: 0.9, core: IRON[0],
  shapes: [
    ell('helm', [0, 7.6, -0.6], [7.6, 8.4, 7.8]),
    ell('helm', [0, 10, -0.8], [7.2, 6.4, 7.4]),
    slab('jaw', [0, 1, 2.6], [5.9, 3.4, 5.6], 1.6, { hard: false }),
    path('rim', [[-6.3, 9.8, 4], [-3.6, 10.6, 6.9], [0, 10.9, 7.8], [3.6, 10.6, 6.9], [6.3, 9.8, 4]], 1.15, 1.15, { hard: true }),
    path('stack', [[0, 13, -3.6], [0, 22, -4.4]], 2.6, 2.6, { hard: true }),
    hoop('collar', [0, 21, -4.3], 2.7, 0.85),
    hoop('collar', [0, 15.6, -3.8], 2.7, 0.7),
    tongue(0, 20.4, -4.4, 8.4, 2, 0.8, -1.6, 1), tongue(-0.8, 20.4, -4.8, 5.4, 1.5, -1.2, -1, 2),
    ...both((k) => shard('horn', [k * 6.6, 9, -0.6], [k * 0.8, 0.5, 0.16], 8.4, 1.9)),
    ...[-2, -1, 0, 1, 2].map((i) => path('bar', [[i * 1.95, 8.8, 7.2 - Math.abs(i) * 0.5], [i * 1.95, 4, 8.4 - Math.abs(i) * 0.4], [i * 1.75, -0.8, 7.9 - Math.abs(i) * 0.4]], 0.55, 0.55, { hard: true })),
    path('bar', [[-4.6, 4.6, 7.4], [0, 4.6, 8.7], [4.6, 4.6, 7.4]], 0.6, 0.6, { hard: true }),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (tag === 'flame') return blaze(q);
    if (d > 0) return 0;
    if (tag === 'horn') return ((q.shape.along(x, y, z) * 9) % 1) < 0.24 ? IRON[0] : iron(q, 0.08);
    if (tag === 'stack') return y > 21.4 && Math.hypot(x, z + 4.4) < 1.9 ? HOT : iron(q, -0.12);
    if (tag === 'bar') return iron(q, y > 7 || y < 0 ? 0 : 0.12);
    if (tag === 'collar' || tag === 'rim') return (Math.floor((Math.atan2(x, z + (tag === 'collar' ? 4 : 0)) + 9) * 5.5) % 3 === 0 && Math.abs(q.ny) < 0.8) ? IRON[4] : iron(q, 0.12);
    // The fire inside, seen between the bars, with two hotter coals in it for eyes.
    if (z > 4.4 && Math.abs(x) < 5 && y > -1 && y < 9) return Math.hypot(Math.abs(x) - 2.6, y - 7) < 1.3 ? WHITE : molten(0.42 + (4 - y) * 0.04 + vnoise(x * 0.6, y * 0.6, 0, 322) * 0.4);
    // Riveted plates, with a seam over the crown.
    if (Math.abs(x) < 0.4 && y > 11) return IRON[0];
    if (Math.abs(y - 9.4) < 0.4 && z < 4) return IRON[0];
    if (Math.abs(y - 10.6) < 0.5 && Math.floor((Math.atan2(x, z) + 9) * 5) % 2) return IRON[4];
    return iron(q);
  },
});

/** Ashara's: a face of dark glass, burning eyes, a crown of glass blades, and hair that is fire. */
const callerHead = (K) => carveForm({
  K, box: [-14, 14, -6, 32, -22, 10], blend: 1, shell: 0, core: BASALT[0],
  shapes: [
    ell('face', [0, 8.6, -0.4], [5.6, 6.5, 6.1]),
    ell('face', [0, 2.6, 2.2], [3.7, 3.4, 3.8]),
    ell('nose', [0, 5.6, 5.9], [0.85, 1.9, 1.1]),
    path('lip', [[-1.9, 2.4, 5.4], [0, 2.7, 6.1], [1.9, 2.4, 5.4]], 0.6, 0.6),
    ...both((k) => [ell('cheek', [k * 3.4, 5.2, 3.2], [1.9, 1.5, 2.1]), path('brow', [[k * 1, 8.9, 5.5], [k * 3, 9.8, 4.9], [k * 4.8, 10, 3]], 0.8, 0.5)]),
    hoop('band', [0, 12, -0.8], 5.5, 0.95, 'y', { h: 1.3 }),
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) => {
      const a = i * 0.42;
      return shard('blade', [Math.sin(a) * 5.5, 12.2, Math.cos(a) * 5.5 - 0.8], [Math.sin(a) * 0.4, 0.95, Math.cos(a) * 0.16], 12.6 - Math.abs(i) * 1.7, 1.35);
    }),
    tongue(0, 12, -3.4, 15, 3.8, 0, -8, 1), tongue(-3.4, 11, -3, 11, 2.9, -3.4, -7, 2), tongue(3.4, 11, -3, 12, 2.9, 3.4, -7.4, 3),
    ...[[-4, 1], [0, 2], [4, 3]].map(([x, s]) => path('flame', [[x, 12, -4.6], [x * 1.25, 7, -7.4 - (x ? 0 : 1)], [x * 1.2, 1, -8.4], [x * 1.5, -5, -9.4 - s]], 3.1, 0.4, { hard: true, pow: 1.2 })),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (tag === 'flame') return blaze(q, -0.04);
    if (d > 0) return 0;
    if (tag === 'blade') return Math.abs(q.shape.along(x, y, z) - 0.16) < 0.06 ? HOT : glass(q, 1);
    if (tag === 'band') return Math.abs(y - 12) < 0.6 ? (Math.floor((Math.atan2(x, z) + 9) * 4) % 2 ? FIRE : RED) : toneAt(BASALT, 0.5 + q.ny * 0.4);
    const ax = Math.abs(x);
    if (z > 2.5) {
      // Long eyes with no whites to them, dark-lidded, and a tear of fire run down from each.
      const u = ax - 2.7;
      const v = y - 7.7 - u * 0.2;
      const lid = Math.abs(v) / (1.05 - Math.min(1, (u / 2) ** 2) * 0.8);
      if (Math.abs(u) < 1.9 && lid < 1.7) return lid > 1 ? CHAR : Math.abs(u) < 0.62 ? WHITE : HOT;
      if (ax > 2.4 && ax < 3.1 && y < 6.2 && y > 1.8) return y > 4.4 ? FIRE : RED;
      if (tag === 'lip' && ax < 1.9 && y > 1.8 && y < 3.3) return y > 2.5 ? RED : DEEP;
    }
    return toneAt(BASALT, 0.6 + q.ny * 0.2 + q.nz * 0.12 - q.crease * 0.3 + (vnoise(x * 0.3, y * 0.3, z * 0.3, 323) - 0.5) * 0.3);
  },
});

/** Kharzul's: a mask of basalt over white fire, horns of black glass as long as a man, and a beard that drips. */
const lordHead = (K) => carveForm({
  K, box: [-23, 23, -11, 34, -14, 14], blend: 0.9, shell: 1.1, core: DEEP & 0xffffff,
  shapes: [
    ell('fire', [0, 7.4, 0], [6.6, 7.2, 6.6]),
    // The mask: brow, cheeks, jaw and the ridge down the middle.
    ell('mask', [0, 13, 1], [6.9, 3.9, 6.7]),
    path('brow', [[-7.2, 11.2, 3.6], [-3.8, 9.8, 7.6], [0, 8.6, 8.9], [3.8, 9.8, 7.6], [7.2, 11.2, 3.6]], 1.75, 1.75, { hard: true }),
    path('ridge', [[0, 16.4, 3.6], [0, 12, 8.2], [0, 6.8, 9.2], [0, 3.4, 8.7]], 1.2, 1.35, { hard: true }),
    path('jaw', [[-6.9, 6, 0.6], [-5.4, 0.8, 3], [-2.6, -1.8, 6.6], [0, -2.2, 7.7], [2.6, -1.8, 6.6], [5.4, 0.8, 3], [6.9, 6, 0.6]], 2.1, 2.1, { hard: true }),
    ...both((k) => [
      path('cheek', [[k * 7, 7.6, 1.6], [k * 4.9, 4.6, 5.8], [k * 3.2, 3.2, 7.4]], 1.9, 0.9, { hard: true }),
      path('fang', [[k * 2.9, -1, 8], [k * 3.4, 1.4, 8.8], [k * 3.2, 4, 8.3]], 0.95, 0.2, { hard: true }),
      path('horn', [[k * 5.6, 12, -0.6], [k * 11, 12.6, -1], [k * 15.6, 16.6, -0.6], [k * 17, 23, 1.2], [k * 14.6, 30, 3.2]], 3.3, 0.4, { hard: true, pow: 1.25 }),
      shard('spike', [k * 5.6, 14.2, -3], [k * 0.5, 0.74, -0.44], 8, 1.5),
    ]),
    ...[-2, -1, 0, 1, 2].map((i) => path('drip', [[i * 1.9, -1.2, 7.4 - Math.abs(i) * 0.9], [i * 2.1, -4.4, 8 - Math.abs(i) * 0.8], [i * 1.9, -9.6 + Math.abs(i) * 1.9, 7.8 - Math.abs(i) * 0.6]], 1.15, 0.55, { hard: true })),
    tongue(0, 14.4, -2, 14, 3.4, 0, -4, 1), tongue(-3.4, 13.6, -2.4, 10, 2.5, -1.6, -3.4, 2), tongue(3.4, 13.6, -2.4, 11, 2.6, 1.8, -3.6, 3), tongue(0, 10, -6.6, 12, 3, 0, -4, 4),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (tag === 'flame') return blaze(q);
    if (tag === 'horn') {
      const t = q.shape.along(x, y, z);
      // Fire in the rings of them, cooling toward the tips.
      const r = (t * 9) % 1;
      if (t < 0.72 && r < 0.16) return d > -0.3 ? 0 : molten(0.7 - t * 0.6);
      return glass(q, 2);
    }
    if (tag === 'mask') return rock(q, FINE, BASALT, 0.56, { rise: 1 });
    if (d > 0) return 0;
    if (tag === 'drip') return molten(0.8 - q.shape.along(x, y, z) * 0.55 + (hash3(Math.floor(x), Math.floor(y / 2), 0, 324) - 0.5) * 0.2);
    if (tag === 'fang' || tag === 'spike') return glass(q, 3);
    if (tag === 'fire') return z > 2 ? (y > 5 && y < 10 ? WHITE : molten(0.62 + (vnoise(x * 0.5, y * 0.5, 0, 325) - 0.5) * 0.4)) : rock(q, FINE, BASALT, 0.5);
    if (tag === 'brow' && Math.abs(x) > 1.6 && rune(((Math.abs(x) - 4.4)) * 1, y * 0.9 + 1.4, 3) && q.nz > 0.5) return FIRE;
    return toneAt(BASALT, 0.42 + q.ny * 0.34 - q.crease * 0.2 + (vnoise(x * 0.4, y * 0.4, z * 0.4, 326) - 0.5) * 0.4);
  },
});

/** The plates each of them is broken into. */
const FINE = plates(3.9, 331);
const COARSE = plates(5.4, 335, 1.15);
const BROAD = plates(6.6, 339, 1.2);

/* ------------------------------------------------------------ what they carry ------------------------------------------------------------ */

/** A fist grown into a blade of obsidian (the edge toward +z), chipped along it, with fire still in the fuller. */
const paintBlade = (K, L) => carveAt(K, [-4, 4, -7, L + 3, -5, 10], (x, y, z) => {
  const t = clamp01(y / L);
  if (y < 5) {
    // The crust of the hand runs up over the root of it.
    const lump = 3.3 - Math.max(0, y) * 0.34 + (vnoise(x * 0.7, y * 0.7, z * 0.7, 341) - 0.5) * 1.6;
    if (y > -5 && Math.hypot(x, z - 0.4) < lump) return Math.hypot(x, z - 0.4) < lump - 0.9 || vnoise(x, y, z, 342) > 0.68 ? RED : toneAt(BASALT, 0.3 + vnoise(x * 0.6, y * 0.6, z * 0.6, 343) * 0.5);
  }
  if (y < 0 || y > L) return 0;
  const chip = (hash3(Math.floor(y / 2.3), 0, 0, 344) - 0.4) * 1.7;
  const edge = 2.4 + 5.2 * Math.sin(Math.min(1, t * 1.2 + 0.08) * Math.PI) ** 0.7 * (1 - t * 0.3) - (t > 0.9 ? (t - 0.9) * 26 : 0) + chip * (t < 0.92 ? 1 : 0);
  const back = -2.4 + t * 2.4;
  if (z > edge || z < back) return 0;
  const f = (z - back) / (edge - back);
  const thick = 1.9 * (1 - t * 0.45) * (f < 0.3 ? 0.55 + f * 1.5 : 1.25 * (1 - f) + 0.16);
  const ax = Math.abs(x);
  if (ax > thick) return 0;
  if (Math.abs(f - 0.3) < 0.09 && t < 0.8) return ax > thick - 0.85 ? molten(0.8 - t * 0.8) : 0;
  if (edge - z < 0.9) return GLASS[4];
  // Flaked faces.
  const flake = Math.floor(y / 3.1 + z * 0.35);
  return toneAt(GLASS, 0.2 + hash3(flake, Math.floor(z / 2.4), 0, 345) * 0.62);
});

/** A ball of fire under a hand: a white heart, bands of fire winding round it, and licks thrown off it. */
function paintOrb(K, r, sun = false) {
  const shapes = [ell('heart', [0, 0, 0], [r, r, r])];
  const n = sun ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const L = sun ? r * (i % 2 ? 0.75 : 1.2) : r * 0.95;
    const at = (o, t) => [Math.cos(a + t) * o, Math.sin(a + t) * o, Math.sin(i * 2.1) * r * 0.3];
    shapes.push(path('flame', [at(r * 0.7, 0), at(r + L * 0.45, 0.24), at(r + L, 0.62)], r * 0.36, 0.2, { hard: true }));
  }
  const m = r * 2.3 + 1;
  return carveForm({
    K, box: [-m, m, -m, m, -m, m], shapes, core: WHITE & 0xffffff, paint: (q) => {
      if (q.tag === 'flame') return blaze(q, 0.16);
      if (q.d > 0) return 0;
      const w = Math.sin(Math.atan2(q.z, q.x) * 2 + q.y * 1.5) + (vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 351) - 0.5) * 1.3;
      return w > 0.35 ? WHITE : w > -0.35 ? HOT : sun ? HOT : FIRE;
    },
  });
}

/**
 * A maul: a beam for a haft and a great block for a head. Skorr's is cast iron with a furnace in it; the Magma Lord's
 * is a lump of the mountain, split by fire and grown through with horns of black glass.
 */
function paintMaul(K, len, hw, lord) {
  const my = len;
  const shapes = [path('haft', [[0, -10, 0], [0, len * 0.5, 0], [0, len, 0]], 1.65, 1.9)];
  if (lord) {
    shapes.push(ell('stone', [0, my, 0], [hw, hw * 1.05, hw * 1.35]), ell('stone', [0, my + 1, hw * 0.72], [hw * 0.92, hw * 0.94, hw * 0.8]), ell('stone', [0, my - 0.6, -hw * 0.72], [hw * 0.94, hw * 0.98, hw * 0.8]));
    for (const [x, y, z, L, r] of [[0, 0, 1, 1.35, 0.4], [0, 0, -1, 1.35, 0.4], [0, 1, 0, 1.15, 0.36], [0.62, 0.62, 0.48, 0.95, 0.3], [-0.62, 0.62, 0.48, 0.95, 0.3], [0.62, 0.62, -0.48, 0.95, 0.3], [-0.62, 0.62, -0.48, 0.95, 0.3], [0.94, -0.3, 0.2, 0.85, 0.28], [-0.94, -0.3, -0.2, 0.85, 0.28]]) shapes.push(shard('horn', [x * hw * 0.7, my + y * hw * 0.7, z * hw * 1.1], [x, y, z], hw * L, hw * r));
    for (const y of [13, len * 0.52, len - hw - 3]) shapes.push(hoop('collar', [0, y, 0], 1.7, 1.05, 'y', { h: 1.5 }));
    shapes.push(shard('horn', [0, -8.6, 0], [0, -1, 0], 6, 1.6));
  } else {
    shapes.push(slab('block', [0, my, 0], [hw * 0.92, hw * 0.94, hw * 1.05], 1.2));
    for (const k of [-1, 1]) shapes.push(slab('face', [0, my, k * hw * 1.32], [hw * 1.1, hw * 1.12, hw * 0.34], 1), ...both((s) => shard('horn', [s * hw * 0.7, my + hw * 0.7, k * hw * 0.5], [s * 0.7, 0.7, 0], hw * 0.72, 1.15)));
    shapes.push(hoop('collar', [0, len - hw - 1.4, 0], 1.7, 1.1, 'y', { h: 1.5 }), hoop('collar', [0, 12, 0], 1.5, 0.9, 'y', { h: 1.4 }), ell('collar', [0, -9.4, 0], [2.4, 1.9, 2.4], { hard: true }));
  }
  const m = hw * 2.6 + 2;
  return carveForm({
    K, box: [-(hw * 2 + 2), hw * 2 + 2, -17, len + hw * 2.3 + 1, -m, m], shapes, shell: 1, blend: 0.8, core: CHAR, paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'horn') return lord ? glass(q, 4) : d > 0 ? 0 : iron(q, 0.1);
      if (tag === 'stone') return rock(q, COARSE, BASALT, 0.6 - Math.abs(Math.hypot(x, y - my, z * 0.7) - hw * 0.9) * 0.05, { gap: 0.4 });
      if (tag === 'collar') return d > 0 ? 0 : lord ? (Math.abs(q.ny) < 0.3 ? FIRE : toneAt(BASALT, 0.5 + q.ny * 0.3)) : iron(q, 0.12);
      if (tag === 'face') return d > 0 ? 0 : Math.abs(q.nz) > 0.6 && Math.max(Math.abs(x), Math.abs(y - my)) < hw * 0.72 ? ((Math.floor((x + 30) / 1.9) + Math.floor((y + 30) / 1.9)) % 2 ? IRON[1] : IRON[2]) : iron(q, 0.14);
      if (tag === 'block') {
        if (d > 0) return 0;
        // Slots in its sides, with the furnace showing through.
        if (Math.abs(x) > hw * 0.6 && Math.abs(y - my) < hw * 0.6 && Math.abs((((z + 30) % 2.6) - 1.3)) < 0.62 && Math.abs(z) < hw * 0.8) return molten(0.72 - Math.abs(y - my) * 0.07);
        return (Math.abs(Math.abs(y - my) - hw * 0.76) < 0.5 && Math.floor((z + 30) / 1.3) % 2) ? IRON[4] : iron(q);
      }
      if (y > -5.4 && y < 10) {
        const f = (((y / 1.8 + Math.atan2(x, z) / 6.283) % 1) + 1) % 1;
        return d > 0.4 ? 0 : f < 0.25 ? CHAR : toneAt(ASH, 0.25 + f * 0.5);
      }
      if (d > 0) return 0;
      return lord ? (vnoise(x * 0.8, y * 0.3, z * 0.8, 352) > 0.66 ? RED : toneAt(BASALT, 0.35 + q.nz * 0.2)) : iron(q, -0.12);
    },
  });
}

/** Ashara's brand: a rod of glass, its head four claws closed round a flame that never goes out. */
function paintBrand(K) {
  const L = 40;
  return carveForm({
    K, box: [-7, 7, -11, L + 20, -7, 7], shell: 0.5, blend: 0.7, core: GLASS[0],
    shapes: [
      path('rod', [[0, -9, 0], [0.3, 12, 0.3], [-0.3, 28, -0.3], [0, L, 0]], 1.05, 1.25),
      ell('knob', [0, L - 1, 0], [2.1, 1.7, 2.1], { hard: true }), ell('knob', [0, -9, 0], [1.6, 2.2, 1.6], { hard: true }), hoop('ring', [0, 26, 0], 1.3, 0.62), hoop('ring', [0, 11, 0], 1.2, 0.62),
      ...[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const p = (o, y) => [Math.sin(a) * o, y, Math.cos(a) * o];
        return path('claw', [p(1.2, L - 1), p(4.2, L + 2.6), p(4.4, L + 7), p(2.6, L + 11.4)], 1.05, 0.25, { hard: true });
      }),
      tongue(0, L + 1.4, 0, 16, 2.7, 0.8, -1, 1), tongue(0.8, L + 2, -0.6, 10, 1.9, 1.6, 0.6, 2), tongue(-0.8, L + 2, 0.6, 11, 1.9, -1.4, 0.4, 3),
    ],
    paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'flame') return blaze(q);
      if (tag === 'claw' || tag === 'knob') return glass(q, 5);
      if (tag === 'ring') return d > 0 ? 0 : FIRE;
      if (y > -5 && y < 8) {
        const f = (((y / 1.6 + Math.atan2(x, z) / 6.283) % 1) + 1) % 1;
        return d > 0.4 ? 0 : f < 0.25 ? ASH[0] : toneAt(ASH, 0.35 + f * 0.5);
      }
      if (d > 0) return 0;
      // Fire winds up the rod.
      return Math.abs((((y / 9 + Math.atan2(x, z) / 6.283) % 1) + 1) % 1 - 0.5) < 0.06 ? RED : glass(q, 6);
    },
  });
}

/* ------------------------------------------------------------ what grows on them ------------------------------------------------------------ */

/** A volcano on the shoulder: a cone with fire in its mouth and lava down its sides. */
function paintVolcano(K, side, r) {
  const shapes = [
    ell('stone', [0, -r * 0.2, 0], [r * 1.3, r * 0.74, r * 1.15]),
    path('cone', [[side * r * 0.1, 0, 0], [side * r * 0.42, r * 1.05, 0]], r * 1.02, r * 0.56),
    hoop('lip', [side * r * 0.46, r * 1.42, 0], r * 0.46, r * 0.17, 'y', { hard: false }),
    ...[-1, 0, 1].map((i) => shard('horn', [side * r * 0.9, -r * 0.1, i * r * 0.62], [side * 0.82, 0.44 - Math.abs(i) * 0.1, i * 0.42], r * (1.35 - Math.abs(i) * 0.3), r * 0.27)),
    tongue(side * r * 0.46, r * 1.15, 0, r * 1.5, r * 0.34, side * r * 0.2, -r * 0.4, 1), tongue(side * r * 0.3, r * 1.1, r * 0.1, r * 1, r * 0.26, -side * r * 0.1, r * 0.1, 2), tongue(side * r * 0.6, r * 1.1, -r * 0.1, r * 0.9, r * 0.24, side * r * 0.3, -r * 0.1, 3),
  ];
  const m = r * 2.5 + 1;
  return carveForm({
    K, box: [-m, m, -r - 1, r * 3, -m, m], shapes, shell: 1.1, blend: 1.4, core: CHAR, paint: (q) => {
      if (q.tag === 'flame') return blaze(q, -0.06);
      if (q.tag === 'horn') return glass(q, 8);
      const h = q.y / (r * 1.5);
      const a = Math.atan2(q.z, q.x - side * r * 0.4);
      if (Math.hypot(q.x - side * r * 0.46, q.z) < r * 0.4 && h > 0.6) return q.d > 0 ? 0 : HOT;
      // Runs of lava from the lip, breaking up as they come down.
      const run = Math.abs(Math.sin(a * 2.5 + 0.7 + Math.sin(q.y * 0.7) * 0.25));
      if (h > -0.1 && run < 0.14 + h * 0.12) return q.d > 0.5 ? 0 : molten(0.36 + h * 0.4);
      return rock(q, FINE, BASALT, 0.3 + h * 0.3);
    },
  });
}

/** The heart: a well of white fire let into the chest, ringed in stone cut with marks, and gripped by claws of glass. */
function paintHeart(K, r, claws = 4) {
  const shapes = [ell('fire', [0, 0, -0.6], [r, r, 1.5], { hard: true }), hoop('ring', [0, 0, 0.2], r + 0.7, 1.35, 'z')];
  for (let i = 0; i < claws; i++) {
    const a = (i / claws) * Math.PI * 2 + Math.PI / 4;
    const p = (o, z) => [Math.sin(a) * o, Math.cos(a) * o, z];
    shapes.push(path('claw', [p(r + 2.6, 0), p(r + 1.4, 2.4), p(r * 0.5, 2.9)], 1.25, 0.3, { hard: true }));
  }
  return carveForm({
    K, box: [-(r + 5), r + 5, -(r + 5), r + 5, -2.4, 5], shapes, core: HOT & 0xffffff, paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'claw') return glass(q, 9);
      const d = Math.hypot(q.x, q.y);
      if (q.tag === 'fire') return d < r * 0.45 ? WHITE : d < r * 0.75 || Math.sin(Math.atan2(q.y, q.x) * 5 + d * 2.4) > 0.2 ? HOT : FIRE;
      return q.nz > 0.5 && Math.abs((((Math.atan2(q.x, q.y) / (Math.PI / 4)) % 1) + 1) % 1 - 0.5) < 0.13 ? FIRE : toneAt(BASALT, 0.5 + q.ny * 0.2 + q.nz * 0.16);
    },
  });
}

/** A cuff of rock with horns standing out of it round a wrist or a knee. */
function paintCuff(K, r, n, L, metal = false) {
  const shapes = [hoop('band', [0, 0, 0], r, 1.35, 'y', { h: 1.9 })];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    shapes.push(shard('horn', [Math.sin(a) * r, 0, Math.cos(a) * r], [Math.sin(a) * 0.86, 0.5, Math.cos(a) * 0.86], L, 1.25));
  }
  const m = r + L + 2;
  return carveForm({
    K, box: [-m, m, -3.6, L * 0.6 + 2, -m, m], shapes, core: CHAR, paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'horn') return metal ? iron(q, 0.1) : glass(q, 10);
      if (Math.abs(q.y) < 0.55) return metal ? (Math.floor((Math.atan2(q.x, q.z) + 9) * 4) % 2 ? IRON[4] : IRON[1]) : FIRE;
      return metal ? iron(q) : toneAt(BASALT, 0.46 + q.ny * 0.3 + (vnoise(q.x * 0.5, 0, q.z * 0.5, 353) - 0.5) * 0.4);
    },
  });
}

/** Horns of black glass up the spine, the tallest between the shoulders, with fire at the root of each. */
function paintSpine(B) {
  const shapes = [];
  for (let i = 0; i < 6; i++) shapes.push(shard('horn', [0, 5 + i * 3.7, -(B.D * 0.8)], [0, 0.5, -0.86], 6 + i * 1.5, 1.6 + i * 0.12));
  for (let i = 2; i < 5; i++) shapes.push(...both((k) => shard('horn', [k * 4.6, 6 + i * 3.7, -(B.D * 0.7)], [k * 0.36, 0.5, -0.78], 3.4 + i * 0.8, 1.3)));
  return carveForm({ K: B.K, box: [-9, 9, 0, 36, -(B.D + 14), -(B.D - 4)], shapes, core: CHAR, paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) < 0.3 ? RED : glass(q, 11)) });
}

/** A lump of molten rock scooped out of the floor (the Magma Lord's `meteor`), half cooled. */
const paintMeteor = (K, r) => carveForm({
  K, box: [-(r + 3), r + 3, -(r + 3), r + 3, -(r + 3), r + 3], shell: 1.3, blend: 1.4, core: RED & 0xffffff,
  shapes: [0, 1, 2, 3, 4, 5].map((i) => ell('stone', [(hash3(i, 1, 0, 361) - 0.5) * r * 0.9, (hash3(i, 2, 0, 361) - 0.5) * r * 0.9, (hash3(i, 3, 0, 361) - 0.5) * r * 0.9], r * (0.68 + hash3(i, 4, 0, 361) * 0.16))),
  paint: (q) => rock(q, COARSE, BASALT, 0.86, { gap: 0.62, rise: 1.3 }),
});

/* ------------------------------------------------------------ the five of them ------------------------------------------------------------ */

function kindle(parts, piece, key, head, { at = COARSE, ramp = BASALT, wear = () => 0, gap = 0.36, ...body } = {}) {
  const B = BUILD[key];
  rebody(parts, piece, B, {
    shell: 1.3,
    blend: 1.3,
    core: CHAR,
    head: () => head(B.K + 0.2),
    paint: (part, k, q) => {
      q.W = B.W;
      const c = wear(part, k, q, B);
      if (c) return c < 0 ? 0 : c;
      if (q.tag === 'shard') return q.d > 0 ? 0 : toneAt(ramp, 0.24 + q.shape.along(q.x, q.y, q.z) * 0.44 + q.ny * 0.22);
      if (q.tag === 'glass') return glass(q);
      if (q.tag === 'flame') return blaze(q);
      if (q.tag === 'finger' || q.tag === 'thumb' || q.tag === 'toe') {
        // Fingers of stone, jointed with fire.
        if (q.d > 0) return 0;
        const t = q.shape.along ? q.shape.along(q.x, q.y, q.z) : 0.5;
        return Math.abs(t - 0.3) < 0.04 || Math.abs(t - 0.62) < 0.04 ? RED : toneAt(ramp, 0.4 + q.ny * 0.24 + q.nz * 0.1 + (t > 0.9 ? 0.2 : 0));
      }
      return rock(q, at, ramp, heatOf(B, part, q), { gap });
    },
    ...body,
  });
  parts.flames = [];
  return B;
}

export function thrallExtras(parts, piece) {
  const B = kindle(parts, piece, 'thrall', thrallHead, {
    gap: 0.44,
    extra: (part, k) => {
      if (part === 'upperArm') return [shard('shard', [k * 2.4, 2, 0], [k * 0.62, 0.78, 0], 10, 2.2), shard('shard', [k * 3, 1, 2.6], [k * 0.72, 0.5, 0.48], 7.4, 1.8), shard('shard', [k * 3, 1, -2.8], [k * 0.6, 0.6, -0.52], 8, 1.9)];
      if (part === 'foreArm') return [shard('shard', [k * 1.6, -1.6, -2], [k * 0.3, 0.62, -0.72], 6, 1.5), shard('shard', [k * 2, -6, -1.4], [k * 0.5, 0.5, -0.7], 4.6, 1.2)];
      if (part === 'shin') return [shard('shard', [0, 0.4, 2.6], [0, 0.6, 0.8], 4.4, 1.7)];
      if (part === 'torso') return both((s) => [shard('shard', [s * 4, 20, -5], [s * 0.36, 0.62, -0.7], 7, 1.7), shard('shard', [s * 3, 12.6, -5.6], [s * 0.26, 0.46, -0.84], 5, 1.4)]);
      return [];
    },
    wear: (part, k, q, b) => {
      // Its ribs stand out over the furnace in its chest.
      if (part !== 'torso' || q.nz < 0.25 || q.y < 5.6 || q.y > 19.6 || Math.abs(q.x) > b.W * 0.7 || q.tag === 'shard') return 0;
      const ax = Math.abs(q.x);
      if (ax < 1.25) return q.d > 1.1 ? -1 : toneAt(SKULL, 0.42 + (((q.y % 2.4) + 2.4) % 2.4 < 0.5 ? -0.24 : 0.1));
      const u = (((q.y + ax * 0.46) % 2.9) + 2.9) % 2.9;
      if (u < 1.35) return q.d > 1.1 * Math.sin((u / 1.35) * Math.PI) ? -1 : toneAt(SKULL, 0.3 + (u > 0.8 ? 0.3 : 0) - ax * 0.02);
      return q.d > -0.5 ? -1 : molten(0.98 - Math.hypot(q.x, q.y - 13) * 0.075);
    },
  });
  // Rags of cooled crust hang at its hips.
  hangSkirt(parts, piece, 'rags', { len: 14, flare: 1.8, layers: [{ out: 0, thick: 1.2, hem: ragged(14, 11, 9, 371), folds: 7, deep: 0.4, paint: (p) => (p.hem < 1 ? RED : p.hem < 2 ? DEEP : toneAt(BASALT, 0.34 + p.fold * 0.2 + (hash3(Math.floor(p.a * 7), Math.floor(p.h / 3), 0, 372) - 0.5) * 0.3)) }] });
  parts.sword.add(piece('blade', () => paintBlade(B.K + 0.2, 30)));
}

export function casterExtras(parts, piece) {
  const B = kindle(parts, piece, 'caster', casterHead, {
    at: FINE,
    hands: [graspForm(BUILD.caster.arm, -1, 2.9, 3.8)],
    extra: (part, k) => {
      if (part === 'upperArm') return [shard('glass', [k * 2, 1.4, 0], [k * 0.7, 0.7, 0], 6.4, 1.5), shard('glass', [k * 1.8, 1, -2], [k * 0.5, 0.7, -0.5], 5, 1.3)];
      if (part === 'foreArm' && k > 0) return [tongue(0, -13, 0, 8, 2, 1, -1, 1), tongue(-1, -14, 1, 6, 1.6, -1.4, 1, 2)];
      return [];
    },
  });
  parts.flames.push(parts.head);
  // A tattered robe, burning at the hem, and a stole of ash with the deep's marks down it.
  hangSkirt(parts, piece, 'robe', {
    len: 30, flare: 3.4, open: 0.6, layers: [
      { out: 0.6, thick: 0.9, hem: (a) => (Math.abs(a) < 0.46 ? 24 - Math.abs(a) * 9 : 0), paint: (p) => (p.hem < 1 ? HOT : Math.abs(p.a) > 0.38 ? ASH[4] : rune(p.a * 8, p.h, 5) ? FIRE : ASH[0]) },
      { out: -0.7, thick: 1.2, hem: ragged(30, 15, 9, 373), folds: 11, deep: 0.8, paint: (p) => (p.hem < 0.9 ? HOT : p.hem < 1.9 ? FIRE : p.hem < 3 ? DEEP : toneAt(ASH, 0.42 + p.fold * 0.32 - p.t * 0.2)) },
    ],
  });
  // Stones hang in the heat round its shoulders.
  hang(parts.body, piece, 'halo', () => carveForm({
    K: B.K, box: [-21, 21, 12, 36, -14, 10], shell: 0.7, blend: 0.6, core: CHAR,
    shapes: [[-16.6, 27, -3, 2.2], [16.8, 29, -3.6, 1.9], [-11, 33, -7, 1.6], [11.6, 34, -7.4, 1.8], [18.6, 21, -5, 1.4], [-18.6, 20, -5.4, 1.5]].map(([x, y, z, r], i) => ell('stone', [x, y, z], [r, r * 1.35, r], { hard: true, rot: [i, 0, i * 0.7] })),
    paint: (q) => rock(q, FINE, BASALT, 0.5, { rise: 0.6, gap: 0.3 }),
  }));
  // The ball of fire rides under its open left hand, where a gunner holds a pistol: the same arm throws it.
  parts.gun = hang(parts.handL, piece, 'orb', () => paintOrb(B.K, 2.7), 0, -3.8, 0.5);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
  parts.sword.visible = false;
}

export function wardenExtras(parts, piece) {
  const banded = (part, k, q) => {
    // Bands of iron riveted round him, holding the slag together.
    const at = part === 'torso' ? [20.6] : part === 'upperArm' ? [-9.4] : part === 'foreArm' ? [-3, -9.4] : part === 'thigh' ? [-14] : [-6.4, -14.6];
    if (q.tag === 'finger' || q.tag === 'thumb' || q.tag === 'toe' || q.tag === 'hand') return 0;
    for (const y of at) {
      const e = Math.abs(q.y - y);
      if (e < 1.35) return q.d > 1.25 ? -1 : e < 0.55 && ((Math.atan2(q.x, q.z) * 5) % 1.5 + 1.5) % 1.5 < 0.6 ? IRON[4] : e > 0.95 ? IRON[1] : iron(q, 0.06);
    }
    return 0;
  };
  const B = kindle(parts, piece, 'warden', wardenHead, { ramp: SLAG, at: BROAD, wear: banded });
  parts.head.scale.setScalar(1.12);
  // The furnace itself: a door in his belly, its bars, and the fire behind them.
  hang(parts.body, piece, 'door', () => carveForm({
    K: B.K, box: [-8, 8, -8, 8, -2, 4], core: CHAR, shapes: [
      ell('fire', [0, 0, -0.8], [5.6, 5.6, 1.6], { hard: true }), hoop('ring', [0, 0, 0.2], 6, 1.15, 'z'), ...[-2, -1, 0, 1, 2].map((i) => path('bar', [[i * 2.1, -5.2 + Math.abs(i) * 0.7, 0.9], [i * 2.1, 0, 1.8], [i * 2.1, 5.2 - Math.abs(i) * 0.7, 0.9]], 0.52, 0.52, { hard: true })),
      path('bar', [[-5.6, 0, 1], [0, 0, 2.2], [5.6, 0, 1]], 0.6, 0.6, { hard: true }), slab('hinge', [6.4, 3, 0.4], [1.3, 1, 1], 0.4), slab('hinge', [6.4, -3, 0.4], [1.3, 1, 1], 0.4),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'fire' ? molten(0.98 - Math.hypot(q.x, q.y + 1.4) * 0.09 + (vnoise(q.x * 0.5, q.y * 0.5, 0, 374) - 0.5) * 0.3) : q.tag === 'ring' && Math.floor((Math.atan2(q.x, q.y) + 9) * 3.2) % 2 && q.nz > 0.5 ? IRON[4] : iron(q, 0.1)),
  }), 0, 12.4, B.D * 1.06);
  // Two stacks out of his back, and an anvil riveted over each shoulder.
  hang(parts.body, piece, 'stacks', () => carveForm({
    K: B.K, box: [-12, 12, 8, 50, -(B.D + 10), -(B.D - 5)], core: CHAR,
    shapes: both((k) => [path('stack', [[k * 5.4, 12, -(B.D * 0.72)], [k * 6, 24, -(B.D + 1.6)], [k * 7, 36, -(B.D + 2.6)]], 2.5, 2.3, { hard: true }), hoop('lip', [k * 7, 36, -(B.D + 2.6)], 2.4, 0.95), hoop('lip', [k * 6.2, 26, -(B.D + 1.8)], 2.4, 0.75), tongue(k * 7, 35, -(B.D + 2.6), 11, 2, k * 1.4, -2, k + 2), tongue(k * 6.6, 35, -(B.D + 2.2), 7, 1.5, -k, -1, k + 5)]),
    paint: (q) => (q.tag === 'flame' ? blaze(q) : q.d > 0 ? 0 : q.tag === 'lip' ? iron(q, 0.16) : vnoise(q.x * 0.5, q.y * 0.3, q.z * 0.5, 375) > 0.7 ? 0x5a2c1a : iron(q, -0.1)),
  }));
  for (const k of [-1, 1]) {
    const g = hang(parts.body, piece, `anvil${k}`, () => carveForm({
      K: B.K, box: [-13, 13, -6, 7, -7, 7], shell: 0, blend: 0.8, core: IRON[0],
      shapes: [slab('top', [k * 0.4, 3, 0], [6.4, 1.8, 4.2], 0.7), slab('waist', [0, 0.4, 0], [4, 2.2, 3.2], 0.8, { hard: false }), slab('foot', [0, -2.4, 0], [5.6, 1.6, 4.8], 0.8), path('horn', [[k * 5.4, 3, 0], [k * 9, 3.4, 0], [k * 12, 4.6, 0]], 1.75, 0.3, { hard: true })],
      paint: (q) => (q.d > 0 ? 0 : q.tag === 'top' && q.ny > 0.6 ? (Math.abs(q.x - k * 2) < 2.4 && Math.abs(q.z) < 2 && vnoise(q.x * 0.6, 0, q.z * 0.6, 376) > 0.45 ? RED : IRON[4]) : q.tag === 'foot' && Math.abs(q.y + 2.4) < 0.5 && Math.floor((q.x + 30) / 1.4) % 3 === 0 ? IRON[4] : iron(q)),
    }), k * (B.shoulderX - 0.6), 27, 0);
    g.rotation.z = -k * 0.3;
    if (k > 0) parts.pauldron = g;
    else parts.pauldronL = g;
  }
  for (const elbow of [parts.elbowL, parts.elbowR]) hang(elbow, piece, 'cuff', () => paintCuff(B.K, B.arm * 0.82, 5, 3.4, true), 0, -6.4, 0);
  // An apron of iron scales over a singed hide.
  hangSkirt(parts, piece, 'apron', {
    len: 22, flare: 2.8, open: 0, layers: [
      { out: 0.7, thick: 1, hem: (a) => (Math.abs(a) < 1 ? 17.5 - Math.abs(a) * 5 : 8.4), paint: (p) => {
        const row = Math.floor(p.h / 3);
        const u = (((p.a * 9 + (row % 2) * 0.5) % 1.15) + 1.15) % 1.15;
        const v = (((p.h % 3) + 3) % 3) / 3;
        if (p.h < 0.8) return IRON[4];
        if (v > 0.62 + (1 - Math.abs(u / 1.15 - 0.5) * 2) * 0.36) return IRON[0];
        return Math.abs(u - 0.57) < 0.12 && v < 0.3 ? IRON[4] : toneAt(IRON, 0.62 - v * 0.34 + (hash3(row, Math.floor((p.a * 9 + (row % 2) * 0.5) / 1.15), 0, 377) - 0.5) * 0.3);
      } },
      { out: -0.6, thick: 1.2, hem: ragged(22, 13, 5, 378), folds: 9, deep: 0.5, paint: (p) => (p.hem < 0.8 ? RED : p.hem < 1.8 ? CHAR : toneAt([0x24170f, 0x372418, 0x4c3222, 0x62432e], 0.5 + p.fold * 0.24)) },
    ],
  });
  parts.sword.add(piece('maul', () => paintMaul(B.K, 34, 6, false)));
}

export function flamecallerExtras(parts, piece) {
  const B = kindle(parts, piece, 'caller', callerHead, {
    at: FINE,
    hands: [graspForm(BUILD.caller.arm, -1, 3.2, 4.8)],
    wear: (part, k, q) => {
      if (part === 'torso' && q.y > 6 && q.y < 22) {
        // A bodice of glass scales, edged in fire.
        const top = 19.4 + Math.cos(q.x * 0.5) * -1.1 + Math.abs(q.x) * 0.14;
        if (q.y > top) return 0;
        if (q.d > 0.9) return -1;
        if (q.y > top - 0.9) return HOT;
        const row = Math.floor(q.y / 1.9);
        const u = (((Math.atan2(q.x, q.z) * 6.4 + (row % 2) * 0.5) % 1) + 1) % 1;
        const v = (((q.y % 1.9) + 1.9) % 1.9) / 1.9;
        return v < 0.34 - Math.abs(u - 0.5) * 0.3 ? GLASS[0] : toneAt(GLASS, 0.36 + v * 0.42 + q.ny * 0.2 + (hash3(row, Math.floor(Math.atan2(q.x, q.z) * 6.4 + (row % 2) * 0.5), 0, 379) - 0.5) * 0.3);
      }
      if (part === 'foreArm' && q.tag === 'arm' && (Math.abs(q.y + 9) < 0.7 || Math.abs(q.y + 6.4) < 0.7)) return q.d > 0.8 ? -1 : HOT;
      return 0;
    },
  });
  parts.head.scale.setScalar(1.1);
  hang(parts.body, piece, 'gorget', () => paintCuff(B.K, B.neck + 2.2, 9, 4.4), 0, 25.6, 0);
  hang(parts.body, piece, 'heart', () => paintHeart(B.K, 2.1), 0, 18.6, B.D + 0.7);
  // A robe of hanging ash in long folds; its hem has never stopped burning.
  const ash = (p) => (p.hem < 1 ? WHITE : p.hem < 2.1 ? HOT : p.hem < 3.6 + p.fold ? FIRE : p.hem < 5.4 + p.fold * 1.6 ? DEEP : toneAt(ASH, 0.44 + p.fold * 0.42 - p.t * 0.16));
  hangSkirt(parts, piece, 'robe', {
    len: 38, flare: 5, open: 1.1, layers: [
      { out: 1, thick: 0.9, hem: (a) => (Math.abs(a) < 0.6 ? 30 - Math.abs(a) * 10 : 0), paint: (p) => (p.hem < 1.1 || Math.abs(p.a) > 0.5 ? HOT : rune(p.a * 9, p.h, 6) ? FIRE : toneAt(GLASS, 0.24 + (hash3(Math.floor(p.a * 7), Math.floor(p.h / 5), 0, 380) - 0.5) * 0.3)) },
      { out: -0.8, thick: 1.2, hem: ragged(38, 17, 4, 381), folds: 15, deep: 1.1, paint: ash },
    ],
  });
  // Her cloak is two wings of ash with fire along their edges.
  parts.cape = hang(parts.body, piece, 'shawl', () => carveForm({
    K: B.K, box: [-(B.shoulderX + 9), B.shoulderX + 9, -31, 10, -(B.D + 12), 6], shell: 0, blend: 1.4, core: ASH[0],
    shapes: [
      path('roll', [[B.shoulderX - 1, -2.4, 1], [B.shoulderX - 4, 0, -3], [0, 1.2, -5.4], [-B.shoulderX + 4, 0, -3], [-B.shoulderX + 1, -2.4, 1]], 2, 2),
      ...[-3, -2, -1, 0, 1, 2, 3].map((i) => path('fold', [[i * 3.2, 0, -4.8], [i * 3.7, -12, -(B.D + 1.6)], [i * 4.4, -28 + Math.abs(i) * 2.2, -(B.D + 5 - Math.abs(i) * 0.5)]], 2.1, 1.5, { flat: 1.25 })),
      ...both((k) => [tongue(k * (B.shoulderX - 1), -1, 0, 9, 2, k * 4, -3, k + 3), tongue(k * (B.shoulderX - 4), 0, -2, 8, 1.8, k * 2, -4, k + 7)]),
    ],
    paint: (q) => {
      if (q.tag === 'flame') return blaze(q);
      if (q.d > 0) return 0;
      if (q.tag === 'roll') return toneAt(ASH, 0.6 + q.ny * 0.26 - q.crease * 0.3);
      const t = q.shape.along(q.x, q.y, q.z);
      return t > 0.985 ? WHITE : t > 0.95 ? HOT : t > 0.89 ? FIRE : t > 0.83 ? DEEP : toneAt(ASH, 0.52 - q.crease * 0.42 + q.ny * 0.2 - t * 0.1);
    },
  }), 0, 25.5, 0);
  parts.sword.add(piece('brand', () => paintBrand(B.K)));
  parts.staff = 18;
  // The white sun turns over her open left hand; she sends its fire down the line she has marked.
  parts.gun = hang(parts.handL, piece, 'sun', () => paintOrb(B.K, 3.1, true), 0, -4.8, 0.5);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
}

export function lordExtras(parts, piece) {
  const B = kindle(parts, piece, 'lord', lordHead, {
    at: BROAD,
    gap: 0.44,
    extra: (part, k) => {
      if (part === 'upperArm') return [shard('glass', [k * 4, -8, -1], [k * 0.8, 0.4, -0.4], 6, 1.6)];
      if (part === 'foreArm') return [shard('glass', [k * 1.6, -1, -3.6], [k * 0.24, 0.56, -0.8], 8.4, 1.9)];
      if (part === 'thigh') return [ell('armour', [k * 3, -8, 1.4], [4.4, 7, 5.6], { hard: true })];
      if (part === 'shin') return [path('armour', [[0, -3, 3.6], [0, -16, 2.8]], 3.4, 2.4, { hard: true })];
      return [];
    },
    wear: (part, k, q) => {
      if (q.tag !== 'armour') return 0;
      // Slabs of black stone over the thighs and shins, marked, their edges worn pale.
      if (q.d > 0.4) return -1;
      if (q.nz > 0.6 && rune(q.x - (part === 'thigh' ? k * 3 : 0), q.y, part === 'thigh' ? 8 : 9) && Math.abs(q.y + (part === 'thigh' ? 8 : 9.4)) < 4.6) return FIRE;
      return toneAt(BASALT, 0.36 + q.ny * 0.34 + q.crease * 0.3 + (vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 382) - 0.5) * 0.24);
    },
  });
  parts.head.scale.setScalar(1.28);
  // Tassets: slabs of basalt hung from a belt, each with its mark, and fire falling between them.
  const seg = Math.PI / 5;
  const slabAt = (a) => (((a + seg / 2) % seg) + seg) % seg / seg;
  hangSkirt(parts, piece, 'tassets', {
    len: 25, flare: 4, open: 0, layers: [
      { out: 1.2, thick: 1.6, hem: (a) => (Math.abs(slabAt(a) - 0.5) < 0.41 ? 21 - Math.abs(slabAt(a) - 0.5) * 12 + hash3(Math.floor((a + seg / 2) / seg), 0, 0, 383) * 2.4 : 0), paint: (p) => {
        const u = (slabAt(p.a) - 0.5) * 8.6;
        if (p.h < 2.4) return p.h < 0.6 || p.h > 1.8 ? BASALT[5] : Math.floor(p.a * 14) % 2 ? FIRE : BASALT[1];
        if (p.e > 0.5 && p.hem > 3 && p.h > 4 && rune(u, p.h, Math.floor((p.a + seg / 2) / seg) + 20)) return HOT;
        return Math.abs(u) > 2.9 || p.hem < 1 ? BASALT[5] : toneAt(BASALT, 0.46 - p.t * 0.14 + (hash3(Math.floor(p.a * 5), Math.floor(p.h / 5), 0, 384) - 0.5) * 0.24);
      } },
      { out: -0.6, thick: 1.2, hem: ragged(25, 21, 8, 385), folds: 11, deep: 0.4, paint: (p) => molten(0.78 - p.t * 0.66 + p.fold * 0.14) },
    ],
  });
  for (const k of [-1, 1]) {
    const g = hang(parts.body, piece, `volcano${k}`, () => paintVolcano(B.K, k, 7), k * (B.shoulderX + 0.4), 25.4, 0);
    if (k > 0) parts.pauldron = g;
    else parts.pauldronL = g;
  }
  // The heart of the mountain in his chest under a gorget of stone, horns up his spine, and cuffs at wrist and knee.
  hang(parts.body, piece, 'heart', () => paintHeart(B.K, 4.3, 6), 0, 16.4, B.D + 0.7);
  hang(parts.body, piece, 'spine', () => paintSpine(B));
  for (const [elbow, knee] of [[parts.elbowL, parts.kneeL], [parts.elbowR, parts.kneeR]]) {
    hang(elbow, piece, 'cuff', () => paintCuff(B.K, B.arm * 0.84, 6, 4.8), 0, -8.4, 0);
    hang(knee, piece, 'greave', () => paintCuff(B.K, B.leg * 0.8, 5, 4), 0, -0.6, 0);
  }
  parts.flames.push(parts.pauldron, parts.pauldronL);
  parts.sword.add(piece('maul', () => paintMaul(B.K, 42, 7.4, true)));
  parts.shouldered = true;
  // The ball of molten rock he scoops out of the floor: hidden until he does (src/entities/areaBossAI.js moves it).
  parts.boulder = hang(parts.hip.parent, piece, 'meteor', () => paintMeteor(B.K, 7));
  parts.boulder.visible = false;
}
