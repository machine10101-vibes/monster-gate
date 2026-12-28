import { both, carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, metal, palm, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Hask, the Red Headsman of Castle Hollowmere, carved in pieces over the kit's man: a great slab of a man, bare in the arms, in an apron
 * that has been washed every night for thirty years and is no cleaner. He wears the tall red hood, and the Duke had an iron bridle
 * locked on over it so that he should not talk about his work. A noose for a neckcloth; the list on his belt; his axe, which has two
 * faces; and on his back the block, with his first axe still in the top of it. One unit is HASK_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
export const HASK_U = 0.0385;
export const HASK_BONES = { hip: 22, waist: 1.6, neck: [0, 15.2, 2], shoulder: [11, 12.2, -0.2], arm: 9.6, grip: 10, wrist: 9, leg: [4.6, 0, 0], thigh: 10, shin: 9.6, sole: 2.5 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const RED = [0x22040a, 0x3e0810, 0x620e18, 0x861620, 0xa6242a, 0xc23a36];
const HIDE = [0x120a07, 0x24140d, 0x3a2216, 0x553523, 0x744c33, 0x9a6b4a];
/** His apron: washed, and no cleaner. */
const APRON = [0x1c120d, 0x342319, 0x533a2a, 0x73553e, 0x927250, 0xb3906a];
const STAIN = [0x180b09, 0x2a130f, 0x401c16, 0x57281f, 0x6f372a];
const SKIN = [0x3a2a2a, 0x5f4846, 0x8a6b62, 0xb0907f, 0xcfb29e, 0xe9d2bd];
const SCAR = 0xe0b4a4;
const IRON = [0x0e0f14, 0x1e2028, 0x373a46, 0x5a5f6e, 0x8b92a2, 0xd2d8e2];
const BRASS = [0x33240c, 0x624818, 0x98722a, 0xd0a648, 0xf8dc88];
const ROPE = [0x4a3a22, 0x75603c, 0xa38a5c, 0xccb484];
const OAK = [0x1a0f08, 0x331f12, 0x523620, 0x745032, 0x9a7048, 0xc79b6a];
const HOSE = [0x100e14, 0x1e1a22, 0x302a34, 0x463e4a, 0x625866];
const VELLUM = [0x6a5636, 0x9c8458, 0xccb684, 0xeadcb0, 0xfaf2d4];
const DARK = 0x080506;
const EMBER = [0xfff0c8, 0xffa24a, 0xff4a22, 0xc01a14].map((c) => c | GLOW);

const wave = (v, step) => abs((((v / step) % 1) + 1) % 1 - 0.5);
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);
const red = (q, more = 0) => cloth(RED, q, more, { base: 0.46, top: 0.28, front: 0.06, fold: 0.42, mottle: 0.08 });
const iron = (q, more = 0) => (vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 1101) > 0.82 ? toneAt(STAIN, lit(q, 0.1)) : metal(IRON, q, more));
const brass = (q, more = 0) => toneAt(BRASS, lit(q, more, { base: 0.48, top: 0.36, front: 0.12, fold: 0.44, mottle: 0.16, size: 1 }));
/** `wet` 0 to 1: how much of it is what he has had on it. */
const leather = (q, more = 0, wet = 0, ramp = HIDE) => {
  const n = vnoise(q.x * 0.24, q.y * 0.2, q.z * 0.24, 1103);
  if (wet > 0 && n < wet) return toneAt(STAIN, lit(q, 0.02 + (n > wet - 0.05 ? 0.2 : 0)));
  return toneAt(ramp, lit(q, more + (vnoise(q.x * 1.3, q.y * 1.3, q.z * 1.3, 1105) > 0.7 ? 0.12 : 0), { mottle: 0.16, size: 1.3 }));
};
const roped = (q, u) => toneAt(ROPE, lit(q, wave(u, 1.1) < 0.2 ? -0.3 : 0.06));
const hose = (q, more = 0) => cloth(HOSE, q, more + (wave(atan2(q.x, q.z) * 3, 1.5) < 0.14 ? -0.2 : 0));
const oak = (q, u, more = 0) => toneAt(OAK, lit(q, more + (vnoise(u * 1.5, q.y * 0.13, floor(u / 2.2) * 3, 1107) - 0.5) * 0.5, { base: 0.46, top: 0.2, front: 0, fold: 0.4, mottle: 0.1 }));
/** Old skin that has not had the sun on it: and old hurts. */
const skin = (q, more = 0) => {
  const s = vnoise(q.x * 0.24 + 3, q.y * 0.24, q.z * 0.24, 1109);
  if (abs(s - 0.55) < 0.012) return SCAR;
  return toneAt(SKIN, lit(q, more, { base: 0.52, top: 0.2, front: 0.08, fold: 0.5, mottle: 0.12, size: 1.7 }));
};
const K = 1.9;
const FINE = 2.2;

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('skin', 'y', [[-3, 0, 0.2, 7.4, 7, 5], [0, 0, 0.4, 8.2, 8.6, 5.2], [3.6, 0, 0.4, 9, 9, 5.6], [8, 0, 0, 9.9, 7, 6.2], [11.4, 0, -0.2, 9.8, 5.6, 6], [13.6, 0, 0, 6.8, 4.2, 5], [15.2, 0, 0.8, 3.8, 3.1, 3.4]]);
/** The bib of his apron: how wide it is at `y`. */
const bib = (y) => (y > 5 ? 7.4 - (y - 5) * 0.46 : 7.4 + (5 - y) * 0.36);
/** The red mantle of his hood, on his shoulders. */
const MANTLE = loft('red', 'y', [[7.6, 0, 0, 11.8, 7.8, 7.3], [10.4, 0, 0, 11.2, 6.6, 7], [13.4, 0, 0.6, 7.8, 5.2, 5.8], [15.4, 0, 1.4, 4.7, 4.4, 4.4], [17, 0, 1.7, 4.2, 4.2, 4.2]], H);
/** It is cut in points. */
const dags = (x, z) => { const a = atan2(x, z); return 9.2 + 2.6 * wave(a * 2.86, 1) + 0.09 * abs(x) + 0.7 * vnoise(sin(a) * 4, 1, cos(a) * 4, 1111) - (z > 0 ? 0 : 0.6); };
const strapped = (x, y, z) => abs(x - 5.4 - 0.05 * (y - 8));
const chest = () => ({
  K, box: [-13.6, 13.6, -3.4, 17.6, -8.6, 11.8], blend: 1, shell: 0.3, core: SKIN[0],
  shapes: [
    TRUNK, pair(ell('skin', [4.2, 9.6, 4], [4.2, 3, 2.6])), pair(ell('skin', [5.2, 11.2, -3.2], [4.8, 3.8, 3])),
    // His apron, to the breastbone, and a hem sewn round it.
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.9) - 0.42, -z - 0.6, abs(x) - bib(y), y - 11.2) },
    { tag: 'hem', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.1) - 0.52, -z - 0.6, max(abs(x) - bib(y) - 0.2, y - 11.4), -max(abs(x) - bib(y) + 0.8, y - 10.3)) },
    // Somebody has mended it.
    { tag: 'patch', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.3) - 0.4, -z, abs(x - 2.9 + 0.1 * (y - 5)) - 2, abs(y - 4.6 - 0.12 * x) - 2) },
    ...both((s) => [ell('rivet', [s * 3.8, 10.4, 7], [0.8, 0.8, 0.6], H)]),
    // What the block hangs by.
    pair({ tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.4) - 0.5, strapped(x, y, z) - 1.15, 0.4 - y, y < 6 && z > 0 ? 9 : -9) }),
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.3) - 0.5, abs(y - 7.6) - 1.05, z > 0 ? abs(x) - 5.4 : 9) }, pair(slab('buckle', [5.4, 7.6, 8], [1.4, 1.4, 0.6], 0.3)),
    { tag: 'red', hard: true, d: (x, y, z) => max(abs(worked(MANTLE, (a, b, c) => 0.34 * sin(atan2(a, c) * 11 + 0.6) * clamp01((13 - b) / 4)).d(x, y, z) - 1.5) - 0.46, dags(x, z) - y, y - 15.6) },
    // His belt, which has to go round all of him.
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.5) - 0.7, abs(y + 0.9 - 0.02 * z * z * (z > 0 ? 1 : 0)) - 1.5) },
    // And round his neck, for a neckcloth, the rope that they tried on him first.
    hoop('noose', [0, 15.7, 1.4], 6, 0.95, 'y', H), hoop('noose', [0, 14.3, 1.2], 6.9, 0.9, 'y', H), ell('noose', [1.2, 13.4, 8.2], [1.6, 1.9, 1.3], H),
    slab('plate', [0, -0.5, 10.6], [2.5, 2.1, 0.6], 0.5), path('axe', [[0, -2, 11.3], [0, 1.2, 11.3]], 0.3, 0.3, H), pair(ell('axe', [0.85, 0.5, 11.3], [0.6, 0.85, 0.34], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'apron': return leather(q, 0.04 + 0.06 * sin(x * 0.8 + y * 0.3), 0.2 + 0.02 * (6 - abs(y - 3)), APRON);
      case 'hem': return wave(x + y * 0.9, 1.3) < 0.13 ? ROPE[2] : leather(q, 0.12);
      case 'patch': return max(abs(x - 2.9 + 0.1 * (y - 5)) - 1.5, abs(y - 4.6 - 0.12 * x) - 1.5) > 0 && wave(x + y, 1.1) < 0.2 ? ROPE[3] : leather(q, 0.1);
      case 'noose': return roped(q, atan2(x, z) * 6 + y * 0.8);
      case 'rivet': return brass(q, 0.1);
      case 'strap': return abs(strapped(abs(x), y, z) - 0.8) < 0.14 && z < 0 && wave(y + z, 1.2) < 0.25 ? ROPE[2] : leather(q, 0.08);
      case 'buckle': return hypot(abs(x) - 5.4, y - 7.6) < 0.7 ? HIDE[0] : iron(q, 0.14);
      case 'red': return inward(q) ? RED[0] : y - dags(x, z) < 0.55 ? RED[5] : y - dags(x, z) < 0.95 ? RED[1] : red(q, 0.02);
      case 'belt': return abs(wave(atan2(x, z) * 6, 1.7) * 1.7) < 0.24 && abs(y + 0.9) < 0.42 ? IRON[4] : leather(q, 0.12);
      case 'plate': return hypot(x / 2.5, (y + 0.5) / 2.1) > 0.86 ? BRASS[2] : iron(q);
      case 'axe': return brass(q, 0.3);
      default:
    }
    // Over his back, where the block has been rubbing at it.
    return skin(q, z < -3 && abs(x) < 6 ? -0.1 : 0);
  },
});

