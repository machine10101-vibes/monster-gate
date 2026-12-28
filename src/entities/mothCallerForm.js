import { carveForm, clamp01, ell, hoop, joinForms, loft, pair, path, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * A Moth-Caller of the Loomdeep, carved in pieces over the kit's man. A silk moth, as tall as a house door and a half, in what the temple's
 * priests left hanging when they went: a robe the blue of the moon with holes eaten in it, a sash, and down the front of that the moon
 * from new to full. It has a white ruff and two plumes, eyes with nothing in them but the light it is carrying, four wings folded down
 * its back with an eye on each, and four hands: with the lower two it prays, because that is what the priests did with theirs. The paper
 * lantern was the temple's; the branch it hangs from is mulberry. One unit is MOTH_U metres; +z is the way it faces.
 */
const { abs, atan2, floor, hypot, max, min, PI, sin } = Math;
export const MOTH_U = 0.034;
export const MOTH_BONES = { hip: 24.4, waist: 1.4, neck: [0, 13.4, 1.2], shoulder: [5.2, 10.4, 0], arm: 9.2, grip: 9.8, wrist: 9.4, leg: [2.5, 0, 0], thigh: 11.2, shin: 10.8, sole: 2.4 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const FLUFF = [0x4e4658, 0x7a7082, 0xa69ca8, 0xccc3c8, 0xe6dfdc];
const ROBE = [0x20274a, 0x2e3968, 0x41508a, 0x5a6ca8, 0x7a8cc4, 0xa2b0de];
const SASH = [0x0b0819, 0x151030, 0x231b4c, 0x382c70];
const LINING = [0x0e1020, 0x1a1e38, 0x272d52, 0x36406e];
const SILVER = [0x1b1d28, 0x343848, 0x585e72, 0x868da0, 0xbac0cc, 0xeceff2];
const SKIN = [0x2e2430, 0x4a3a48, 0x6c5864, 0x947c82, 0xb8a29e];
const DUSK = [0x35202e, 0x55374a, 0x785368, 0x9a7484, 0xbc9a9e];
const BUFF = [0x5a3a3a, 0x7c5248, 0x9e6e56, 0xbc8e6c, 0xdcb890];
const WINE = [0x2c1420, 0x4a2032, 0x6c3044, 0x8c4a58];
const WOOD = [0x1d1512, 0x33261e, 0x4e3c2e, 0x6e5742, 0x90755a];
const EYE = [0x07050d, 0x120c22, 0x20163c, 0x382a66];
const OCHRE = 0xd08a2c;
/** What the lantern has in it, and what looks out of the eyes on the wings. */
const MOON = [0xffffff, 0xd4e6ff, 0x8cb8ff, 0x5676e0, 0x3a3f9c].map((c) => c | GLOW);
const DARK = 0x0a0812;

const wave = (v, n = 1) => abs(((((v * n) % 1) + 1) % 1) - 0.5) * 2;
const silver = (q, more = 0) => toneAt(SILVER, lit(q, more, { base: 0.5, top: 0.32, front: 0.12, fold: 0.5, mottle: 0.12, size: 1.1 }));
const robeC = (q, more = 0) => cloth(ROBE, q, more, { base: 0.56, top: 0.2, front: 0.06, fold: 0.2 });
const sashC = (q, more = 0) => cloth(SASH, q, more, { base: 0.5, top: 0.24, fold: 0.4 });
const skinC = (q, more = 0) => toneAt(SKIN, lit(q, more, { base: 0.52, top: 0.24, fold: 0.4 }));
/** Fur lies in locks: `u` across them. */
const furC = (q, u, more = 0) => toneAt(FLUFF, 0.42 + 0.34 * (vnoise(u * 1.3, q.y * 0.3, 2, 971) - 0.3) + 0.22 * q.ny + 0.08 * q.nz + more);
const inward = (q) => q.nx * q.x + q.nz * (q.z + 0.6) < -0.2 * hypot(q.x, q.z);
/** Holes, where its children have been at the cloth: [round, up, how big]. */
const eaten = (list) => (x, y, z) => { const a = atan2(x, z); const r = hypot(x, z); let d = 9; for (const [w, h, s] of list) { let t = a - w; t -= 2 * PI * Math.round(t / (2 * PI)); d = min(d, hypot(t * r, y - h) - s); } return d; };
const H = { hard: true };
const K = 1.8;
const FINE = 2.3;

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const TRUNK = loft('robe', 'y', [[-2.6, 0, 0, 3.7, 2.7, 2.7], [1, 0, 0, 3.5, 2.6, 2.6], [4.6, 0, 0, 4.2, 3.1, 3.1], [8.6, 0, 0.1, 5, 3.2, 3.4], [11.6, 0, 0.3, 4.6, 2.7, 3.2], [13.6, 0, 0.8, 2.6, 2, 2.3]]);
const RUFF = loft('ruff', 'y', [[5.4, 0, 0, 6.6, 4.5, 5], [8.4, 0, 0, 8.3, 5.6, 6], [11, 0, 0.1, 8, 5.5, 6], [13.2, 0, 0.4, 6.4, 4.9, 5.4], [15.2, 0, 0.8, 4.4, 4, 4.4], [16.4, 0, 0.9, 2.6, 2.8, 3]]);
/** Two rows of locks: how far down each reaches. */
const locks = (a, y) => 0.75 * (wave(a, 9 / PI) - 0.5) * clamp01((13 - y) / 4) + 0.4 * vnoise(a * 6, y * 0.3, 1, 973);
const ruffEnd = (a) => 6 + 2.6 * wave(a, 9 / PI) ** 1.4 + 0.8 * vnoise(a * 4, 0, 1, 974);
const chest = () => ({
  K, box: [-9.8, 9.8, -3, 17, -8, 7.6], blend: 0.7, shell: 0.3, core: ROBE[0],
  shapes: [
    worked(TRUNK, (x, y, z) => 0.2 * sin(atan2(x, z) * 8) * clamp01((8 - y) / 5)),
    { tag: 'ruff', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(RUFF.d(x, y, z) - locks(a, y), ruffEnd(a) - y); } },
    // The sash, twice round, and the knot of it.
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.55) - 0.5, abs(y - 0.6) - 2.2) }, ell('knot', [0, 0.6, 3.9], [1.7, 1.3, 0.9], H), pair(ell('knot', [2, 0.8, 3.6], [1.2, 1, 0.7], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ruff') {
      const a = atan2(x, z);
      const e = y - ruffEnd(a);
      // A grey ring round it, as silk moths have.
      return e < 0.7 ? FLUFF[1] : furC(q, a * 5, y > 13.4 ? 0.12 : abs(y - 11.4 - 0.8 * wave(a, 9 / PI)) < 0.7 ? -0.26 : 0.06);
    }
    if (tag === 'knot') return sashC(q, 0.2);
    if (tag === 'sash') return abs(abs(y - 0.6) - 1.8) < 0.34 ? silver(q, 0.1) : abs(y - 0.6) < 0.3 ? SASH[0] : sashC(q, 0.1);
    return robeC(q, 0.04);
  },
});

