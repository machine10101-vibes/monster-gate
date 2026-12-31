import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { around, boot, cut, fist, foreArm, lit, metal, shin as shinOf, skull, thigh as thighOf, upperArm } from '../manForm.js';
import { DRIFT, FLAX, HOAR, ICE, LEATHER, PALLID, WHITE_PELT, WOAD, bronze, glow, ice, leather, nub, pallid, pelt, plait, rimed, seaIron, tufts, wood, wool } from './rimePaint.js';

/**
 * Sigrunn Palefrost, the Shieldmaiden of the Rimewake, carved in pieces over the kit's man: a head taller than the crew, and dead white. A coat of
 * scales the grey of the water, white fur on her shoulders, a helm with a wing at each temple, and a yellow plait gone pale as rope that comes down before
 * her to the belt. On her left arm a shield as long as a door, with a raven on it; and a spear that is longer than she is, with lugs under the
 * point so that what is on it stays there. One unit is SIGRUNN_U metres; +z is the way she faces, the spear is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const SIGRUNN_U = 0.036;
const U = SIGRUNN_U;
export const SIGRUNN_BONES = { hip: 31.4, waist: 1.4, neck: [0, 14.2, 0], shoulder: [5.7, 11.4, -0.1], arm: 10.2, grip: 10.8, wrist: 10, leg: [2.6, 0, 0], thigh: 14.8, shin: 13.8, sole: 2.8 };
const H = { hard: true };
const TAU = PI * 2;
const SCALE = [0x141c26, 0x263442, 0x3c4e5e, 0x586c7c, 0x7c909e, 0xb4c4ce];
const STEEL = [0x1a222c, 0x34404c, 0x566470, 0x808e9a, 0xb0bcc6, 0xe6eef2];
const FELT = [0x101822, 0x1c2834, 0x2c3c4a, 0x3e5262, 0x566c7c, 0x7a909e];
const RAVEN = [0x05070b, 0x0b0f16, 0x141a24, 0x202a38, 0x324054];
const GROUND = [0x4e5c66, 0x707f88, 0x92a0a8, 0xb0bcc0, 0xccd4d4];
const steel = (q, more = 0) => metal(STEEL, q, more);
/** Scales, each over the next: row by row, its foot rounded and dark under it. */
const scales = (q, more = 0) => {
  const r = floor(q.y / 1.55);
  const v = q.y / 1.55 - r;
  const n = atan2(q.x, q.z) * 3.3 + (r & 1) * 0.5;
  const o = abs(n - floor(n) - 0.5) * 2;
  return v < 0.1 + 0.42 * o ** 2.4 ? SCALE[0] : metal(SCALE, q, more + 0.16 * v - 0.12 * o);
};

/* ------------------------------ her trunk ------------------------------ */

