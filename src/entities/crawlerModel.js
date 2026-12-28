import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { instantiate } from './beastKit.js';
import { both, carveForm, ell, formKind, horn, lerp, path, plates, shine, slab, toneAt, vnoise, web } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * The brood of the Loomdeep that goes on more legs than two, carved with src/entities/giantForm.js. +z is forward, +y is
 * up, x > 0 is to its left; a design unit is S metres and the game scales the whole model up (src/data/greatBosses.js).
 *
 *   Skolath, the Hundredfold     a centipede in lapped plates, walking on knives
 *   Ysmera, the Loom-Mother      a spider in a white mask, her own loom strung between the spines of her back
 *
 * Every joint is named, so src/entities/crawlerAI.js can move them all alike: `body`, `head`, `jaw±`, `arm±` `fore±`
 * `hand±` `claw±` (what it fights with), `tail0`.. (or the rest of a long body), `wing±` `hind±`, and each leg in two
 * parts whose feet are put down one by one.
 */
export const S = 0.05;

const mod = (v, n) => ((v % n) + n) % n;
const LIGHT = { base: 0.46, top: 0.32, front: 0.06, fold: 0.42, mottle: 0.16, size: 4.6, seed: 701 };
const lit = (ramp, q, more = 0) => toneAt(ramp, shine(q, LIGHT) + more);
/** Hard shell: a wet gleam along whatever faces up, and pits in it. */
const shell = (ramp, q, more = 0) => {
  if (q.d > 0) return 0;
  const gleam = q.ny > 0.8 && vnoise(q.x * 0.4, q.y, q.z * 0.3, 702) > 0.62 ? 0.2 : 0;
  return lit(ramp, q, more + gleam - (hash3(Math.floor(q.x * 0.8), Math.floor(q.y * 0.8), Math.floor(q.z * 0.8), 703) > 0.93 ? 0.2 : 0));
};
/** Fur in tufts lying down and back; stands off the skin. */
const fur = (ramp, q, thick = 1.6, more = 0, seed = 711) => {
  const u = Math.floor(q.x * 0.62 + 40) * 97 + Math.floor(q.y * 0.62);
  const v = q.z * 0.5 + hash3(u, 0, 0, seed) * 3;
  const f = v - Math.floor(v);
  const h = thick * (0.35 + 0.65 * f) * (0.55 + 0.45 * hash3(u, Math.floor(v), 0, seed + 1));
  if (q.d > h) return 0;
  return toneAt(ramp, 0.3 + f * 0.36 + q.ny * 0.24 + more + (hash3(u, Math.floor(v), 1, seed) - 0.5) * 0.24);
};
const glowRamp = (list) => list.map((c) => c | GLOW);

const CHITIN = [0x100c14, 0x1c1622, 0x2c2234, 0x403248, 0x5a4866, 0x806c90];
const IVORY = [0x6e6456, 0x968a76, 0xbcb09a, 0xdcd2be, 0xf2ecde, 0xffffff];
const STEEL = [0x2a2c38, 0x4a4e60, 0x747a90, 0xa2aac0, 0xd0d8ea, 0xf6faff];
const GOLD = [0x3e2a08, 0x6e4c10, 0xa0761c, 0xd0a42e, 0xf0cc58, 0xfff0a8];
const VENOM_LIT = glowRamp([0x1c5a0c, 0x3c9a18, 0x7ae03a, 0xb8ff70, 0xecffc8]);
const RUST = [0x240c08, 0x44160c, 0x6e2612, 0x9a3c1a, 0xc45c2a, 0xec8e4a];
const NIGHT = [0x0a080e, 0x141019, 0x211a28, 0x32283c, 0x4a3c58, 0x6e5c80];
const SILVER_LIT = glowRamp([0x5a64a0, 0x96a4dc, 0xc8d4ff, 0xe8f0ff, 0xffffff]);
const BLACK = 0x08060a;

/* ------------------------------------------------------------ legs ------------------------------------------------------------ */