const hips = () => ({
  K, box: [-10.6, 10.6, -7.6, 1.6, -7.6, 8], blend: 0.8, core: HOSE[0],
  shapes: [
    loft('hose', 'y', [[-5, 0, 0, 6.8, 5, 4.8], [-1, 0, 0.2, 7.4, 6.4, 5.2], [1.4, 0, 0.2, 7.4, 7, 5]]),
    // Keys: to what, he is not saying.
    hoop('iron', [-9, -2.6, 2.4], 1.5, 0.3, 'x', H), ...[[-1.2, -0.3, 3.6], [0, 0, 4], [1.2, 0.3, 3.4]].flatMap(([dz, dx, l]) => [path('key', [[-9 + dx, -3.9, 2.4 + dz * 0.5], [-9.1 + dx, -3.9 - l * 0.75, 2.4 + dz]], 0.3, 0.3, H), slab('key', [-9.1 + dx, -4.1 - l * 0.72, 2.9 + dz], [0.26, 0.5, 0.7], 0.1)]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'iron' ? iron(q, 0.1) : q.tag === 'key' ? brass(q) : hose(q, -0.1)),
});

/** What hangs below his belt: the apron before him to the shin, and hides at his sides and behind. */
const HEM = -17;
const SKIRT = loft('apron', 'y', [[HEM - 1.4, 0, 0.6, 10.4, 9.4, 8.4], [-10, 0, 0.5, 9.8, 9.2, 7.4], [-4, 0, 0.4, 8.9, 9, 6.4], [0.6, 0, 0.3, 8.1, 8.6, 5.6]]);
const HUNG = worked(SKIRT, (x, y, z) => (0.4 * sin(atan2(x, z) * 9 + 0.5) + 0.3 * sin(atan2(x, z) * 4)) * clamp01(-y / 9));
const FRONT = 1.02;
const round = (x, z) => abs(atan2(x, z));
const sideHem = (x, z) => { const a = atan2(x, z); return -9.6 - 1.6 * vnoise(sin(a) * 4, 2, cos(a) * 4, 1113) + 1.8 * (wave(a * 2.2, 1) < 0.1 ? 1 : 0); };
const frontHem = (x) => HEM + 0.8 * vnoise(x * 0.5, 3, 0, 1115) + (vnoise(x * 1.1, 4, 0, 1117) > 0.72 ? 1.6 : 0) + 0.02 * x * x;
const skirts = () => ({
  K: 1.7, box: [-12.8, 12.8, HEM - 0.6, 1.6, -10.4, 12.4], blend: 0.2, core: HIDE[0],
  shapes: [
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) - 0.7) - 0.5, y - 0.6, frontHem(x) - y, (round(x, z) - FRONT) * 7) },
    // It is sewn double at the edges, or it would have gone long ago.
    { tag: 'hem', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) - 0.8) - 0.64, y - 0.4, frontHem(x) - y, (abs(round(x, z) - FRONT + 0.06) - 0.07) * 8) },
    { tag: 'pocket', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) - 1.4) - 0.5, abs(x - 0.4) - 3.4, abs(y + 5.4) - 2.3, -z) }, ...[[-1.2, 1.1], [0.6, 1.6], [2.2, 0.9]].map(([x, h]) => path('iron', [[x, -5, 10.6], [x + 0.2, -3.1 + h, 10.7]], 0.36, 0.42, H)),
    { tag: 'hide', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) + 0.5) - 0.5, y - 0.6, sideHem(x, z) - y, (FRONT - 0.16 - round(x, z)) * 7, y < -3 ? 0.4 - abs(abs(atan2(x, z)) - PI) * 7 : -9) },
    // The list. It is rolled up; there is a good deal of it.
    path('vellum', [[9, -2.3, -0.8], [9.9, -2.6, 4.8]], 1.35, 1.35, H), ...[[8.8, -2.2, -1.9], [10.1, -2.7, 5.9]].map((c) => ell('knob', c, [0.7, 0.7, 0.7], H)), { tag: 'tie', hard: true, d: (x, y, z) => max(hypot(x - 9.4, y + 2.45) - 1.75, abs(z - 2) - 0.6) }, ell('seal', [11.1, -2.9, 2], [0.5, 1, 1], H), path('tie', [[9.5, -1, 2], [8.3, 0.6, 1.8]], 0.35, 0.35, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'vellum') return wave(z + x * 0.2, 2.4) < 0.05 ? VELLUM[1] : toneAt(VELLUM, lit(q, 0.1, { mottle: 0.16 }));
    if (tag === 'knob') return oak(q, x);
    if (tag === 'tie') return RED[3];
    if (tag === 'seal') return RED[5];
    if (tag === 'iron') return iron(q, 0.2);
    if (tag === 'pocket') return (y > -3.6 || abs(abs(x - 0.4) - 2.9) < 0.3) && wave(x + y, 1.1) < 0.2 ? ROPE[2] : leather(q, 0.12, 0.3, APRON);
    if (inward(q)) return HIDE[1];
    if (tag === 'hide') return y - sideHem(x, z) < 0.6 ? HIDE[4] : wave(atan2(x, z) * 2.2, 1) < 0.06 ? HIDE[0] : leather(q, 0.02, 0.18);
    if (tag === 'hem') return wave(y, 1.3) < 0.13 ? ROPE[2] : leather(q, 0.12, 0.2);
    // It is worst down the middle of him, and at the bottom, where it ran.
    const ran = vnoise(x * 0.9, 1, 0, 1119) * 12 - 17;
    if (y < ran + 6 && vnoise(x * 1.2, y * 0.12, 0, 1121) < 0.34) return toneAt(STAIN, lit(q, 0.1));
    return leather(q, 0.04 * sin(x), 0.24 - 0.02 * abs(x) + 0.006 * -y, APRON);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** From the joint of his head: an eye, the hinge of the bridle's muzzle, and where the tall end of his hood begins. */
