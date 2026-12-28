import { both, carveForm, clamp01, ell, hoop, joinForms, less, lerp, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, metal, palm, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Old Patchwork, the Stitched Giant of Castle Hollowmere, carved in pieces over the kit's man. There are three of them in it: a smith, who
 * is the right side of the chest, half the face and one arm like a side of beef; a dancing-master, who is the other arm, with his cuff and
 * his wedding ring, the belly, one leg and half a moustache; and a chestnut cart horse, who is the back of him, the left leg, an ear and the
 * tail, and still has the collar on. The Doctor stood two copper rods on the hames, put the heart in under glass where the three of them
 * meet, and left the table he did it on fast to the back. One unit is PATCH_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
export const PATCH_U = 0.0385;
export const PATCH_BONES = { hip: 23.9, waist: 4, neck: [0, 14.6, 3.8], shoulder: [12.8, 11.8, 0.2], arm: 10.4, grip: 10.8, wrist: 10.8, leg: [5.2, 0, 0], thigh: 11.2, shin: 10.5, sole: 2.2 };
/** The dancing-master's arm is longer, and a good deal thinner. */
export const THIN = { shoulder: [-12.2, 11, 0.6], arm: 11.4, fore: 11.6 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

/** The smith; the dancing-master; the horse. */
const SMITH = [0x3e2624, 0x6c4640, 0x9a6c60, 0xc2907c, 0xdeb49c, 0xf4d6be];
const DANCER = [0x26302f, 0x43524f, 0x66786f, 0x8d9f93, 0xb3c1b0, 0xd8e0ce];
const BAY = [0x180a04, 0x36180a, 0x5c2a10, 0x84451a, 0xac6428, 0xd08c46];
const FLAX = [0x4e4430, 0x857654, 0xb8a87c, 0xdccfa6, 0xf6eed2];
const FEATHER = [0x5e564a, 0x948a78, 0xc4baa6, 0xe6dfd0, 0xfaf6ec];
const HORN = [0x17130f, 0x2b241c, 0x453a2e, 0x655644, 0x8a785f];
const TAR = 0x140d0c;
const CORD = [0x4a3c26, 0x7e6a46, 0xb29c6c, 0xdcca98, 0xf4e8c2];
const IRON = [0x0e0f14, 0x1e2028, 0x373a46, 0x5a5f6e, 0x8b92a2, 0xd2d8e2];
const RUST = [0x24100a, 0x44200f, 0x6c3818, 0x945526];
const BRASS = [0x33240c, 0x624818, 0x98722a, 0xd0a648, 0xf8dc88];
const COPPER = [0x2c1208, 0x5a2a12, 0x964e24, 0xc97a3c, 0xf0ac68, 0xffe0b4];
const CHINA = [0x5c6c80, 0x90a2b4, 0xc4d2de, 0xeef4fa];
const LEATHER = [0x0c0a0c, 0x1c181a, 0x322a2a, 0x4a3e3a, 0x685850, 0x8c7a6c];
const LINEN = [0x554e42, 0x80776a, 0xaaa190, 0xcfc7b4, 0xece6d6];
const STAIN = [0x3a1a14, 0x5c2a20, 0x7a3e2e, 0x96584a];
const TICKING = [0x14161e, 0x232735, 0x373d50, 0x50586e, 0x6e788e];
const OAK = [0x1c120a, 0x382413, 0x5a3c22, 0x7f5933, 0xa67c4b, 0xcda270];
const INK = 0x2f4c5e;
const DARK = 0x080608;
export const SPARK = [0xffffff, 0xd2f0ff, 0x86d0ff, 0x3f94ff, 0x2458d8].map((c) => c | GLOW);

const wave = (v, step) => abs((((v / step) % 1) + 1) % 1 - 0.5);
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);
const iron = (q, more = 0) => (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 1501) > 0.8 ? toneAt(RUST, lit(q, 0.1)) : metal(IRON, q, more));
const brass = (q, more = 0) => toneAt(BRASS, lit(q, more, { base: 0.48, top: 0.36, front: 0.12, fold: 0.44, mottle: 0.16, size: 1 }));
const copper = (q, more = 0) => (vnoise(q.x * 0.6 + 7, q.y * 0.6, q.z * 0.6, 1503) > 0.83 ? 0x4c8a78 : toneAt(COPPER, lit(q, more, { base: 0.5, top: 0.32, front: 0.12, fold: 0.4, mottle: 0.12, size: 1 })));
const strapped = (q, more = 0) => toneAt(LEATHER, lit(q, more + (vnoise(q.x * 1.3, q.y * 1.3, q.z * 1.3, 1505) > 0.7 ? 0.12 : 0), { mottle: 0.16, size: 1.3 }));
const roped = (q, u) => toneAt(CORD, lit(q, wave(u, 2) < 0.15 ? -0.3 : -0.04, { base: 0.48, top: 0.24, front: 0.04, fold: 0.4, mottle: 0.06 }));
const oak = (q, u, v, more = 0) => toneAt(OAK, lit(q, more + (vnoise(u * 1.3, v * 0.12, floor(u / 4.6) * 3, 1507) - 0.5) * 0.5 + (wave(u, 4.6) > 0.44 ? -0.3 : 0), { base: 0.48, top: 0.16, front: 0, fold: 0.3, mottle: 0.08 }));
const sheeted = (q, more = 0) => (vnoise(q.x * 0.22 + 5, q.y * 0.2, q.z * 0.22, 1509) > 0.72 ? cloth(STAIN, q, more + 0.1) : cloth(LINEN, q, more, { base: 0.52, top: 0.2, front: 0.06, fold: 0.4, mottle: 0.08 }));
const fleshed = (ramp, q, more) => toneAt(ramp, lit(q, more, { base: 0.5, top: 0.22, front: 0.08, fold: 0.46, mottle: 0.12, size: 2 }));
const smith = (q, more = 0) => fleshed(SMITH, q, more);
const dancer = (q, more = 0) => fleshed(DANCER, q, more + (vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 1511) > 0.74 ? -0.16 : 0));
/** A coat of short hair that lies downward, and the dapples in it. */
const horse = (q, more = 0) => fleshed(BAY, q, more + (vnoise(q.x * 1.5, q.y * 0.3, q.z * 1.5, 1513) - 0.5) * 0.3 + (vnoise(q.x * 0.36, q.y * 0.36, q.z * 0.36, 1515) > 0.66 ? 0.12 : 0));
const maned = (q, u, ramp = FLAX) => toneAt(ramp, lit(q, (vnoise(u * 1.7, q.y * 0.12, 0, 1517) - 0.5) * 0.7, { base: 0.5, top: 0.2, front: 0.04, fold: 0.4, mottle: 0.06 }));
const K = 1.8;
const FINE = 2.1;

