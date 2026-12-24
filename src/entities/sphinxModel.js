import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { instantiate } from './beastKit.js';
import { both, carveForm, ell, formKind, hoop, path, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { CARN, GOLD, LAPIS, TURQ, collarTone, glyph, gold, scarabPaint, scarabShapes } from './tombModel.js';

/**
 * Ankharet, the Great Sphinx, carved with src/entities/giantForm.js. +z is forward, +y is up, x > 0 is her left. A
 * design unit is S metres; the game scales the whole model up (GREAT_SPHINX_SCALE).
 *
 * A lioness as long as a ship with a queen's face: a headcloth of gold and lapis with a cobra on its brow, eyes like
 * two small suns, a collar of beaten gold over the breast with a scarab hung from it, gold cuffs on every leg, and
 * wings barred in lapis that fold along her flanks. Each wing is two joints, the tail three
 * and every paw one, so the wings fold and open, the tail sways and the paws lie flat. The sun behind her head is shown only when she is hurt; the obelisk she calls down waits, unseen, at her feet.
 */
const S = 0.05;

const COAT = [0x5a361a, 0x82552a, 0xa8743c, 0xc79350, 0xe0b26c, 0xf4d498];
const FACE = [0x5e3620, 0x82502f, 0xa66c40, 0xc68a56, 0xe0a974, 0xf2cb9a];
const STONE = [0x8a6a42, 0xa98556, 0xc6a26e, 0xdcbd8a, 0xeed6aa];
const WHITE = 0xfffbe6 | GLOW;
const SUN = 0xffdf74 | GLOW;
const LAMP = 0xffb52a | GLOW;
const KOHL = 0x120e18;

const mod = (v, n) => ((v % n) + n) % n;
const LIGHT = { base: 0.5, top: 0.22, front: 0.05, fold: 0.42, mottle: 0.2, size: 5, seed: 601 };
/** Her coat: short and tawny, darker down the spine, pale under the belly and down the insides of the legs. */
const coat = (q, more = 0) => toneAt(COAT, shine(q, LIGHT) + more + (hash3(Math.floor(q.x * 0.9), Math.floor(q.y * 0.34), Math.floor(q.z * 0.5), 602) - 0.5) * 0.12);
/** A cuff of gold about a limb, stones let into it: `v` how far a point is from its middle, `h` half its breadth. */
const cuff = (q, v, h, a) => (Math.abs(v) > h - 0.7 ? gold(q, 0.12) : mod(a, 1) < 0.2 ? GOLD[1] : toneAt([LAPIS, CARN, TURQ][mod(Math.floor(a), 3)], 0.56 + q.ny * 0.2));

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const NECK = [0, 54, 19];
const HEAD = [0, 63, 25];
const LEGS = [
  { id: 'FL', s: 1, front: true, hip: [9, 41, 16], knee: [10.2, 23, 13.4], paw: [10.2, 6, 19.2] },
  { id: 'FR', s: -1, front: true, hip: [-9, 41, 16], knee: [-10.2, 23, 13.4], paw: [-10.2, 6, 19.2] },
  { id: 'BL', s: 1, front: false, hip: [8.4, 42, -21], knee: [10.6, 25, -14.6], paw: [10.6, 5, -22.4] },
  { id: 'BR', s: -1, front: false, hip: [-8.4, 42, -21], knee: [-10.6, 25, -14.6], paw: [-10.6, 5, -22.4] },
];

function body() {
  const shapes = [
    ell('coat', [0, 43, 12], [12.4, 14, 14]),
    ell('coat', [0, 48, 17], [9.6, 10.4, 9]),
    ell('coat', [0, 43.6, -6], [10.6, 10.6, 17]),
    ell('coat', [0, 43.4, -21], [11, 11.6, 11.4]),
    path('coat', [[0, 32.4, 14], [0, 33.6, 0], [0, 37, -14]], 4.6, 3.6),
    path('coat', [[0, 53.4, 10], [0, 53, -8], [0, 53.6, -22], [0, 48, -31]], 3, 2.4),
    ...both((s) => [
      ell('coat', [s * 9, 45, 14], [5.2, 11, 8.6]),
      ell('coat', [s * 6.6, 53, 9], [3.4, 5, 6.4]),
      ell('coat', [s * 7.8, 43, -20.4], [5.4, 11, 9.4]),
      ell('coat', [s * 4.6, 42, 24], [5, 7.4, 4.4]),
    ]),
    ...scarabShapes([0, 34.6, 27.4], 5),
    ...both((s) => path('chain', [[s * 4.6, 42, 28.8], [s * 2.6, 38.6, 28.4]], 0.7, 0.7, { hard: true })),
    // The saddle the wings are set on: a yoke of gold over the withers.
    path('yoke', [[-11.4, 46.6, 6.4], [-8.4, 54.4, 6.8], [0, 57, 7], [8.4, 54.4, 6.8], [11.4, 46.6, 6.4]], 1.8, 1.8, { hard: true, flat: 1 }),
  ];
  return carveForm({
    K: 1.6, pivot: [0, 43, 0], box: [-19, 19, 24, 64, -36, 36], shapes, shell: 1.3, blend: 3, core: COAT[1], paint: (q) => {
      const { x, y, z, tag, d } = q;
      if (tag === 'scarab' || tag === 'leg') return scarabPaint(q, [0, 34.6, 27.4], 5);
      if (tag === 'chain' || tag === 'yoke') return d > 0 ? 0 : tag === 'yoke' && mod(Math.atan2(x, y - 44) * 7, 1.6) < 0.7 ? toneAt(LAPIS, 0.6) : gold(q, 0.1);
      // The collar: beaten gold and stones from the neck to the breast.
      const r = Math.hypot(x * 0.98, (y - 58) * 0.94, (z - 17) * 0.62);
      if (z > 8 && r > 8 && r < 21) return d > 1.2 ? 0 : collarTone((r - 8) / 13, Math.atan2(x, 58 - y) * 7, q.ny * 0.16);
      if (d > 0) return 0;
      // Her name, in a ring on each haunch.
      if (Math.abs(q.nx) > 0.5 && z < -14 && z > -28) {
        const u = z + 21;
        const v = y - 43.6;
        const ring = Math.max(Math.abs(u) / 3.1, Math.abs(v) / 6.4);
        if (ring < 1 && ring > 0.84) return GOLD[3];
        if (ring < 0.74 && glyph(u, v + 6, 21)) return LAPIS[2];
      }
      if (Math.abs(q.nx) > 0.5 && z > -14 && z < 6 && y > 34 && y < 50 && Math.abs(mod(z + y * 0.2, 4) - 2) < 0.4) return coat(q, -0.12);
      return coat(q, y > 51 ? -0.14 : y < 34 ? 0.2 : 0);
    },
  });
}

function neck() {
  return carveForm({
    K: 1.6, pivot: NECK, box: [-11, 11, 44, 72, 8, 36], shell: 1, blend: 2, core: COAT[1],
    shapes: [path('coat', [[0, 49, 17], [0, 57, 21], [0, 66, 25]], 8.6, 6.2), ...[0, 1, 2].map((i) => hoop('ring', [0, 57 + i * 2.5, 21.4 + i * 1], 7.3 - i * 0.3, 0.95, 'y', { h: 1.1 }))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? gold(q, 0.12) : toneAt(FACE, 0.5 + q.ny * 0.2 + q.nz * 0.1)),
  });
}

/* ------------------------------------------------------------ the face ------------------------------------------------------------ */

function head() {
  const shapes = [
    ell('face', [0, 74.6, 27.4], [7.9, 9.4, 8.2]),
    ell('face', [0, 69.4, 30.2], [5.7, 6.4, 6]),
    ell('chin', [0, 64.5, 33], [2.5, 2.1, 2.5]),
    path('nose', [[0, 76.4, 35], [0, 73, 36.6], [0, 70.9, 38]], 0.95, 1.2), ell('nose', [0, 70.6, 37.2], [1.75, 1, 1.3]),
    path('lip', [[-2.3, 67.9, 35], [-0.8, 68.4, 36], [0, 68.2, 36.2], [0.8, 68.4, 36], [2.3, 67.9, 35]], 0.6, 0.6),
    path('lip', [[-1.7, 67.2, 35.2], [0, 66.8, 36], [1.7, 67.2, 35.2]], 0.72, 0.72),
    ...both((s) => [
      ell('face', [s * 4.9, 71.4, 31.2], [2.2, 2.2, 2.6]),
      path('brow', [[s * 1.6, 77.6, 35.2], [s * 4.4, 78.6, 34.2], [s * 7.2, 77.4, 30.8]], 0.95, 0.6),
      ell('ear', [s * 8.6, 73, 28.6], [1.3, 3, 2.1], { hard: true }),
      hoop('ring', [s * 9.2, 67.6, 29], 1.5, 0.55, 'x'),
      // The headcloth: wide wings of it beside the face, and a lappet down over the collar.
      ell('cloth', [s * 10.4, 72, 23], [5.6, 11.6, 4.6], { rot: [0, s * 0.3, s * 0.3] }),
      ell('cloth', [s * 13.4, 63.4, 21.6], [5, 7.6, 3.8], { rot: [0, s * 0.2, s * 0.36] }),
    ]),
    ell('cloth', [0, 77.6, 23], [10, 9, 9.4]),
    ell('cloth', [0, 66, 16.6], [9.4, 11, 5]),
    path('band', [[-9.6, 79.4, 24.6], [-6.8, 80.8, 32.4], [0, 81.4, 35.6], [6.8, 80.8, 32.4], [9.6, 79.4, 24.6]], 1.35, 1.35, { hard: true }),
    // The cobra, reared off the band with its hood out, and a vulture's head beside it.
    path('cobra', [[0, 80.6, 35.4], [0, 84.4, 38.6], [0, 88.6, 36.8], [0, 92, 38], [0, 91.8, 40.4]], 1.6, 0.95, { hard: true }),
    ell('hood', [0, 88, 37.2], [2.9, 3.6, 1], { hard: true }),
    path('bird', [[2.8, 80.8, 35.2], [3.8, 84, 37.4], [3.4, 86.2, 38.8]], 1.05, 0.6, { hard: true }),
  ];
  return carveForm({
    K: 2, pivot: HEAD, box: [-20, 20, 52, 95, 8, 43], shapes, shell: 0, blend: 1.6, core: FACE[0], paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (d > 0) return 0;
      const ax = Math.abs(x);
      // Stripes run down and out from the brow, as pleats would fall.
      if (tag === 'cloth') return stripe(q, Math.hypot(ax * 0.8, y - 84, (z - 30) * 0.5));
      if (tag === 'band') return Math.abs(y - 80.8) < 0.6 && mod(x, 3) < 1.6 ? (mod(Math.floor(x / 3), 2) ? CARN[2] : TURQ[2]) : gold(q, 0.14);
      if (tag === 'cobra' || tag === 'hood') return tag === 'hood' && ax < 1.4 && q.nz > 0.3 ? toneAt(mod(y, 1.6) < 0.8 ? LAPIS : TURQ, 0.6) : y > 91 && ax > 0.4 && z > 38.6 ? CARN[3] : gold(q, 0.12);
      if (tag === 'bird' || tag === 'ring' || tag === 'ear') return tag === 'ear' ? toneAt(FACE, 0.46 + q.ny * 0.2) : gold(q, 0.1);
      if (tag === 'lip') return toneAt(CARN, y > 67.6 ? 0.1 : 0.3);
      if (z > 29) {
        // Long eyes with a sun behind them, kohl drawn out past the temple, blue on the lid.
        const u = ax - 4.1;
        const v = y - 74.6 - u * 0.12;
        const lid = Math.abs(v) / (1.5 * Math.sqrt(Math.max(0, 1 - (u / 2.6) ** 2)) + 0.01);
        if (Math.abs(u) < 2.5 && lid < 1) return Math.hypot(u, v) < 0.62 ? WHITE : Math.hypot(u, v) < 1.25 ? SUN : LAMP;
        if (Math.abs(u) < 3 && Math.abs(v) < 2.3) return v > 0.5 && lid > 1.5 ? LAPIS[3] : KOHL;
        if (u > 2 && u < 5 && Math.abs(v) < 0.55) return KOHL;
        if (tag === 'brow') return KOHL;
      }
      if (tag === 'nose' && y < 70.4 && Math.abs(ax - 0.9) < 0.4 && z > 37.6) return FACE[0];
      return toneAt(FACE, 0.58 + q.ny * 0.2 + q.nz * 0.1 - q.crease * 0.26 + (vnoise(x * 0.2, y * 0.2, z * 0.2, 603) - 0.5) * 0.12);
    },
  });
}