export const EYE = [1.75, 5.7, 4.9];
export const MUZZLE = [0, 3.6, 0.6];
export const PEAK_AT = [0, 11, -0.6];
const HOOD = loft('red', 'y', [[-3.6, 0, 0, 4.6, 4.4, 4.4], [-1, 0, 0.2, 4.1, 4.2, 4.2], [2, 0, 0.3, 4.2, 4.5, 4.5], [5.4, 0, 0.2, 4.6, 4.9, 4.9], [8.6, 0, -0.2, 4.2, 4.4, 4.6], [11, 0, -0.6, 2.9, 3, 3.2], [12, 0, -0.8, 2.3, 2.3, 2.5]]);
const DRAWN = worked(HOOD, (x, y, z) => 0.2 * sin(atan2(x, z) * 7 + y * 0.5) * clamp01((3 - y) / 5) - 0.12 * max(0, 1 - abs(y - 5) / 3) * (z > 3 ? 1 : 0));
const HOLES = [-1, 1].map((s) => ell('', [s * EYE[0], EYE[1], 5.2], [1.3, 1.02, 1.8], { rot: [0, 0, s * 0.18] }));
const banded = (at, w, out = 0.5, th = 0.42) => (x, y, z) => max(abs(HOOD.d(x, y, z) - out) - th, abs(at(x, y, z)) - w);
const head = () => ({
  K: FINE, box: [-6.4, 6.4, -4, 13.4, -6.6, 7.4], blend: 0.4, core: RED[0],
  shapes: [
    less(DRAWN, ...HOLES),
    // The rags of the holes he looks out by; and himself.
    ...[-1, 1].map((s) => ({ ...hoop('frayed', [s * EYE[0], EYE[1], 4.8], 1.24, 0.24, 'z', { sq: 0.8 }), hard: true })),
    ...[-1, 1].map((s) => ell('ember', [s * EYE[0], EYE[1] - 0.05, 3.9], [0.95, 0.74, 0.6], H)),
    // The bridle: round his brow, over the crown of him, down between his eyes; and locked behind.
    { tag: 'iron', hard: true, d: banded((x, y) => y - 8 - 0.03 * x * x, 0.72) }, { tag: 'iron', hard: true, d: (x, y, z) => max(banded((a) => a, 0.72)(x, y, z), z < 0 ? -9 : 4.6 - y, 1 - y) }, { tag: 'iron', hard: true, d: (x, y, z) => max(banded((a, b, c) => c - 0.5, 0.72)(x, y, z), 2.6 - y, 8.4 - y > 0 ? -9 : 9) },
    { tag: 'iron', hard: true, d: (x, y, z) => max(banded((a, b) => b - 0.4, 0.66)(x, y, z), z - 1.6) },
    ...both((s) => [ell('stud', [s * 4.9, 8.2, 0.6], [0.6, 0.8, 0.8], H), ell('stud', [s * 4.8, 3.6, 0.6], [0.8, 1.05, 1.05], H), ell('stud', [s * 2.6, 8.4, 4.4], [0.5, 0.5, 0.5], H)]), ell('stud', [0, 8.1, 5.4], [0.8, 0.95, 0.6], H),
    slab('lock', [0, 1, -5.4], [1.5, 1.5, 0.7], 0.3), hoop('lock', [0, 2.8, -5.4], 0.95, 0.3, 'z', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ember') return EMBER[hypot(abs(x) - EYE[0], y - EYE[1]) < 0.36 ? 0 : hypot(abs(x) - EYE[0], y - EYE[1]) < 0.62 ? 1 : 2];
    if (tag === 'iron') return iron(q, 0.06);
    if (tag === 'stud') return brass(q, 0.06);
    if (tag === 'lock') return z < -5.8 && abs(x) < 0.3 && abs(y - 0.9) < 0.7 ? DARK : iron(q, 0.2);
    if (tag === 'frayed') return RED[1];
    if (z > 2.6) {
      const e = hypot((abs(x) - EYE[0]) / 1.35, (y - EYE[1]) / 1.06);
      if (e < 1) return DARK;
      if (e < 1.5 && y > EYE[1]) return RED[0];
    }
    // The seam up the middle of it, and the damp of thirty years.
    if (abs(x) < 0.3 && z < 0) return RED[0];
    return red(q, vnoise(x * 0.5, y * 0.5, z * 0.5, 1123) > 0.62 ? -0.16 : 0.03);
  },
});
/** What there is between him and his head: a lid of embers, and a light that comes up round the edge of it. */
const seam = () => ({
  K: 2, box: [-6.6, 6.6, -2.4, 4.6, -6.6, 6.6], blend: 0.2, core: EMBER[3] & 0xffffff,
  shapes: [
    { tag: 'lid', hard: true, d: (x, y, z) => max(hypot(x, z) - 4.2, abs(y + 0.9) - 0.6) },
    ...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * PI * 2; const h = 1.6 + 1.7 * vnoise(i * 3.1, 1, 0, 1135); return path('tongue', [[sin(a) * 4.7, -1.6, cos(a) * 4.7], [sin(a + 0.1) * 5.2, 0.4, cos(a + 0.1) * 5.2], [sin(a + 0.24) * 5.1, h, cos(a + 0.24) * 5.1]], 0.95, 0.14, H); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tongue') return EMBER[q.y < 0.2 ? 1 : q.y < 1.4 ? 2 : 3];
    const r = hypot(q.x, q.z) + 1.4 * vnoise(q.x * 0.7, q.z * 0.7, 0, 1137);
    return r > 4.2 ? 0x1a0a0a : r > 3.2 ? EMBER[3] : r > 1.9 ? EMBER[2] : EMBER[1];
  },
});
/** The muzzle of the bridle, with the cloth sucked in behind the bars of it. */
const jaw = () => ({
  K: FINE, box: [-5.8, 5.8, -5, 1.6, -1.2, 6.8], blend: 0.3, core: DARK,
  shapes: [
    { tag: 'plate', hard: true, d: (x, y, z) => max(abs(hypot(x / 1.02, z * 0.96) - 4.95 + 0.1 * max(0, -y - 2)) - 0.42, y - 0.8 + 0.12 * abs(x), -4 + 0.16 * abs(x) - y, 0.6 - z) },
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(x / 1.02, z * 0.96) - 5.05 + 0.1 * max(0, -y - 2)) - 0.62, min(abs(y - 0.6 + 0.12 * abs(x)) - 0.4, abs(y + 3.8 - 0.16 * abs(x)) - 0.4), 0.4 - z) },
    ...both((s) => [path('rim', [[s * 4.9, 0, 0], [s * 5, -0.6, 1.4]], 0.8, 0.7, H)]),
    path('chin', [[-2.4, -4, 3.8], [0, -4.4, 4.6], [2.4, -4, 3.8]], 0.6, 0.6, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag !== 'plate') return iron(q, 0.16);
    // Slots for his breath; and something behind them that is still alight.
    const a = atan2(x, z) * 5;
    if (z > 1.4 && y < -0.5 && y > -3.1 && wave(a + 0.75, 1.5) < 0.16) return wave(a + 0.75, 1.5) < 0.09 ? EMBER[y > -1.8 ? 2 : 3] : DARK;
    return iron(q, 0.02 + 0.06 * sin(a * 2));
  },
});
/** The tall end of his hood, in two lengths: the first stands, and the second does not. */
export const PEAK = 8;
const peak = () => ({
  K: 2, box: [-3.6, 3.6, -1.4, PEAK + 1.6, -3.8, 3.4], blend: 0.3, core: RED[0],
  shapes: [worked(loft('red', 'y', [[-1, 0, 0, 2.6, 2.6, 2.8], [3, 0, -0.2, 2, 2, 2.1], [PEAK, 0, -0.2, 1.35, 1.35, 1.35], [PEAK + 1, 0, -0.2, 1, 1, 1]]), (x, y, z) => 0.2 * sin(y * 1.5 + atan2(x, z) * 2))],
  paint: (q) => (q.d > 0 ? 0 : abs(q.x) < 0.3 && q.z < 0 ? RED[0] : red(q, 0.04)),
});
const tail = () => ({
  K: 2, box: [-2.4, 2.4, -1.4, 9.6, -2.4, 2.4], blend: 0.3, core: RED[0],
  shapes: [worked(loft('red', 'y', [[-1, 0, 0, 1.25, 1.25, 1.25], [4, 0, 0, 0.9, 0.9, 0.9], [7, 0, 0, 0.6, 0.6, 0.6]]), (x, y, z) => 0.14 * sin(y * 1.7 + atan2(x, z) * 2)), ell('weight', [0, 7.9, 0], [1.2, 1.4, 1.2], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'weight' ? iron(q, 0.1) : red(q, 0.06)),
});
/** What is left hanging of the rope. */
export const END = 5.6;
const noose = (last) => () => ({
  K: 2, box: [-1.6, 1.6, -END - 1.6, 1, -1.6, 1.6], blend: 0.05, core: ROPE[0],
  shapes: [path('noose', [[0, 0.4, 0], [0, -END, 0]], 0.62, 0.62, H), ...(last ? [ell('noose', [0, -END + 0.4, 0], [1.05, 0.95, 1.05], H), ...[-0.5, 0.5].map((x) => path('noose', [[x * 0.4, -END, 0], [x, -END - 1.4, 0.3 * x]], 0.34, 0.2, H))] : [-0.6, -1.9, -3.2].map((y) => hoop('noose', [0, y, 0], 0.72, 0.62, 'y', H)))],
  paint: (q) => (q.d > 0 ? 0 : roped(q, q.y * 1.3 + atan2(q.x, q.z) * 0.6)),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const TALLY = (y, x) => (y < -3.4 && y > -7.6 ? (wave(x, 0.95) < 0.2 ? 1 : abs((y + 5.5) - (x - 0.2) * 0.8) < 0.3 ? 1 : 0) : 0);
const PLATE = loft('plate', 'y', [[-8.6, 0.7, 0, 4, 4.2, 4], [-3, 0.7, 0, 4.3, 4.6, 4.6], [0.6, 0.4, 0, 4.1, 4.5, 4.5], [3.4, -0.6, 0, 2.3, 3, 3]], H);
const arm = (s) => () => ({
  K, box: [-6.6, 6.6, -10.4, 5.2, -6.2, 6.2], blend: 0.9, shell: 0.3, core: SKIN[0],
  shapes: [
    loft('skin', 'y', [[-10, 0, 0, 2.6, 2.7, 2.7], [-6.4, 0, 0.2, 3.5, 3.9, 3.4], [-2.8, s * 0.3, 0, 3.5, 3.6, 3.6], [0.6, s * 0.2, 0, 3.2, 3.5, 3.5], [2.6, 0, 0, 1.8, 2.3, 2.3]]), ell('skin', [s * 0.8, -1, 0], [4, 4.3, 4.1]),
    // His right shoulder is in iron, in three plates. The left he keeps the tally on.
    ...(s > 0 ? [[-8, -4.8, 0], [-5.2, -1.8, 0.5], [-2.2, 4, 1]].map(([a, b, out], i) => ({ tag: `plate${i}`, hard: true, d: (x, y, z) => max(abs(PLATE.d(x, y, z) - out) - 0.44, a - 0.05 * z * z * 0.3 - y, y - b, -x - 2.6) })) : [{ tag: 'strap', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3.2) - 0.46, abs(y + 8.6) - 0.8) }]),
    ...(s > 0 ? [[3.4, -6.4, 2.9], [3.9, -3.4, 3], [4.1, 0, 3.2]].map(([x, y, z]) => ell('stud', [x, y, z], [0.6, 0.6, 0.6], H)) : []),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'stud') return brass(q, 0.1);
    if (tag === 'strap') return leather(q, 0.1);
    if (tag.startsWith('plate')) { const i = +tag[5]; const low = [-8, -5.2, -2.2][i]; return inward(q) ? IRON[0] : y - low < 0.7 + 0.02 * z * z ? BRASS[2] : iron(q, 0.02); }
    if (s < 0 && x < -1.6 && TALLY(y, z)) return SCAR;
    return skin(q);
  },
});
const fore = (s) => () => ({
  K, box: [-4.6, 4.6, -11, 2.6, -4.6, 4.6], blend: 0.7, core: SKIN[0],
  shapes: [
    loft('skin', 'y', [[-9.4, 0, 0, 1.8, 2, 1.9], [-6, 0, 0, 2.6, 2.8, 2.6], [-2.6, 0, 0.1, 3.2, 3.3, 3.1], [0, 0, 0, 2.8, 2.8, 2.9], [1.6, 0, 0, 2.1, 2.1, 2.2]]),
    // Laced, from the wrist to a hand short of the elbow.
    { tag: 'bracer', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.5 - (y + 9) * 0.14) - 0.5, abs(y + 6) - 3.2) }, ...[-8.9, -3.2].map((y) => hoop('band', [0, y, 0], 2.6 + (y + 9) * 0.14, 0.5, 'y', H)),
    ...[-7.7, -6.2, -4.7].map((y) => ell('stud', [s * (3 + (y + 9) * 0.14), y, 0], [0.5, 0.5, 0.5], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'stud') return brass(q);
    if (q.tag === 'band') return iron(q, 0.06);
    if (q.tag === 'bracer') return q.z > 1 && abs(abs(q.x) - abs(((q.y + 20) % 1.6) - 0.8) * 1.2) < 0.26 ? ROPE[2] : leather(q, 0.1, 0.3);
    return skin(q);
  },
});
const handC = (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? skin(q, 0.06) : q.y > -1.6 && q.y < 0.7 ? leather(q, 0.14) : skin(q));
const SIZE = 1.28;
const handR = () => ({ K: FINE, box: [-3.6, 3.6, -3.4, 3, -3.6, 3.6], blend: 0.5, core: SKIN[0], shapes: fist(1, SIZE), paint: handC });
const handL = () => ({ K: FINE, box: [-3.6, 3.6, -6.2, 2.8, -3.6, 3.8], blend: 0.5, core: SKIN[0], shapes: palm(-1, SIZE), paint: handC });
const fistL = () => ({ K: FINE, box: [-3.6, 3.6, -3.4, 3, -3.6, 3.6], blend: 0.5, core: SKIN[0], shapes: fist(-1, SIZE), paint: handC });