/**
 * One jointed leg, hip to knee to foot, in the upright plane the foot lies in. `r` is how thick at hip, knee and toe,
 * `spines` how many bristles down each length, `bow` how far the shin bends out before it comes down.
 */
function legSpec(id, parent, hip, foot, { rise, r = [2.6, 1.7, 0.5], spines = 3, bow = 2, paint, K = 1.7, phase = 0, at = 0.46, extra }) {
  const [dx, dz] = [foot[0] - hip[0], foot[2] - hip[2]];
  const len = Math.hypot(dx, dz) || 1;
  const [ux, uz] = [dx / len, dz / len];
  const knee = [hip[0] + dx * at, rise, hip[2] + dz * at];
  const box = (a, b, m) => [0, 1, 2].flatMap((i) => [Math.min(a[i], b[i]) - m, Math.max(a[i], b[i]) + m]);
  const mid = (a, b, t, out, up) => [lerp(a[0], b[0], t) + ux * out, lerp(a[1], b[1], t) + up, lerp(a[2], b[2], t) + uz * out];
  const bristles = (a, b, rr, out) => Array.from({ length: spines }, (_, i) => {
    const t = 0.24 + (i / Math.max(1, spines)) * 0.66;
    const s = i % 2 ? 1 : -1;
    // On the bend of the shin, not on the straight line under it.
    const p = mid(a, b, t, out > 0 ? bow * (t < 0.42 ? t / 0.42 : 1 - ((t - 0.42) / 0.38) * 0.5) : 0, out > 0 ? 0 : Math.sin(t * Math.PI) * 1.2);
    return horn('spine', p, [ux * out - uz * s * 0.5, 0.5, uz * out + ux * s * 0.5], rr * 2.5, rr * 0.36);
  });
  const upper = () => carveForm({
    K, pivot: hip, box: box(hip, knee, r[0] + 3.4), core: BLACK, shell: 0.5, blend: 1,
    shapes: [ell('joint', hip, r[0] * 1.05), path('leg', [hip, mid(hip, knee, 0.5, 0, 1.2), knee], r[0], r[1]), ell('knee', knee, r[1] * 1.22), ...bristles(hip, knee, r[0], -0.2), ...(extra?.(hip, knee, 'upper') || [])],
    paint: (q) => paint(q, 0),
  });
  const lower = () => carveForm({
    K, pivot: knee, box: box(knee, foot, r[1] + 3 + bow), core: BLACK, shell: 0.5, blend: 0.8,
    shapes: [path('leg', [knee, mid(knee, foot, 0.42, bow, 0.6), mid(knee, foot, 0.8, bow * 0.5, 0), foot], r[1] * 1.02, r[2], { hard: true }), ...bristles(knee, foot, r[1], 0.8), ...(extra?.(knee, foot, 'lower') || [])],
    paint: (q) => paint(q, 1),
  });
  return {
    joints: [{ id: `${id}u`, parent, pivot: hip, make: upper }, { id: `${id}l`, parent: `${id}u`, pivot: knee, make: lower }],
    leg: { id, parent, hip, knee, foot, phase, side: Math.sign(hip[0]) || 1 },
  };
}
/** The banded shell of a leg: pale at the joints, darker toward the toe. */
const legPaint = (ramp, { band = 0.24, tip = null, joint = null } = {}) => (q, low) => {
  if (q.d > 0) return 0;
  if (q.tag === 'spine') return toneAt(ramp, 0.24 + q.shape.along(q.x, q.y, q.z) * 0.6);
  if (q.tag === 'knee' || q.tag === 'joint') return joint ? lit(joint, q) : lit(ramp, q, 0.14);
  const t = q.shape.along ? q.shape.along(q.x, q.y, q.z) : 0;
  if (tip && low && t > 0.82) return lit(tip, q, 0.1);
  return lit(ramp, q, (mod(t * 5, 1) < band ? -0.26 : 0) - (low ? t * 0.16 : 0));
};