const TRUNK = loft('coat', 'y', [[-3.4, 0, 0, 4.1, 3.2, 3.2], [0.4, 0, 0, 3.35, 2.6, 2.6], [4, 0, 0, 3.9, 3, 2.8], [7.4, 0, 0.1, 4.8, 3.75, 3.1], [9.8, 0, 0, 5.2, 3.5, 3.2], [11.8, 0, 0, 4.5, 2.8, 2.8], [13.4, 0, -0.1, 2.6, 2.1, 2.1]]);
const strap = (x, y) => x * 0.8 + (y - 6) * 0.6;
const chest = () => ({
  K: 2, box: [-9.4, 9.4, -4, 17, -7, 7], blend: 0.6, core: SCALE[0],
  shapes: [
    TRUNK, path('skin', [[0, 12.4, -0.2], [0, 15.8, 0]], 1.7, 1.45), ...both((s) => path('coat', [[s * 1.6, 12, -0.2], [s * 5.6, 11.4, -0.2]], 1.5, 2)),
    // White fur, shut with a pin at each shoulder, and beads from the one to the other.
    loft('fur', 'y', [[9.6, 0, -0.9, 8.2, 3.3, 5.2], [11.6, 0, -0.7, 7.8, 3.5, 5], [13.6, 0, -0.5, 5.2, 3.2, 4], [15.2, 0, -0.4, 3.3, 2.5, 3.2]]),
    ...tufts(20, (t, i) => { const a = 0.75 + t * (TAU - 1.5); return [[7.9 * sin(a), 10.6 + 0.8 * (i % 2), -0.9 + 4.6 * cos(a)], 3.8 + 1.1 * ((i * 5) % 3), 1.5, 0.7 * sin(a), 0.5 * cos(a)]; }),
    ...tufts(13, (t, i) => { const a = 0.5 + t * (TAU - 1); return [[5.2 * sin(a), 13.9 + 0.4 * (i % 2), -0.5 + 3.3 * cos(a)], 2.6, 1.1, 1.2 * sin(a), 0.8 * cos(a)]; }),
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.3) - 0.4, abs(strap(x, y)) - 0.85, -y - 1.4) },
    ...both((s) => ell('pin', [s * 3.6, 10.2, 3.4], [1.25, 1.65, 1], { hard: true, rot: [0, s * 0.35, 0] })), ...both((s) => nub('nub', [s * 3.7, 10.2, 4.3], 0.45)),
    ...Array.from({ length: 9 }, (_, i) => { const t = i / 8; return { ...nub('bead', [-3 + 6 * t, 9.2 - 1.7 * sin(t * PI), 3.95 + 0.4 * sin(t * PI)], 0.5), i }; }),
    // Her plait, over her right shoulder and down before it.
    plait('hair', [[2.4, 15.4, -2.4], [4, 15.3, -0.4], [4.5, 13.6, 2.6], [4.1, 11, 4.3], [3.7, 8.6, 4.9]], 1.25, 1.25, 7),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    if (tag === 'skin') return pallid(q, 0.12);
    if (tag === 'hair') return hairC(q);
    if (tag === 'pin') return bronze(q, 0.1);
    if (tag === 'nub') return ICE[4];
    if (tag === 'bead') return q.shape.i % 3 === 1 ? ice(q, 0.1) : q.shape.i % 3 ? 0x7a2c2c : bronze(q, 0.2);
    if (tag === 'strap') return abs(abs(strap(q.x, q.y)) - 0.62) < 0.18 ? LEATHER[4] : leather(q, 0.08);
    if (tag === 'fur' || tag === 'lock') return pelt(q, tag === 'lock' ? 0.16 : 0, WHITE_PELT);
    return scales(q);
  },
});
const hairC = (q, more = 0) => (q.shape.strand && q.shape.strand(q.x, q.y, q.z) > 0.78 ? FLAX[1] : toneAt(FLAX, clamp01(0.5 + 0.34 * vnoise(q.x * 2.4, q.y * 0.4, q.z * 2.4, 701) + 0.22 * q.ny - 0.4 * q.crease + more)));

const BELT = loft('belt', 'y', [[-2.4, 0, 0, 4.6, 3.7, 3.7], [0.4, 0, 0, 4.05, 3.25, 3.25], [2.4, 0, 0, 3.75, 3, 3]]);
const hips = () => ({
  K: 1.9, box: [-8, 8.4, -9, 2.8, -6, 6], blend: 0.6, core: SCALE[0],
  shapes: [
    loft('coat', 'y', [[-5, 0, 0, 4.3, 3.4, 3.5], [-1, 0, 0, 4, 3.15, 3.15], [2, 0, 0, 3.4, 2.65, 2.65]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(BELT.d(x, y, z)) - 0.5, abs(y + 0.2 + 0.14 * x) - 1.05) }, hoop('buckle', [0.2, -0.2, 4], 1.25, 0.4, 'z', H), slab('buckle', [0.2, -0.2, 4], [0.24, 1.3, 0.4], 0.1),
    path('strap', [[-0.9, -0.8, 3.9], [-1.4, -4, 4.7], [-1.2, -8, 5]], 0.5, 0.4, { hard: true, flat: 1.6 }), nub('buckle', [-1.2, -8.1, 5], 0.55),
    // A horn to drink out of, mouth down; and the keys of the hall.
    path('horn', [[5.2, -1.2, -1.6], [6.6, -3.6, -1.2], [6.6, -6.4, 0.6]], 0.5, 1.35, H), hoop('buckle', [6.55, -6.2, 0.45], 1.35, 0.3, 'y', { h: 0.9, hard: true }),
    hoop('key', [-4.4, -2.2, 2.6], 0.9, 0.24, 'z', H), slab('key', [-4.6, -4.6, 2.9], [0.24, 1.8, 0.24], 0.1), slab('key', [-3.9, -4.3, 2.9], [0.22, 1.6, 0.22], 0.1, { rot: [0, 0, 0.3] }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'buckle') return bronze(q, 0.14);
    if (q.tag === 'key') return seaIron(q, 0.16);
    if (q.tag === 'horn') return toneAt(DRIFT, lit(q, 0.12 - 0.05 * q.y));
    if (q.tag === 'belt') return leather(q, abs(abs(q.y + 0.2 + 0.14 * q.x) - 0.84) < 0.2 ? 0.3 : 0.04);
    return q.tag === 'strap' ? leather(q, 0.14) : scales(q);
  },
});

