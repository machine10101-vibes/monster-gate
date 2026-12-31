import { carveForm, clamp01, ell, hoop, joinForms, loft, pair, path, slab, toneAt } from '../giantForm.js';
import { around, cut, fist, foreArm, lit, rucked, shin as shank, stud, trunk, upperArm, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BELLY, COPPER, GOLD, PLUM, SAND, SCALE, STEEL, TAN, belly, copper, dusk, gold, mail, plum, sand, scaly, steel, tan, wave, wound } from './viperPaint.js';

/**
 * The Dustviper Cutthroat, carved in pieces over the kit's man: a lean desert robber with the head and hood of a cobra, who has gone more
 * than half way over to it. Copper scales over his ribs, a plum sash, sand cloth wound round whatever has to be quiet, and a tail that came last.
 *
 * In his right hand a shamshir, on his left a buckler no bigger than a plate. One unit is VIPER_U metres; +z is the way he faces, the sword is on +x.
 */
const { abs, atan2, hypot, max, sin } = Math;
export const VIPER_U = 0.04;
export const VIPER_BONES = { hip: 23, waist: 1.5, neck: [0, 13, 0.4], shoulder: [6.1, 11.2, 0], arm: 8.4, grip: 9.4, wrist: 7.8, leg: [2.8, 0, 0], thigh: 10.8, shin: 10, sole: 2.2 };
export const JAW = [0, 7.5, 0.4];
/** Where the tail begins, and how far it is from each joint of it to the next. */
export const TAIL = { at: [0, 0.6, -2.6], long: [6.6, 6.4, 6.2, 6.8], r: [2.5, 2, 1.45, 0.95, 0.3] };
export const SWORD = { from: 2.6, point: 25.5, back: 6.4 };
const K = 1.9;
const FINE = 2.4;
const H = { hard: true };
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const SKULL = loft('skin', 'z', [[-3.6, 0, 8.6, 1.5, 1.4, 1.2], [-1.6, 0, 8.9, 3, 2, 1.5], [0.6, 0, 9, 3.5, 2.1, 1.5], [2.6, 0, 8.8, 3.2, 1.9, 1.3], [5, 0, 8.4, 2.4, 1.4, 1], [7.2, 0, 8, 1.7, 1, 0.75], [8.4, 0, 7.8, 0.9, 0.6, 0.55]]);
/** The hood: how wide it stands at a height, and how it is bowed. */
const WIDE = [[-4, 2.4], [-2, 4.8], [0.6, 8], [3.4, 9.8], [6.2, 9.4], [8.8, 7], [10.8, 4], [12.2, 1.6]];
const wide = (y) => { for (let i = 1; i < WIDE.length; i++) if (y <= WIDE[i][0]) { const [a, b] = [WIDE[i - 1], WIDE[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); } return 0; };
const bowed = (x, y) => -2.4 + 0.03 * x * x - 0.015 * (y - 3) ** 2;
const HOOD = { tag: 'hood', hard: true, d: (x, y, z) => max((abs(z - bowed(x, y)) - 0.62) * 0.9, (abs(x) - wide(max(-4, y))) * 0.72, -4 - y, y - 12.2) };
const head = () => ({
  K: 2.2, box: [-4.2, 4.2, -6, 12.4, -4.8, 9.2], blend: 0.8, core: SCALE[1],
  shapes: [
    SKULL, path('neck', [[0, -3.4, -0.6], [0, 1.5, -0.9], [0, 5, -1.7], [0, 8.2, -1.2]], 2.5, 2.2),
    // Brows like a lid half shut, and the pits before the eyes.
    pair(path('brow', [[2.9, 10.1, 0.4], [2.75, 10.2, 2.4], [1.9, 9.5, 4.3]], 0.75, 0.5)), pair(ell('eye', [2.75, 9.1, 2.6], [0.75, 0.8, 1], H)),
    // Two teeth outside the lip.
    pair(path('fang', [[1.35, 7.6, 6], [1.45, 6.4, 6.2], [1.35, 5.2, 5.7]], 0.42, 0.16, H)),
    // A band of copper round his brow, and a stone in it.
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(SKULL.d(x, y, z) - 0.2) - 0.34, abs(z - 0.1 + 0.1 * (y - 9)) - 0.62, 7.8 - y) }, ell('gem', [0, 11.35, 0.5], [0.75, 0.55, 0.9], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'fang') return y < 5.8 ? 0xfff8e0 : BELLY[4];
    if (tag === 'eye') return abs(z - 2.7) < 0.24 && y < 9.6 ? 0x120a04 : (hypot(z - 2.7, y - 9.1) < 0.7 ? 0xffd84a : 0xe08a1a) | GLOW;
    if (tag === 'band') return copper(q, 0.12);
    if (tag === 'gem') return q.ny > 0.6 ? PLUM[5] : PLUM[3];
    if (tag === 'neck') return z > -0.8 && abs(x) < 1.9 ? belly(q, y, 0, 1.5) : scaly(q, x + z, y, 0);
    // Under the eye it is pale; a dark stripe goes back from it.
    if (y < 7.9 + 0.1 * max(0, 3 - z) && z > 0) return toneAt(BELLY, lit(q, 0.04));
    if (abs(y - 9 + 0.16 * (z - 3)) < 0.5 && z < 2.2 && abs(x) > 2) return SCALE[0];
    if (hypot(abs(x) - 0.8, z - 7.7) < 0.36 && y > 7.9) return SCALE[0];
    if (abs(x) < 0.9 && z < 5 && wave(z, 2.2) < 0.5) return SCALE[5];
    return scaly(q, x, z, tag === 'brow' ? 0.14 : 0.04, { w: 1.4, h: 1.3 });
  },
});
/** By itself, for it goes in and out. */
const hood = () => ({
  K: 2.1, box: [-10.2, 10.2, -4.4, 12.6, -4.6, 2.2], core: SCALE[1], shapes: [HOOD],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const e = wide(max(-4, y)) - abs(x);
    if (z > bowed(x, y)) {
      // Inside, ribs of it from the neck out, pale in the middle and dark to the edge.
      if (e < 0.8) return SCALE[2];
      return abs(x) < 2.4 ? belly(q, y, 0.04, 1.6) : toneAt(BELLY, lit(q, (wave(y + 0.35 * abs(x), 1.8) > 0.66 ? -0.22 : 0) - 0.05 * max(0, abs(x) - 3), { base: 0.5, mottle: 0.05 }));
    }
    // The mark on the back of it, like a pair of eyes.
    const r = hypot(abs(x) - 4, y - 5.4);
    if (r < 1.1) return SCALE[0];
    if (r < 2.2) return GOLD[4];
    if (r < 2.9) return SCALE[0];
    if (abs(y - 2.7 + 0.2 * abs(x)) < 0.42 && abs(x) < 3.4) return GOLD[3];
    return scaly(q, x, y, e < 1 ? -0.16 : 0, { w: 1.6, h: 1.4 });
  },
});
const jaw = () => ({
  K: 2.4, box: [-3, 3, -1.8, 0.8, -2.4, 7.6], blend: 0.5, core: BELLY[1],
  shapes: [loft('low', 'z', [[-1.8, 0, -0.1, 2.2, 0.5, 1], [0.6, 0, -0.2, 2.6, 0.45, 1.1], [3.4, 0, -0.2, 2, 0.4, 0.9], [5.6, 0, -0.1, 1.3, 0.35, 0.7], [7.1, 0, 0, 0.6, 0.25, 0.4]])],
  paint: (q) => (q.d > 0 ? 0 : q.ny > 0.6 && abs(q.x) < 1.8 && q.z < 6 ? 0x8a2a38 : belly(q, q.z, -0.04, 1.6)),
});
/** It comes out of the front of his mouth, and is in two at the end. */
const tongue = () => ({
  K: 2.8, box: [-0.9, 0.9, -0.8, 0.8, -0.2, 4.6], core: 0x8a1c38,
  shapes: [path('t', [[0, 0, 0], [0, 0, 2.6]], 0.26, 0.24, H), pair(path('t', [[0.05, 0, 2.5], [0.32, 0.1, 3.4], [0.6, 0.3, 4.3]], 0.22, 0.18, H))],
  paint: (q) => (q.d > 0 ? 0 : q.z > 2.6 ? 0x3a0c1c : 0xa82848),
});

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