/* ------------------------------------------------------------ Skolath, the Hundredfold ------------------------------------------------------------ */

function skolath() {
  const N = 11;
  const Y = 12;
  const L = 8.6;
  const at = (i) => [0, Y, 2 - i * L];
  const segment = (i) => {
    const [, y, z] = at(i);
    const w = i < 1 ? 9 : 10.6 - Math.max(0, i - 5) * 0.72;
    return carveForm({
      K: 1.6, pivot: [0, y, z + (i ? L * 0.5 : 0)], box: [-w - 7, w + 7, y - 8, y + 14, z - 9, z + 9], core: RUST[0], blend: 1, shell: 0.5,
      shapes: [
        ell('belly', [0, y - 2, z], [w * 0.72, 4.6, 5.4]), ell('plate', [0, y + 1.4, z], [w, 4.4, 5.6], { hard: true }), slab('rim', [0, y + 1, z - 3.4], [w * 0.92, 1.2, 1.7], 1.1),
        ...both((s) => [horn('spike', [s * w * 0.86, y + 2, z - 2], [s, 0.36, -0.7], 5.4, 1.4), horn('spike', [s * w * 0.4, y + 5, z - 2], [s * 0.3, 0.9, -0.7], 4.2, 1.1)]),
        ...(i % 3 === 1 ? [horn('spike', [0, y + 5.4, z - 1], [0, 1, -0.6], 6.4, 1.4)] : []),
        ...(i === N - 1 ? both((s) => path('fork', [[s * 3, y, z - 4], [s * 6, y + 2, z - 9]], 1.6, 0.6, { hard: true })) : []),
      ],
      paint: (q) => {
        if (q.d > 0) return 0;
        if (q.tag === 'spike' || q.tag === 'fork') return toneAt(RUST, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.7);
        if (q.tag === 'belly') return q.ny < -0.5 && Math.abs(q.x) < 1.6 && mod(q.z, 3) < 1.6 ? VENOM_LIT[1] : lit(GOLD, q, -0.16);
        if (q.tag === 'rim') return toneAt(RUST, 0.76 + q.ny * 0.24);
        // Black down the middle of the back with a red bar on each side, and a glyph of legs worn into every plate.
        const ax = Math.abs(q.x);
        const f = mod(Math.atan2(q.z - z, ax - w * 0.5) * 3, 1);
        if (q.ny > 0.4 && Math.abs(Math.hypot(ax - w * 0.5, q.z - z) - 2) < 0.4 && f < 0.6) return VENOM_LIT[1];
        return shell(ax < w * 0.24 ? CHITIN : RUST, q, -ax * 0.012);
      },
    });
  };
  const H = [0, Y + 1, 7];
  const head = () => carveForm({
    K: 1.8, pivot: H, box: [-24, 24, Y - 7, Y + 27, 3, 24], core: RUST[0], blend: 1, shell: 0.4,
    shapes: [
      ell('head', [0, Y + 1, 12], [9.4, 5.2, 7]), slab('brow', [0, Y + 5, 11], [8.6, 1.2, 4], 1.1),
      ...both((s) => [ell('eye', [s * 5.6, Y + 3, 17], [2, 1.6, 1.6], { hard: true }), ell('eye', [s * 7.8, Y + 2, 14.8], 1.3, { hard: true }), horn('spike', [s * 7, Y + 5, 9], [s * 0.6, 0.9, -0.7], 8, 1.7), horn('spike', [s * 3, Y + 6, 8], [s * 0.2, 1, -0.7], 6, 1.4), path('feeler', [[s * 4, Y + 5, 17], [s * 12, Y + 17, 20], [s * 21, Y + 23, 13]], 1, 0.4, { hard: true })]),
    ],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'eye') return VENOM_LIT[3];
      if (q.tag === 'feeler') return mod(q.shape.along(q.x, q.y, q.z) * 12, 1) < 0.4 ? RUST[4] : RUST[1];
      if (q.tag === 'spike') return toneAt(RUST, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.7);
      return q.tag === 'brow' ? lit(CHITIN, q, 0.1) : Math.abs(q.x) < 1 && q.ny > 0 ? RUST[4] : shell(RUST, q);
    },
  });
  // Fangs that were a pair of legs once.
  const jaw = (s) => carveForm({ K: 1.8, pivot: [s * 6.6, Y - 2, 13], box: [s > 0 ? -1 : -17, s > 0 ? 17 : 1, Y - 10, Y + 4, 9, 31], core: RUST[0], shapes: [path('fang', [[s * 6.6, Y - 2, 13], [s * 13, Y - 2.6, 19], [s * 9, Y - 4, 25.6], [s * 3, Y - 5, 27.4]], 3.1, 0.4), ell('knob', [s * 11, Y - 2.4, 16.6], 3)], paint: (q) => { if (q.d > 0) return 0; const t = q.tag === 'fang' ? q.shape.along(q.x, q.y, q.z) : 0; return t > 0.74 ? VENOM_LIT[2] : t > 0.56 ? lit(CHITIN, q, 0.3) : lit(RUST, q, 0.08); } });
  const legs = Array.from({ length: N - 1 }, (_, i) => both((s) => legSpec(`leg${i}${s}`, i ? `tail${i - 1}` : 'body', [s * 7, Y - 1, at(i)[2]], [s * (23 - Math.max(0, i - 6) * 1.2), 0, at(i)[2] + (i < 2 ? 4 : -3)], {
    rise: Y + 7, r: [1.9, 1.5, 0.35], spines: 1, bow: 2.6, K: 1.5, phase: mod(i * 0.19 + (s > 0 ? 0 : 0.5), 1), paint: legPaint(GOLD, { band: 0.3, tip: CHITIN, joint: RUST }),
  }))).flat();
  return {
    y: Y, face: { fwd: 0.95, up: 0.85 }, chain: true,
    joints: [
      { id: 'body', parent: null, pivot: at(0), make: () => segment(0) }, { id: 'head', parent: 'body', pivot: H, make: head },
      ...both((s) => [{ id: `jaw${s}`, parent: 'head', pivot: [s * 6.6, Y - 2, 13], make: () => jaw(s) }]),
      ...Array.from({ length: N - 1 }, (_, i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: [0, Y, at(i + 1)[2] + L * 0.5], make: () => segment(i + 1) })),
    ],
    legs,
  };
}