const stripe = (q, run) => (mod(run, 3.1) < 1.6 ? gold(q, 0.04) : toneAt(LAPIS, 0.5 + q.ny * 0.2 + q.nz * 0.1 - q.crease * 0.2));
/** A lappet of the headcloth, down over the collar in front, and the tail of it behind. They hang as she moves her head. */
const LAPPET = [9.8, 63, 25.6];
const lappet = (s) => carveForm({
  K: 1.8, pivot: [LAPPET[0] * s, LAPPET[1], LAPPET[2]], box: [Math.min(s * 3, s * 16), Math.max(s * 3, s * 16), 34, 69, 20, 40], core: LAPIS[1],
  shapes: [path('lappet', [[s * 10, 64, 25], [s * 9.4, 55, 32], [s * 8.4, 46, 34.4], [s * 8, 38, 33.4]], 3.2, 2.9, { hard: true, flat: 1.2 })],
  paint: (q) => (q.d > 0 ? 0 : q.y < 41.6 ? (q.y < 39.4 ? GOLD[2] : q.y < 40.4 ? CARN[2] : GOLD[4]) : stripe(q, q.y)),
});
const braid = () => carveForm({
  K: 1.6, pivot: [0, 62, 13], box: [-5, 5, 37, 67, 4, 18], core: LAPIS[1], shapes: [path('braid', [[0, 62, 13], [0, 50, 8.6], [0, 41, 7.8]], 3, 1.9, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : mod(q.y, 2.6) < 1 ? GOLD[4] : LAPIS[2]),
});

/** The sun behind her: a ring of light and its rays, shown when she is hurt. */
function halo() {
  const c = [0, 78, 12];
  return carveForm({
    K: 1.1, pivot: c, box: [-34, 34, 44, 112, 9, 15], core: SUN & 0xffffff,
    shapes: [hoop('ring', c, 20, 1.5, 'z'), hoop('ring', c, 15.6, 0.7, 'z'), ...Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; const L = i % 2 ? 27 : 33; return path('ray', [[Math.sin(a) * 22.6, 78 + Math.cos(a) * 22.6, 12], [Math.sin(a) * L, 78 + Math.cos(a) * L, 12]], 1.5, 0.3, { hard: true }); })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ray' ? (q.shape.along(q.x, q.y, q.z) > 0.5 ? LAMP : SUN) : Math.abs(Math.hypot(q.x, q.y - 78) - 20) < 0.7 ? WHITE : SUN),
  });
}

