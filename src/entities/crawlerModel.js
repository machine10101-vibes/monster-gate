import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { instantiate } from './beastKit.js';
import { both, carveForm, ell, formKind, hoop, horn, lerp, path, plates, shine, slab, toneAt, vnoise, web } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * The brood of the Loomdeep that goes on more legs than two, carved with src/entities/giantForm.js. +z is forward, +y is
 * up, x > 0 is to its left; a design unit is S metres and the game scales the whole model up (src/data/greatBosses.js).
 *
 *   Khezzik, the Amber Sting     a scorpion as long as a cart: amber grown through its back, a lamp of it in the tail
 *   Siccara, the Pale Reaper     an orchid mantis, all petals until the scythes come out
 *   Vess-Kir, the Hornet Matriarch  black and venom green, crowned in her own paper
 *   Lumivane, the Gloammoth      furred like a bear, the moon on each wing, a lantern for a tail
 *   Omm, the Unhatched           a grub the size of a boat, still half in its egg
 *   Skolath, the Hundredfold     a centipede in lapped plates, walking on knives
 *   Ysmera, the Loom-Mother      a spider in a white mask, her own loom strung between the spines of her back
 *   Silkling                     one of Ysmera's lesser daughters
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
/** Shell in lapped rings along `v`, `n` units to a ring: each darker at its root with a pale lip. */
const ringed = (ramp, q, v, n, more = 0) => {
  if (q.d > 0) return 0;
  const f = mod(v / n, 1);
  return f < 0.1 ? ramp[0] : f > 0.86 ? toneAt(ramp, 0.86 + q.ny * 0.12) : lit(ramp, q, more - (0.3 - f) * 0.3);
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

const AMBER = [0x4a2408, 0x7a3e0c, 0xa85c14, 0xd2841e, 0xeeae3a, 0xffd878];
const AMBER_LIT = glowRamp([0x9a4a06, 0xd87810, 0xffa82a, 0xffd060, 0xfff0b8]);
const CHITIN = [0x100c14, 0x1c1622, 0x2c2234, 0x403248, 0x5a4866, 0x806c90];
const UMBER = [0x1c100a, 0x322012, 0x4c321c, 0x6a4828, 0x8a6238, 0xb28850];
const PETAL = [0x8a4a66, 0xb8708c, 0xdc9cb2, 0xf2c4d0, 0xfae0e4, 0xffffff];
const IVORY = [0x6e6456, 0x968a76, 0xbcb09a, 0xdcd2be, 0xf2ecde, 0xffffff];
const STEEL = [0x2a2c38, 0x4a4e60, 0x747a90, 0xa2aac0, 0xd0d8ea, 0xf6faff];
const GOLD = [0x3e2a08, 0x6e4c10, 0xa0761c, 0xd0a42e, 0xf0cc58, 0xfff0a8];
const VENOM_LIT = glowRamp([0x1c5a0c, 0x3c9a18, 0x7ae03a, 0xb8ff70, 0xecffc8]);
const PAPER = [0x5a4630, 0x80684a, 0xa68c68, 0xc6ae88, 0xe0cca8, 0xf2e6cc];
const MOTH = [0x4e4a6a, 0x706c92, 0x9490b6, 0xb8b6d4, 0xd8d8ec, 0xf4f6ff];
const DUSK = [0x141226, 0x241f42, 0x3a3264, 0x564a8a, 0x7a6cb0, 0xa49ad0];
const MOON_LIT = glowRamp([0x3a5ab8, 0x6a94f0, 0xa8ccff, 0xdceeff, 0xffffff]);
const GRUB = [0x7a6a4a, 0xa2906a, 0xc4b48c, 0xdccfa8, 0xf0e8c8, 0xfffbe6];
const PINK = [0x5a2028, 0x8a3a40, 0xb65c5c, 0xd68880, 0xecb4a6];
const ACID_LIT = glowRamp([0x4a6a08, 0x86aa14, 0xc0e83a, 0xe8ff8a, 0xfbffd8]);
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

/* ------------------------------------------------------------ Khezzik, the Amber Sting ------------------------------------------------------------ */

function khezzik() {
  const crack = plates(4.6, 721);
  const crystal = (q) => (q.d > 0 ? 0 : toneAt(q.crease > 0.5 || vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 722) > 0.56 ? AMBER_LIT : AMBER, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.5 + q.ny * 0.2 + q.nx * 0.14));
  const body = () => carveForm({
    K: 1.6, pivot: [0, 14, 0], box: [-17, 17, 2, 38, -22, 21], core: UMBER[0], blend: 1.6, shell: 0.6,
    shapes: [
      ell('head', [0, 14, 10], [10.4, 6, 9.4]),
      ell('shell', [0, 14.6, 1], [12, 6.8, 8]), ell('shell', [0, 14.8, -6], [11.6, 6.8, 6.6]), ell('shell', [0, 14.6, -12], [9.8, 6.2, 5.8]), ell('shell', [0, 14.6, -17], [7, 5.2, 4.6]),
      ell('belly', [0, 9.6, -4], [8.4, 4, 13]),
      ...both((s) => [ell('brow', [s * 3, 18.6, 13], [2.4, 1.6, 2.4]), horn('crystal', [s * 5, 18, -2], [s * 0.5, 1, -0.3], 13, 2.6), horn('crystal', [s * 8, 17, 4], [s * 0.9, 0.8, 0.1], 9, 2.1), horn('crystal', [s * 4, 18, -10], [s * 0.4, 1, -0.6], 10, 2.2), horn('spike', [s * 11, 14, -5], [s, 0.4, -0.5], 5, 1.3), horn('spike', [s * 10.4, 14, -12], [s, 0.4, -0.7], 4.6, 1.2)]),
      horn('crystal', [0, 19.6, -5], [0.1, 1, -0.24], 17, 3.2), horn('crystal', [1.4, 19, 1.6], [0.3, 1, 0.2], 9, 2),
    ],
    paint: (q) => {
      if (q.tag === 'crystal') return crystal(q);
      if (q.tag === 'spike') return q.d > 0 ? 0 : toneAt(UMBER, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.66);
      if (q.tag === 'belly') return ringed(AMBER, q, q.z, 3, -0.16);
      // Eyes along the front of the shell: two large, and three small on either side.
      if (q.tag === 'brow' && q.z > 13.4) return q.d > 0 ? 0 : AMBER_LIT[4];
      if (q.tag === 'head' && q.z > 15.6 && Math.abs(q.y - 15.8) < 0.7 && [6.4, 7.9, 9.2].some((x) => Math.abs(Math.abs(q.x) - x) < 0.5)) return AMBER_LIT[3];
      const c = crack(q.x, q.y, q.z);
      if (q.ny > 0.1 && q.y > 15 && c.edge < 0.36 && c.id > 0.35) return q.d > -0.2 ? 0 : AMBER_LIT[2];
      if (q.tag === 'shell' && q.crease > 0.62) return UMBER[0];
      return shell(UMBER, q, q.tag === 'shell' ? (q.z % 2) * 0.02 : 0.04);
    },
  });
  const jaw = (s) => carveForm({ K: 2, pivot: [s * 2.6, 12, 18], box: [s > 0 ? 0 : -8, s > 0 ? 8 : 0, 6, 16, 15, 26], core: UMBER[0], shapes: [path('fang', [[s * 2.6, 12, 17], [s * 5, 11.4, 21], [s * 2.6, 10.6, 24.6]], 2, 0.5)], paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.7 ? AMBER_LIT[2] : lit(UMBER, q, 0.1)) });
  const A = (s) => ({ sh: [s * 8, 13, 13], el: [s * 20, 16, 20], wr: [s * 17, 14, 31] });
  const arm = (s) => { const a = A(s); return carveForm({ K: 1.6, pivot: a.sh, box: [s > 0 ? 3 : -26, s > 0 ? 26 : -3, 7, 23, 8, 26], core: UMBER[0], shapes: [path('arm', [a.sh, [s * 15, 15.4, 14.6], a.el], 3.4, 3), ell('knob', a.el, 3.7), horn('spike', [s * 15, 17, 14], [s * 0.2, 1, -0.4], 5, 1.2)], paint: (q) => (q.tag === 'spike' ? (q.d > 0 ? 0 : AMBER[4]) : shell(UMBER, q)) }); };
  const fore = (s) => { const a = A(s); return carveForm({ K: 1.6, pivot: a.el, box: [s > 0 ? 11 : -26, s > 0 ? 26 : -11, 8, 23, 15, 36], core: UMBER[0], shapes: [path('arm', [a.el, [s * 20.4, 15.6, 26], a.wr], 3, 3.4), horn('spike', [s * 21.4, 17, 25], [s * 0.6, 0.9, 0], 4.6, 1.1)], paint: (q) => (q.tag === 'spike' ? (q.d > 0 ? 0 : AMBER[4]) : shell(UMBER, q, 0.04)) }); };
  // The claw: a great palm and a fixed finger; the other finger is a joint of its own.
  const teeth = (q, c) => (q.nx * c > 0.55 && mod(q.z, 2.2) < 1 ? AMBER[5] : 0);
  const hand = (s) => carveForm({
    K: 1.7, pivot: A(s).wr, box: [s > 0 ? 7 : -27, s > 0 ? 27 : -7, 5, 23, 28, 56], core: UMBER[0],
    shapes: [ell('palm', [s * 17, 14, 37], [6.6, 5.6, 7.6]), path('claw', [[s * 20, 14, 41], [s * 22.6, 14, 47], [s * 18, 14, 54]], 3.4, 0.8), horn('spike', [s * 18, 19, 36], [0, 1, 0.2], 5, 1.4), horn('spike', [s * 22.8, 16, 38], [s, 0.6, 0], 4.4, 1.2)],
    paint: (q) => (q.tag === 'spike' ? (q.d > 0 ? 0 : AMBER[4]) : q.d > 0 ? 0 : (q.tag === 'claw' && (teeth(q, -s) || (q.shape.along(q.x, q.y, q.z) > 0.74 ? lit(AMBER, q, 0.14) : 0))) || (crack(q.x, q.y, q.z).edge < 0.3 && q.ny > 0.2 ? AMBER_LIT[1] : shell(UMBER, q))),
  });
  const claw = (s) => carveForm({
    K: 1.7, pivot: [s * 12.6, 14, 41], box: [s > 0 ? 7 : -19, s > 0 ? 19 : -7, 9, 19, 37, 55], core: UMBER[0], shapes: [path('claw', [[s * 13, 14, 40.6], [s * 10.6, 14, 47], [s * 15, 14, 53]], 2.8, 0.7)],
    paint: (q) => (q.d > 0 ? 0 : teeth(q, s) || (q.shape.along(q.x, q.y, q.z) > 0.72 ? lit(AMBER, q, 0.14) : shell(UMBER, q, 0.05))),
  });
  const T = [[0, 15, -19], [0, 20, -28], [0, 29, -34.6], [0, 40, -35], [0, 49, -29.6], [0, 54, -20.6]];
  const tail = (i) => {
    const [a, b] = [T[i], T[i + 1]];
    const m = [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const up = [0, b[2] - a[2], -(b[1] - a[1])].map((v) => -v / 10);
    return carveForm({
      K: 1.6, pivot: a, box: [-9, 9, Math.min(a[1], b[1]) - 8, Math.max(a[1], b[1]) + 9, Math.min(a[2], b[2]) - 9, Math.max(a[2], b[2]) + 8], core: UMBER[0], blend: 1,
      shapes: [ell('shell', m, [5.8 - i * 0.44, 5.6 - i * 0.3, 5.8 - i * 0.3]), ell('joint', b, 3.6 - i * 0.2), ...both((s) => horn('crystal', [s * 3, m[1] + up[1] * 3, m[2] + up[2] * 3], [s * 0.6, up[1], up[2]], 5.4, 1.2))],
      paint: (q) => (q.tag === 'crystal' ? crystal(q) : q.tag === 'joint' ? (q.d > 0 ? 0 : AMBER_LIT[1]) : crack(q.x, q.y, q.z).edge < 0.3 ? (q.d > -0.2 ? 0 : AMBER_LIT[1]) : shell(UMBER, q)),
    });
  };
  const sting = () => carveForm({
    K: 1.8, pivot: T[5], box: [-9, 9, 36, 63, -24, 3], core: AMBER_LIT[3], blend: 0.8,
    shapes: [ell('bulb', [0, 54, -14], [6, 6, 7]), path('barb', [[0, 54.4, -8.6], [0, 52, -2.6], [0, 45.4, 0], [0, 39, -2]], 2.8, 0.3, { hard: true }), ...both((s) => horn('crystal', [s * 3, 58, -16], [s * 0.5, 1, -0.3], 6, 1.4))],
    paint: (q) => {
      if (q.tag === 'crystal') return crystal(q);
      if (q.d > 0) return 0;
      if (q.tag === 'barb') return q.shape.along(q.x, q.y, q.z) > 0.6 ? AMBER_LIT[4] : lit(UMBER, q, 0.1);
      // A lamp of amber with something dark that was caught in it.
      const r = Math.hypot(q.x - 0.6, (q.y - 53.6) * 0.8, (q.z + 14) * 0.6);
      return Math.abs(q.nx) > 0.5 && r < 6 && Math.abs(q.y - 54) < 1.6 && mod(q.z, 1.4) < 0.7 ? 0x3a1c06 : toneAt(AMBER_LIT, 0.36 + q.ny * 0.34 + vnoise(q.x * 0.4, q.y * 0.4, q.z * 0.4, 723) * 0.4);
    },
  });
  const legs = both((s) => [[8, 30, 21, 0], [3, 33, 8, 0.5], [-3, 33, -7, 0.25], [-9, 29, -22, 0.75]].map(([z, fx, fz, ph], i) => legSpec(`leg${i}${s}`, 'body', [s * 9, 12, z], [s * fx, 0, fz], { rise: 21, phase: mod(ph + (s > 0 ? 0 : 0.5), 1), paint: legPaint(UMBER, { tip: AMBER, joint: AMBER }) })));
  return {
    y: 14, face: { fwd: 1.1, up: 0.95 },
    joints: [
      { id: 'body', parent: null, pivot: [0, 14, 0], make: body },
      ...both((s) => [
        { id: `jaw${s}`, parent: 'body', pivot: [s * 2.6, 12, 18], make: () => jaw(s) },
        { id: `arm${s}`, parent: 'body', pivot: A(s).sh, make: () => arm(s) }, { id: `fore${s}`, parent: `arm${s}`, pivot: A(s).el, make: () => fore(s) },
        { id: `hand${s}`, parent: `fore${s}`, pivot: A(s).wr, make: () => hand(s) }, { id: `claw${s}`, parent: `hand${s}`, pivot: [s * 12.6, 14, 41], make: () => claw(s) },
      ]),
      ...[0, 1, 2, 3, 4].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: T[i], make: () => tail(i) })),
      { id: 'tail5', parent: 'tail4', pivot: T[5], make: sting },
    ],
    legs,
  };
}