/* ------------------------------------------------------------ the trunk ------------------------------------------------------------ */

const TRUNK = loft('flesh', 'y', [[-5.8, 0, 0.2, 8.6, 7.4, 6.2], [-1, 0, 0.6, 9.2, 9, 6.4], [3.6, 0, 0.5, 9.9, 9, 6.8], [8.2, 0, 0, 11.2, 7.8, 7.6], [11.6, 0, -0.4, 11.4, 6.2, 7.4], [14, 0, 0, 8, 4.8, 6.2], [15.8, 0, 1.6, 4.8, 4, 4.6]]);
/** The glass they put the heart in behind, where the three of them meet. */
export const PORT = { at: [-0.4, 2.7, 9.9], r: 3.1 };
/** Where the horse begins, across him; and over what height the smith does. */
const EDGE = (y, z) => -1 + 1.3 * sin(y * 0.5 + 0.4) + 6 * clamp01((2 - z) / 8);
const LINE = (x) => 2.4 - 0.1 * x + 0.8 * sin(x * 0.6);
const whose = (x, y, z) => (x < EDGE(y, z) ? horse : y > LINE(x) ? smith : dancer);
const seamOf = (x, y, z) => min(abs(x - EDGE(y, z)), x > EDGE(y, z) ? abs(y - LINE(x)) : 9);
const clear = (x, y, z) => (z > 0 ? PORT.r + 1.5 - hypot(x - PORT.at[0], y - PORT.at[1]) : -9);
/** Ship's cord, across a seam every so often. */
const across = (skin, f, along, wide, step = 3.3, off = 0.3) => (x, y, z) => max(abs(skin.d(x, y, z) - off) - 0.5, abs(f(x, y, z)) - wide, (wave(along(x, y, z), step) - 0.14) * step);

/** The horse's collar: a ring tipped forward round his neck. `t` goes round it from the bottom; `out` from its middle line, `off` before its face. */
const TIP = 0.56;
const RING = { at: [0, 14.9, 2.6], a: 8.8, b: 7 };
const inRing = (x, y, z) => { const dy = y - RING.at[1]; const dz = z - RING.at[2]; return [x, dy * cos(TIP) - dz * sin(TIP), dy * sin(TIP) + dz * cos(TIP)]; };
const onRing = (t, out = 0, off = 0) => { const u = (RING.a + out) * sin(t); const v = -(RING.b + out) * cos(t); return [u, RING.at[1] + v * cos(TIP) + off * sin(TIP), RING.at[2] - v * sin(TIP) + off * cos(TIP)]; };
const pad = (x, y, z) => { const [u, v, n] = inRing(x, y, z); const r = (hypot(u / RING.a, v / RING.b) - 1) * RING.b; const fat = 2.15 - 0.45 * (v / RING.b); return hypot(r, n * 0.86) - fat; };