/* ------------------------------------------------------------ Ysmera, the Loom-Mother, and her daughters ------------------------------------------------------------ */

function ysmera() {
  const Y = 30;
  const velvet = (q, more = 0) => fur(NIGHT, q, 1.2, more + 0.06, 751);
  const body = () => carveForm({
    K: 1.5, pivot: [0, Y, 0], box: [-18, 18, Y - 13, Y + 17, -14, 22], core: NIGHT[0], blend: 2, shell: 1.4,
    shapes: [
      ell('fur', [0, Y, 4], [12.4, 8.6, 14]), ell('dome', [0, Y + 5, 8], [8, 6, 8]),
      ...both((s) => [ell('hip', [s * 10, Y - 1, 9], [4, 4, 4]), ell('hip', [s * 11, Y - 1, 2], [4, 4, 4]), ell('hip', [s * 10, Y - 1, -5], [4, 4, 4]), horn('thorn', [s * 6, Y + 9, 0], [s * 0.6, 1, -0.5], 9, 1.8), horn('thorn', [s * 9, Y + 6, 7], [s * 0.9, 0.8, -0.1], 7, 1.5)]),
    ],
    paint: (q) => {
      if (q.tag === 'thorn') return q.d > 0 ? 0 : toneAt(IVORY, 0.24 + q.shape.along(q.x, q.y, q.z) * 0.76);
      // A web of silver laid over her back, eight spokes to it.
      const r = Math.hypot(q.x, q.z - 3);
      const a = Math.atan2(q.x, q.z - 3);
      if (q.ny > 0.3 && r > 2 && (Math.abs(mod(a * (8 / (Math.PI * 2)) + 0.5, 1) - 0.5) * r < 0.42 || Math.abs(mod(r + Math.cos(a * 8) * 0.7, 3.4) - 1.7) < 0.24)) return q.d > 0.9 ? 0 : SILVER_LIT[2];
      return velvet(q);
    },
  });
  // A woman's face, or the mask of one, as white as a plate. The eyes are where a spider's are.
  const FACE = [0, Y + 5, 21];
  const EYES = [[2.5, 2.6, 1.5], [5.6, 4.6, 1.1], [1.3, 6.2, 0.9], [6.8, 1.4, 0.8]];
  const head = () => carveForm({
    K: 2.1, pivot: [0, Y + 3, 15], box: [-20, 20, Y - 11, Y + 37, 11, 31], core: IVORY[1], blend: 0.8, shell: 0.4,
    shapes: [
      ell('mask', [0, Y + 5, 19], [7.6, 9.8, 6.2]), path('chin', [[0, Y + 1, 21], [0, Y - 4.6, 22.6]], 4.6, 2.2), path('nose', [[0, Y + 7.6, 24.6], [0, Y + 2.6, 26]], 0.9, 1.1), ell('back', [0, Y + 6, 14.6], [8.4, 9, 5]),
      ...both((s) => EYES.map(([x, y, r]) => ell('eye', [s * x, FACE[1] + y - 1, 25 - x * x * 0.06 - y * 0.16], r, { hard: true }))),
      // The crown: her spindles, seven of them, silver-shod, strung one to the next.
      ...[-3, -2, -1, 0, 1, 2, 3].map((i) => horn('spindle', [i * 2.5, Y + 12.6 - Math.abs(i) * 1.2, 17], [i * 0.24, 1, -0.16], 19 - Math.abs(i) * 2.6, 1.05)),
      ...[-3, -2, -1, 0, 1, 2].flatMap((i) => [0.34, 0.6].map((h) => { const p = (j) => { const len = 19 - Math.abs(j) * 2.6; const n = Math.hypot(j * 0.24, 1, 0.16); return [j * 2.5 + (j * 0.24 * len * h) / n, Y + 12.6 - Math.abs(j) * 1.2 + (len * h) / n, 17 - (0.16 * len * h) / n]; }; return path('thread', [p(i), p(i + 1)], 0.24, 0.24, { hard: true }); })),
      ...both((s) => path('palp', [[s * 5, Y - 3, 20], [s * 9, Y - 1, 26], [s * 8, Y - 8, 29]], 1.9, 0.9, { hard: true })),
    ],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'eye') return q.nz > 0.86 ? 0xffffff | GLOW : 0xc060ff | GLOW;
      if (q.tag === 'thread') return SILVER_LIT[3];
      if (q.tag === 'spindle') { const t = q.shape.along(q.x, q.y, q.z); return t > 0.82 ? SILVER_LIT[3] : t < 0.3 && mod(t * 26, 1) < 0.5 ? STEEL[2] : lit(STEEL, q, 0.06); }
      if (q.tag === 'palp') return lit(NIGHT, q, q.shape.along(q.x, q.y, q.z) > 0.8 ? 0.4 : 0.1);
      if (q.tag === 'back') return lit(NIGHT, q);
      const ax = Math.abs(q.x);
      const y = q.y - FACE[1];
      if (q.nz > 0) {
        // A painted mouth, closed. Under it the mask is cracked from lip to chin.
        if (Math.abs(y + 5) < 0.55 + (ax < 1.8 ? 0.3 - Math.abs(ax - 0.9) * 0.4 : -9)) return 0x8a1838;
        if (y < -5.6 && Math.abs(q.x - 0.4 + Math.sin(q.y * 1.7) * 0.5) < 0.26) return NIGHT[0];
        // Silver tears.
        if (y < 0.6 && y > -3.4 && Math.abs(ax - 2.7 - Math.sin(q.y) * 0.2) < 0.3) return SILVER_LIT[2];
      }
      return toneAt(IVORY, 0.7 + q.ny * 0.16 + q.nz * 0.14 - q.crease * 0.3);
    },
  });
  const jaw = (s) => carveForm({ K: 1.9, pivot: [s * 3, Y - 5, 20], box: [s > 0 ? -2 : -10, s > 0 ? 10 : 2, Y - 22, Y - 1, 15, 28], core: NIGHT[0], shapes: [ell('root', [s * 3.6, Y - 6.6, 20.6], [2.8, 4.4, 3]), path('fang', [[s * 4, Y - 9.6, 21.6], [s * 5, Y - 14.4, 23], [s * 2.4, Y - 20, 21.4]], 1.8, 0.25, { hard: true })], paint: (q) => (q.d > 0 ? 0 : q.tag === 'fang' ? (q.shape.along(q.x, q.y, q.z) > 0.6 ? VENOM_LIT[3] : toneAt(IVORY, 0.6 + q.nz * 0.3)) : velvet(q)) });
  const A = [0, Y + 2, -9];
  const C = [0, Y + 9, -28];
  // The loom: two rows of ribs up her back, the warp between them, and the cloth it has made so far.
  const ribAt = (s, i) => [s * (7 + Math.sin((i / 5) * Math.PI) * 6), Y + 22 - Math.abs(i - 2.2) * 1.6, -14 - i * 6];
  const ribTip = (s, i) => [s * (10 + Math.sin((i / 5) * Math.PI) * 8), Y + 40 - Math.abs(i - 2.4) * 2.6, -18 - i * 7];
  const abdomen = () => carveForm({
    K: 1.35, pivot: A, box: [-26, 26, Y - 13, Y + 44, -62, -4], core: NIGHT[0], blend: 3, shell: 1.2,
    shapes: [
      ell('fur', C, [18, 16.4, 22]), ell('fur', [0, Y + 5, -14], [8, 7, 8]), path('nip', [[0, Y + 2, -46], [0, Y - 1, -54]], 4, 1.6),
      ...both((s) => [ell('nips', [s * 4, Y + 2, -49], [1.8, 1.8, 3.4]), ...Array.from({ length: 6 }, (_, i) => path('rib', [ribAt(s, i), [(ribAt(s, i)[0] + ribTip(s, i)[0]) / 2 + s * 2, (ribAt(s, i)[1] + ribTip(s, i)[1]) / 2, (ribAt(s, i)[2] + ribTip(s, i)[2]) / 2], ribTip(s, i)], 1.8, 0.7, { hard: true }))]),
      ...Array.from({ length: 6 }, (_, i) => [0.36, 0.62, 0.88].map((h) => { const p = (s) => ribAt(s, i).map((v, k) => lerp(v, ribTip(s, i)[k], h)); return path('thread', [p(-1), p(1)], 0.3, 0.3, { hard: true }); })).flat(),
      web('cloth', ribAt(-1, 3).map((v, k) => lerp(v, ribTip(-1, 3)[k], 0.3)), ribTip(-1, 4), ribAt(1, 3).map((v, k) => lerp(v, ribTip(1, 3)[k], 0.3)), ribTip(1, 4), 0.5, { dip: 0.12 }),
    ],
    paint: (q) => {
      if (q.tag === 'thread') return q.d > 0 ? 0 : SILVER_LIT[3];
      if (q.tag === 'cloth') { if (q.d > 0) return 0; const p = q.shape.at(q.x, q.y, q.z); const k = Math.abs(mod(p.s * 8, 1) - 0.5) + Math.abs(mod(p.t * 5, 1) - 0.5); return p.edge < 0.8 ? SILVER_LIT[2] : k < 0.24 ? 0xc060ff | GLOW : k < 0.4 ? STEEL[4] : Math.floor(q.x * 1.4) % 2 ? STEEL[3] : STEEL[5]; }
      if (q.tag === 'rib') return q.d > 0 ? 0 : toneAt(IVORY, 0.24 + q.shape.along(q.x, q.y, q.z) * 0.7);
      if (q.tag === 'nip' || q.tag === 'nips') return q.d > 0 ? 0 : q.z < -50 ? SILVER_LIT[3] : lit(NIGHT, q, 0.3);
      // The mark on her: an hourglass whose sand is stars, and rows of silver down each side.
      const ax = Math.abs(q.x);
      const u = Math.abs(q.z + 29);
      if (q.ny > 0.35 && ax < 1.2 + u * 0.42 && u < 13) return ax > 0.4 + u * 0.42 || u > 12 ? SILVER_LIT[2] : hash3(Math.floor(q.x), 0, Math.floor(q.z), 752) > 0.84 ? 0xffffff | GLOW : 0x4a1878 | GLOW;
      if (ax > 9 && Math.abs(mod(q.y * 0.6 + q.z * 0.36, 4) - 2) < 0.3) return q.d > 0.8 ? 0 : SILVER_LIT[1];
      return velvet(q);
    },
  });
  const legs = both((s) => [[13, 33, 39, 0], [6, 45, 17, 0.5], [-1, 45, -13, 0.25], [-7, 35, -40, 0.75]].map(([z, fx, fz, ph], i) => legSpec(`leg${i}${s}`, 'body', [s * 10, Y - 1, z], [s * fx, 0, fz], {
    rise: Y + 22, at: 0.5, r: [3.2, 2.3, 0.35], spines: 5, bow: 5, K: 1.45, phase: mod(ph + (s > 0 ? 0 : 0.5), 1),
    paint: (q, low) => { if (q.d > 0) return 0; if (q.tag === 'spine') return NIGHT[3]; const t = q.shape.along ? q.shape.along(q.x, q.y, q.z) : 0; if (q.tag === 'knee') return lit(STEEL, q, 0.1); if (low && t > 0.7) return toneAt(t > 0.94 ? SILVER_LIT : STEEL, 0.5 + q.ny * 0.2 + (t - 0.7)); return Math.abs(mod(t * 4, 1) - 0.5) < 0.07 ? SILVER_LIT[1] : lit(NIGHT, q, 0.1); },
  })));
  return {
    y: Y, face: { fwd: 1.25, up: 1.75 },
    joints: [
      { id: 'body', parent: null, pivot: [0, Y, 0], make: body }, { id: 'head', parent: 'body', pivot: [0, Y + 3, 15], make: head },
      ...both((s) => [{ id: `jaw${s}`, parent: 'head', pivot: [s * 3, Y - 5, 20], make: () => jaw(s) }]),
      { id: 'tail0', parent: 'body', pivot: A, make: abdomen },
    ],
    legs,
  };
}