/* ------------------------------------------------------------ Siccara, the Pale Reaper ------------------------------------------------------------ */

function siccara() {
  const vein = (q, u, v) => Math.abs(mod(u * 0.8 + Math.sin(v * 0.3) * 0.4, 2.4) - 1.2) < 0.22;
  const petal = (tag, a, b, w, up) => web(tag, a, b, [a[0] + w[0] * 0.3, a[1] + w[1] * 0.3 + up * 0.2, a[2] + w[2] * 0.3], [b[0] + w[0], b[1] + w[1] + up, b[2] + w[2]], 0.6, { dip: -0.22 });
  const petalPaint = (q, more = 0) => { if (q.d > 0) return 0; const p = q.shape.at(q.x, q.y, q.z); return p.edge < 1 ? PETAL[0] : vein(q, p.s * 14, p.t * 20) ? PETAL[2] : toneAt(PETAL, 0.42 + p.t * 0.4 + q.ny * 0.16 + more); };
  const body = () => carveForm({
    K: 1.6, pivot: [0, 24, 0], box: [-12, 12, 12, 40, -12, 14], core: PETAL[0], blend: 2, shapes: [ell('hip', [0, 24, -1], [5.6, 5.4, 8]), path('neck', [[0, 25, 4], [0, 31, 8]], 4.4, 3.4), ...both((s) => [petal('petal', [s * 4, 26, 2], [s * 10, 34, -6], [s * -2, -2, -5], 1)])],
    paint: (q) => (q.tag === 'petal' ? petalPaint(q) : ringed(IVORY, q, q.z, 4)),
  });
  // The long upright breast: she carries it like a dancer.
  const chest = () => carveForm({
    K: 1.7, pivot: [0, 30, 7], box: [-11, 11, 24, 58, 0, 20], core: PETAL[0], blend: 1.6, shell: 0.6,
    shapes: [path('chest', [[0, 29, 7], [0, 40, 11], [0, 50, 11]], 3.6, 3.8), ell('breast', [0, 46, 11.6], [5, 5.4, 4]), ...both((s) => [petal('petal', [s * 2.6, 38, 8], [s * 9.6, 50, 4], [s * -3, 5, 0], 1), petal('petal', [s * 2, 32, 5], [s * 8, 40, 0], [s * -3, 4, 0], 0)])],
    paint: (q) => (q.tag === 'petal' ? petalPaint(q, 0.06) : q.d > 0 ? 0 : Math.abs(q.x) < 0.5 && q.nz > 0 ? PETAL[1] : ringed(IVORY, q, q.y, 4.4, 0.06)),
  });
  const head = () => carveForm({
    K: 2, pivot: [0, 52, 11], box: [-15, 15, 45, 76, 4, 22], core: PETAL[0], blend: 1, shell: 0.4,
    shapes: [
      ell('face', [0, 56, 13], [5.2, 4.4, 3.8]), path('chin', [[0, 54.6, 14], [0, 50, 15.6]], 2.8, 1), ell('crown', [0, 60, 12], [2.6, 3, 2.4]),
      ...both((s) => [ell('eye', [s * 6.2, 58.4, 13.2], [3.3, 4.2, 3.3], { rot: [0, 0, s * -0.5], hard: true }), path('feeler', [[s * 1.6, 60, 14], [s * 4, 68, 17], [s * 8, 74, 15]], 0.6, 0.3, { hard: true }), petal('petal', [s * 1, 61, 11], [s * 4.6, 69, 8], [s * -3.4, 1, 0], 0)]),
    ],
    paint: (q) => {
      if (q.tag === 'petal') return petalPaint(q, 0.1);
      if (q.d > 0) return 0;
      if (q.tag === 'feeler') return mod(q.y, 2.4) < 1.2 ? PETAL[1] : IVORY[4];
      // Jade eyes with the false pupil that follows whoever looks.
      if (q.tag === 'eye') return Math.hypot(Math.abs(q.x) - 7, q.y - 58) < 0.9 && q.nz > 0.3 ? BLACK : mod(q.y + q.x * 0.4, 1.6) < 0.5 ? 0x4aa878 | GLOW : q.ny > 0.3 ? 0xd8ffe8 | GLOW : 0x7ad8a4 | GLOW;
      return Math.abs(q.x) < 0.4 && q.nz > 0.2 ? PETAL[1] : lit(IVORY, q, 0.12);
    },
  });
  const jaw = (s) => carveForm({ K: 2.2, pivot: [s * 1, 50.6, 15.4], box: [s > 0 ? -1 : -5, s > 0 ? 5 : 1, 45, 53, 13, 19], core: PETAL[0], shapes: [path('fang', [[s * 1, 50.6, 15.4], [s * 2.6, 48.6, 16.4], [s * 0.8, 46.8, 16.6]], 0.9, 0.3)], paint: (q) => (q.d > 0 ? 0 : lit(RUST, q, 0.1)) });
  const A = (s) => ({ sh: [s * 4.4, 48, 13], el: [s * 9, 40, 19], wr: [s * 10, 56, 26] });
  const arm = (s) => { const a = A(s); return carveForm({ K: 1.7, pivot: a.sh, box: [s > 0 ? 0 : -14, s > 0 ? 14 : 0, 34, 54, 8, 25], core: PETAL[0], shapes: [path('arm', [a.sh, [s * 7, 43.6, 17.4], a.el], 2.4, 2)], paint: (q) => (q.d > 0 ? 0 : lit(IVORY, q, 0.06)) }); };
  // The upper arm of the trap: broad, and toothed down its inside edge.
  const fore = (s) => { const a = A(s); return carveForm({ K: 1.8, pivot: a.el, box: [s > 0 ? 3 : -17, s > 0 ? 17 : -3, 35, 62, 12, 34], core: PETAL[0], shapes: [path('arm', [a.el, [s * 10, 48, 24.6], a.wr], 3.2, 2, { flat: 0.62 }), ...Array.from({ length: 6 }, (_, i) => horn('tooth', [s * 9.6, 42 + i * 2.4, 22 + i * 0.8 + 1.4], [0, 0.1, 1], 3.6, 0.7))], paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? toneAt(STEEL, 0.5 + q.shape.along(q.x, q.y, q.z) * 0.5) : Math.abs(q.nx) > 0.7 && Math.hypot(q.y - 45, q.z - 22) < 2 ? 0x7ad8a4 | GLOW : lit(q.nz < 0 ? PETAL : IVORY, q, 0.08)) }); };
  // And the scythe: a man's height of it, white bone ground to a silver edge.
  const hand = (s) => {
    const a = A(s);
    const pts = [a.wr, [s * 10.4, 51, 35], [s * 10, 42, 43], [s * 9, 29, 46]];
    const blade = path('blade', pts, 3.6, 0.7, { flat: 0.4, hard: true, pow: 1.4 });
    return carveForm({ K: 1.9, pivot: a.wr, box: [s > 0 ? 5 : -15, s > 0 ? 15 : -5, 26, 62, 20, 52], core: IVORY[1], shapes: [blade, ell('knob', a.wr, 2.4), ...Array.from({ length: 6 }, (_, i) => { const t = 0.12 + i * 0.12; const k = t * 3; const j = Math.min(2, Math.floor(k)); const at = pts[j].map((v, n) => lerp(v, pts[j + 1][n], k - j)); return horn('tooth', [at[0], at[1] - 0.3, at[2] - 0.3], [0, -0.7, -0.7], 4.6 - t * 2, 0.9); })],
      paint: (q) => {
        if (q.d > 0) return 0;
        if (q.tag !== 'blade') return lit(IVORY, q, 0.1);
        const t = blade.along(q.x, q.y, q.z);
        // The outer curve is bone, the inner the edge.
        const inner = q.ny < -0.3 || q.nz < -0.2;
        return t > 0.94 || (inner && t > 0.08) ? toneAt(STEEL, 0.76 + q.ny * 0.2) : t < 0.2 ? lit(PETAL, q) : lit(IVORY, q, 0.1 - (Math.abs(mod(t * 9, 1) - 0.5) < 0.12 ? 0.2 : 0));
      } });
  };
  const T = [[0, 24, -7], [0, 27, -16], [0, 31, -26]];
  const tail = (i) => { const a = T[i]; const c = [0, a[1] + 2, a[2] - 5]; return carveForm({
    K: 1.6, pivot: a, box: [-16, 16, a[1] - 9, a[1] + 19, a[2] - 18, a[2] + 5], core: PETAL[0], blend: 1.4, shell: 0.4,
    shapes: [ell('shell', c, [6.6 - i * 1.2, 5.8 - i, 7.4 - i * 0.6]), ...both((s) => [petal('petal', [s * (4 - i), c[1] + 1, c[2] + 3], [s * (14 - i * 2.6), c[1] + 8 - i, c[2] - 5], [s * -5, 2, -5], 2), ...(i === 2 ? [horn('cerc', [s * 1.6, c[1], c[2] - 5], [s * 0.5, 0.2, -1], 7, 0.8)] : [])])],
    paint: (q) => (q.tag === 'petal' ? petalPaint(q, i * -0.04) : q.tag === 'cerc' ? (q.d > 0 ? 0 : PETAL[1]) : ringed(PETAL, q, -q.z, 3.6, 0.06)),
  }); };
  const legs = both((s) => [[4, 26, 17, 0], [-4, 27, -17, 0.5]].map(([z, fx, fz, ph], i) => legSpec(`leg${i}${s}`, 'body', [s * 4, 22, z], [s * fx, 0, fz], {
    rise: 34, r: [2, 1.4, 0.45], spines: 0, phase: mod(ph + (s > 0 ? 0 : 0.5), 1), paint: (q, low) => (q.tag === 'lobe' ? petalPaint(q) : legPaint(IVORY, { tip: PETAL, joint: PETAL })(q, low)),
    extra: (a, b, which) => (which === 'upper' ? [petal('lobe', [lerp(a[0], b[0], 0.4), lerp(a[1], b[1], 0.4), lerp(a[2], b[2], 0.4)], [lerp(a[0], b[0], 0.6), lerp(a[1], b[1], 0.6) + 5, lerp(a[2], b[2], 0.6) - 4], [s * 4, 2, 0], 0)] : []),
  })));
  return {
    y: 24, face: { fwd: 0.75, up: 2.75 },
    joints: [
      { id: 'body', parent: null, pivot: [0, 24, 0], make: body }, { id: 'chest', parent: 'body', pivot: [0, 30, 7], make: chest }, { id: 'head', parent: 'chest', pivot: [0, 52, 11], make: head },
      ...both((s) => [{ id: `jaw${s}`, parent: 'head', pivot: [s * 1, 50.6, 15.4], make: () => jaw(s) }, { id: `arm${s}`, parent: 'chest', pivot: A(s).sh, make: () => arm(s) }, { id: `fore${s}`, parent: `arm${s}`, pivot: A(s).el, make: () => fore(s) }, { id: `hand${s}`, parent: `fore${s}`, pivot: A(s).wr, make: () => hand(s) }]),
      ...[0, 1, 2].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: T[i], make: () => tail(i) })),
    ],
    legs,
  };
}