/* ------------------------------------------------------------ legs ------------------------------------------------------------ */

function thigh({ s, front, hip, knee }) {
  const shapes = front
    ? [path('coat', [[hip[0], hip[1], hip[2]], [knee[0], 31, 14.4], knee], 6.4, 4), ell('coat', [hip[0] + s * 0.6, 34, 15], [4.6, 8, 5.6]), ell('coat', [knee[0], knee[1] + 0.4, knee[2] - 1], [3.8, 3.4, 4])]
    : [path('coat', [hip, [hip[0] + s * 1.4, 34, -18], knee], 7.6, 4.2), ell('coat', [hip[0] + s * 1.2, 36, -20], [4.8, 10, 8.4]), ell('coat', [knee[0], knee[1], knee[2] + 0.6], [3.9, 3.8, 4])];
  return carveForm({
    K: 1.6, pivot: hip, box: [Math.min(s * 1, s * 18), Math.max(s * 1, s * 18), knee[1] - 5, 52, Math.min(hip[2], knee[2]) - 12, Math.max(hip[2], knee[2]) + 9], shapes, blend: 2.4, core: COAT[1], paint: (q) => (q.d > 0 ? 0 : coat(q, q.nx * s < -0.5 ? 0.14 : 0)),
  });
}
/** The leg below the elbow or the knee, with a gold cuff on it. */
function shin({ s, front, knee, paw }) {
  const x = knee[0];
  const shapes = front
    ? [path('coat', [knee, [x, 14, 15.6], [x, 7, 19]], 4.2, 3.3)]
    : [path('coat', [knee, [x, 17, -22.6], [x, 11, -27]], 4.2, 2.8), path('coat', [[x, 11, -27], [x, 5.6, -22.6]], 2.9, 3), ell('coat', [x, 11.4, -28], [2.4, 3, 2.6])];
  const mid = front ? 12 : 9;
  return carveForm({
    K: 1.7, pivot: knee, box: [x - 7, x + 7, paw[1] - 4, knee[1] + 5, front ? 8 : -33, front ? 24 : -9], shapes, shell: 1.1, blend: 1.6, core: COAT[1], paint: (q) => {
      if (Math.abs(q.y - mid) < 2.6) return q.d > 1.1 ? 0 : cuff(q, q.y - mid, 2.6, Math.atan2(q.x - x, q.z - (front ? 16 : -25)) * 2.4);
      return q.d > 0 ? 0 : coat(q, q.nx * s < -0.5 ? 0.12 : 0);
    },
  });
}
/** A lion's paw, broad and round, gold on every claw. */
function foot({ s, paw }) {
  const [x, , z] = paw;
  const shapes = [
    ell('paw', [x, 4.8, z], [3.6, 3.8, 3.8]), ell('paw', [x, 3.5, z + 3.6], [4.7, 3.4, 5.2]),
    ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => [ell('toe', [x + i * 2.5, 2.7, z + 8.4 - Math.abs(i) * 0.9], [1.5, 2.5, 2.8]), path('claw', [[x + i * 2.5, 2.4, z + 10.4 - Math.abs(i) * 0.9], [x + i * 2.6, 0.5, z + 12.8 - Math.abs(i) * 0.9]], 0.85, 0.25, { hard: true })]),
  ];
  return carveForm({
    K: 1.7, pivot: paw, box: [x - 7, x + 7, 0, 10, z - 6, z + 15], shapes, blend: 1.4, core: COAT[1],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? GOLD[4] : coat(q, q.tag === 'toe' ? 0.12 : q.nx * s < -0.5 ? 0.12 : 0.04)),
  });
}