/* ------------------------------------------------------------ putting one together ------------------------------------------------------------ */

const MAKE = { skolath, ysmera };
export const CRAWLERS = Object.keys(MAKE);
/** What burns on them is drawn in its own colour: the screen's tone curve would bleach it. */
const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const kinds = new Map();
const kindOf = (type) => {
  let k = kinds.get(type);
  if (!k) {
    const m = MAKE[type]();
    const legs = m.legs.map((l) => l.leg);
    k = { ...formKind([...m.joints, ...m.legs.flatMap((l) => l.joints)], S), legs, rest: m };
    kinds.set(type, k);
  }
  return k;
};
/** Where its face is, in its own metres (src/entities/areaBossAI.js headPoint). */
export const FACES = { skolath: { fwd: 1.2, up: 0.75 }, ysmera: { fwd: 1.25, up: 1.75 } };

const UP = new THREE.Vector3(0, 1, 0);
export function buildCrawler(type) {
  const kind = kindOf(type);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat, lampMat);
  const { rest } = kind;
  const chain = (group) => {
    const out = [];
    for (let o = group; o && o !== root; o = o.parent) out.unshift(o);
    return out;
  };
  const pair = (name) => (g[`${name}1`] ? [1, -1].map((side) => ({ side, g: g[`${name}${side}`] })) : []);
  const tail = [];
  for (let i = 0; g[`tail${i}`]; i++) tail.push(g[`tail${i}`]);
  const parts = {
    body: g.body, chest: g.chest || null, head: g.head || g.body, eyes: g.head || g.body, jaws: pair('jaw'), arms: pair('arm'), fores: pair('fore'), hands: pair('hand'), claws: pair('claw'), wings: pair('wing'), hinds: pair('hind'), tail,
    hover: rest.hover || 0, beat: rest.beat || 0, worm: !!rest.worm, chain: !!rest.chain, y: rest.y,
    // Every leg, ready for its foot to be put somewhere: its two lengths and their angles at rest in its own upright plane.
    legs: kind.legs.map((l) => {
      const [dx, dz] = [l.foot[0] - l.hip[0], l.foot[2] - l.hip[2]];
      const n = Math.hypot(dx, dz) || 1;
      const u = [dx / n, dz / n];
      const kr = (l.knee[0] - l.hip[0]) * u[0] + (l.knee[2] - l.hip[2]) * u[1];
      const ky = l.knee[1] - l.hip[1];
      const fr = n - kr;
      const fy = l.foot[1] - l.knee[1];
      return { ...l, u: g[`${l.id}u`], l: g[`${l.id}l`], over: chain(g[l.parent]), yaw: Math.atan2(u[0], u[1]), axis: new THREE.Vector3(-u[1], 0, u[0]), a: Math.hypot(kr, ky), b: Math.hypot(fr, fy), aa: Math.atan2(ky, kr), ab: Math.atan2(fy, fr), front: l.id.startsWith('leg0'), row: Number(l.id.match(/leg(\d+)/)[1]) };
    }),
    baseY: g.body.position.y, unit: S,
  };
  // What each strikes with, for the ribbon behind it (src/entities/strikeFx.js).
  const front = parts.legs.filter((l) => l.row === 0).map((l) => ({ node: l.l, kind: 'blade' }));
  const end = { node: tail[tail.length - 1], kind: 'tail' };
  parts.strikers = {
    skolath: [...parts.jaws.map((j) => ({ node: j.g, kind: 'blade' })), ...front],
  }[type] || front;
  return { root, mat, parts, tris: kind.tris };
}