/** The coat of scales to the middle of her thighs, slit where the legs go; and a skirt of felt under it to below the knee. */
const HANG = loft('skirt', 'y', [[-17, 0, 0, 8, 7.6, 7.2], [-8, 0, 0, 6.6, 6, 5.6], [-1, 0, 0, 4.9, 4, 4], [1.6, 0, 0, 3.9, 3.1, 3.1]]);
const fold = (x, z) => 0.4 * sin(atan2(x, z) * 9);
const hem = (x, z) => -15.8 + 0.9 * sin(atan2(x, z) * 9 + 1);
const dag = (x, z) => { const n = (atan2(x, z) / TAU) * 14; return -9.4 + 2.2 * abs(n - floor(n) - 0.5) * 2; };
const skirts = () => ({
  K: 1.75, box: [-9, 9, -18, 1.8, -8.6, 8.8], blend: 0.2, core: FELT[0],
  shapes: [
    { tag: 'felt', hard: true, d: (x, y, z) => max(abs(HANG.d(x, y, z) - fold(x, z) * clamp01(-y / 9) + 0.55) - 0.4, hem(x, z) - y, y - 1) },
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(HANG.d(x, y, z) - 0.4 - fold(x, z) * 0.6 * clamp01(-y / 9)) - 0.5, dag(x, z) - y, y - 1) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'coat') return q.y - dag(q.x, q.z) < 0.7 ? bronze(q, 0.02) : scales(q);
    const e = q.y - hem(q.x, q.z);
    return e < 1.2 ? toneAt(HOAR, lit(q, -0.1)) : e > 2 && e < 3 ? toneAt(FLAX, lit(q, -0.1)) : wool(FELT, q, 0.3 * sin(atan2(q.x, q.z) * 9));
  },
});

/* ------------------------------ her head ------------------------------ */

const DOME = ell('helm', [0, 5.6, -0.4], [3.95, 4.7, 4.5]);
const EYE = [1.36, 4.1];
const head = () => ({
  K: 2.7, box: [-5.4, 5.4, -3.6, 12, -6, 5.6], blend: 0.5, core: PALLID[0],
  shapes: [
    path('neck', [[0, -2.4, -0.1], [0, 1.6, -0.1]], 1.35, 1.4), ...skull({ nose: 0.5, brow: 0.4, wide: 0.86, ears: false }), ell('skin', [0, 0.95, 2.35], [0.95, 0.85, 1]), path('lip', [[-0.7, 1.92, 3.2], [0, 1.88, 3.42], [0.7, 1.92, 3.2]], 0.32, 0.32),
    ...both((s) => path('hair', [[s * 2.6, 5.8, 1.9], [s * 3, 3, 1.7], [s * 2.8, 0, 1.2], [s * 2.6, -2.4, 0.4]], 0.85, 0.6)), ell('hair', [0, 1.6, -2.6], [2.9, 3.4, 2]),
    cut(DOME, (x, y, z) => 5.1 - 0.28 * max(0, z) * (1 - clamp01(abs(x) / 2)) - y),
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.3) - 0.5, abs(y - 5.6 - 0.1 * max(0, z)) - 0.62) },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.35) - 0.5, abs(x) - 0.55 - 0.05 * (y - 5), 5.2 - y) }, path('band', [[0, 6, 4.1], [0, 4.6, 4.55], [0, 3.5, 4.6]], 0.42, 0.3, H),
    // Guards for her cheeks, cut away before.
    ...both((s) => cut(slab('cheek', [s * 3.15, 2.7, 0.9], [0.36, 2.7, 1.6], 0.4, { rot: [0.12, 0, s * 0.1] }), (x, y, z) => z - 2.1 + 0.3 * abs(y - 2.4))), ...both((s) => nub('nub', [s * 3.95, 6, 0.2], 1.05)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hair') return hairC(q);
    if (tag === 'band' || tag === 'nub') return bronze(q, 0.12);
    if (tag === 'helm') return rimed(q, steel(q, vnoise(x * 0.8, y * 0.8, z * 0.8, 703) > 0.7 ? -0.1 : 0.02), 0.14);
    if (tag === 'cheek') return steel(q, 0.04);
    const u = abs(x);
    if (z > 1.4) {
      if (tag === 'lip') return y > 1.94 ? 0x4a6478 : 0x64829a;
      const v = y - EYE[1];
      if (abs(u - EYE[0]) < 0.78 && abs(v) < 0.4) return glow(abs(u - EYE[0]) < 0.4 ? 3 : 2);
      // Blue across her eyes, put on with a thumb; and it has run.
      if (u < 2.9 && v > -0.62 && v < 0.7) return WOAD[abs(v) < 0.5 ? 1 : 2];
      if (v <= -0.62 && abs(u - 1.4) < 0.2 && v > -1.5 - 0.8 * (x > 0)) return WOAD[4];
    }
    return pallid(q, 0.26);
  },
});