/* ------------------------------------------------------------ wings ------------------------------------------------------------ */

/**
 * One feather lying in the wing's plane: from (bx, by) at the angle `a` (0 straight out along the wing, -π/2 straight
 * down), `len` long and `w` broad, at the depth `z`. `along` is how far down it a point is, `across` how far off its shaft.
 */
function feather(tag, side, bx, by, a, len, w, z, th = 0.62) {
  const ux = Math.cos(a) * side;
  const uy = Math.sin(a);
  const x0 = bx * side;
  return {
    tag, hard: true, len,
    along: (x, y) => ((x - x0) * ux + (y - by) * uy) / len,
    across: (x, y) => ((x - x0) * -uy + (y - by) * ux) / w,
    d(x, y, zz) {
      const t = ((x - x0) * ux + (y - by) * uy) / len;
      const s = Math.abs((x - x0) * -uy + (y - by) * ux);
      const wide = w * (t > 0.82 ? Math.sqrt(Math.max(0, 1 - ((t - 0.82) / 0.18) ** 2)) : 0.8 + t * 0.24);
      return Math.max(s - wide, Math.abs(zz - z) - th, -t * len, (t - 1) * len);
    },
  };
}
/** Gold down the shaft and along the edges; bars of lapis and turquoise; carnelian at the tip of the longest. */
function plume(q, long) {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y);
  const s = q.shape.across(q.x, q.y);
  const v = t * q.shape.len;
  if (Math.abs(s) < 0.16) return GOLD[4];
  if (long && t > 0.93) return TURQ[2];
  const f = mod(v - Math.abs(s) * 1.6, long ? 5.2 : 4);
  if (f < (long ? 2.3 : 1.7)) return toneAt(LAPIS, 0.54 + s * 0.22);
  if (f < (long ? 3 : 2.3)) return TURQ[1];
  return toneAt(GOLD, 0.6 + s * 0.2 - t * 0.1);
}