/* ------------------------------------------------------------ Vess-Kir, the Hornet Matriarch ------------------------------------------------------------ */

/** A wing of clear skin on dark veins, hinged at `at`, reaching out to `s`: `list` of [root offset, tip] ribs. */
function clearWing(s, at, ribs, { K = 1.4, veins = GOLD, skin = [0x5a6a58, 0x7a8c74, 0xa4b89a], holes = 0.5 } = {}) {
  const pt = ([x, y, z]) => [at[0] + s * x, at[1] + y, at[2] + z];
  const shapes = ribs.flatMap(([a, b], i) => [path('vein', [pt(a), pt(b)], 0.62, 0.32, { hard: true }), ...(i ? [web('skin', pt(ribs[i - 1][0]), pt(ribs[i - 1][1]), pt(a), pt(b), 0.36, { dip: 0.1 })] : [])]);
  const all = ribs.flat().map(pt);
  const box = [0, 1, 2].flatMap((i) => [Math.min(...all.map((p) => p[i]), at[i]) - 2, Math.max(...all.map((p) => p[i]), at[i]) + 2]);
  return carveForm({ K, pivot: at, box, core: veins[2], shapes: [...shapes, ell('root', at, 1.4, { hard: true })], paint: (q) => {
    if (q.d > 0) return 0;
    if (q.tag !== 'skin') return lit(veins, q, 0.1);
    const p = q.shape.at(q.x, q.y, q.z);
    // Crossed with finer veins, and open between them: what is behind shows through.
    if (p.edge < 0.8 || mod(p.t * 11 + p.s * 0.8, 1) < 0.2) return veins[2];
    return (Math.floor(q.x * K) + Math.floor(q.z * K)) % 2 && holes > 0 ? 0 : toneAt(skin, 0.3 + p.t * 0.6);
  } });
}