/** A feather that lies any way at all: from `a` to `b`, the flat of it along `n`, `lie` out from there, `curl` its tip that way. */
const quill = (tag, a, b, n, wide, lie = 0, curl = 0) => {
  const v = b.map((c, i) => c - a[i]);
  const long = hypot(...v);
  const u = v.map((c) => c / long);
  const w = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
  const wl = hypot(...w);
  const m = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]].map((c) => c / wl);
  const half = (t) => wide * min(1, 0.55 + 2 * t) * sqrt(max(0, 1 - max(0, (t - 0.55) / 0.45) ** 2.4));
  const into = (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]]; return [(p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / long, (p[0] * w[0] + p[1] * w[1] + p[2] * w[2]) / wl, p[0] * m[0] + p[1] * m[1] + p[2] * m[2]]; };
  return { tag, hard: true, half, on: into, d(x, y, z) { const [t, o, h] = into(x, y, z); const k = clamp01(t); return max(t < 0 ? -t * long : t > 1 ? (t - 1) * long : abs(o) - half(t), abs(h - lie - curl * k * k) - 0.36); } };
};
const quillC = (q, ramp) => { const [t, o] = q.shape.on(q.x, q.y, q.z); const e = q.shape.half(clamp01(t)) - abs(o); return abs(o) < 0.2 && t < 0.9 ? ramp[1] : e < 0.4 ? ramp[2] : t > 0.8 ? ramp[2] : ramp[o > 0 ? 5 : 4]; };
/** The wing at her right temple: the long ones, and two rows of short ones over the roots of those. It goes up and back. */
const fan = (n, from, to, long, less, lie, wide) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); const a = from + (to - from) * t; const [ry, rz] = [2.2 * (1 - t), -2.6 * t]; const l = long - less * t; return quill('quill', [lie, ry, rz], [lie + 0.18 * l, ry + l * cos(a), rz - l * sin(a)], [1, -0.16, 0.05], wide, lie * 0.3 + (i % 2) * 0.3, 0.9); });
const wing = () => ({
  K: 2.3, box: [-1.6, 6.4, -3, 17.6, -15, 2.6], blend: 0.1, core: WHITE_PELT[1],
  shapes: [...fan(7, 0.12, 1.42, 14, 4.5, 0.2, 1.3), ...fan(6, 0.1, 1.5, 8.4, 2.6, 0.95, 1.15), ...fan(5, 0.05, 1.6, 4.4, 1, 1.6, 1), ell('root', [0.9, 0.3, -0.3], [1.5, 2, 1.7], H), hoop('root', [1.7, 0.2, -0.2], 1.1, 0.3, 'x', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'root' ? bronze(q, 0.14) : quillC(q, WHITE_PELT)),
});
/** The rest of her plait, from its ring to a tuft at the end of it. */
export const PLAIT = { at: [3.7, 8.4, 4.9], long: 13.5 };
const braid = () => ({
  K: 2.2, box: [-2.2, 2.2, -PLAIT.long - 2, 1.4, -2, 2], blend: 0.2, core: FLAX[0],
  shapes: [plait('hair', [[0, 0.4, 0], [0, -6, 0.2], [0, -PLAIT.long + 3, 0]], 1.25, 0.85, 7), hoop('ring', [0, -0.2, 0], 1.25, 0.4, 'y', { h: 1.2, hard: true }), hoop('ring', [0, -PLAIT.long + 3, 0], 0.95, 0.4, 'y', { h: 1.4, hard: true }), path('hair', [[0, -PLAIT.long + 3, 0], [0, -PLAIT.long + 1, 0], [0.2, -PLAIT.long - 1.4, 0.1]], 0.9, 0.3)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? bronze(q, 0.16) : hairC(q, 0.02)),
});

/* ------------------------------ her arms and legs ------------------------------ */

const arm = (s) => () => ({
  K: 2, box: [-4, 4, -11.4, 3.2, -4, 4], blend: 0.6, core: SCALE[0],
  shapes: [...upperArm('wool', s, 0.84), loft('coat', 'y', [[-7.2, 0, 0, 2.5, 2.5, 2.4], [-3.6, s * 0.1, 0, 2.55, 2.6, 2.5], [1, s * 0.2, 0, 2.6, 2.7, 2.6], [2.6, s * 0.1, 0, 1.6, 1.8, 1.8]]), loft('wool', 'y', [[-10.6, 0, 0, 1.75, 1.8, 1.8], [-7, 0, 0, 1.95, 2, 2]])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'coat' ? (q.y < -6.5 ? bronze(q, 0.02) : scales(q)) : wool(FELT, q, 0.12 + 0.2 * sin(q.y * 2.2 + q.x))),
});
const fore = () => ({
  K: 2.3, box: [-3, 3, -11, 2.4, -3, 3], blend: 0.5, core: FELT[0],
  shapes: [
    ...foreArm('wool', 0.88), path('skin', [[0, -8, 0], [0, -10.4, 0]], 1.05, 1),
    { tag: 'brace', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.55 - 0.075 * (y + 9)) - 0.4, abs(y + 5.6) - 3) }, hoop('ring', [0, -8.9, 0], 1.5, 0.4, 'y', { h: 0.8, hard: true }), hoop('ring', [0, -2.4, 0], 2.1, 0.4, 'y', { h: 0.8, hard: true }),
    ...[-4, -5.6, -7.2].map((y) => slab('plate', [0, y, 1.75 + 0.075 * (y + 9)], [1.1, 0.55, 0.4], 0.2)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? pallid(q) : q.tag === 'ring' ? bronze(q, 0.14) : q.tag === 'plate' ? steel(q, 0.04) : q.tag === 'brace' ? leather(q, 0.06) : wool(FELT, q, 0.14)),
});
const hand = (s) => () => ({ K: 2.4, box: [-2.6, 2.6, -2.8, 2.4, -2.8, 2.8], blend: 0.4, core: PALLID[0], shapes: fist(s, 0.88), paint: (q) => (q.d > 0 ? 0 : pallid(q, q.tag === 'finger' ? 0.02 : -0.06)) });