const WING = [6.6, 52, 6];
const WRIST = [28, 13, -1.5];
/** The inner half: the arm, small feathers over it in rows, and the long secondaries hung from it. */
function wingArm(side) {
  const shapes = [
    path('arm', [[0, 0, 0], [side * 13, 9, 0], [side * WRIST[0], WRIST[1], WRIST[2]]], 3.6, 2.7, { hard: true }),
    ...Array.from({ length: 9 }, (_, i) => feather('long', side, 2 + i * 3.3, 1.6 + i * 1.3, -Math.PI / 2 + 0.1 + i * 0.035, 29 + i * 0.7, 2.3, -1 + (i % 2) * 0.7)),
    ...Array.from({ length: 10 }, (_, i) => feather('short', side, 1.4 + i * 3, 3 + i * 1.2, -Math.PI / 2 + 0.06 + i * 0.03, 15, 2, 0.7 + (i % 2) * 0.5)),
    ...Array.from({ length: 11 }, (_, i) => feather('small', side, 1 + i * 2.7, 4.6 + i * 1.1, -Math.PI / 2 + 0.04, 7.6, 1.75, 1.9 + (i % 2) * 0.4)),
  ];
  return carveForm({
    K: 1.5, pivot: [0, 0, 0], box: side > 0 ? [-4, 33, -31, 18, -5, 5] : [-33, 4, -31, 18, -5, 5], shapes, core: GOLD[1],
    paint: (q) => (q.tag === 'arm' ? (q.d > 0 ? 0 : mod(q.shape.along(q.x, q.y, q.z) * 9, 1) < 0.3 ? toneAt(LAPIS, 0.6) : gold(q, 0.1)) : q.tag === 'small' ? (q.d > 0 ? 0 : Math.abs(q.shape.across(q.x, q.y)) > 0.8 ? GOLD[1] : toneAt(GOLD, 0.66 + q.shape.across(q.x, q.y) * 0.16)) : plume(q, q.tag === 'long')),
  });
}
/** The outer half: the hand, and the great flight feathers fanned out from it. */
function wingHand(side) {
  const shapes = [
    path('arm', [[0, 0, 0], [side * 9, 1.4, 0], [side * 17, 0.6, 0]], 2.7, 1.6, { hard: true }), ell('disc', [side * 0.6, 0.4, 1.6], [3.6, 3.6, 1.5], { hard: true }),
    ...Array.from({ length: 10 }, (_, i) => feather('long', side, 1 + i * 1.75, 0.4, -Math.PI / 2 + 0.36 + i * 0.132, 31 + i * 1.5 - (i > 7 ? (i - 7) * 2.6 : 0), 2.5, -1 + (i % 2) * 0.7)),
    ...Array.from({ length: 8 }, (_, i) => feather('short', side, 1 + i * 2.1, 0.8, -Math.PI / 2 + 0.3 + i * 0.13, 15 + i * 0.5, 2.1, 0.7 + (i % 2) * 0.5)),
    ...Array.from({ length: 7 }, (_, i) => feather('small', side, 1.4 + i * 2.2, 1, -Math.PI / 2 + 0.26 + i * 0.12, 7.4, 1.8, 1.9 + (i % 2) * 0.4)),
  ];
  return carveForm({
    K: 1.5, pivot: [0, 0, 0], box: side > 0 ? [-5, 56, -34, 14, -4, 5] : [-56, 5, -34, 14, -4, 5], shapes, core: GOLD[1],
    paint: (q) => {
      if (q.tag === 'disc') { const r = Math.hypot(q.x - side * 0.6, q.y - 0.4); return q.d > 0 ? 0 : r < 1.9 ? CARN[3] : r < 2.6 ? GOLD[1] : GOLD[4]; }
      if (q.tag === 'arm') return q.d > 0 ? 0 : gold(q, 0.1);
      return q.tag === 'small' ? (q.d > 0 ? 0 : Math.abs(q.shape.across(q.x, q.y)) > 0.8 ? GOLD[1] : toneAt(GOLD, 0.66)) : plume(q, q.tag === 'long');
    },
  });
}