const chest = () => ({
  K, box: [-13.6, 13.6, -6.2, 17.4, -9, 12], blend: 1, shell: 0.3, core: SMITH[0],
  shapes: [
    less(worked(TRUNK, (x, y, z) => -0.42 * max(0, 1 - seamOf(x, y, z) / 1.1)), ell('', [PORT.at[0], PORT.at[1], 10], [PORT.r, PORT.r, 4.4])),
    ell('flesh', [5.4, 9.2, 5], [4.8, 3.2, 2.8]), ell('flesh', [-5.2, 8.8, 5], [4.4, 3.4, 2.4]), ell('flesh', [6, 12, -3.4], [5.6, 4.2, 3.6]),
    { tag: 'cord', hard: true, d: (x, y, z) => max(across(TRUNK, (a, b, c) => a - EDGE(b, c), (a, b) => b, 1.9)(x, y, z), clear(x, y, z)) },
    { tag: 'cord', hard: true, d: (x, y, z) => max(across(TRUNK, (a, b) => b - LINE(a), (a, b, c) => atan2(a, c) * 8.6, 1.7)(x, y, z), EDGE(y, z) + 1.4 - x, clear(x, y, z)) },
    { ...hoop('port', PORT.at, PORT.r + 0.7, 0.8, 'z', { sq: 0.8 }), hard: true }, ...[0, 1, 2, 3, 4, 5].map((i) => ell('bolt', [PORT.at[0] + (PORT.r + 0.7) * sin(i * PI / 3 + 0.5), PORT.at[1] + (PORT.r + 0.7) * cos(i * PI / 3 + 0.5), PORT.at[2] + 0.8], [0.62, 0.62, 0.5], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'cord') return roped(q, x + y * 0.4);
    if (tag === 'port') return toneAt(COPPER, lit(q, 0.12, { base: 0.56, top: 0.34, front: 0.12, fold: 0.4, mottle: 0.06 }));
    if (tag === 'bolt') return brass(q, 0.2);
    if (z > 4 && hypot(x - PORT.at[0], y - PORT.at[1]) < PORT.r + 0.1) return z < 7.8 ? DARK : COPPER[1];
    const s = seamOf(x, y, z);
    if (s < 0.34) return TAR;
    // The smith has hair on his chest, and the horse has none of that.
    const who = whose(x, y, z);
    return who(q, (s < 1.1 ? -0.1 : 0) + (who === smith && z > 4 && y > 6 && vnoise(x * 1.4, y * 0.6, z, 1519) > 0.7 ? -0.2 : 0));
  },
});

/** The collar, and what the Doctor made of the hames: from the joint of his chest. */
export const RODS = [11.6, 37.4, -2.6];
const FOOT = [9.7, 21.6, 0.4];
export const alongRod = (t) => [lerp(FOOT[0], RODS[0], t), lerp(FOOT[1], RODS[1], t), lerp(FOOT[2], RODS[2], t)];
const collar = () => ({
  K, box: [-14, 14, 4, RODS[1] + 0.4, -8, 13], blend: 0.3, core: LEATHER[0],
  shapes: [
    { tag: 'pad', d: (x, y, z) => pad(x, y, z) + 0.16 * max(0, 1 - abs(wave(atan2(inRing(x, y, z)[0], inRing(x, y, z)[1]) * 9, 3.1) - 0) / 0.1) },
    ...both((s) => [
      path('hame', [...[0.24, 0.7, 1.2, 1.7, 2.1].map((t) => { const p = onRing(t, 0.5, 2.2); return [p[0] * s, p[1], p[2]]; }), [s * 9.3, 19.4, 1.4], [s * FOOT[0], FOOT[1], FOOT[2]]], 0.95, 0.95, H),
      ...[0.5, 1.45].map((t) => { const p = onRing(t, 0.5, 3); return ell('boss', [p[0] * s, p[1], p[2]], [1.2, 1.2, 1.2], H); }),
      // China, so that it should go up the rod and not down him.
      ...[0.02, 0.09, 0.16].map((t, i) => { const p = alongRod(t); return hoop('china', [p[0] * s, p[1], p[2]], 1.05 - i * 0.12, 0.82, 'y', H); }),
      path('rod', [alongRod(0), alongRod(1)].map((p) => [p[0] * s, p[1], p[2]]), 0.62, 0.62, H),
      ...[0.34, 0.41, 0.48, 0.55, 0.62].map((t) => { const p = alongRod(t); return hoop('coil', [p[0] * s, p[1], p[2]], 1.05, 0.5, 'y', H); }),
    ]),
    // The strap that holds them together at the bottom.
    path('strap', [onRing(-0.3, 0.7, 2.4), onRing(0, 1.1, 2.7), onRing(0.3, 0.7, 2.4)], 0.8, 0.8, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hame') return brass(q, 0.04);
    if (tag === 'boss') return brass(q, 0.2);
    if (tag === 'china') return toneAt(CHINA, lit(q, 0.16));
    if (tag === 'rod' || tag === 'coil') return copper(q, tag === 'coil' ? 0.1 : 0);
    if (tag === 'strap') return strapped(q, 0.1);
    const [u, v] = inRing(x, y, z);
    return wave(atan2(u, v) * 9, 3.1) < 0.05 ? CORD[2] : strapped(q, 0.05);
  },
});
/** What there is at the tops of the rods when they are alight. */
const tip = () => ({ K: 1.6, box: [-1.6, 1.6, -1.6, 1.6, -1.6, 1.6], blend: 0, core: 0x86d0ff, skin: 99, shapes: [ell('tip', [0, 0, 0], [1.25, 1.25, 1.25])], paint: (q) => (q.d > 0 ? 0 : SPARK[q.y > 0.2 ? 0 : 1]) });
/** And the heart. It is the dancing-master's. It goes the way a heart does, if you keep it wound. */
const heart = () => ({
  K: 2.2, box: [-2.4, 2.4, -2.6, 2.2, -1.5, 1.5], blend: 0.5, core: 0x86d0ff, skin: 99,
  shapes: [ell('h', [0.8, 0.5, 0], [1.2, 1.3, 1.1]), ell('h', [-0.7, 0.35, 0], [1.15, 1.2, 1.1]), path('h', [[0, 0.1, 0], [0.15, -1.9, 0]], 1.35, 0.4)],
  paint: (q) => (q.d > 0 ? 0 : SPARK[wave(q.x * 0.8 + q.y * 0.7, 1.9) < 0.1 ? 0 : q.y > -0.3 ? 1 : 2]),
});

const hips = () => ({
  K: 1.7, box: [-11, 11, -7.6, 1.8, -8.4, 9], blend: 0.8, core: TICKING[0],
  shapes: [
    loft('flesh', 'y', [[-5.4, 0, -0.2, 7.4, 5, 5.4], [-1, 0, 0.2, 8.4, 6.8, 6.2], [1.6, 0, 0.3, 8.4, 7.4, 6]]), ell('flesh', [-5, -1.6, -2.6], [4.4, 4.6, 4.6]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const f = q.x + 1.4 - 0.5 * sin(q.y);
    return abs(f) < 0.34 ? TAR : f < 0 ? horse(q) : cloth(TICKING, q, wave(atan2(q.x, q.z) * 7, 2.2) < 0.13 ? 0.3 : 0);
  },
});
/** A sheet off one of the beds, tied round him with a rope: they numbered them, and this is three. */
const HEM = -7.4;
const SHEET = loft('sheet', 'y', [[HEM - 2, 0, 0.4, 11.2, 9.8, 8.8], [-4, 0, 0.4, 10.2, 9.2, 7.8], [0.4, 0, 0.4, 9, 8.8, 6.8]]);
const HUNG = worked(SHEET, (x, y, z) => (0.55 * sin(atan2(x, z) * 8 + 0.8) + 0.35 * sin(atan2(x, z) * 5)) * clamp01(-y / 7));
const hemAt = (x, z) => { const a = atan2(x, z); return HEM + 1.8 * vnoise(sin(a) * 3, 2, cos(a) * 3, 1521) + (vnoise(sin(a) * 7, 4, cos(a) * 7, 1523) > 0.66 ? 2.2 : 0) + (x < -3 ? 0.6 * (-3 - x) * 0.5 : 0); };
const skirts = () => ({
  K: 1.7, box: [-13.2, 13.2, HEM - 0.4, 2.6, -10.8, 13.4], blend: 0.2, core: LINEN[0],
  shapes: [
    { tag: 'sheet', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) - 0.5) - 0.5, y - 0.6, hemAt(x, z) - y) },
    { tag: 'rope', hard: true, d: (x, y, z) => min(...[0.9, -0.7].map((h) => hypot(SHEET.d(x, y, z) - 0.9, y - h - 0.03 * z) - 0.86)) },
    ell('knot', [6.2, 0, 8.6], [1.7, 1.6, 1.4], H), path('rope', [[6.2, -1, 9], [7, -4, 9.8], [6.6, -6.6, 10.2]], 0.75, 0.6, H), path('rope', [[5.6, -1, 9.2], [4.9, -4.6, 10.4]], 0.75, 0.6, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag !== 'sheet') return roped(q, tag === 'knot' ? x + y : atan2(x, z) * 9 + y);
    if (inward(q)) return LINEN[0];
    // Three, in the infirmary's own stencil.
    if (z > 3 && abs(y + 4) < 2 && abs(x + 1.6) < 3.1) { if (abs(y + 4) > 1.5 || wave(x + 1.6, 2) > 0.29) return TICKING[1]; }
    return y - hemAt(x, z) < 0.55 ? LINEN[1] : sheeted(q);
  },
});
/** The horse's tail, in two lengths; the second has the most hair on it. */
export const TAIL = 8;
export const TAIL_AT = [-2.4, 0.4, -7.6];
const tail0 = () => ({ K: 1.6, box: [-2.4, 2.4, -TAIL - 1.4, 1.6, -2.4, 2.4], blend: 0.3, core: FLAX[0], shapes: [loft('hair', 'y', [[-TAIL - 1, 0, 0, 2, 1.9, 1.9], [-4, 0, 0, 1.6, 1.6, 1.6], [1, 0, 0, 1.1, 1.1, 1.1]])], paint: (q) => (q.d > 0 ? 0 : q.y > -0.6 ? horse(q) : maned(q, atan2(q.x, q.z) * 2.4)) });
const tail1 = () => ({ K: 1.6, box: [-2.8, 2.8, -11.4, 1.4, -2.8, 2.8], blend: 0.3, core: FLAX[0], shapes: [worked(loft('hair', 'y', [[-11, 0, 0, 0.4, 0.4, 0.4], [-8, 0, 0, 1.3, 1.3, 1.3], [-4, 0, 0, 2.3, 2.2, 2.2], [0.8, 0, 0, 1.9, 1.8, 1.8]]), (x, y, z) => 0.4 * sin(atan2(x, z) * 5 + y * 0.2))], paint: (q) => (q.d > 0 ? 0 : maned(q, atan2(q.x, q.z) * 2.4)) });

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** From the joint of his head: the eye he sees with, the button he was given for the other, the hinge of his jaw, the ear that is the horse's. */
export const EYE = [2.7, 6.3, 5.1];
export const BUTTON = [-2.7, 6.5, 5.2];
export const HINGE = [0, 3, 0.6];
export const EAR = [-4.6, 11.6, -1.6];
export const MANE = [[0, 12.8, -1.6], [0.2, 11.2, -4.6], [0, 8, -6], [0, 4.4, -6]];
const PART = (y) => 0.35 * sin(y * 1.2);
const SKULL = [slab('flesh', [0.2, 7.6, -0.6], [5.9, 5.8, 5.7], 3), ell('flesh', [0, 4, 1], [5.5, 3.6, 4.9])];
const BAND = 9.9;
const head = () => ({
  K: FINE, box: [-9, 9, -4.8, 14.6, -7.2, 8.6], blend: 0.8, shell: 0.4, core: SMITH[0],
  shapes: [
    ...SKULL, path('flesh', [[0, -4.4, -2.2], [0, 3, -1]], 4.4, 4.2),
    // The smith has a brow like a shelf, and has had his nose broken. The dancing-master raises his.
    path('flesh', [[0.4, 8, 5], [3, 8.5, 5.5], [5.8, 7.8, 3.6]], 1.45, 1.2), path('flesh', [[-0.4, 8.6, 5], [-3, 9.2, 4.9], [-5.4, 8, 3.2]], 0.75, 0.6),
    ell('flesh', [4.2, 4.4, 4], [1.9, 1.6, 1.6]), ell('flesh', [-4, 5, 3.8], [1.4, 0.9, 1.4]), path('nose', [[0.2, 7.8, 5.2], [1, 6, 6.6], [0.4, 4.7, 7]], 0.95, 1.35), ell('nose', [0.4, 4.3, 6.5], [1.8, 0.9, 1]),
    path('lip', [[-3.6, 2.9, 4.6], [0, 3.1, 6], [3.8, 2.9, 4.6]], 0.75, 0.75),
    ell('ear', [6.2, 5.6, -0.4], [0.9, 2, 1.5], { rot: [0.1, 0.3, 0] }),
    // Half of it is waxed.
    path('wax', [[-0.5, 3.7, 6.6], [-2.8, 3.4, 6.2], [-5, 4.4, 5.2], [-5.6, 5.8, 4.9]], 0.72, 0.3, H),
    // His hair, that he parted; the smith had none.
    { tag: 'hair', hard: true, d: (x, y, z) => max(abs(SKULL[0].d(x, y, z) - 0.2) - 0.5, x - 0.3, BAND + 0.4 - y + (z < 0 ? 5 : 0)) },
    // They had to take the top off, to get it all in; it is held on with iron, and somebody has done it up tight.
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(SKULL[0].d(x, y, z) - 0.5) - 0.62, abs(y - BAND) - 0.8) }, ...both((s) => [path('screw', [[s * 6.2, BAND, -0.6], [s * 8.2, BAND, -0.6]], 0.8, 0.8, H), slab('screw', [s * 8.2, BAND, -0.6], [0.36, 1.8, 0.7], 0.2, H)]), slab('buckle', [0.2, BAND, 5.7], [1.3, 1.25, 0.8], 0.3, H),
    ...[[11.4, 5.3], [12.7, 3.4]].map(([y, z]) => path('cord', [[PART(y) - 1.9, y, z], [PART(y), y + 0.1, z + 0.35], [PART(y) + 1.9, y, z]], 0.42, 0.42, H)),
    // One in the corner of his mouth, that was too wide.
    ...[[4.4, 3.6, 4.7], [5.3, 4.4, 3.9]].map(([x, y, z]) => path('cord', [[x - 0.2, y + 1, z], [x + 0.2, y - 1.2, z - 0.1]], 0.38, 0.38, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'band') return iron(q, 0.08);
    if (tag === 'screw' || tag === 'buckle') return tag === 'buckle' ? brass(q) : iron(q, 0.16);
    if (tag === 'cord') return roped(q, x + y);
    if (tag === 'wax' || tag === 'hair') return toneAt([0x0c0a0c, 0x1a1618, 0x2e282a, 0x4a4244], lit(q, tag === 'hair' && wave(x + z * 0.2, 1.1) < 0.12 ? 0.2 : 0));
    const f = x - PART(y);
    if (tag !== 'nose' && tag !== 'ear' && abs(f) < 0.36 && z > 0) return TAR;
    if (z > 2.6 && tag === 'flesh') {
      const r = hypot((abs(x) - EYE[0]) / 1.55, (y - EYE[1]) / 1.15);
      if (r < 1) return x > 0 ? DARK : DANCER[0];
      if (r < 1.45) return x > 0 ? SMITH[1] : DANCER[1];
    }
    // The smith has not shaved.
    if (tag === 'nose' || tag === 'ear') return smith(q, 0.06);
    return f > 0 ? smith(q, y < 4.6 && z > -1 && vnoise(x * 2, y * 2, z * 2, 1525) > 0.45 ? -0.18 : 0) : dancer(q, 0.02);
  },
});
/** His jaw. The teeth in it are the horse's. */
const jaw = () => ({
  K: FINE, box: [-5.8, 5.8, -5, 1.6, -1.6, 6.8], blend: 0.7, core: SMITH[0],
  shapes: [
    loft('flesh', 'z', [[-1, 0, -0.8, 4.8, 1.2, 1.8], [2, 0, -1.4, 4.9, 1.2, 2.2], [4.4, 0, -1.8, 4, 1.2, 2.2], [6, 0, -2, 2.4, 0.9, 1.6]]), ell('flesh', [1.2, -2.6, 4.9], [2.4, 1.5, 1.4]),
    ...[-2.9, -1.5, 0, 1.5, 2.9].map((x) => slab('tooth', [x, 0.1, 5.2 - 0.14 * x * x], [0.62, 1.05, 0.5], 0.25, H)),
    path('cord', [[-1.7, -2.6, 6.2], [0, -2.5, 6.6], [1.7, -2.6, 6.2]], 0.42, 0.42, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return y < -0.4 ? 0x9a8a5c : 0xe6dcb4;
    if (tag === 'cord') return roped(q, x);
    if (y > -0.5 && z > 1 && abs(x) < 4) return 0x4a1c1c;
    const f = x - PART(y);
    return abs(f) < 0.36 && z > 3 ? TAR : f > 0 ? smith(q, vnoise(x * 2, y * 2, z * 2, 1525) > 0.45 ? -0.18 : 0) : dancer(q);
  },
});
/** An eye, with something behind it. */
const eye = () => ({ K: 2.4, box: [-1.2, 1.2, -1, 1, -0.9, 0.9], blend: 0, core: 0x86d0ff, skin: 99, shapes: [ell('eye', [0, 0, 0], [0.98, 0.72, 0.7])], paint: (q) => (q.d > 0 ? 0 : SPARK[hypot(q.x, q.y) < 0.4 ? 0 : 2]) });
/** The button, off somebody's coat, hanging from the hole it is sewn on by. */
const button = () => ({
  K: 2.4, box: [-2.1, 2.1, -3.5, 0.9, -0.8, 1], blend: 0, core: BRASS[0],
  shapes: [{ tag: 'button', hard: true, d: (x, y, z) => max(hypot(x, y + 1.4) - 1.75, abs(z) - 0.5) }, { ...hoop('rim', [0, -1.4, 0.3], 1.5, 0.4, 'z'), hard: true }, path('thread', [[-0.75, -0.65, 0.6], [0.75, -2.15, 0.6]], 0.26, 0.26, H), path('thread', [[0.75, -0.65, 0.6], [-0.75, -2.15, 0.6]], 0.26, 0.26, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'thread' ? TAR : brass(q, q.tag === 'rim' ? 0.24 : -0.02)),
});
/** The ear is the horse's, and hears more than he does. */
const earL = () => ({
  K: 2, box: [-2.2, 2.2, -1.2, 7, -2, 2], blend: 0.4, core: BAY[0],
  shapes: [less(loft('ear', 'y', [[-1, 0, 0, 1.2, 1.2, 1.2], [2, 0, 0, 1.8, 1.3, 1.4], [4.6, 0, 0, 1.3, 1, 1.1], [6.6, 0, 0.2, 0.3, 0.3, 0.3]]), ell('', [0, 2.6, 1.5], [1.1, 2.6, 1]))],
  paint: (q) => (q.d > 0 ? 0 : q.z > 0 && abs(q.x) < 0.9 && q.y > 0.6 && q.y < 5 ? FLAX[1] : horse(q, q.y > 5 ? -0.3 : 0)),
});
/** A hank of its mane. */
export const HANK = 7;
const hank = () => ({
  K: 1.7, box: [-2.2, 2.2, -1, HANK + 1, -2.2, 2.2], blend: 0.4, core: FLAX[0],
  shapes: [worked(loft('hair', 'y', [[-0.8, 0, 0, 1.7, 1.5, 1.5], [2.6, 0, 0, 1.8, 1.4, 1.4], [5.4, 0, 0, 1.1, 0.9, 0.9], [HANK + 0.6, 0, 0, 0.2, 0.2, 0.2]]), (x, y, z) => 0.3 * sin(atan2(x, z) * 4 + y * 0.5))],
  paint: (q) => (q.d > 0 ? 0 : maned(q, q.x * 1.6 + q.z)),
});

/* ------------------------------------------------------------ the arms ------------------------------------------------------------ */

/** The smith was at sea before he was a smith. */
const anchor = (y, z) => (hypot(z, y + 3.4) < 0.95 && hypot(z, y + 3.4) > 0.35) || (abs(z) < 0.36 && y < -4.2 && y > -8.6) || (abs(y + 5) < 0.34 && abs(z) < 1.5) || (abs(hypot(z, y + 6.2) - 2.4) < 0.36 && y < -6.9);
const SMITHY = loft('skin', 'y', [[-10.8, 0, 0, 3.4, 3.6, 3.5], [-7, 0.2, 0.3, 4.6, 5, 4.4], [-3, 0.5, 0, 4.8, 5, 4.9], [0.6, 0.3, 0, 4.7, 5, 5], [3.4, -0.4, 0, 2.8, 3.4, 3.4]]);
const armR = () => ({
  K, box: [-6.8, 7.4, -11.6, 6, -7, 7], blend: 1, shell: 0.3, core: SMITH[0],
  shapes: [
    SMITHY, ell('skin', [1, -0.4, 0], [5.4, 5.6, 5.6]),
    // It is held on with iron.
    { tag: 'iron', hard: true, d: (x, y, z) => max(abs(SMITHY.d(x, y, z) - 0.9) - 0.62, abs(y - 1.6 - 0.16 * x) - 1) }, ...[-2, -1, 0, 1, 2].map((i) => ell('bolt', [1 + 5.7 * cos(i * 0.62), 2 + 0.5, 6 * sin(i * 0.62)], [0.7, 0.7, 0.7], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'iron') return iron(q, 0.06);
    if (q.tag === 'bolt') return iron(q, 0.3);
    if (q.x > 2 && anchor(q.y, q.z)) return INK;
    return smith(q);
  },
});
const foreR = () => ({
  K, box: [-6, 6, -12, 3.4, -6, 6], blend: 0.8, shell: 0.3, core: SMITH[0],
  shapes: [
    loft('skin', 'y', [[-11, 0, 0, 2.9, 3.1, 3], [-7.6, 0, 0, 4, 4.3, 3.9], [-3.4, 0.2, 0.2, 5, 5.1, 4.6], [0, 0, 0, 4, 4, 4], [2.2, 0, 0, 3, 3, 3.1]]),
    // A band for his wrist, from the days when it was only his wrist that hurt.
    { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3.5 - 0.1 * (y + 10)) - 0.6, abs(y + 9) - 1.7) }, ...[-1, 1].map((i) => slab('buckle', [3.9, -9 + i * 0.8, 0], [0.6, 0.55, 1.2], 0.2, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? strapped(q, abs(abs(q.y + 9) - 1.3) < 0.24 ? 0.3 : 0.06) : q.tag === 'buckle' ? iron(q, 0.2) : smith(q, vnoise(q.x * 1.8, q.y * 0.8, q.z * 1.8, 1527) > 0.72 ? -0.2 : 0)),
});
export const HAM = 1.95;
const hamC = (q) => (q.d > 0 ? 0 : smith(q, q.tag === 'finger' ? 0.08 : 0));
const handR = () => ({ K, box: [-5.6, 5.6, -8.8, 4, -5.8, 6], blend: 0.6, core: SMITH[0], shapes: palm(1, HAM), paint: hamC });
const fistR = () => ({ K, box: [-5, 5, -5, 4.2, -5, 5], blend: 0.6, core: SMITH[0], shapes: fist(1, HAM), paint: hamC });

const SLEEVE = loft('sleeve', 'y', [[-12, 0, 0, 2.6, 2.7, 2.7], [-8, 0, 0, 3.2, 3.2, 3.2], [-3, 0, 0, 3.4, 3.4, 3.5], [0.8, 0, 0, 2.7, 2.8, 2.9], [2, 0, 0, 1.6, 1.8, 1.8]]);
const puffed = worked(SLEEVE, (x, y, z) => 0.4 * sin(atan2(x, z) * 5 + y * 0.7) * clamp01((1 - y) / 4) + 0.3 * sin(y * 1.5 + x * 0.4));
const armL = () => ({
  K, box: [-4.6, 4.6, -THIN.arm - 1.2, 4, -4.6, 4.6], blend: 0.6, core: LINEN[0],
  shapes: [
    puffed, ell('skin', [0, 0.6, 0], [2.7, 2.8, 2.7]),
    { tag: 'iron', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3) - 0.62, abs(y - 0.4) - 0.8) }, ...both((s) => [ell('bolt', [s * 1.6, 0.5, 3.2], [0.7, 0.7, 0.6], H)]), ell('bolt', [-3.4, 0.5, 0], [0.6, 0.7, 0.7], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'iron' ? iron(q, 0.06) : q.tag === 'bolt' ? brass(q, 0.1) : q.tag === 'skin' ? dancer(q) : sheeted(q, 0.03)),
});
const LACE = loft('lace', 'y', [[-10.8, 0, 0, 3.6, 3.6, 3.6], [-9, 0, 0, 2.7, 2.7, 2.7], [-7.4, 0, 0, 1.9, 2, 2]]);
const foreL = () => ({
  K, box: [-4.6, 4.6, -THIN.fore - 0.8, 2.8, -4.6, 4.6], blend: 0.5, core: LINEN[0],
  shapes: [
    worked(loft('sleeve', 'y', [[-8.4, 0, 0, 1.8, 1.9, 1.9], [-5.6, 0, 0, 2.5, 2.6, 2.5], [-2, 0, 0, 2.7, 2.8, 2.7], [0.8, 0, 0, 2.5, 2.5, 2.6], [2, 0, 0, 1.6, 1.6, 1.7]]), (x, y, z) => 0.24 * sin(atan2(x, z) * 5 + y * 0.8)),
    path('skin', [[0, -8, 0], [0, -THIN.fore, 0]], 1.4, 1.3), { tag: 'lace', hard: true, d: (x, y, z) => max(abs(LACE.d(x, y, z) - 0.28 * sin(atan2(x, z) * 9)) - 0.42, -10.6 + 0.8 * wave(atan2(x, z) * 9, 2 * PI) - y, y + 7.6) },
    hoop('band', [0, -7.6, 0], 1.95, 0.5, 'y', H), ell('stud', [-2.3, -7.6, 0.6], [0.5, 0.6, 0.6], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return dancer(q);
    if (tag === 'stud') return brass(q, 0.3);
    if (tag === 'band') return toneAt(TICKING, lit(q, 0.1));
    if (tag === 'lace') return inward(q) ? LINEN[1] : vnoise(atan2(x, z) * 5, y * 1.1, 0, 1529) > 0.62 ? LINEN[2] : LINEN[4];
    return sheeted(q, 0.03);
  },
});
export const FINGERS = 1.4;
const thinC = (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? BRASS[q.ny > 0 ? 4 : 3] : dancer(q, q.tag === 'finger' ? 0.08 : 0));
const handL = () => ({
  K: FINE, box: [-4, 4, -8, 3, -4, 4.4], blend: 0.5, core: DANCER[0],
  shapes: [
    path('hand', [[0, 1.6, 0], [0, 0.2, 0]], 1.3, 1.5), slab('hand', [0, -0.9, 0.05], [0.95, 2, 1.9], 0.6),
    ...[-1.45, -0.48, 0.48, 1.42].map((z, i) => path('finger', [[0, -2.5, z], [0.16, -4.4 + abs(i - 1.6) * 0.3, z * 1.08], [0.9, -6.4 + abs(i - 1.6) * 0.5, z]], 0.56, 0.42, H)), path('finger', [[0.1, 0, 1.4], [0.7, -1.5, 2.6], [1.1, -3.1, 2.5]], 0.62, 0.46, H),
    // He was married.
    { ...hoop('ring', [0.06, -3.3, -0.5], 0.62, 0.34, 'y'), hard: true },
  ],
  paint: thinC,
});
const fistL = () => ({ K: FINE, box: [-3.6, 3.6, -3.6, 3, -3.6, 3.6], blend: 0.5, core: DANCER[0], shapes: [...fist(-1, FINGERS), { ...hoop('ring', [-0.9, -1.4, -0.5], 0.8, 0.34, 'x'), hard: true }], paint: thinC });

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const thighR = () => ({
  K: 1.7, box: [-4.6, 4.6, -12.8, 3, -4.8, 4.8], blend: 0.8, core: TICKING[0],
  shapes: [worked(loft('hose', 'y', [[-12.2, 0, 0, 3, 3.2, 3], [-8, 0, 0.1, 3.3, 3.5, 3.3], [-1, 0, 0, 3.8, 4, 4], [1.8, 0, 0, 3, 3.2, 3.2]]), (x, y, z) => 0.24 * sin(y * 1.3 + x * 0.5))],
  paint: (q) => (q.d > 0 ? 0 : cloth(TICKING, q, wave(atan2(q.x, q.z) * 4.4, 2.2) < 0.15 ? 0.34 : 0)),
});
const shinR = () => ({
  K, box: [-4, 4, -11.6, 3.4, -4.4, 4.4], blend: 0.6, core: DANCER[0],
  shapes: [
    loft('skin', 'y', [[-11.1, 0, 0, 1.7, 1.8, 1.9], [-7.8, 0, 0, 1.9, 1.8, 2.2], [-3.6, 0, -0.1, 2.5, 2.3, 2.9], [0.4, 0, 0, 2.5, 2.5, 2.6], [2, 0, 0.1, 1.9, 2.1, 2]]),
    // His breeches stop here, and there is a bandage. Nobody has changed it.
    { tag: 'hose', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.9) - 0.6, y - 2.2, -2.6 + 1.2 * wave(atan2(x, z) * 3, 1.7) - y) }, { tag: 'bound', hard: true, d: (x, y, z) => max(abs(hypot(x, z + 0.2) - 2.1 - 0.07 * (y + 8.8)) - 0.42, abs(y + 7.4) - 2.5) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hose' ? cloth(TICKING, q, wave(atan2(q.x, q.z) * 4.4, 2.2) < 0.15 ? 0.34 : 0) : q.tag === 'bound' ? (wave(q.y - q.x * 0.35, 1.5) < 0.12 ? LINEN[0] : sheeted(q, 0.06)) : dancer(q)),
});
const SOLE = PATCH_BONES.sole;
/** Bare; and tied to the great toe of it is a label, with a number on it, and a name crossed out. */
const footR = () => ({
  K: FINE, box: [-4.2, 4.6, -SOLE, 2.4, -3.8, 8], blend: 0.6, core: DANCER[0],
  shapes: [
    path('skin', [[0, 1.4, 0], [0, -0.4, 0]], 1.9, 2), loft('skin', 'z', [[-3, 0, -0.9, 1.3, 1.1, 1.3], [-1, 0, -0.5, 1.9, 1.4, 1.7], [2, 0.1, -0.7, 2.2, 1.3, 1.5], [4.6, 0.2, -1.2, 2.5, 0.8, 1]]),
    ...[[-1.8, 6.2, 0.92], [-0.5, 6.4, 0.6], [0.55, 6.1, 0.55], [1.5, 5.7, 0.52], [2.3, 5.1, 0.5]].map(([x, z, r]) => ell('toe', [x, -SOLE + r, z], [r, r, 1.25 * r + 0.2], H)),
    path('string', [[-1.8, -0.3, 5.6], [-2.8, -0.2, 4.6]], 0.26, 0.26, H), slab('label', [-3.1, -1.1, 3], [0.3, 1, 1.7], 0.1, { hard: true, rot: [0, 0.2, 0.3] }),
  ].map((o) => cut(o, (x, y) => -SOLE - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'label' ? (wave(q.y, 1) < 0.16 && q.z < 4 ? TICKING[1] : LINEN[4]) : q.tag === 'string' ? CORD[2] : dancer(q, q.tag === 'toe' ? 0.08 : 0)),
});

const thighL = () => ({
  K: 1.7, box: [-6, 6, -14, 4, -6.4, 7], blend: 0.8, core: BAY[0],
  shapes: [loft('coat', 'y', [[-13, 0, 0.6, 2.7, 3.2, 2.9], [-9.2, 0, 0.8, 3.6, 4.4, 3.6], [-3.6, -0.3, 0, 4.8, 5.4, 5.6], [1, 0, -0.4, 4.4, 4.6, 5.2], [3, 0, -0.2, 2.8, 3.2, 3.4]])],
  paint: (q) => (q.d > 0 ? 0 : horse(q)),
});
/** From the stifle back to the hock, and down: a horse stands on what he would call his toes. */
export const HOCK = [0, -4.7, -3.6];
const shinL = () => ({
  K, box: [-4.4, 4.4, -11.2, 3.8, -7.2, 4.6], blend: 0.7, core: BAY[0],
  shapes: [
    path('coat', [[0, 1.6, 0.2], [0, -1.6, -1], HOCK], 3, 2.1), ell('coat', [0, -4, -5], [1.3, 1.8, 1.3]), path('coat', [HOCK, [0, -10.4, -0.1]], 1.9, 1.6),
    worked(loft('white', 'y', [[-10.8, 0, -0.3, 3.4, 3, 3.6], [-9.4, 0, -0.6, 2.6, 2.2, 3], [-7.2, 0, -1.8, 1.8, 1.7, 2.1]], H), (x, y, z) => 0.36 * sin(atan2(x, z) * 6 + y * 0.6)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'white' ? maned(q, atan2(q.x, q.z + 0.5) * 3, FEATHER) : horse(q, q.y < -5.6 ? -0.12 : 0)),
});
/** The hoof, the size of a bucket, under all that hair; and it is shod. */
const footL = () => ({
  K, box: [-4.8, 4.8, -SOLE, 2.4, -4.8, 5.4], blend: 0.3, core: HORN[0],
  shapes: [
    worked(loft('white', 'y', [[-1.6, 0, -0.1, 4.2, 4, 4.2], [0, 0, -0.2, 3.7, 3.4, 3.9], [2, 0, -0.3, 2.8, 2.5, 3.1]], H), (x, y, z) => 0.4 * sin(atan2(x, z) * 7) - (z > 1 ? 0.9 * clamp01((0.2 - y) / 1.4) : 0)),
    loft('hoof', 'y', [[-SOLE, 0, 0.7, 3.9, 4.2, 3.6], [0.4, 0, 0.3, 2.9, 3, 3]]), { tag: 'shoe', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.9, (z - 0.8) / 4.1) * 4 - 3.7) - 0.6, abs(y + SOLE - 0.3) - 0.32, -2.6 - z) },
  ].map((o) => cut(o, (x, y) => -SOLE - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'white' ? maned(q, atan2(q.x, q.z) * 3, FEATHER) : q.tag === 'shoe' ? iron(q, 0.24) : toneAt(HORN, lit(q, 0.06 + (wave(q.y, 0.9) < 0.14 ? -0.14 : 0)))),
});

/* ------------------------------------------------------------ the table ------------------------------------------------------------ */

/** On his back, stood on end: from the joint of his chest to the middle of it; and half its width, its length and how thick it is. */
export const BOARD_AT = [0, 4.6, -10.4];
export const BOARD = { x: 9.2, y: 15, z: 1.1, leg: 9.6 };
const board = () => ({
  K: 1.6, box: [-11, 11, -16.8, 16.8, -5.4, 2.4], blend: 0.1, core: OAK[0],
  shapes: [
    slab('oak', [0, 0, 0], [BOARD.x, BOARD.y, BOARD.z], 0.4, H),
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(max(abs(x) - BOARD.x, abs(y) - BOARD.y)) - 0.6, abs(z) - 1.7) }, ...both((s) => [-1, 1].map((e) => slab('corner', [s * (BOARD.x - 0.6), e * (BOARD.y - 0.6), 0], [1.7, 1.7, 2], 0.4, H))),
    // Its legs, folded: they come down of themselves.
    ...both((s) => [path('leg', [[s * 7, 12.6, -2.4], [s * 7, -5.4, -3.4]], 0.85, 0.85, H), path('leg', [[s * 7, -12.6, -2.4], [s * 7, 5.4, -4]], 0.85, 0.85, H)]), path('leg', [[-7, -5.4, -3.4], [7, -5.4, -3.4]], 0.6, 0.6, H), path('leg', [[-7, 5.4, -4], [7, 5.4, -4]], 0.6, 0.6, H),
    // What he was held down with.
    ...[8.6, -1, -10].map((y) => ({ tag: 'strap', hard: true, d: (a, b, c) => max(abs(max(abs(a) - BOARD.x - 0.4, abs(c) - 1.5)) - 0.42, abs(b - y) - 1.05) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rim' || tag === 'corner') return iron(q, tag === 'corner' ? 0.14 : 0.02);
    if (tag === 'leg') return iron(q, 0.1);
    if (tag === 'strap') return strapped(q, 0.08);
    // Where he lay on it.
    const lay = hypot(x / 6.4, (y - 1) / 12.4);
    return lay < 0.36 + 0.6 * vnoise(x * 0.3, y * 0.24, 0, 1531) ? toneAt(STAIN, lit(q, -0.1 + (wave(x, 4.6) > 0.44 ? -0.3 : 0))) : oak(q, x, y);
  },
});
/** One of its straps, undone. */
export const STRAP = 9;
const strap = () => ({ K: 1.7, box: [-1.6, 1.6, -STRAP - 1.4, 0.8, -0.9, 0.9], blend: 0, core: LEATHER[0], shapes: [slab('strap', [0, -STRAP / 2, 0], [1, STRAP / 2 + 0.3, 0.36], 0.1, H), slab('buckle', [0, -STRAP, 0], [1.4, 1.1, 0.6], 0.2, H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'buckle' ? iron(q, 0.24) : wave(q.y, 2) < 0.12 && abs(q.x) < 0.3 ? DARK : strapped(q, 0.1)) });

/* ------------------------------------------------------------ when it comes undone ------------------------------------------------------------ */

/** A length of cord with nothing to hold. */
const loose = () => ({ K: 1.8, box: [-1.4, 1.4, -7.2, 0.7, -1.4, 1.4], blend: 0, core: CORD[0], shapes: [path('cord', [[0, 0.2, 0], [0.4, -2.4, 0.3], [-0.3, -4.6, 0], [0.4, -6.6, 0.2]], 0.52, 0.4, H)], paint: (q) => (q.d > 0 ? 0 : roped(q, q.y)) });
/** What there is between his left arm and the rest of him, with the cord drawn tight across it. */
const gap = () => ({
  K: 1.8, box: [-4, 4, -4, 4, -4, 4], blend: 0.2, core: 0x3f94ff, skin: 99,
  shapes: [ell('light', [0, 0, 0], [2.6, 2.4, 2.4])],
  paint: (q) => (q.d > 0 ? 0 : SPARK[vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 1533) > 0.55 ? 1 : 3]),
});
/** What he pulls out of the floor and the furniture when the rods are alight. */
const nail = () => ({ K: 1.6, box: [-0.8, 0.8, -1.8, 1.8, -0.8, 0.8], blend: 0, core: IRON[2], shapes: [path('nail', [[0, -1.6, 0], [0, 1.2, 0]], 0.24, 0.42, H), slab('nail', [0, 1.3, 0], [0.7, 0.3, 0.7], 0.1, H)], paint: (q) => (q.d > 0 ? 0 : metal(IRON, q, 0.46)) });

/** A length of lightning: one by one by one. */
const arc = () => ({ K: 2, box: [-0.5, 0.5, -0.5, 0.5, -0.5, 0.5], blend: 0, core: SPARK[1], skin: 99, shapes: [slab('arc', [0, 0, 0], [0.5, 0.5, 0.5], 0, H)], paint: (q) => (q.d > 0 ? 0 : SPARK[1]) });

/* ------------------------------------------------------------ and when it is over ------------------------------------------------------------ */

const gone = (tag, make, box, k = 1.5) => () => ({ K: k, box, blend: 0.6, core: 0x86d0ff, skin: 99, shapes: make, paint: (q) => (q.d > 0 ? 0 : SPARK[q.tag === 'hair' ? 0 : q.ny > 0.3 ? 1 : 2]) });
/** One of the three of them was a horse. At a gallop. */
const ghost = gone('ghost', [
  loft('coat', 'z', [[-5.4, 0, 9.6, 1.6, 1.6, 1.8], [-3, 0, 9.8, 2.2, 2.2, 2.2], [1.4, 0, 9.4, 1.9, 1.9, 2.1], [4.4, 0, 9.8, 1.7, 2, 2]]), path('coat', [[0, 10.4, 4], [0, 13.4, 7.4]], 1.8, 1.2), path('coat', [[0, 13.8, 7.4], [0, 12, 11]], 1.25, 0.8), ...both((s) => [path('coat', [[s * 0.6, 14.4, 7], [s * 0.9, 16, 6.8]], 0.5, 0.2)]),
  path('hair', [[0, 14.8, 6.4], [0, 12.8, 3.6], [0, 11.8, 1.6]], 0.8, 0.5), path('hair', [[0, 11, -5.6], [0, 11.8, -8.4], [0, 10.4, -11.4]], 0.9, 0.4),
  path('coat', [[-1, 9, 4.4], [-1, 7.8, 8], [-1, 4.6, 10.4]], 1.05, 0.6), path('coat', [[1, 9, 4.2], [1, 6.4, 7], [1, 6, 3.8]], 1.05, 0.6), path('coat', [[-1, 9.4, -5], [-1, 6.4, -7], [-1, 4, -10.6]], 1.3, 0.6), path('coat', [[1, 9.4, -4.6], [1, 6, -5], [1, 3.4, -8.4]], 1.3, 0.6),
], [-2.8, 2.8, 2.4, 17, -12.6, 12.8]);
/** And two were men. */
const soul = gone('soul', [ell('coat', [0, 0, 0], [1.5, 1.5, 1.5]), path('coat', [[0, 0.4, 0], [0.4, 3, -0.3]], 1.2, 0.15)], [-2.2, 2.2, -2, 3.8, -2.2, 2.2]);

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const PIECES = {
  chest, collar, tip, heart, hips, skirts, tail0, tail1, head, jaw, eye, button, earL, hank, armR, foreR, handR, fistR, armL, foreL, handL, fistL,
  thighR, shinR, footR, thighL, shinL, footL, board, strap, loose, gap, nail, arc, ghost, soul,
};
let form = null;
export function patchworkForm() {
  return (form ||= joinForms([], PATCH_U, Object.entries(PIECES).map(([k, make]) => [k, () => carveForm(make())])));
}