const thigh = () => ({ K: 1.6, box: [-3.4, 3.4, -16.4, 2.4, -3.6, 3.6], blend: 0.8, core: LEATHER[0], shapes: [...thighOf('breeks', 1, 0.86), loft('breeks', 'y', [[-15.8, 0, 0.1, 1.85, 2, 1.8], [-11, 0, 0.1, 2, 2.2, 2]])], paint: (q) => (q.d > 0 ? 0 : wool(FELT, q, 0.2 * sin(q.y * 1.4 + q.x) - 0.16)) });
/** Boots to the knee, bound, with white fur turned down at the top of them. */
const shin = () => ({
  K: 1.95, box: [-3.4, 3.4, -14.6, 2.2, -3.4, 3.4], blend: 0.6, core: LEATHER[0],
  shapes: [
    ...shinOf('boot', 0.94), path('boot', [[0, -10, 0], [0, -14, 0]], 1.55, 1.6), hoop('fur', [0, -1.4, 0], 2.2, 0.8, 'y', { h: 1.6, hard: true }),
    ...tufts(10, (t) => { const a = t * TAU * 0.9; return [[2.4 * sin(a), -1.4, 2.4 * cos(a)], 2.9, 0.8, 0.3 * sin(a), 0.3 * cos(a)]; }),
    slab('plate', [0, -7, 2.1], [1.1, 4.2, 0.45], 0.35, { rot: [0.05, 0, 0] }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fur' || q.tag === 'lock') return pelt(q, 0, WHITE_PELT);
    if (q.tag === 'plate') return abs(q.x) < 0.3 ? bronze(q, 0.1) : steel(q, 0.02);
    const v = q.y * 0.42 + around(q) * 0.16;
    return abs(v - floor(v) - 0.5) > 0.36 ? LEATHER[4] : leather(q, 0.02);
  },
});
const foot = () => ({ K: 2, box: [-2.5, 2.5, -2.8, 2, -2.8, 5.2], blend: 0.5, core: LEATHER[0], shapes: boot(1, { toe: 4.5, wide: 0.92 }), paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? LEATHER[1] : rimed(q, leather(q), 0.3)) });