function vesskir() {
  const Y = 30;
  const body = () => carveForm({
    K: 1.6, pivot: [0, Y, 0], box: [-12, 12, Y - 12, Y + 14, -12, 13], core: CHITIN[0], blend: 1.6, shell: 1.4,
    shapes: [ell('fur', [0, Y, 0], [8, 7.6, 9]), ell('hump', [0, Y + 5, -3], [5, 3.6, 5]), ...both((s) => [ell('plate', [s * 5.6, Y + 3, 1], [3.4, 3, 4.4]), horn('spike', [s * 6, Y + 5, -3], [s * 0.8, 0.8, -0.6], 5, 1.2)])],
    paint: (q) => (q.tag === 'spike' ? (q.d > 0 ? 0 : GOLD[3]) : q.tag === 'plate' ? shell(CHITIN, q) : q.nz < -0.4 || q.y < Y - 4 ? shell(CHITIN, q) : fur(q.z > 3 || Math.abs(q.z + 3) < 1 ? GOLD : CHITIN, q, 1.4)),
  });
  const head = () => carveForm({
    K: 1.9, pivot: [0, Y, 8], box: [-14, 14, Y - 11, Y + 23, 6, 23], core: CHITIN[0], blend: 1, shell: 0.4,
    shapes: [
      ell('face', [0, Y - 0.6, 13], [6.6, 7, 5]), ell('clyp', [0, Y - 4, 16.4], [3.4, 3.4, 2.4]),
      ...both((s) => [ell('eye', [s * 5.4, Y + 1, 14.6], [2.8, 5.4, 3.4], { rot: [0, 0, s * 0.24], hard: true }), path('feeler', [[s * 1.8, Y + 4, 17], [s * 5, Y + 9, 20], [s * 9, Y + 8, 21.6]], 1, 0.5, { hard: true })]),
      // The crown: leaves of grey paper chewed into spires.
      ...[-2, -1, 0, 1, 2].map((i) => horn('paper', [i * 2.7, Y + 4.6, 11 - Math.abs(i) * 0.6], [i * 0.24, 1, -0.24], 15 - Math.abs(i) * 3.4, 2)), hoop('band', [0, Y + 5, 11.4], 5.6, 1.1, 'y'),
    ],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'eye') return mod(q.y * 1.3 + q.z * 0.5, 1.5) < 0.5 ? VENOM_LIT[1] : q.ny > 0.4 ? VENOM_LIT[4] : VENOM_LIT[2];
      if (q.tag === 'paper' || q.tag === 'band') return toneAt(PAPER, 0.5 + q.ny * 0.2 + q.nz * 0.16 + (mod(q.y + Math.sin(q.x) * 0.6, 1.8) < 0.7 ? -0.26 : 0.12));
      if (q.tag === 'feeler') return mod(q.shape.along(q.x, q.y, q.z) * 7, 1) < 0.4 ? GOLD[4] : CHITIN[1];
      if (q.tag === 'clyp') return lit(GOLD, q);
      // A gold mask with a black blaze up the middle of it.
      return Math.abs(q.x) < 1.1 + (q.y - Y) * 0.12 ? lit(CHITIN, q) : [0, 1, 2].some((i) => Math.hypot(q.x - (i - 1) * 1.7, q.y - Y - 4.4 - (i === 1 ? -1.2 : 0)) < 0.7) ? VENOM_LIT[3] : lit(GOLD, q, 0.02);
    },
  });
  const jaw = (s) => carveForm({ K: 2, pivot: [s * 3.4, Y - 6, 16], box: [s > 0 ? -1 : -8, s > 0 ? 8 : 1, Y - 13, Y - 2, 12, 24], core: CHITIN[0], shapes: [path('fang', [[s * 3.4, Y - 6, 16], [s * 5.6, Y - 8, 19.4], [s * 2, Y - 10.6, 21]], 1.8, 0.5)], paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.66 ? VENOM_LIT[2] : lit(CHITIN, q, 0.14)) });
  const T = [[0, Y - 1, -8], [0, Y - 1, -13], [0, Y - 5, -23], [0, Y - 14, -29]];
  const R = [2.2, 8.4, 7.4, 5.2];
  const tail = (i) => {
    const a = T[i];
    const b = T[i + 1] || [0, Y - 25, -25];
    const c = [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const n = Math.hypot(b[1] - a[1], b[2] - a[2]);
    const along = (q) => ((q.y - a[1]) * (b[1] - a[1]) + (q.z - a[2]) * (b[2] - a[2])) / n;
    return carveForm({
      K: 1.6, pivot: a, box: [-11, 11, c[1] - 14, c[1] + 12, c[2] - 13, c[2] + 13], core: CHITIN[0], blend: 1.4,
      shapes: i === 0 ? [path('waist', [a, b], 2.4, 2.4)] : [ell('shell', c, [R[i], R[i] * 0.96, R[i]]), ell('shell', [0, lerp(a[1], b[1], 0.2), lerp(a[2], b[2], 0.2)], R[i] * 0.94), ...(i === 3 ? [path('barb', [b, [0, Y - 31, -20], [0, Y - 36, -13]], 1.9, 0.25, { hard: true })] : [])],
      paint: (q) => {
        if (q.d > 0) return 0;
        if (q.tag === 'barb') return q.shape.along(q.x, q.y, q.z) > 0.3 ? toneAt(VENOM_LIT, 0.4 + q.shape.along(q.x, q.y, q.z) * 0.6) : CHITIN[4];
        if (i === 0) return lit(CHITIN, q);
        // Black and gold in saw-toothed bands, with a line of venom showing between them.
        const v = along(q) + Math.abs(mod(Math.atan2(q.x, q.y - c[1]) * 2.4, 1) - 0.5) * 2;
        const f = mod(v, 5.6);
        return f < 0.5 ? VENOM_LIT[1] : f < 3 ? shell(CHITIN, q) : shell(GOLD, q, -0.04);
      },
    });
  };
  const legs = both((s) => [[5, 16, 12], [0, 20, -2], [-5, 17, -14]].map(([z, fx, fz], i) => legSpec(`leg${i}${s}`, 'body', [s * 5, Y - 5, z], [s * fx, Y - 24, fz], { rise: Y + 1, r: [1.8, 1.3, 0.4], spines: 2, paint: legPaint(CHITIN, { tip: GOLD, joint: GOLD }) })));
  return {
    y: Y, hover: 7, face: { fwd: 0.95, up: 1.85 }, beat: 52,
    joints: [
      { id: 'body', parent: null, pivot: [0, Y, 0], make: body }, { id: 'head', parent: 'body', pivot: [0, Y, 8], make: head },
      ...both((s) => [
        { id: `jaw${s}`, parent: 'head', pivot: [s * 3.4, Y - 6, 16], make: () => jaw(s) },
        { id: `wing${s}`, parent: 'body', pivot: [s * 5, Y + 7, 0], make: () => clearWing(s, [s * 5, Y + 7, 0], [[[0, 0, 1], [35, 5, 7]], [[0, 0, 0], [40, 6, -4]], [[0, 0, -1], [34, 5, -13]], [[0, 0, -2], [18, 3, -14]]]) },
        { id: `hind${s}`, parent: 'body', pivot: [s * 5, Y + 5, -5], make: () => clearWing(s, [s * 5, Y + 5, -5], [[[0, 0, 0], [22, 2, -9]], [[0, 0, -1], [24, 2, -17]], [[0, 0, -2], [15, 1, -20]]]) },
      ]),
      ...[0, 1, 2, 3].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: T[i], make: () => tail(i) })),
    ],
    legs,
  };
}