const thigh = () => () => ({ K: 1.7, box: [-4.4, 4.4, -11.6, 2.8, -4.4, 4.4], blend: 0.8, core: HOSE[0], shapes: [loft('hose', 'y', [[-10.8, 0, 0, 2.5, 2.7, 2.5], [-6, 0, 0, 3, 3.2, 3], [-1, 0, 0, 3.4, 3.6, 3.6], [1.6, 0, 0, 2.8, 3, 3]])], paint: (q) => (q.d > 0 ? 0 : hose(q)) });
const shin = () => () => ({
  K, box: [-4, 4, -10.4, 3.2, -4.2, 4.4], blend: 0.7, core: HIDE[0],
  shapes: [
    loft('boot', 'y', [[-9.6, 0, 0, 2, 2.2, 2.2], [-6, 0, -0.1, 2.3, 2.3, 2.7], [-2, 0, -0.1, 2.8, 2.7, 3.1], [0.4, 0, 0, 2.7, 2.7, 2.8], [1.8, 0, 0.1, 2, 2.3, 2.1]]),
    // Iron on the shins and the knees of him.
    { tag: 'greave', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3 - 0.06 * (y + 5)) - 0.44, 0.9 - z, y + 0.9, -9 - y) }, ell('knee', [0, 0.3, 2.2], [2.3, 2, 1.5], H), hoop('strap', [0, -3, -0.1], 2.9, 0.36, 'y', H), hoop('strap', [0, -7, -0.1], 2.6, 0.36, 'y', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'greave') return abs(x) < 0.3 ? IRON[5] : y < -8.3 || y > -1.5 ? BRASS[2] : iron(q, -0.02);
    if (tag === 'knee') return hypot(x, y - 0.3) < 0.8 ? BRASS[3] : iron(q, 0.06);
    return tag === 'strap' ? HIDE[1] : leather(q, -0.04, y < -5 ? 0.4 : 0.2);
  },
});
const SOLE = HASK_BONES.sole;
const foot = (s) => () => ({
  K, box: [-3.6, 3.6, -SOLE, 2.2, -4, 7.4], blend: 0.6, core: HIDE[0],
  shapes: [
    path('boot', [[0, 1.2, 0], [0, -0.6, 0]], 2.2, 2.2), loft('boot', 'z', [[-3, 0, -0.9, 1.7, 1.4, 1.5], [-0.6, 0, -0.4, 2.3, 1.8, 1.9], [2.2, s * 0.1, -0.7, 2.4, 1.6, 1.7], [4.8, s * 0.2, -0.9, 2.6, 1.3, 1.5], [6.6, s * 0.2, -1.3, 1.6, 0.8, 1.1]]),
    { tag: 'sole', hard: true, d: (x, y, z) => max(abs(y + SOLE - 0.4) - 0.41, hypot((x - s * 0.12) / 2.8, (z - 1.8) / 5) * 2.8 - 2.8) }, { tag: 'cap', hard: true, d: (x, y, z) => max(abs(hypot((x - s * 0.2) / 2.7, (y + 1.2) / 1.75, (z - 4.2) / 2.9) * 2 - 2) - 0.3, 4.1 - z, -SOLE + 0.7 - y) },
  ].map((o) => cut(o, (x, y) => -SOLE - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? HIDE[1] : q.tag === 'cap' ? iron(q) : leather(q, 0, 0.4)),
});

/* ------------------------------------------------------------ his axe ------------------------------------------------------------ */

/** Along it from the middle of his fist: its butt, the middle of its head, how far out its edges are, its point. */
export const AXE = { butt: -17, head: 24, wide: 13.6, tip: 36.5, high: 10.6 };
/** Each face of it, as far as its edge: `z` out from the haft, `y` up and down from the middle of the head. */
const bit = (y, z) => { const v = abs(y - AXE.head); return max(hypot(v, z + 6) - AXE.wide - 6, 7.8 - hypot(v - 14.2, z - 4.4), z < 1.2 ? 1.2 - z : -9); };
const axe = () => ({
  K: 2, box: [-2.6, 2.6, AXE.butt - 2, AXE.tip + 0.8, -AXE.wide - 0.8, AXE.wide + 0.8], blend: 0.1, core: IRON[0],
  shapes: [
    path('haft', [[0, AXE.butt, 0], [0, 6, 0]], 1.02, 1.06, H), path('haft', [[0, 6, 0], [0, AXE.head + 6, 0]], 1.06, 1, H),
    ell('iron', [0, AXE.butt - 0.2, 0], [1.5, 1.7, 1.5], H), hoop('iron', [0, AXE.butt + 1.8, 0], 1.1, 0.4, 'y', H),
    ...[[-12.4, 3.4], [-1.4, 3]].map(([y, h]) => ({ tag: 'grip', hard: true, d: (a, b, c) => max(hypot(a, c) - 1.36, abs(b - y) - h) })),
    // The head: two faces on one eye, the straps that hold it, and the spike.
    ...[-1, 1].map((s) => ({ tag: 'bit', hard: true, d: (x, y, z) => { const w = -bit(y, s * z); return max(abs(x) - 0.24 - 0.62 * clamp01(w / 4.4), -w); } })),
    slab('eye', [0, AXE.head, 0], [1.9, 4.6, 2.1], 0.5), ...[-4.4, 4.4].map((d) => slab('band', [0, AXE.head + d, 0], [2.15, 0.7, 2.35], 0.4)), ...[-1, 1].map((s) => slab('iron', [s * 1.15, 14.4, 0], [0.42, 6.4, 0.8], 0.2)), ...[10, 13, 16].flatMap((y) => [-1, 1].map((s) => ell('band', [s * 1.6, y, 0], [0.42, 0.55, 0.55], H))),
    path('spike', [[0, AXE.head + 4, 0], [0, AXE.head + 7.6, 0], [0, AXE.tip, 0]], 1.3, 0.14, H), ...[-1, 1].map((s) => ell('boss', [s * 1.9, AXE.head, 0], [0.7, 1.7, 1.7], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'haft') return oak(q, atan2(x, z) * 2, -0.04);
    if (tag === 'grip') return wave(y + atan2(x, z) * 0.36, 1.5) < 0.1 ? HIDE[0] : leather(q, 0.12);
    if (tag === 'band') return brass(q, 0.02);
    if (tag === 'boss') return hypot(y - AXE.head, z) < 0.8 ? RED[4] : brass(q, 0.1);
    if (tag !== 'bit') return iron(q, 0.1);
    // Ground every night; and a row of small suns, which was the Duke's idea.
    const w = -bit(y, abs(z));
    if (w < 1.2) return w < 0.5 ? 0xb4bac8 : IRON[4];
    if (w < 1.65) return IRON[1];
    const v = y - AXE.head;
    if (abs(hypot(v, abs(z) + 6) - AXE.wide - 1.9) < 0.36 && abs(v) < 6.4) return RUNNEL(v) ? BRASS[3] : IRON[1];
    if (abs(z) < 7.4 && w > 2.6 && vnoise(y * 0.34, z * 0.34, x > 0 ? 1 : 2, 1125) > 0.7) return toneAt(STAIN, lit(q, 0.02));
    return iron(q, -0.02 + (wave(hypot(v, abs(z) + 6), 1.7) < 0.08 ? -0.14 : 0));
  },
});
const RUNNEL = (v) => wave(v, 2.6) < 0.2;
/** The edges of it, when he has lost count. */
const edges = () => ({
  K: 2.2, box: [-1, 1, AXE.head - AXE.high - 1, AXE.head + AXE.high + 1, -AXE.wide - 1.4, AXE.wide + 1.4], blend: 0.05, core: EMBER[2] & 0xffffff,
  shapes: [-1, 1].map((s) => ({ tag: 'ember', hard: true, d: (x, y, z) => { const w = -bit(y, s * z); return max(abs(x) - 0.46, abs(w + 0.12) - 0.5, s * z < 6 ? 9 : -9); } })),
  paint(q) { if (q.d > 0) return 0; const w = -bit(q.y, abs(q.z)); return EMBER[w < 0 ? 1 : w < 0.3 ? 2 : 3]; },
});

/* ------------------------------------------------------------ the block ------------------------------------------------------------ */

/** On his back: where the middle of it is; how high and how wide it is; and along the haft of the axe that is in it, where he takes hold. */
export const BLOCK_AT = [0, 5.4, -14.4];
export const BLOCK = { half: 7, wide: 7, dip: 3.4, haft: [[-1.6, 5.4, 0.2], [-9.4, 17.6, 1.4]] };
/** It is broad at the head and the foot, and drawn in between them: how wide it is at `y`, and how deep. */
const drawnIn = (y) => 2 * max(0, 1 - (y / 5.6) ** 2);
const boxed = (x, y, z) => ((abs(x) / (8 - drawnIn(y))) ** 4 + (abs(z) / (6.4 - drawnIn(y))) ** 4) ** 0.25;
/** A hollow for the chin on the one side, and for the shoulders on the other. */
const dished = (x, z) => BLOCK.half - 3.6 * clamp01(1 - (z - 6.8) ** 2 / 15 - x * x / 34) - 2.4 * clamp01(1 - (z + 7) ** 2 / 10 - x * x / 44);
const block = () => ({
  K: 1.8, box: [-12, 9.4, -BLOCK.half - 0.4, 20, -8.2, 8.2], blend: 0.05, core: OAK[0],
  shapes: [
    { tag: 'oak', hard: true, d: (x, y, z) => max((boxed(x, y, z) - 1) * 6.4 + 0.5 * max(0, vnoise(x * 0.5, y * 0.12, z * 0.5, 1139) - 0.6), y - dished(x, z), -BLOCK.half - y) },
    { tag: 'hoop', hard: true, d: (x, y, z) => max(abs((boxed(x, y, z) - 1) * 6 - 0.3) - 0.5, abs(y + 5) - 1) }, ...[-5, 0, 5].flatMap((x) => [-6.8, 6.8].map((z) => ell('stud', [x, -5, z * (abs(x) > 4 ? 0.95 : 1)], [0.6, 0.6, 0.6], H))),
    // The straps' rings; and his first axe, that nobody could get out.
    ...both((s) => [hoop('ring', [s * 5, 1, 5.4], 1.2, 0.34, 'x', H)]),
    path('haft', BLOCK.haft, 0.78, 0.9, H), ell('band', BLOCK.haft[1], [1.1, 1.2, 1.1], H), path('haft', [[-7.6, 14.8, 1.1], [-8.9, 16.8, 1.3]], 1.06, 1.06, H),
    { tag: 'old', hard: true, d: (x, y, z) => { const u = x * 0.54 - (y - 6) * -0.84; const v = x * 0.84 + (y - 6) * 0.54; return max(abs(z - 0.2) - 0.7 + 0.08 * max(0, 3 - u), hypot(u - 4, v + 2.4) - 5.6, abs(v + 1) - 3.6 - 0.1 * max(0, -u), u - 5); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hoop' || tag === 'ring' || tag === 'old') return iron(q, tag === 'old' ? 0.12 : 0);
    if (tag === 'stud') return iron(q, 0.3);
    if (tag === 'band') return brass(q);
    if (tag === 'haft') return oak(q, x * 2, 0.1);
    if (y > dished(x, z) - 0.8 && q.ny > 0.2) {
      // The end of the grain; the cuts across it; and what they let in.
      if (abs(z - 0.6 + 0.16 * x) < 0.3 || abs(z + 1.6 - 0.1 * x) < 0.26 || abs(z - 2.6) < 0.22) return DARK;
      if (vnoise(x * 0.4, 1, z * 0.4, 1127) < 0.4 && z > -4) return toneAt(STAIN, lit(q, 0.12));
      return wave(hypot(x + 2, z) + 0.5 * sin(atan2(x, z) * 3), 1.5) < 0.16 ? OAK[2] : toneAt(OAK, lit(q, 0.34));
    }
    // It has run down the front of it.
    if (z > 2 && abs(x) < 5 && y > -5 + 8 * vnoise(x * 0.8, 1, 0, 1129) && vnoise(x * 1.1, y * 0.1, 0, 1131) < 0.46) return toneAt(STAIN, lit(q, 0.06));
    // The grain goes up and down it, and it has checked as it dried.
    const g = abs(x) > abs(z) ? z : x;
    return vnoise(g * 1.6, y * 0.09, 7, 1141) > 0.78 ? OAK[0] : oak(q, g * 1.4, 0.04);
  },
});

/* ------------------------------------------------------------ what he has in his hand sometimes ------------------------------------------------------------ */

/** A gallows chain, in lengths; and the ring at the end of one, that he pulls it by. */
export const CHAIN = 12;
const chain = () => ({
  K: 1.6, box: [-1.6, 1.6, -0.6, CHAIN + 0.6, -1.6, 1.6], blend: 0.05, core: IRON[0],
  shapes: [0, 1, 2, 3].map((i) => { const y = 1.5 + i * 3; const [a, b] = i % 2 ? [0.95, 0] : [0, 0.95]; return path('iron', [[a, y - 1.2, b], [a, y + 1.2, b], [-a, y + 1.2, -b], [-a, y - 1.2, -b], [a, y - 1.2, b]], 0.38, 0.38, H); }),
  paint: (q) => (q.d > 0 ? 0 : iron(q, 0.12)),
});
const pull = () => ({
  K: 2, box: [-3.4, 3.4, -6.4, 1.4, -1.4, 1.4], blend: 0.05, core: IRON[0],
  shapes: [hoop('iron', [0, -3.2, 0], 2.4, 0.5, 'z', H), path('grip', [[-2, -4.8, 0], [2, -4.8, 0]], 0.8, 0.8, H), path('iron', [[0, -0.8, 0], [0, 0.8, 0]], 0.5, 0.5, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'grip' ? leather(q, 0.16) : iron(q, 0.12)),
});
/** What he hones it with. */
const stone = () => ({ K: 2.2, box: [-1.6, 1.6, -4.6, 3, -1.9, 1.9], blend: 0.2, core: IRON[1], shapes: [slab('stone', [0, -0.8, 0], [0.9, 3.5, 1.4], 0.4)], paint: (q) => (q.d > 0 ? 0 : toneAt([0x2e3038, 0x4c505a, 0x737884, 0x9ca2ac], lit(q, q.y < -0.6 ? 0.1 : -0.1))) });
/** The list, let out: how long it is, from the stick at the top. */
export const LIST = 17;
const list = () => ({
  K: 2, box: [-5.4, 5.4, -LIST - 1.6, 1.6, -1.8, 1.8], blend: 0.05, core: VELLUM[0],
  shapes: [
    { tag: 'vellum', hard: true, d: (x, y, z) => max(abs(z - 0.4 * sin(y * 0.4) - 0.1 * sin(x)) - 0.3, abs(x) - 3.9, y, -LIST - y) },
    path('stick', [[-4.7, 0.2, 0], [4.7, 0.2, 0]], 0.62, 0.62, H), ...both((s) => [ell('knob', [s * 4.8, 0.2, 0], [0.6, 0.85, 0.85], H)]), path('vellum', [[-3.9, -LIST, 0.3], [3.9, -LIST, 0.3]], 1.1, 1.1, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag !== 'vellum') return tag === 'knob' ? brass(q) : oak(q, x);
    // The Duke's sun at the head of it; and the names, and a line through each of them that is done with.
    if (abs(hypot(x, y + 2.4) - 0.95) < 0.3) return RED[3];
    const row = floor((-y - 4.2) / 1.35);
    const v = -y - 4.2 - row * 1.35;
    if (row >= 0 && y > -LIST + 1.4 && abs(x) < 3.1) {
      if (row < 6 && abs(v - 0.62) < 0.2 && x < 2.6 - (row * 1.7) % 1.6) return RED[3];
      if (abs(v - 0.55) < 0.4 && vnoise(x * 2.4, row * 7, 0, 1133) > 0.42 && x < 2.8 - (row * 1.7) % 1.6) return 0x2a1e18;
    }
    return toneAt(VELLUM, lit(q, 0.1 - 0.2 * clamp01((abs(x) - 3) * 1.2)));
  },
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, jaw, peak, tail, seam, noose: noose(false), nooseEnd: noose(true), handR, handL, fistL, axe, edges, block, chain, pull, stone, list };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function haskForm() {
  return (form ||= joinForms([], HASK_U, [
    ...Object.entries(ONCE).map(([k, make]) => [k, () => carveForm(make())]),
    ...Object.entries(SIDES).flatMap(([k, make]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(make(s)())])),
  ]));
}