/* ------------------------------ what she has in her hands, and on her back ------------------------------ */

/** Her spear: from its foot to its point, and where the lugs of it are. */
export const SPEAR = { butt: -24, lugs: 19.4, point: 31.5 };
const leafy = (y) => { const t = clamp01((y - 21) / (SPEAR.point - 21)); return 0.45 + 1.75 * sin(PI * min(1, t * 1.5 + 0.12) ** 0.8 * 0.5) * (1 - t ** 2.4); };
const spear = () => ({
  K: 2.4, box: [-4, 4, SPEAR.butt - 0.6, SPEAR.point + 0.6, -1.6, 1.6], blend: 0.2, core: DRIFT[1],
  shapes: [
    path('haft', [[0, SPEAR.butt + 1, 0], [0, 0, 0], [0, 18, 0]], 0.68, 0.62, H), path('foot', [[0, SPEAR.butt + 3.4, 0], [0, SPEAR.butt, 0]], 0.85, 0.3, H),
    path('steel', [[0, 16, 0], [0, 21.4, 0]], 0.95, 0.75, H), hoop('ring', [0, 16.2, 0], 0.85, 0.35, 'y', { h: 0.9, hard: true }), hoop('ring', [0, 20.6, 0], 0.75, 0.3, 'y', { h: 0.6, hard: true }),
    ...both((s) => path('steel', [[0, SPEAR.lugs - 0.8, 0], [s * 2, SPEAR.lugs - 0.5, 0], [s * 3.4, SPEAR.lugs + 1.3, 0]], 0.62, 0.24, H)),
    { tag: 'blade', hard: true, d: (x, y, z) => max(abs(x) - leafy(y), 20.8 - y, y - SPEAR.point, abs(z) - 0.2 - 0.42 * clamp01(1 - abs(x) / max(0.3, leafy(y)))) },
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.9, abs(y) - 3.2) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'blade') { if (y > 22 && y < 28.4 && abs(x) < 0.34) return glow(((y * 1.4) % 2) < 1.2 ? 2 : 1); return leafy(y) - abs(x) < 0.5 ? STEEL[5] : steel(q, 0.02); }
    if (tag === 'ring') return bronze(q, 0.16);
    if (tag === 'steel' || tag === 'foot') return steel(q, 0);
    if (tag === 'grip') return abs(((y * 0.8) % 1) - 0.5) < 0.16 ? LEATHER[1] : leather(q, 0.14);
    return wood(q, x, y, 0.06);
  },
});