/* ------------------------------------------------------------ Lumivane, the Gloammoth ------------------------------------------------------------ */

function lumivane() {
  const Y = 28;
  const body = () => carveForm({
    K: 1.6, pivot: [0, Y, 0], box: [-13, 13, Y - 13, Y + 14, -13, 14], core: MOTH[0], blend: 2, shell: 2.4,
    shapes: [ell('fur', [0, Y, 1], [8.6, 8.6, 10]), ell('ruff', [0, Y + 1, 8], [9.4, 8.8, 4])],
    paint: (q) => fur(q.tag === 'ruff' ? MOTH : Math.abs(q.x) < 2 && q.ny > 0 ? DUSK : MOTH, q, 2.3, q.tag === 'ruff' ? 0.16 : -0.04),
  });
  const head = () => carveForm({
    K: 1.9, pivot: [0, Y + 2, 10], box: [-25, 25, Y - 7, Y + 27, 8, 24], core: MOTH[0], blend: 1.2, shell: 1.2,
    shapes: [
      ell('face', [0, Y + 2, 14], [5.6, 5.4, 4.8]), path('tongue', [[0, Y - 1, 18.6], [0, Y - 4.4, 19], [0, Y - 4.8, 16.6], [0, Y - 2.6, 16.6]], 0.8, 0.5, { hard: true }),
      ...both((s) => [ell('eye', [s * 4.2, Y + 2.6, 16], [3.2, 3.6, 3], { hard: true }),
        // Antennae like two feathers.
        path('stem', [[s * 2, Y + 7, 14], [s * 9, Y + 17, 16], [s * 19, Y + 22, 13]], 0.7, 0.4, { hard: true }),
        ...Array.from({ length: 11 }, (_, i) => { const t = (i + 1) / 12; const p = [s * (2 + t * 17), Y + 7 + Math.sin(t * 1.5) * 15, 14.6 + Math.sin(t * 3) * 1.4]; const l = 5.4 * Math.sin(Math.PI * (0.16 + t * 0.84)); return [horn('comb', p, [s * -0.6, 0.8, 0], l, 0.42), horn('comb', p, [s * 0.75, -0.66, 0], l, 0.42)]; }).flat()]),
    ],
    paint: (q) => {
      if (q.tag === 'eye') return q.d > 0 ? 0 : q.ny > 0.35 ? MOON_LIT[4] : mod(q.x * 1.2 + q.y, 1.6) < 0.5 ? MOON_LIT[0] : MOON_LIT[2];
      if (q.tag === 'stem' || q.tag === 'comb') return q.d > 0 ? 0 : q.tag === 'stem' ? DUSK[2] : toneAt(MOTH, 0.4 + q.shape.along(q.x, q.y, q.z) * 0.5);
      if (q.tag === 'tongue') return q.d > 0 ? 0 : DUSK[3];
      return fur(MOTH, q, 1.1, 0.16);
    },
  });
  /** A wing: a sheet in the plane of its ribs, with a moon on it. `eye` is [x, z, r] from the hinge. */
  const wing = (s, at, ribs, eye, tailLen = 0) => {
    const pt = ([x, y, z]) => [at[0] + s * x, at[1] + y, at[2] + z];
    const shapes = ribs.flatMap((r, i) => (i ? [web('sheet', at, pt(ribs[i - 1]), at, pt(r), 0.75, { dip: 0.05 })] : []));
    shapes.push(path('rib', [at, pt(ribs[0].map((v) => v * 0.5)), pt(ribs[0])], 1.5, 0.6, { hard: true }), ell('root', at, 2.4));
    if (tailLen) { const e = ribs[ribs.length - 2]; shapes.push(path('trail', [pt([e[0] * 0.8, e[1], e[2] * 0.86]), pt([e[0] * 0.9, e[1] - 2, e[2] - tailLen * 0.55]), pt([e[0] * 1.24, e[1] - 4, e[2] - tailLen])], 2.4, 1.6, { flat: 1.6, hard: true })); }
    const all = [...ribs.map(pt), at, ...(tailLen ? [pt([ribs[ribs.length - 2][0] * 1.24, -6, ribs[ribs.length - 2][2] - tailLen])] : [])];
    const box = [0, 1, 2].flatMap((i) => [Math.min(...all.map((p) => p[i])) - 4, Math.max(...all.map((p) => p[i])) + 4]);
    const far = Math.max(...ribs.map((r) => Math.hypot(r[0], r[2])));
    return carveForm({ K: 1.3, pivot: at, box, core: DUSK[1], shapes, paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'rib' || q.tag === 'root') return lit(DUSK, q, 0.1);
      const u = (q.x - at[0]) * s;
      const w = q.z - at[2];
      const r = Math.hypot(u, w);
      const e = Math.hypot(u - eye[0], w - eye[1]) / eye[2];
      // The moon on it: a white disc with a bite out of it, in rings of dusk.
      if (e < 0.52) return Math.hypot(u - eye[0] + eye[2] * 0.24, w - eye[1]) < eye[2] * 0.36 ? DUSK[1] : e < 0.4 ? MOON_LIT[4] : MOON_LIT[2];
      if (e < 0.7) return DUSK[0];
      if (e < 0.86) return MOON_LIT[1];
      if (e < 1) return DUSK[1];
      if (q.tag === 'trail') return mod(q.z, 4) < 1.2 ? MOON_LIT[2] : MOTH[4];
      const edge = q.tag === 'sheet' ? q.shape.at(q.x, q.y, q.z).edge : 9;
      if (edge < 1.4) return DUSK[1];
      if (edge < 2.4) return MOTH[5];
      const wave = Math.sin(r * 0.34 + Math.sin(Math.atan2(w, u) * 6) * 1.1);
      if (wave > 0.86) return DUSK[3];
      if (Math.abs(mod(Math.atan2(w, u) * 5.4, 1) - 0.5) < 0.07 && r > 6) return MOTH[1];
      return toneAt(MOTH, 0.34 + (r / far) * 0.4 + wave * 0.08 + (hash3(Math.floor(u), 0, Math.floor(w), 731) - 0.5) * 0.12);
    } });
  };
  const T = [[0, Y - 1, -8], [0, Y - 4, -16], [0, Y - 9, -23]];
  const tail = (i) => { const a = T[i]; const c = [0, a[1] - 2, a[2] - 4]; const r = [6.6, 5.6, 5.4][i]; return carveForm({
    K: 1.6, pivot: a, box: [-10, 10, a[1] - 13, a[1] + 9, a[2] - 14, a[2] + 6], core: i === 2 ? MOON_LIT[3] : MOTH[0], blend: 1.2, shell: i === 2 ? 0 : 1.6,
    shapes: [ell(i === 2 ? 'lamp' : 'fur', c, [r, r, i === 2 ? 7 : 6])],
    paint: (q) => (i === 2 ? (q.d > 0 ? 0 : mod(q.z * 0.9 + q.y * 0.4, 2.6) < 0.6 ? DUSK[2] : toneAt(MOON_LIT, 0.5 + q.ny * 0.2 + vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 733) * 0.4)) : mod(q.z, 4) < 1.1 ? shell(DUSK, q) : fur(MOTH, q, 1.5)),
  }); };
  const legs = both((s) => [[6, 12, 13], [1, 15, 0], [-4, 12, -12]].map(([z, fx, fz], i) => legSpec(`leg${i}${s}`, 'body', [s * 4, Y - 6, z], [s * fx, Y - 22, fz], { rise: Y - 6, r: [1.9, 1.2, 0.5], spines: 0, paint: legPaint(MOTH, { joint: DUSK }) })));
  return {
    y: Y, hover: 6, face: { fwd: 0.9, up: 1.85 }, beat: 7,
    joints: [
      { id: 'body', parent: null, pivot: [0, Y, 0], make: body }, { id: 'head', parent: 'body', pivot: [0, Y + 2, 10], make: head },
      ...both((s) => [
        { id: `wing${s}`, parent: 'body', pivot: [s * 6, Y + 6, 4], make: () => wing(s, [s * 6, Y + 6, 4], [[36, 4, 20], [46, 5, 12], [46, 5, 2], [40, 4, -7], [22, 2, -10]], [27, 6, 7]) },
        { id: `hind${s}`, parent: 'body', pivot: [s * 6, Y + 4, -3], make: () => wing(s, [s * 6, Y + 4, -3], [[30, 0, -6], [31, 0, -16], [25, 0, -25], [15, 0, -27], [5, 0, -20]], [18, -14, 5.6], 22) },
      ]),
      ...[0, 1, 2].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: T[i], make: () => tail(i) })),
    ],
    legs,
  };
}