const hips = () => ({
  K, box: [-5.2, 5.2, -5, 2, -5, 5], blend: 0.7, core: ROBE[0],
  shapes: [loft('robe', 'y', [[-4.6, 0, 0, 4.2, 3.2, 3.4], [-1, 0, 0, 4, 3, 3], [1.6, 0, 0, 3.6, 2.6, 2.7]])],
  paint: (q) => (q.d > 0 ? 0 : robeC(q, -0.2)),
});

/** To the floor, in folds, and longer behind. */
const HEM = -23;
const BELL = loft('robe', 'y', [[HEM - 1, 0, -1.2, 9, 7, 9.6], [-17, 0, -0.7, 7.3, 5.8, 7], [-9, 0, -0.1, 5.7, 4.7, 5.1], [-2.6, 0, 0, 4.6, 3.8, 3.8], [0.8, 0, 0, 4, 3, 3.1]]);
const PLEATS = 12;
const HUNG = worked(BELL, (x, y, z) => (0.7 * sin(atan2(x, z) * PLEATS) + 0.2 * sin(atan2(x, z) * 5 + 1)) * clamp01(-y / 14));
const hemAt = (x, z) => { const a = atan2(x, z); return HEM + 1.8 * wave(a, 7 / PI) * (0.4 + vnoise(a * 3, 1, 2, 977)); };
const HOLES = eaten([[0.92, -15.4, 1.5], [1.26, -18.6, 0.95], [2.1, -13.4, 1.4], [-0.98, -17.6, 1.5], [-0.72, -14, 0.8], [-2.3, -15.4, 1.4]]);
const PANEL = 2.7;
const panel = (y) => PANEL - y * 0.045;
/** The moon down the front of it, as she fills: how high each stands, and how much of her there is. */
const PHASES = [[-4.6, 0.3], [-9.2, 0.62], [-13.8, 1], [-18.2, 2]];
const phase = (x, y) => { for (const [h, k] of PHASES) { const r = hypot(x, y - h); if (r < 1.62) return k > 1.9 || hypot(x + 2 * k * 0.92, y - h) > 1.7 - 0.12 * k ? 1 : 2; if (r < 2.05) return 3; } return 0; };
const skirts = () => ({
  K: 1.7, box: [-10.6, 10.6, HEM - 0.4, 1.2, -12, 9.4], blend: 0.2, core: LINING[1],
  shapes: [
    { tag: 'robe', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) + 0.3) - 0.76, y - 0.7, hemAt(x, z) - y, -HOLES(x, y, z)) },
    { tag: 'panel', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 1.05) - 0.42, abs(x) - panel(y), y - 0.4, HEM + 1.9 + 0.5 * (panel(y) - abs(x)) - y, -z) },
    // The ends of the sash, down its back.
    ...[-1, 1].map((s) => { const p = path('tail', [[s * 1, 0, -4], [s * 2, -6, -6.2], [s * 2.8, -14.6, -8.6]], 1.3, 1.5, { hard: true, flat: 0.34 }); return p; }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tail') return y < -13.4 ? silver(q) : sashC(q, 0.14);
    if (tag === 'panel') {
      const w = panel(y) - abs(x);
      if (w < 0.55 || y < HEM + 2.6 + 0.5 * w) return silver(q, 0);
      const p = phase(x, y);
      return p === 1 ? SILVER[5] : p === 2 ? SASH[0] : p === 3 ? SILVER[2] : sashC(q, 0.02);
    }
    if (inward(q)) return toneAt(LINING, lit(q, -0.1));
    if (HOLES(x, y, z) < 0.62) return ROBE[1];
    const v = y - hemAt(x, z);
    if (v < 0.6) return ROBE[1];
    if (abs(v - 2) < 0.36) return silver(q, -0.1);
    return robeC(q, 0.14 * sin(atan2(x, z) * PLEATS) + 0.08 - 0.22 * clamp01((-y - 17) / 6));
  },
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const EYES = [3.45, 4.7, 2.1];
const SCALP = ell('fur', [0, 5, -0.2], [4.3, 4.5, 4.1]);
export const PLUME_AT = [1.5, 8.6, 2];
export const PALP_AT = [0.85, 1.7, 3.5];
const head = () => ({
  K: 2.2, box: [-6.8, 6.8, -3, 12.4, -5.4, 6.4], blend: 0.5, core: FLUFF[0],
  shapes: [
    worked(SCALP, (x, y, z) => 0.5 * vnoise(atan2(x, z) * 5, y * 0.4, 1, 981) + (y > 8 ? 0.5 * wave(atan2(x, z), 6 / PI) : 0)),
    ell('fur', [0, 3, 2.3], [2, 2.6, 2.4]), path('fur', [[0, -2.4, -0.6], [0, 1.4, -0.3]], 2.4, 2.8),
    pair(ell('eye', EYES, [2.75, 3.05, 2.85], H)),
    // What the priests wore on their brows, and it has put on the wrong way up.
    { tag: 'moon', hard: true, d: (x, y, z) => max(abs(z - 4 + 0.28 * (y - 8)) - 0.4, hypot(x, y - 10) - 2.1, 1.75 - hypot(x, y - 11.1)) }, { tag: 'band', hard: true, d: (x, y, z) => max(SCALP.d(x, y, z) - 0.75, abs(y - 7.9 - 0.12 * z) - 0.42) },
    // Its tongue, rolled up.
    hoop('coil', [0, 0.7, 4.9], 0.95, 0.36, 'x', H), ell('coil', [0, 0.7, 4.9], [0.36, 0.45, 0.45], H), path('coil', [[0, 1.6, 4.3], [0, 1.7, 5.2]], 0.38, 0.36, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'moon') return SILVER[5];
    if (tag === 'band') return silver(q, 0.06);
    if (tag === 'coil') return hypot(y - 0.7, z - 4.9) < 0.5 ? OCHRE : 0x6e3c22;
    if (tag === 'eye') {
      // Dark all through, and what they see is on them: the light, high up and forward.
      const [u, v, w] = [(abs(x) - EYES[0]) / 2.75, (y - EYES[1]) / 3.05, (z - EYES[2]) / 2.85];
      const g = hypot(u - 0.3, v - 0.42, w - 0.82);
      if (g < 0.26) return MOON[0];
      if (g < 0.42) return MOON[2];
      return EYE[v < -0.45 && w > 0.1 ? 3 : w < -0.1 ? 0 : hypot(u - 0.42, v + 0.28, w - 0.7) < 0.36 ? 3 : (floor(y * 1.6) + floor(z * 1.6 + x)) % 3 ? 1 : 2];
    }
    // A dark mask between its eyes, that comes to a point below.
    const e = hypot((abs(x) - EYES[0]) / 2.75, (y - EYES[1]) / 3.05, (z - EYES[2]) / 2.85);
    if (e < 1.14) return DUSK[0];
    return furC(q, atan2(x, z) * 5, z > 2 && abs(x) < 0.7 && y > 4.6 ? -0.24 : 0.1);
  },
});
/** One of the two soft horns that it feels its food with. */
const palp = () => ({
  K: FINE, box: [-1.4, 1.6, -1, 4.2, -1, 3.6], blend: 0.4, core: FLUFF[0],
  shapes: [path('fur', [[0, 0, 0], [0.1, 0.6, 1.4], [0.3, 2, 2], [0.4, 3.2, 1.8]], 0.95, 0.4)],
  paint: (q) => (q.d > 0 ? 0 : q.y > 2.4 ? DUSK[2] : furC(q, q.x * 2, 0.04)),
});
/** A plume: how long it is, and how it bends out. */
export const PLUME = 14;
const bow = (y) => 0.016 * y * y;
const plume = () => ({
  K: 2.1, box: [-3.4, 7.4, -1, PLUME + 0.8, -1, 1], blend: 0.1, core: DUSK[0],
  shapes: [
    path('quill', [[0, -0.6, 0], [bow(5), 5, 0], [bow(10), 10, 0], [bow(PLUME), PLUME, 0]], 0.55, 0.3, H),
    { tag: 'barb', hard: true, d: (x, y, z) => { const u = abs(x - bow(y)); const t = clamp01((y - 0.4) / PLUME); const wide = 3.1 * sin(PI * t ** 0.7) ** 0.7 + 0.1; return max(abs(z) - 0.34, u - wide, y - PLUME, 0.4 - y, 0.42 - wave(y - 0.62 * u, 0.6)); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'quill' ? FLUFF[4] : abs(q.x - bow(q.y)) > 2.1 ? BUFF[4] : BUFF[3]),
});

/* ------------------------------------------------------------ its arms ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-3.4, 3.4, -10.2, 3, -3.4, 3.4], blend: 0.8, shell: 0.3, core: ROBE[0],
  shapes: [worked(loft('robe', 'y', [[-9.4, 0, 0, 1.9, 2, 2], [-6, 0, 0, 1.9, 2, 2], [-2, s * 0.1, 0, 2.1, 2.2, 2.2], [1, 0, 0, 2, 2, 2], [2.2, 0, 0, 1.2, 1.4, 1.4]]), (x, y, z) => 0.18 * sin(atan2(x, z) * 5 + y * 0.5))],
  paint: (q) => (q.d > 0 ? 0 : robeC(q, 0.04)),
});
/** Thin, with the fur grown long at the wrist. */
const fore = () => () => ({
  K: 2, box: [-2.6, 2.6, -10.6, 2, -2.6, 2.6], blend: 0.5, shell: 0.3, core: SKIN[0],
  shapes: [loft('skin', 'y', [[-9.8, 0, 0, 0.85, 0.95, 0.9], [-5, 0, 0, 1.05, 1.15, 1.1], [0.8, 0, 0, 1.4, 1.5, 1.5]]), { tag: 'fur', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(hypot(x, z) - 1.3 - 0.75 * clamp01((-y - 3.6) / 3.4) * clamp01((y + 9.8) / 1.4 + 0.4) - 0.4 * wave(a, 3.5 / PI), y + 3.4, -9 + 1.1 * wave(a, 3.5 / PI) - y); } }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fur' ? furC(q, atan2(q.x, q.z) * 4, q.y < -8 ? -0.2 : 0.08) : skinC(q)),
});
/** A sleeve wide enough to fold its hands in, that hangs from the elbow whichever way it points. */
const SLEEVE = 12;
const FALL = loft('robe', 'y', [[-SLEEVE - 1, 0, -1.8, 3.5, 2.6, 3.8], [-7, 0, -1.1, 3, 2.4, 3.2], [-3, 0, -0.4, 2.5, 2.2, 2.5], [0.6, 0, 0, 2.05, 2.1, 2.1], [1.8, 0, 0, 1.5, 1.6, 1.6]]);
const sleeveEnd = (x, z) => -SLEEVE + 0.7 * max(0, z + 2.4) + 0.8 * wave(atan2(x, z), 3 / PI);
const BITES = eaten([[1.7, -7, 0.9], [2.6, -9, 0.75], [-1.9, -5.4, 0.7]]);
const sleeve = () => ({
  K, box: [-4.6, 4.6, -SLEEVE - 0.6, 2.2, -6.2, 3.6], blend: 0.2, core: LINING[0],
  shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => max(abs(worked(FALL, (a, b, c) => 0.26 * sin(atan2(a, c) * 6) * clamp01(-b / 6)).d(x, y, z) + 0.3) - 0.76, y - 1.4, sleeveEnd(x, z) - y, -BITES(x, y, z), z > 0.4 && y < -1.6 ? 1.3 * clamp01((-y - 1.6) / 5) + 0.3 - abs(x) : -9) }],
  paint(q) {
    if (q.d > 0) return 0;
    const v = q.y - sleeveEnd(q.x, q.z);
    if (inward(q)) return LINING[1];
    return v < 0.5 ? ROBE[1] : abs(v - 1.5) < 0.34 ? silver(q, -0.06) : robeC(q, 0.1 * sin(atan2(q.x, q.z) * 6) + 0.06);
  },
});
const handC = (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.82 ? DARK : skinC(q, 0.1));
const handR = () => ({ K: FINE, box: [-2.6, 2.6, -2.8, 2.4, -2.8, 2.8], blend: 0.5, core: SKIN[0], shapes: fist(1, 0.82), paint: handC });
/** The left is open, three fingers and a thumb, and long. Its palm looks along -x, toward it. */
const handL = () => ({
  K: FINE, box: [-3.4, 3.4, -8, 2, -3.4, 3.8], blend: 0.6, core: SKIN[0],
  shapes: [
    path('skin', [[0, 1.6, 0], [0, 0, 0]], 0.85, 0.9), ell('skin', [0, -1.2, 0], [0.7, 1.7, 1.25]),
    ...[-0.95, 0, 0.95].map((z) => path('finger', [[0, -2.2, z * 0.95], [0.1, -4.2, z * 1.45], [0.8, -6, z * 1.9], [1.7, -7 + abs(z) * 0.5, z * 2]], 0.46, 0.22, H)),
    path('finger', [[0.1, -0.6, 1], [0.6, -1.9, 2.3], [1.4, -3.2, 2.9]], 0.5, 0.26, H),
  ],
  paint: handC,
});
/** One of the lower two, from under the ruff: out, back in, and its palm against the other's before its breast. */
export const MID_AT = [3.6, 4, 2.4];
const mid = () => ({
  K: 2.1, box: [-4.4, 4, -4.6, 8.4, -1.6, 8.6], blend: 0.4, core: SKIN[0],
  shapes: [
    path('fur', [[0, 0.4, -0.2], [1.6, -1.6, 1], [2.2, -2.8, 2.6]], 1.05, 0.95), path('fur', [[2.2, -2.8, 2.6], [0.4, -1.2, 4.4], [-1.6, 0.6, 5.6]], 0.95, 1.05), hoop('cuff', [-1.9, 0.9, 5.7], 1, 0.4, 'x', H),
    path('skin', [[-2, 1, 5.7], [-2.7, 2.6, 6]], 0.75, 0.8), ...[[0, 6.1], [0.6, 7], [-0.6, 5.4]].map(([z, y]) => path('finger', [[-2.9, 2.8, 6 + z * 0.7], [-3.05, y - 1.6, 6.3 + z], [-3.05, y, 6.5 + z * 1.2]], 0.42, 0.24, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fur' ? furC(q, (q.x + q.z) * 1.6, -0.06) : q.tag === 'cuff' ? silver(q, 0.1) : handC(q)),
});

const thigh = () => () => ({ K: 1.5, box: [-3, 3, -12.2, 2.4, -3, 3], blend: 0.8, core: LINING[0], shapes: [loft('cloth', 'y', [[-11.4, 0, 0, 1.6, 1.7, 1.7], [-6, 0, 0, 1.9, 2, 2], [1, 0, 0, 2.2, 2.3, 2.3]])], paint: (q) => (q.d > 0 ? 0 : toneAt(LINING, lit(q))) });
const shin = () => () => ({ K: 1.6, box: [-2.6, 2.6, -11.6, 2, -2.6, 2.6], blend: 0.8, core: LINING[0], shapes: [loft('cloth', 'y', [[-10.8, 0, 0, 1.15, 1.2, 1.3], [-6, 0, 0, 1.4, 1.4, 1.7], [0.8, 0, 0, 1.6, 1.7, 1.6]])], paint: (q) => (q.d > 0 ? 0 : toneAt(LINING, lit(q))) });
/** In fur to the toes, and two hooks to hold on to a wall with. */
const foot = (s) => () => ({
  K: 2, box: [-2.4, 2.4, -2.6, 2, -2.8, 5], blend: 0.6, core: SKIN[0],
  shapes: [path('fur', [[0, 0.9, -0.2], [0, -0.8, 0.2]], 1.3, 1.5), path('fur', [[0, -1.2, -1], [s * 0.1, -1.2, 1.6]], 1.35, 1.2), ...[-0.8, 0.8].map((x) => path('hook', [[x, -1.4, 2], [x * 1.3, -1.2, 3.4], [x * 1.4, -2, 4.4]], 0.6, 0.24, H))].map((o) => cut(o, (x, y) => -2.41 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hook' ? SKIN[1] : furC(q, atan2(q.x, q.z) * 3, -0.06)),
});

/* ------------------------------------------------------------ its wings ------------------------------------------------------------ */

/** Corners taken off twice over. */
const round = (p, n = 2) => (n ? round(p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; }), n - 1) : p);
/** How far outside the outline `p` a place is; below zero within it. */
function outline(p) {
  return (u, v) => {
    let far = 1e9;
    let odd = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[j];
      const [ex, ey] = [bx - ax, by - ay];
      const t = clamp01(((u - ax) * ex + (v - ay) * ey) / (ex * ex + ey * ey));
      far = min(far, (u - ax - ex * t) ** 2 + (v - ay - ey * t) ** 2);
      if (ay > v !== by > v && u < (ex * (v - ay)) / ey + ax) odd = !odd;
    }
    return Math.sqrt(far) * (odd ? -1 : 1);
  };
}
/** Where they are set in, on its right: the fore one, and the hind one under it. `u` runs from the root to the end of a wing and `v` back from the edge that goes first. */
export const WING_AT = [[2.2, 11, -6.8], [2, 9.4, -5.9]];
const FORE = outline(round([[-1, -1], [7, -2.4], [17, -3.2], [25, -2.2], [31, 1.6], [32.4, 4.6], [28.4, 6.4], [25.6, 9.6], [24.4, 14], [22, 18.4], [16, 17.4], [9, 12.4], [2.6, 5], [-1, 2]]));
const HIND = outline(round([[-1, -1.6], [6, -4], [13, -3.8], [18.6, 0], [20.4, 6], [18, 10.6], [18.4, 13.6], [21.4, 15], [24.6, 15.2], [27, 16.8], [27, 19.6], [24.4, 20.6], [19.6, 19.6], [15, 17.4], [10.6, 14.4], [6, 10.2], [1, 4]]));
/** The eye on each: where it is, and how big. */
export const SPOTS = [[18.4, 6.8, 4.6], [11.6, 5.8, 4.8]];
const wing = (i) => () => {
  const shape = [FORE, HIND][i];
  const [su, sv, big] = SPOTS[i];
  return {
    K: 1.55, box: i ? [-21.4, 4.6, -28.4, 2, -1, 1] : [-19.2, 4, -33, 2, -1, 1], blend: 0.1, core: BUFF[0],
    shapes: [{ tag: 'wing', hard: true, d: (x, y, z) => max(abs(z) - (x > 0.8 - 0.02 * y || y > -3 ? 0.52 : 0.32), shape(-y, -x)) }],
    paint(q) {
      if (q.d > 0) return 0;
      const [u, v] = [-q.y, -q.x];
      const e = -shape(u, v);
      const r = hypot(u - su, v - sv) / big;
      // Black round the light, gold round that, and wine round it all.
      if (r < 0.17) return MOON[0];
      if (r < 0.4) return MOON[2];
      if (r < 0.62) return EYE[0];
      if (r < 0.8) return OCHRE;
      if (r < 0.92) return BUFF[4];
      if (r < 1.1) return WINE[0];
      const out = hypot(u, v);
      const a = atan2(v + 3, u + 3);
      if (out < 4.4) return furC(q, a * 6, 0.02);
      // Pale at the edge, then a dark band that goes in and out, then tan, and dark toward the root.
      const jag = 0.9 * wave(a, 7);
      if (e < 0.7) return WINE[1];
      if (e < 1.8) return BUFF[4];
      if (e < 3.1 + jag) return WINE[2];
      if (e < 3.8 + jag) return BUFF[4];
      if (out < 9.2 + 1.2 * jag) return out > 8.4 + 1.2 * jag ? WINE[0] : toneAt(WINE, 0.62 + 0.3 * vnoise(u, v, i, 992));
      return wave(a, 3.4) < 0.08 ? BUFF[1] : toneAt(BUFF, 0.62 - 0.05 * (e - 6) * 0.4 - 0.16 * vnoise(u * 0.5, v * 0.5, i, 991));
    },
  };
};

/* ------------------------------------------------------------ what it carries ------------------------------------------------------------ */

/** The branch, from its fist: the foot of it, the top, and where the lantern hangs. */
export const STAFF = { foot: -25, top: 32, lamp: [0, 26.6, 11.2] };
const TRAIL = [[0, STAFF.foot, 0], [0.6, -17, 0.3], [-0.4, -9, -0.2], [0, 0, 0], [0.3, 8, -0.3], [-0.5, 15.6, 0.3], [0.2, 23, -0.6], [0.2, 29, 0.8], [0, 31.6, 5], [0, 30.4, 9.4], [0, 27.4, 11.6], [0, 25.8, 10.6]];
const staff = () => ({
  K: 2, box: [-4.6, 4.6, STAFF.foot - 0.6, STAFF.top + 1, -4.4, 13], blend: 0.3, core: WOOD[0],
  shapes: [
    worked(path('wood', TRAIL, 1, 0.62, H), (x, y, z) => 0.16 * sin(atan2(x, z) * 3 + y * 0.7)), ...[[0.4, 11.6, 0, 1, 0.5, 0.4], [-0.4, 20, 0, -1, 0.7, -0.3], [0.3, -13, 0, 0.6, 0.6, -0.8]].map(([x, y, z, a, b, c]) => path('wood', [[x, y, z], [x + a * 1.8, y + b * 1.8, z + c * 1.8]], 0.62, 0.36, H)),
    // Silk where it holds it, silver at the foot, and somebody who has not come out yet.
    { tag: 'silk', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.36 - 0.1 * sin(y * 5), abs(y) - 4.4) }, hoop('silver', [0.3, STAFF.foot + 1.4, 0.1], 1, 0.5, 'y', { h: 1.6, hard: true }), hoop('silk', [0.1, 25.4, -0.2], 0.9, 0.4, 'y', H),
    path('silk', [[0.2, 25.2, -0.6], [-0.4, 23.6, -2.2]], 0.3, 0.26, H), ell('cocoon', [-0.5, 21.6, -2.6], [1.35, 2.3, 1.35], H),
    // Two leaves are still on it.
    ...[[[2.2, 12.5, 0.8], [3.8, 11, 1.8]], [[1, 31.2, 7.4], [2.6, 29.8, 8]]].map(([a, b]) => path('leaf', [a, [(a[0] + b[0]) / 2 + 0.3, (a[1] + b[1]) / 2 + 0.6, (a[2] + b[2]) / 2], b], 1.15, 0.3, { hard: true, flat: 0.4 })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'silver') return silver(q, 0.14);
    if (tag === 'silk') return toneAt(FLUFF, lit(q, wave(y * 0.8 + atan2(x, z) / 6.28) < 0.3 ? -0.3 : 0.1));
    if (tag === 'cocoon') return toneAt(FLUFF, lit(q, wave(y * 0.7 + 0.24 * atan2(x, z)) < 0.24 ? -0.2 : 0.16));
    if (tag === 'leaf') return q.shape.along(x, y, z) > 0.8 || q.ny < 0 ? 0x4a5426 : 0x74803a;
    return toneAt(WOOD, lit(q, wave(atan2(x, z) * 0.5 + y * 0.05) < 0.24 ? -0.3 : 0));
  },
});
/** The lantern, from what it hangs by: paper on nine hoops, with the temple's moon on it. */
export const LAMP = { mid: -8.4, wide: 4.5, low: -14, tassel: -18 };
const GLOBE = loft('paper', 'y', [[-13, 0, 0, 2.2, 2.2, 2.2], [-11.6, 0, 0, 3.8, 3.8, 3.8], [LAMP.mid, 0, 0, LAMP.wide, LAMP.wide, LAMP.wide], [-5.2, 0, 0, 3.8, 3.8, 3.8], [-3.8, 0, 0, 2.2, 2.2, 2.2]]);
const lantern = () => ({
  K: 2.1, box: [-5.4, 5.4, LAMP.tassel - 0.6, 1, -5.4, 5.4], blend: 0.1, core: MOON[2] & 0xffffff,
  shapes: [
    worked(GLOBE, (x, y) => 0.24 * wave(y, 0.78) - 0.12), path('cord', [[0, 0.4, 0], [0, -3.4, 0]], 0.3, 0.3, H),
    loft('cap', 'y', [[-4.4, 0, 0, 2.7, 2.7, 2.7], [-3.4, 0, 0, 2.2, 2.2, 2.2], [-2.6, 0, 0, 0.8, 0.8, 0.8]], H), loft('cap', 'y', [[LAMP.low, 0, 0, 1.4, 1.4, 1.4], [-12.6, 0, 0, 2.6, 2.6, 2.6]], H),
    path('tassel', [[0, LAMP.low, 0], [0, LAMP.tassel, 0]], 0.75, 1.05, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'cap') return silver(q, 0.04);
    if (tag === 'cord') return FLUFF[2];
    if (tag === 'tassel') return y > LAMP.low - 1 ? SILVER[4] : wave(atan2(x, z), 4 / PI) < 0.4 ? SASH[1] : SASH[3];
    // The moon, before and behind, and it is what is dark on it.
    if (abs(z) > 2) { const v = y - LAMP.mid; if (hypot(x, v) < 2.5 && hypot(x - 1.2, v - 0.5) > 2.1) return MOON[4]; }
    if (wave(y, 0.78) < 0.3) return MOON[3];
    const k = abs(y - LAMP.mid) / 4.6;
    return MOON[k < 0.4 ? 0 : k < 0.86 ? 1 : 2];
  },
});
const FLIT = [outline([[0, 0.9], [0.8, 1.9], [3.9, 3], [4.6, 2.3], [3.5, 0.3], [1.6, -0.5], [0, -0.5]]), outline(round([[0, -0.3], [1.8, -0.5], [2.9, -1.4], [2.4, -3], [1, -2.9], [0, -1.6]], 1))];
/** Half of one of the small white moths, flat, its nose along +z: `flit` beats it. */
const flit = () => ({
  K: 2.5, box: [-0.3, 5, -1, 1, -3.4, 3.6], blend: 0.1, core: MOON[1] & 0xffffff,
  shapes: [
    ell('body', [0, 0, -0.2], [0.72, 0.7, 2.2], H), path('body', [[0.2, 0.2, 1.6], [0.9, 0.3, 2.9]], 0.24, 0.2, H),
    { tag: 'wing', hard: true, d: (x, y, z) => max(abs(y) - 0.26, min(FLIT[0](x, z), FLIT[1](x, z))) },
  ].map((o) => cut(o, (x) => -x)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'body' ? MOON[4] : min(FLIT[0](q.x, q.z), FLIT[1](q.x, q.z)) > -0.5 && q.x > 1.4 ? MOON[2] : MOON[1]),
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, handL, handR, staff, lantern };
const TWINS = { palp, plume, mid, wing: wing(0), hind: wing(1), flit };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function mothCallerForm() {
  if (form) return form;
  const list = Object.entries({ ...ONCE, sleeve }).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(TWINS)) list.push([`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], MOTH_U, list));
}