/** Her shield: round at the top and to a point at the foot, and bent about her: how far up it goes, how far down, how wide and how far before her fist. */
export const KITE = { top: 13.5, foot: -20, half: 8.8, face: 3 };
const halfAt = (y) => KITE.half * (y > 4 ? sqrt(max(0, 1 - ((y - 4) / (KITE.top - 4)) ** 2)) : 1 - clamp01((4 - y) / (4 - KITE.foot)) ** 1.7);
const bent = (x) => KITE.face - 0.028 * x * x;
/** How far off the edge of it, near enough. */
const inset = (x, y) => (y > 4 ? (1 - hypot(x / KITE.half, (y - 4) / (KITE.top - 4))) * KITE.half : min(halfAt(y) - abs(x), (halfAt(y) - abs(x)) * 0.94));
/** The raven, spread: over 0 where it is, and which part of it that is. */
const ravenAt = (x, y0) => {
  const y = y0 - 1.6;
  const u = abs(x);
  if (hypot(x - 1.05, y - 6.5) < 0.42) return 'eye';
  if (hypot((x - 0.5) / 1.75, (y - 6.4) / 1.6) < 1) return 'head';
  if (x > 1.6 && x < 5 && abs(y - 6.2 + 0.16 * (x - 1.6)) < 0.85 * (1 - (x - 1.6) / 3.6)) return 'beak';
  if (hypot(x / (1.9 + 0.1 * (y > 0 ? 0 : -y)), (y - 1.4) / 5) < 1) return 'body';
  if (y < -1.6 && y > -9 + 0.5 * u && u < 0.7 + 0.34 * (-1.6 - y)) return abs(u - 0.34 * (-1.6 - y) * 0.5) < 0.16 ? 'gap' : 'tail';
  if (u > 1.2 && u < 7.7) {
    const t = (u - 1.2) / 6.5;
    const top = 2.6 + 4.4 * sin(min(1, t * 1.15) * PI * 0.55);
    const n = t * 5.4;
    const low = top - (2.4 + 6.2 * sin(PI * (0.22 + 0.66 * t))) - 0.9 * (1 - (2 * abs(n - floor(n) - 0.5)) ** 2);
    if (y < top && y > low) return y < top - 2.6 && abs(n - floor(n) - 0.5) > 0.4 ? 'gap' : y > top - 0.9 ? 'bone' : 'wing';
  }
  return null;
};
const shield = () => ({
  K: 1.85, box: [-9.8, 9.8, KITE.foot - 1.4, KITE.top + 1.2, -1.6, 6.2], blend: 0.2, core: LEATHER[1],
  shapes: [
    { tag: 'board', hard: true, d: (x, y, z) => max(-inset(x, y), abs(z - bent(x)) - 0.6) },
    { tag: 'rim', hard: true, d: (x, y, z) => hypot(inset(x, y) - 0.3, (z - bent(x)) * 0.85) - 0.85 },
    ...[-6, 1, 8].flatMap((y, i) => both((s) => nub('nub', [s * (halfAt([-6, 1, 8][i]) - 1.7), y, bent(halfAt(y) - 1.7) + 0.6], 0.6))),
    slab('grip', [0, 0, 0], [0.7, 4.8, 0.7], 0.3), slab('grip', [0, 4.4, 1.3], [0.7, 0.7, 1.4], 0.2), slab('grip', [0, -4.4, 1.3], [0.7, 0.7, 1.4], 0.2),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rim') return rimed(q, steel(q, -0.06), 0.1);
    if (tag === 'nub') return bronze(q, 0.1);
    if (tag === 'grip') return wood(q, x, y);
    if (z < bent(x)) return wood(q, x, y, -0.14);
    const e = inset(x, y);
    if (e > 1.5 && e < 2.2) return toneAt(WOAD, lit(q, 0.06));
    const what = ravenAt(x, y);
    if (what && e > 2.2) return what === 'eye' ? glow(2) : toneAt(RAVEN, lit(q, { head: -0.1, beak: 0.3, body: -0.16, tail: 0.02, wing: 0.02, bone: 0.2, gap: 0.42 }[what]));
    const worn = vnoise(x * 0.7, y * 0.3, 5, 707) > 0.76;
    return rimed(q, worn ? wood(q, x, y, 0.12) : toneAt(GROUND, lit(q, -0.04 + (vnoise(x * 2, y * 0.25, 1, 709) - 0.5) * 0.24)), 0.05 + 0.5 * clamp01((-y - 8) / 12));
  },
});