/* ------------------------------------------------------------ tail and obelisk ------------------------------------------------------------ */

const TAIL = [[0, 48, -30], [0, 37, -40.6], [0, 33.6, -53], [0, 39.6, -64]];
function tail(i) {
  const [a, b] = [TAIL[i], TAIL[i + 1]];
  const shapes = [path('coat', [a, [0, (a[1] + b[1]) / 2 - 0.8, (a[2] + b[2]) / 2], b], [2.9, 2.2, 1.8][i], [2.2, 1.8, 1.5][i])];
  if (i === 2) shapes.push(ell('tuft', [0, 42, -66.6], [3.2, 5.4, 4], { rot: [-0.8, 0, 0] }), hoop('ring', [0, 38.4, -62], 2, 0.9, 'z'));
  return carveForm({
    K: 1.6, pivot: a, box: [-5, 5, Math.min(a[1], b[1]) - 5, Math.max(a[1], b[1]) + (i === 2 ? 10 : 4), b[2] - (i === 2 ? 8 : 3), a[2] + 4], shapes, core: COAT[1],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'tuft' ? toneAt([0x3a2414, 0x543620, 0x70492c], hash3(Math.floor(q.x), Math.floor((q.y + q.z) / 2), 0, 604)) : q.tag === 'ring' ? GOLD[4] : coat(q)),
  });
}