/* ------------------------------------------------------------ Omm, the Unhatched ------------------------------------------------------------ */

function omm() {
  const vein = plates(7, 741);
  /** Fat pale skin in rolls; veins of acid under it. */
  const skin = (q, c) => {
    if (q.d > 0) return 0;
    const v = vein(q.x, q.y, q.z);
    if (v.edge < 0.34 && v.id > 0.4 && q.ny > -0.3) return q.d > -0.2 ? 0 : ACID_LIT[1];
    return lit(q.y < c[1] - 5 ? PINK : GRUB, q, 0.06 - (mod(q.z * 0.5 + Math.sin(q.x * 0.2), 2.2) < 0.36 ? 0.2 : 0));
  };
  /** Shell of the egg it never got out of: cracked, and lying over its back in pieces. */
  const egg = (q) => { if (q.d > 0) return 0; const v = vein(q.x * 1.2, q.y * 1.2, q.z * 1.2 + 40); return v.edge < 0.4 ? IVORY[0] : toneAt(IVORY, 0.52 + q.ny * 0.3 + (v.id - 0.5) * 0.2); };
  const R = [14, 14.6, 13.6, 12, 9.6, 6.4];
  const Z = [4, -11, -26, -40, -52, -62];
  const Yc = (i) => R[i] * 0.86;
  const segment = (i) => {
    const c = [0, Yc(i), Z[i]];
    const r = R[i];
    return carveForm({
      K: 1.35, pivot: [0, c[1], Z[i] + (i ? 7 : 0)], box: [-r - 7, r + 7, -1, r * 2 + 15, Z[i] - 14, Z[i] + 14], core: PINK[0], blend: 2.6, shell: 0,
      shapes: [
        ell('skin', c, [r, r * 0.88, 9.6]),
        ...both((s) => [ell('roll', [s * r * 0.72, c[1] - r * 0.36, Z[i]], [r * 0.4, r * 0.44, 7]), ell('hole', [s * r * 0.92, c[1] + 1, Z[i]], [1.8, 2.4, 2.4], { hard: true }), ...(i < 3 ? [path('stub', [[s * r * 0.6, 4, Z[i]], [s * r * 0.9, 1.6, Z[i] + 2.6], [s * r * 0.86, 0.3, Z[i] + 5]], 2.4, 0.8, { hard: true })] : []), ...(i === 1 || i === 2 ? [web('bud', [s * r * 0.5, c[1] + r * 0.7, Z[i] + 4], [s * (r + 5), c[1] + r * 0.9, Z[i] - 7], [s * r * 0.5, c[1] + r * 0.7, Z[i] - 4], [s * r * 0.86, c[1] + r * 0.5, Z[i] - 11], 0.8)] : [])]),
        ...(i < 5 ? [ell('egg', [i % 2 ? 2 : -2.6, c[1] + r * 0.36, Z[i] - 1], [r * 0.84, r * 0.68, 7.4], { hard: true })] : []),
      ],
      paint: (q) => (q.tag === 'egg' ? egg(q) : q.tag === 'hole' ? (q.d > 0 ? 0 : q.shape.d(q.x, q.y, q.z) < -0.7 || Math.abs(q.nx) > 0.8 ? ACID_LIT[2] : PINK[0]) : q.tag === 'stub' ? (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.6 ? CHITIN[3] : lit(PINK, q)) : q.tag === 'bud' ? (q.d > 0 ? 0 : mod(q.shape.at(q.x, q.y, q.z).s * 6, 1) < 0.24 ? PINK[1] : GRUB[3]) : skin(q, c)),
    });
  };
  // The head: a round mouth ringed with teeth, eyes scattered over it as if spilled.
  const EYES = [[-6, 20, 14.4, 1.7], [5.4, 21, 14, 2.1], [-2, 23, 12.6, 1.2], [9, 17, 13.6, 1.2], [-9.6, 16, 13, 1.4], [1.6, 20.4, 15.6, 1], [-4, 24.6, 10, 0.9], [7, 24, 10.6, 1.1]];
  const MOUTH = [0, 11, 16];
  const head = () => carveForm({
    K: 1.6, pivot: [0, 13, 8], box: [-16, 16, 0, 30, 4, 28], core: PINK[0], blend: 2,
    shapes: [ell('skin', [0, 14, 10], [11.6, 11.4, 9]), hoop('lip', MOUTH, 6.6, 2.4, 'z', { hard: false }), ell('throat', [0, 11, 15.4], [5.4, 5.4, 2.4], { hard: true }), ...EYES.map(([x, y, z, r]) => ell('eye', [x, y, z], r * 1.4, { hard: true })), ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return horn('tooth', [Math.cos(a) * 5.8, 11 + Math.sin(a) * 5.8, 17.4], [-Math.cos(a) * 0.7, -Math.sin(a) * 0.7, 0.5], 4.4, 1); })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'throat' ? (Math.hypot(q.x, q.y - 11) < 2.6 ? ACID_LIT[3] : ACID_LIT[1]) : q.tag === 'eye' ? (q.nz > 0.5 && q.crease < 0.4 ? BLACK : ACID_LIT[4]) : q.tag === 'tooth' ? toneAt(IVORY, 0.4 + q.shape.along(q.x, q.y, q.z) * 0.6) : q.tag === 'lip' ? lit(PINK, q, 0.04 - (mod(Math.atan2(q.y - 11, q.x) * 5, 1) < 0.24 ? 0.24 : 0)) : skin(q, [0, 14, 10])),
  });
  const jaw = (s) => carveForm({ K: 1.8, pivot: [s * 7, 8, 16], box: [s > 0 ? 0 : -14, s > 0 ? 14 : 0, 1, 14, 12, 31], core: CHITIN[0], shapes: [path('fang', [[s * 7, 8, 16], [s * 11, 7, 22], [s * 6, 6, 28.6]], 2.8, 0.6), horn('fang2', [s * 9, 7, 23], [s * -0.9, 0, 0.6], 4, 1)], paint: (q) => (q.d > 0 ? 0 : lit(RUST, q, q.shape.along(q.x, q.y, q.z) * 0.3)) });
  return {
    y: Yc(0), face: { fwd: 0.95, up: 0.6 }, worm: true,
    joints: [
      { id: 'body', parent: null, pivot: [0, Yc(0), Z[0]], make: () => segment(0) }, { id: 'head', parent: 'body', pivot: [0, 13, 8], make: head },
      ...both((s) => [{ id: `jaw${s}`, parent: 'head', pivot: [s * 7, 8, 16], make: () => jaw(s) }]),
      ...[1, 2, 3, 4, 5].map((i) => ({ id: `tail${i - 1}`, parent: i > 1 ? `tail${i - 2}` : 'body', pivot: [0, Yc(i), Z[i] + 7], make: () => segment(i) })),
    ],
    legs: [],
  };
}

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