const V = new THREE.Vector3();
const Q = new THREE.Quaternion();
/**
 * Puts a foot at (x, y, z) in the model's own frame, in design units, whatever the body it hangs from is doing: the hip
 * turns toward it and the knee bends up as far as it must.
 */
export function placeFoot(leg, x, y, z) {
  V.set(x * S, y * S, z * S);
  for (const o of leg.over) V.sub(o.position).applyQuaternion(Q.copy(o.quaternion).invert());
  V.sub(leg.u.position).divideScalar(S);
  const r = Math.hypot(V.x, V.z);
  const far = Math.min(leg.a + leg.b - 0.05, Math.max(Math.abs(leg.a - leg.b) + 0.05, Math.hypot(r, V.y)));
  const base = Math.atan2(V.y, r);
  const up = base + Math.acos(Math.max(-1, Math.min(1, (leg.a * leg.a + far * far - leg.b * leg.b) / (2 * leg.a * far))));
  const low = Math.atan2(far * Math.sin(base) - leg.a * Math.sin(up), far * Math.cos(base) - leg.a * Math.cos(up));
  const turn = Math.atan2(V.x, V.z) - leg.yaw;
  leg.u.quaternion.setFromAxisAngle(UP, turn).multiply(Q.setFromAxisAngle(leg.axis, up - leg.aa));
  leg.l.quaternion.setFromAxisAngle(leg.axis, low - leg.ab - (up - leg.aa));
}