/** The coat of scales: where the edge of it is, at his neck and under his arms. */
const COAT = trunk('coat', 0.84, 0.84);
const top = (x, z) => (z > 0 ? 8.6 + 0.42 * abs(x) : 11.6);
const chest = () => ({
  K, box: [-8.4, 8.4, -3.2, 15.4, -5.8, 6.4], blend: 0.6, shell: 0.3, core: SCALE[0],
  shapes: [
    ...trunk('skin', 0.78, 0.78), ...COAT.map((s) => ({ ...cut(worked(s, () => 0.42), (x, y, z) => y - top(x, z)), hard: true })),
    // The hem of leather that the scales are sewn to, straps over the shoulder, a sash twice round him.
    pair(path('strap', [[4.2, 9.8, 3.2], [4.5, 12.6, 0], [4.2, 10.6, -3.6]], 0.9, 0.9, { hard: true, flat: 1.3 })), pair(ell('stud', [4.1, 9.6, 4], [0.7, 0.7, 0.5], H)),
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(hypot(x / 4.75, (z - 0.1) / 3.5) - 1) * 3.6 - 0.62 - 0.12 * sin(y * 4 + x), abs(y - 0.4 - 0.1 * x) - 1.5) },
    // His scarf, that he pulls up in a wind.
    ...[[12.6, 4.1, 3.3, 1.15], [13.7, 3.5, 3, 1]].map(([y, rx, rz, r], i) => worked(hoop('scarf', [0, y, 0], rx, r, 'y', { hard: true, sq: rz / rx }), (x, yy, z) => 0.16 * sin(atan2(x, z) * (5 + i) + yy * 2))),
    path('scarf', [[-2.6, 12.6, -3], [-3.4, 9, -4.6], [-3, 5.4, -4.9]], 0.95, 0.75, { hard: true, flat: 1.5 }),
    // A strap across him for the sword's sheath, and a row of little knives on it.
    path('belt', [[4.6, 11, 3], [1.2, 6.6, 4.5], [-3.6, 1.8, 3.7]], 0.62, 0.62, { hard: true }), ...[0.24, 0.45, 0.66].map((t) => path('knife', [[4.6 - 8.2 * t + 0.6, 10.9 - 9 * t, 4.5], [4.6 - 8.2 * t - 0.2, 8.4 - 9 * t, 4.7]], 0.5, 0.42, H)),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (q.d > 0) return 0;
    if (tag === 'coat') return y > top(x, z) - 0.7 ? tan(q, 0.1) : mail(q, around(q) * 4.6, y, 0.02);
    if (tag === 'strap') return tan(q, 0.04);
    if (tag === 'belt') return stud(x - y, 0, 1.8, 0.3) < 1 ? COPPER[4] : tan(q, 0.12);
    if (tag === 'stud') return copper(q, 0.2);
    if (tag === 'knife') return y > 9.8 - 9 * (4.6 - x) / 8.2 + 0.5 ? COPPER[4] : steel(q, 0.1);
    if (tag === 'sash') return plum(q, 0.14 * sin(y * 4 + x) + 0.03);
    if (tag === 'scarf') return sand(q, 0.12 * sin(atan2(x, z) * 5 + y * 2));
    return z > 0.6 && abs(x) < 4.6 ? belly(q, y, 0, 1.5) : scaly(q, x + z, y);
  },
});
const hips = () => ({
  K, box: [-5.6, 5.6, -5.4, 2.4, -4.8, 4.8], blend: 0.9, core: TAN[0],
  shapes: [loft('cloth', 'y', [[-5, 0, 0, 4.1, 3, 3.2], [-1.5, 0, 0, 4.4, 3.1, 3.4], [2, 0, 0, 3.8, 2.9, 2.9]])],
  paint: (q) => (q.d > 0 ? 0 : dusk(q)),
});
/** Scales to the thigh at his sides and behind, the two ends of the sash before, and a cloth between them. */
const FLARE = loft('x', 'y', [[-12, 0, -0.2, 7.2, 5.7, 5.8], [-6, 0, 0, 6.4, 5, 5.1], [-1, 0, 0, 5, 3.7, 3.9], [1.6, 0, 0, 4.4, 3.3, 3.4]]);
const skirts = () => ({
  K: 1.8, box: [-7.8, 7.8, -14.6, 2, -6.8, 6.6], blend: 0.2, core: COPPER[1],
  shapes: [
    { tag: 'flap', hard: true, d: (x, y, z) => { const a = abs(atan2(x, z)); return max(abs(FLARE.d(x, y, z)) - 0.5, y - 1.4, -8.4 - y - 0.6 * abs(sin(a * 5)), 0.62 - a + 0.02 * y, a > 2.7 ? (a - 2.62) * 5 : -9); } },
    { tag: 'cloth', hard: true, d: (x, y, z) => max(abs(FLARE.d(x, y, z) + 0.8 + 0.2 * sin(x * 2.4)) - 0.42, y - 1, -12.4 + 0.5 * abs(x) - y, abs(x) - 2.9, 0.4 - z) },
    // The knot is on his left, and both its ends hang.
    ell('sash', [-4.3, 0.2, 2.4], [1.4, 1.2, 1.2], H), path('sash', [[-4.4, -0.4, 2.8], [-5.2, -5, 4.2], [-5.4, -10.4, 4.9]], 0.75, 1.15, { hard: true, flat: 1.2 }), path('sash', [[-4, -0.4, 3], [-3.9, -4, 4.6], [-3.7, -8, 5.2]], 0.7, 1.05, { hard: true, flat: 1.2 }),
    // What he has been paid.
    ell('purse', [4.9, -3.6, 2.8], [1.4, 1.7, 1.3], H), ell('tie', [4.7, -1.8, 2.7], [0.8, 0.5, 0.8], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'sash') return y < -7 && (abs(y + (x < -4.6 ? 9.6 : 7.6)) < 0.4) ? GOLD[4] : plum(q, 0.1 * sin(x * 3 + y * 0.4));
    if (tag === 'purse') return tan(q, 0.14);
    if (tag === 'tie') return GOLD[3];
    if (tag === 'cloth') { const low = y + 12.4 - 0.5 * abs(x); return low < 1.1 || abs(abs(x) - 2.3) < 0.3 ? PLUM[3] : sand(q, 0.12 * sin(x * 2.4) - 0.04); }
    if (inward(q) && FLARE.d(x, y, z) < 0) return TAN[1];
    return mail(q, atan2(x, z) * 5.4, y, 0);
  },
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const pale = (q, s) => q.x * s < -0.5 && abs(q.z) < 1.3;
const arm = (s) => () => ({
  K, box: [-4.6, 4.6, -9.4, 4, -4, 4], blend: 0.8, shell: 0.2, core: SCALE[0],
  shapes: [
    ...upperArm('skin', s, 0.82),
    // On the shoulder of his sword arm three plates of copper, one under another; on the other a turn of cloth.
    ...(s > 0 ? [[0.8, 3.5, 3.4], [-1.2, 3.5, 3.3], [-3, 3.2, 3]].map(([y, rx, rz], i) => ({ tag: 'plate', i, y, hard: true, d: (x, yy, z) => { const e = hypot((x - 0.5) / rx, (yy - y) / (i ? 2.6 : 3), z / rz) - 1; return max(abs(e) * 2.7 - 0.42, y - 1.2 - yy, -x - 1.3); } }))
      : [path('wrap', [[-1.2, 0.8, 1.6], [-0.7, -1.4, 0]], 2.3, 2.45, H)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'plate') return q.y < q.shape.y - 0.75 ? COPPER[5] : inward(q) ? COPPER[0] : copper(q, 0.06);
    if (q.tag === 'wrap') return wound(q, around(q), q.y * 1.1);
    return pale(q, s) ? belly(q, q.y, 0, 1.6) : scaly(q, around(q) * 2.2, q.y, 0.02);
  },
});
const fore = (s) => () => ({
  K: 2, box: [-3, 3, -8.8, 2, -3, 3.4], blend: 0.6, core: SCALE[0],
  shapes: [
    ...foreArm('skin', 0.84), worked(loft('wrap', 'y', [[-7.8, 0, 0, 1.3, 1.45, 1.35], [-5, 0, 0, 1.7, 1.8, 1.7], [-2.4, 0, 0, 1.98, 2.02, 1.95]], H), (x, y, z) => 0.14 * sin((y + 0.28 * atan2(x, z)) * 3.7)),
    ...(s > 0 ? [{ tag: 'guard', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.2 - 0.06 * (y + 5)) - 0.36, abs(y + 4.8) - 2.1, -x - 0.2) }] : []),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'guard') return abs(abs(q.y + 4.8) - 1.8) < 0.4 ? GOLD[3] : copper(q, 0.08);
    if (q.tag === 'wrap') return wound(q, around(q), q.y);
    return scaly(q, around(q) * 2, q.y, 0.02);
  },
});
const hand = (s) => () => ({
  K: FINE, box: [-2.4, 2.4, -2.8, 2.4, -2.6, 2.6], blend: 0.4, core: SCALE[0], shapes: fist(s, 0.86),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? (wave(q.y + q.x, 1) < 0.2 ? SCALE[1] : toneAt(SCALE, lit(q, 0.12))) : scaly(q, q.z, q.y, 0.04, { w: 1.2, h: 1.1 })),
});
/** Trousers cut wide enough to run in, tied under the knee. */
const thigh = (s) => () => ({
  K: 1.7, box: [-4.2, 4.2, -12, 2.4, -4.2, 4.2], blend: 0.9, core: SAND[0],
  shapes: [worked(loft('cloth', 'y', [[-11.4, 0, 0, 2.2, 2.4, 2.2], [-8.4, 0, 0, 2.9, 3, 2.8], [-4, s * 0.1, 0, 2.8, 2.9, 3], [1.4, 0, 0, 2.5, 2.7, 2.9]]), (x, y, z) => 0.2 * sin(atan2(x, z) * 6 + y * 0.25))],
  paint: (q) => (q.d > 0 ? 0 : dusk(q, 0.04 + 0.14 * sin(atan2(q.x, q.z) * 6 + q.y * 0.25))),
});
const shin = () => () => ({
  K: 1.9, box: [-3.2, 3.2, -10.8, 2.4, -3.4, 3.2], blend: 0.7, core: SAND[0],
  shapes: [
    ...shank('skin', 0.78), rucked(loft('cloth', 'y', [[-2.6, 0, 0, 1.9, 2.1, 2.1], [-1, 0, 0, 2.4, 2.6, 2.4], [1.6, 0, 0, 2.2, 2.4, 2.2]]), 0, 2.6, 0.2),
    worked(loft('wrap', 'y', [[-9.8, 0, 0, 1.4, 1.45, 1.5], [-6, 0, 0, 1.7, 1.7, 2], [-2.4, 0, 0, 1.95, 1.95, 2.1]], H), (x, y, z) => 0.14 * sin((y + 0.28 * atan2(x, z)) * 3.7)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cloth') return dusk(q, 0.04);
    return q.tag === 'wrap' ? wound(q, around(q), q.y) : scaly(q, around(q) * 2, q.y);
  },
});
/** Three toes with claws to them, in what is left of a sandal. */
const foot = (s) => () => ({
  K: 2, box: [-3, 3, -2.4, 2, -3, 6.8], blend: 0.6, core: SCALE[0],
  shapes: [
    path('skin', [[0, 1.4, 0], [0, -0.6, -0.1]], 1.35, 1.5), loft('skin', 'z', [[-2.2, 0, -1, 1, 0.9, 0.9], [-0.6, 0, -0.7, 1.5, 1.2, 1.2], [2, s * 0.1, -1, 1.8, 1.1, 0.9], [3.4, s * 0.1, -1.2, 1.7, 0.8, 0.8]]),
    ...[-1.25, 0, 1.25].flatMap((x, i) => [path('skin', [[x * 0.8, -1.2, 3], [x * 1.25, -1.3, 4.2 - (i !== 1) * 0.5]], 0.82, 0.62), path('claw', [[x * 1.25, -1.35, 4.2 - (i !== 1) * 0.5], [x * 1.35, -1.85, 5.2 - (i !== 1) * 0.5]], 0.42, 0.2, H)]),
    slab('sole', [s * 0.1, -2, 1], [1.7, 0.24, 2.7], 0.2), path('thong', [[-1.7, -1.2, 1.4], [0, 0.2, 1.7], [1.7, -1.2, 1.4]], 0.34, 0.34, H), hoop('thong', [0, 0.5, -0.1], 1.45, 0.34, 'y', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'claw') return q.z > 4.6 ? 0x1a1410 : BELLY[2];
    if (q.tag === 'sole' || q.tag === 'thong') return tan(q, 0.1);
    return scaly(q, q.x, q.z, 0.02, { w: 1.3, h: 1.2 });
  },
});
/** One length of his tail, back from its joint: scales above, with a dark saddle, and plates beneath. */
const tail = (i) => () => {
  const [a, b, long] = [TAIL.r[i], TAIL.r[i + 1], TAIL.long[i]];
  return {
    K: i > 1 ? 2.2 : 1.9, box: [-a - 0.6, a + 0.6, -a - 0.6, a + 0.6, -long - 0.8, a * 0.8], blend: 0.4, core: SCALE[0], shapes: [path('skin', [[0, 0, 0], [0, 0, -long]], a, b)],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.ny < -0.5) return belly(q, q.z, 0.06, 1.5);
      if (q.ny > 0.35 && wave(q.z + 0.5 * abs(q.x), long) < 0.36) return scaly(q, q.x * 1.4, q.z, -0.26);
      return scaly(q, atan2(q.x, q.y) * a, q.z, 0.05, { w: 1.4, h: 1.3 });
    },
  };
};

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