function silkling() {
  const Y = 13;
  const HAIR = [0x2a2434, 0x443a52, 0x64587a, 0x8c80a4, 0xb8aece, 0xe4def2];
  const body = () => carveForm({
    K: 1.3, pivot: [0, Y, 0], box: [-12, 12, Y - 9, Y + 11, -10, 21], core: HAIR[0], blend: 1.6, shell: 1.2,
    shapes: [ell('fur', [0, Y, 3], [8, 5.8, 9]), ell('fur', [0, Y + 2.4, 8], [5.6, 4.4, 5.4]), ...both((s) => [ell('eye', [s * 2, Y + 4.2, 12.6], 1.5, { hard: true }), ell('eye', [s * 4.6, Y + 5, 10.6], 1.1, { hard: true }), ell('eye', [s * 1.5, Y + 6.6, 10.8], 0.8, { hard: true }), path('palp', [[s * 3, Y - 1, 12], [s * 4.6, Y - 2.4, 17], [s * 3.6, Y - 6, 19]], 1.3, 0.8, { hard: true })])],
    paint: (q) => (q.tag === 'eye' ? (q.d > 0 ? 0 : q.ny > 0.4 ? 0xffffff | GLOW : 0xc060ff | GLOW) : q.tag === 'palp' ? (q.d > 0 ? 0 : lit(HAIR, q, 0.1)) : fur(HAIR, q, 1.1, Math.abs(q.x) < 1 ? 0.34 : Math.abs(mod(q.z, 5) - 2.5) < 0.5 ? 0.2 : -0.06)),
  });
  const jaw = (s) => carveForm({ K: 2, pivot: [s * 1.7, Y - 2, 13], box: [s > 0 ? -1 : -6, s > 0 ? 6 : 1, Y - 11, Y, 9, 18], core: HAIR[0], shapes: [path('fang', [[s * 1.8, Y - 2, 13], [s * 2.8, Y - 5.6, 14.6], [s * 1.4, Y - 9.4, 13.6]], 1.6, 0.3)], paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.5 ? VENOM_LIT[2] : lit(HAIR, q)) });
  const A = [0, Y + 1, -5];
  const abdomen = () => carveForm({
    K: 1.2, pivot: A, box: [-13, 13, Y - 8, Y + 17, -33, -3], core: HAIR[0], blend: 2, shell: 1.2,
    shapes: [ell('fur', [0, Y + 4, -16], [10.4, 9.6, 12]), path('nip', [[0, Y + 1, -26], [0, Y - 1, -31]], 2.4, 0.9), ell('sac', [3.4, Y + 11.6, -14], [4.4, 3.4, 4.6], { hard: true })],
    paint: (q) => {
      if (q.tag === 'sac') return q.d > 0 ? 0 : mod(q.x + q.y * 0.8 + q.z * 0.5, 1.8) < 0.4 ? HAIR[3] : toneAt(IVORY, 0.6 + q.ny * 0.3);
      if (q.tag === 'nip') return q.d > 0 ? 0 : SILVER_LIT[2];
      const ax = Math.abs(q.x);
      const u = q.z + 16;
      if (q.ny > 0.3 && Math.abs(ax - (3 + Math.sin(u * 0.55) * 2)) < 0.5) return q.d > 0.6 ? 0 : SILVER_LIT[2];
      return fur(HAIR, q, 1.1, ax < 2.6 ? -0.14 : 0.02);
    },
  });
  const legs = both((s) => [[8, 20, 24, 0], [4, 28, 11, 0.5], [0, 28, -7, 0.25], [-4, 22, -23, 0.75]].map(([z, fx, fz, ph], i) => legSpec(`leg${i}${s}`, 'body', [s * 6, Y - 0.6, z], [s * fx, 0, fz], { rise: Y + 13, at: 0.5, r: [2, 1.4, 0.4], spines: 1, bow: 3, K: 1.25, phase: mod(ph + (s > 0 ? 0 : 0.5), 1), paint: legPaint(HAIR, { band: 0.34, tip: STEEL, joint: IVORY }) })));
  return {
    y: Y, face: { fwd: 0.8, up: 0.8 },
    joints: [{ id: 'body', parent: null, pivot: [0, Y, 0], make: body }, ...both((s) => [{ id: `jaw${s}`, parent: 'body', pivot: [s * 1.7, Y - 2, 13], make: () => jaw(s) }]), { id: 'tail0', parent: 'body', pivot: A, make: abdomen }],
    legs,
  };
}

/* ------------------------------------------------------------ putting one together ------------------------------------------------------------ */

const MAKE = { khezzik, siccara, vesskir, lumivane, omm, skolath, ysmera, silkling };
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
export const FACES = { khezzik: { fwd: 1.1, up: 0.95 }, siccara: { fwd: 0.75, up: 2.75 }, vesskir: { fwd: 0.95, up: 1.85 }, lumivane: { fwd: 0.9, up: 1.85 }, omm: { fwd: 0.95, up: 0.6 }, skolath: { fwd: 1.2, up: 0.75 }, ysmera: { fwd: 1.25, up: 1.75 }, silkling: { fwd: 0.8, up: 0.8 } };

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
    khezzik: [...parts.hands.map((h) => ({ node: h.g, kind: 'claw' })), end], siccara: (parts.hands.length ? parts.hands : parts.fores).map((h) => ({ node: h.g, kind: 'blade' })), vesskir: [end, ...front],
    lumivane: parts.wings.map((w) => ({ node: w.g, kind: 'blade' })), omm: [{ node: parts.head, kind: 'claw' }], skolath: [...parts.jaws.map((j) => ({ node: j.g, kind: 'blade' })), ...front],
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