/** Her cloak, from under the fur, with fur down the edges of it. */
export const CLOAK = { at: [0, 11.6, -4.4], long: 35 };
const wide = (y) => 6.4 + 4.4 * clamp01(-y / 30);
const lies = (x, y) => -1.2 + 0.018 * x * x - 0.03 * min(20, -y) + 0.75 * sin(x * 1.05) * clamp01(-y / 12);
const cloak = () => ({
  K: 1.4, box: [-12.2, 12.2, -CLOAK.long - 1, 1.6, -5, 4], blend: 0.2, core: WOAD[0],
  shapes: [
    { tag: 'wool', hard: true, d: (x, y, z) => max(abs(z - lies(x, y)) - 0.5, abs(x) - wide(y), -CLOAK.long + 0.6 * sin(x * 1.05) - y, y - 1) },
    { tag: 'fur', hard: true, d: (x, y, z) => max(hypot(max(0, wide(y) - 0.2 - abs(x)) * (y < -CLOAK.long + 1.2 ? 0 : 1), z - lies(x, y)) - 1.05 - 0.25 * sin(y * 1.9 + x * 1.4), abs(x) - wide(y) - 0.9, -CLOAK.long - 0.7 - y, y - 1) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fur' ? pelt(q, 0, WHITE_PELT) : q.z > lies(q.x, q.y) ? WOAD[1] : rimed(q, wool(FELT, q, 0.34 * sin(q.x * 1.05 + 1.2)), 0.1 + 0.4 * clamp01((-q.y - 22) / 14))),
});

/* ------------------------------ and what is not hers, but the hall's ------------------------------ */

/** A spear of light, its point at the floor. */
export const SHAFT = 24;
const shaft = () => ({
  K: 1.5, box: [-3, 3, -0.4, SHAFT + 0.6, -3, 3], blend: 0.1, core: glow(0),
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const w = 0.3 + 2 * sin(min(1, y / 5) * PI * 0.5) * (1 - clamp01((y - 4) / 5)); return max(min(max(abs(x) - w, abs(z) - 0.4), max(abs(z) - w, abs(x) - 0.4)), -y, y - 9); } },
    path('haft', [[0, 7, 0], [0, SHAFT, 0]], 0.62, 0.2, H), ...both((s) => path('blade', [[0, 9.6, 0], [s * 2.6, 8.4, 0]], 0.5, 0.2, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : glow(q.tag === 'haft' ? (q.y > 17 ? 1 : 2) : abs(q.x) + abs(q.z) > 1.3 ? 2 : 3)),
});
/** Her raven, off the shield: it goes before her, on the wing. Its beak is up, its back is +z. */
const wingAt = (x, y, z) => {
  const t = (abs(x) - 1) / 8;
  if (t < 0 || t > 1) return 9;
  const top = 4 + 3 * sin(min(1, t * 1.3) * PI * 0.62);
  const n = t * 6;
  const low = top - 2.2 - 5.2 * sin(PI * (0.24 + 0.62 * t)) - 1.3 * (1 - (2 * abs(n - floor(n) - 0.5)) ** 2);
  return max(y - top, low - y, abs(z - 2.6 * sin(t * 1.7) + 0.5) - 0.42);
};
const ghost = () => ({
  K: 1.6, box: [-9.6, 9.6, -8, 12.4, -2.4, 4], blend: 0.3, core: glow(0),
  shapes: [
    { tag: 'wing', hard: true, d: wingAt }, ell('body', [0, 2, 0], [1.6, 4.8, 1.5]), ell('body', [0, 7.2, 0.2], [1.3, 1.7, 1.3]), path('beak', [[0, 8.4, 0.2], [0, 11.6, -0.3]], 0.75, 0.15, H), ...both((s) => nub('eye', [s * 1, 7.8, 0.6], 0.42)),
    ...[-1, 0, 1].map((k) => path('wing', [[0, -1.6, 0], [k * 1.7, -7 + 0.7 * abs(k), 0.2]], 0.7, 0.62, { hard: true, flat: 1.8 })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'wing') return glow(q.tag === 'body' ? 1 : 3);
    const n = ((abs(q.x) - 1) / 8) * 6;
    return glow(abs(q.x) > 1 && abs(n - floor(n) - 0.5) > 0.42 ? 0 : q.y < -1 || abs(q.x) > 7.2 ? 2 : 1);
  },
});
/** What the cold leaves of her: ice up round her knees, and in it her raven's feathers for all anyone knows. */
const SPIKES = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4; const r = 4 + 6.4 * ((i * 7) % 15) / 15; const h = 15 - r * 0.9 + 3 * ((i * 5) % 4) / 3; return path('ice', [[r * sin(a), -1, r * cos(a)], [(r + 2.4) * sin(a), h, (r + 2.4) * cos(a)]], 2.3 - 0.06 * r, 0.12, H); });
const crust = () => ({ K: 1.3, box: [-15, 15, -0.6, 17, -15, 15], blend: 0.4, core: ICE[0], shapes: [...SPIKES, ell('ice', [0, -0.6, 0], [11.5, 3.2, 11.5])], paint: (q) => (q.d > 0 ? 0 : rimed(q, ice(q), 0.12)) });

export const SIGRUNN_AT = { wing: [3.7, 6, -0.2] };
let form = null;
export function sigrunnForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['wingR', () => carveForm(wing()), { twin: 'wingL' }], ['braid', () => carveForm(braid())],
    ['armR', () => carveForm(arm(1)())], ['armL', () => carveForm(arm(-1)())], ['foreR', () => carveForm(fore()), { twin: 'foreL' }], ['handR', () => carveForm(hand(1)())], ['handL', () => carveForm(hand(-1)())],
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
    ['spear', () => carveForm(spear())], ['shield', () => carveForm(shield())], ['cloak', () => carveForm(cloak())],
    ['shaft', () => carveForm(shaft())], ['ghost', () => carveForm(ghost())], ['crust', () => carveForm(crust())],
  ]));
}