/** What comes down out of the dark: an obelisk of pale stone, cut with the question, capped in gold. */
function obelisk() {
  const H = 46;
  return carveForm({
    K: 1, pivot: [0, 0, 0], box: [-8, 8, -1, H + 1, -8, 8], core: STONE[1],
    shapes: [{ tag: 'stone', hard: true, d: (x, y, z) => { const w = y > H - 8 ? ((H - y) / 8) * 4.6 : 7 - (y / (H - 8)) * 2.4; return Math.max(Math.abs(x) - w, Math.abs(z) - w, -y, y - H); } }],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.y > H - 8.6) return q.y < H - 7.4 ? GOLD[1] : (toneAt(GOLD, 0.7 + q.nz * 0.2));
      const u = Math.abs(q.nz) > 0.6 ? q.x : q.z;
      if (Math.abs(q.ny) < 0.6 && Math.abs(u) < 2.2 && q.y > 3 && glyph(u * 0.7, q.y * 0.66, Math.abs(q.nz) > 0.6 ? 31 : 32)) return LAMP;
      return Math.abs(Math.abs(u) - 3.2) < 0.5 ? STONE[0] : toneAt(STONE, 0.5 + q.nz * 0.14 + (vnoise(q.x * 0.3, q.y * 0.2, q.z * 0.3, 605) - 0.5) * 0.5);
    },
  });
}

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

const SPEC = [
  { id: 'body', parent: null, pivot: [0, 43, 0], make: body },
  { id: 'neck', parent: 'body', pivot: NECK, make: neck },
  { id: 'head', parent: 'neck', pivot: HEAD, make: head },
  ...[1, -1].map((s) => ({ id: `lappet${s}`, parent: 'head', pivot: [LAPPET[0] * s, LAPPET[1], LAPPET[2]], make: () => lappet(s) })),
  { id: 'braid', parent: 'head', pivot: [0, 62, 13], make: braid },
  { id: 'halo', parent: 'neck', pivot: [0, 78, 12], make: halo },
  ...[1, -1].flatMap((s) => [
    { id: `wing${s}`, parent: 'body', pivot: [WING[0] * s, WING[1], WING[2]], make: () => wingArm(s) },
    { id: `hand${s}`, parent: `wing${s}`, pivot: [(WING[0] + WRIST[0]) * s, WING[1] + WRIST[1], WING[2] + WRIST[2]], make: () => wingHand(s) },
  ]),
  ...[0, 1, 2].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: TAIL[i], make: () => tail(i) })),
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip, make: () => thigh(L) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee, make: () => shin(L) },
    { id: `${L.id}p`, parent: `${L.id}l`, pivot: L.paw, make: () => foot(L) },
  ]),
  { id: 'obelisk', parent: null, pivot: [0, 0, 0], make: obelisk },
];

/** Her eyes and the sun behind them are drawn in their own colour: the screen's tone curve would bleach them. */
const sunMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

let kind = null;
export function buildGreatSphinx() {
  if (!kind) kind = formKind(SPEC, S);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat, sunMat);
  g.halo.visible = false;
  g.obelisk.visible = false;
  const parts = {
    body: g.body, neck: g.neck, head: g.head, eyes: g.head, halo: g.halo, obelisk: g.obelisk,
    hangs: [g.lappet1, g['lappet-1'], g.braid],
    wings: [1, -1].map((side) => ({ side, arm: g[`wing${side}`], hand: g[`hand${side}`] })),
    tail: [0, 1, 2].map((i) => g[`tail${i}`]),
    legs: LEGS.map((L) => ({ hip: [L.hip[1] - 43, L.hip[2]], knee: [L.knee[1] - L.hip[1], L.knee[2] - L.hip[2]], paw: [L.paw[1] - L.knee[1], L.paw[2] - L.knee[2]], sole: [L.paw[1], L.paw[2]], u: g[`${L.id}u`], l: g[`${L.id}l`], p: g[`${L.id}p`], side: L.s, front: L.front })),
    bodyY: g.body.position.y,
    unit: S,
  };
  return { root, mat, parts, tris: kind.tris };
}