const along = (y) => clamp01((y - SWORD.from) / (SWORD.point - SWORD.from));
const mid = (y) => 0.5 - (SWORD.back + 0.5) * along(y) ** 2.1;
/** From the middle of its grip up: the edge is ahead, and the point of it a hand's breadth behind that. */
const sword = () => ({
  K: 2.9, box: [-1.8, 1.8, -4, 26, -8, 4], blend: 0.15, core: STEEL[1],
  shapes: [
    { tag: 'blade', hard: true, d(x, y, z) { const t = along(y); const w = 1.05 + 0.5 * t * (1 - t) * 4 * t; const v = (z - mid(y)) / (1 + 0.55 * t); const tip = max(0, (t - 0.78) / 0.22); return max(abs(x) - 0.44 + 0.14 * clamp01(v), v - w * (1 - 0.72 * tip * tip), -w * (1 - 0.86 * tip * tip) - v, SWORD.from - y, y - SWORD.point); } },
    path('grip', [[0, -2.2, -0.1], [0, 0, 0.15], [0, 2.4, 0]], 0.66, 0.62, H),
    path('copper', [[0, -2.2, -0.1], [0, -3, 0.3], [0, -3.1, 1.6]], 0.75, 0.6, H), path('copper', [[0, 2.8, -2.6], [0, 2.7, 0], [0, 2.8, 2.7]], 0.42, 0.42, H), pair(ell('copper', [0, 2.8, 2.9], [0.6, 0.65, 0.6], H)), ell('copper', [0, 2.8, -2.8], [0.6, 0.65, 0.6], H), slab('copper', [0, 3, 0], [0.7, 1.1, 1], 0.2),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'grip') return wave(y + 0.3 * z, 0.9) < 0.3 ? COPPER[3] : TAN[1];
    if (tag === 'copper') return hypot(y - 3.2, z) < 0.55 && abs(x) > 0.4 ? PLUM[4] : copper(q, 0.14);
    const v = (z - mid(y)) / (1 + 0.55 * along(y));
    // What is on the edge of it has dried there, green.
    if (v > 0.45) return y > 14 && wave(y * 0.9 + 3 * sin(y * 1.7), 3.4) < 0.42 ? 0x8ac046 : STEEL[5];
    if (y < 8.5 && abs(v) < 0.42) return wave(y, 1.5) < 0.4 ? GOLD[4] : STEEL[1];
    return abs(v + 0.25) < 0.2 ? STEEL[2] : v < -0.55 ? STEEL[3] : STEEL[4];
  },
});
const R = 5.2;
/** The buckler, faced along +z and held by the middle: a snake asleep on the boss of it. */
const buckler = () => ({
  K: 2.1, box: [-6, 6, -6, 6, 0.4, 5.4], blend: 0.2, core: COPPER[0],
  shapes: [
    { tag: 'dish', hard: true, d: (x, y, z) => { const r = hypot(x, y); return max(abs(z - 2.6 + 0.045 * r * r) - 0.44, r - R); } }, hoop('rim', [0, 0, 1.45], R - 0.15, 0.55, 'z', H), ell('boss', [0, 0, 2.6], [2.1, 2.1, 1.7], H),
    path('snake', [[2.9, 0.4, 2.5], [2, 2.3, 2.6], [-0.4, 3.1, 2.5], [-2.7, 1.8, 2.5], [-2.9, -0.9, 2.5], [-1, -2.9, 2.6], [1.6, -2.4, 2.7], [1.2, -0.3, 4.1], [0, 0.3, 4.6]], 0.42, 0.62, H), path('grip', [[0, 2.6, 1.6], [0, 1.6, 0.8], [0, -1.6, 0.8], [0, -2.6, 1.6]], 0.42, 0.42, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    const r = hypot(x, y);
    if (tag === 'snake') return wave(r + atan2(x, y) * 2, 1.2) < 0.4 ? SCALE[2] : SCALE[4];
    if (tag === 'rim') return wave(atan2(x, y), 0.42) < 0.24 ? COPPER[1] : gold(q, 0.02);
    if (tag === 'grip') return TAN[2];
    if (tag === 'dish' && q.nz < 0) return TAN[1];
    if (tag === 'dish' && stud(atan2(x, y) * 4.2, r - 4.2, 1.65, 0.34) < 1) return COPPER[5];
    return copper(q, tag === 'boss' ? 0.14 : 0.02);
  },
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, hood, jaw, tongue, sword, buckler };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function dustviperForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  TAIL.long.forEach((_, i) => list.push([`tail${i}`, () => carveForm(tail(i)())]));
  return (form = joinForms([], VIPER_U, list));
}
