import { BAKED, CIN_U, COLUMN, CRUST, DEEP, FIRE, HOT, RED, SCORCHED, WHITE, columnC, crust, flame, flameC, joinCinder, melt, molten, prism } from './cinderForm.js';
import { ell, hoop, less, lathe, loft, path, plates, slab, toneAt, vnoise } from './giantForm.js';
import { cut, fist, lit, palm, stud } from './manForm.js';

/**
 * Skorr, the Furnace Warden, carved in pieces of the stuff of src/entities/cinderForm.js. The mountain made him to keep its fire in,
 * and he is built like it: a barrel of slag that would burst if it were not hooped in black iron, a furnace in the belly of it with a
 * door on hinges (the one a hunter may carry off as a shield), a grate for a mouth and a flue out of the top of his head. An anvil is riveted
 * over each shoulder with fire standing on it, he goes on the clawed feet of a stove, and his maul is seven columns of
 * basalt strapped to a beam.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt, PI } = Math;

/** Each joint from the one it hangs on. */
export const WARDEN_BONES = {
  hip: 21.7, waist: 1.6, neck: [0, 13.4, 5.2], shoulder: [15.2, 12.2, -0.4], arm: 9.2, grip: 11.4, wrist: 11.4, leg: [6.4, 0, 0], thigh: 9, shin: 9.2, sole: 3.5,
};

/** Black iron: cold and smooth where the slag is brown and broken. */
const CAST = [0x08080a, 0x111114, 0x1d1d22, 0x2d2e35, 0x42444c, 0x5f626b, 0x8b8f99];
const SOOT = [0x070606, 0x100e0e, 0x1b1817, 0x2a2624, 0x3b3633];
const iron = (q, more = 0) => toneAt(CAST, lit(q, more, { base: 0.42, top: 0.24, front: 0.1, fold: 0.36, mottle: 0.12, size: 2.6 }));
/** Iron with the fire on the other side of it: `h` how hot, 0 to 1. */
const heated = (q, h, more = 0) => (h > 0.88 ? RED : h > 0.76 ? DEEP : h > 0.6 ? BAKED[3] : h > 0.42 ? BAKED[1] : iron(q, more - max(0, h) * 0.2));
/** The dome of a rivet in a row of them: how far it stands up. */
const dome = (u, v, step, r) => { const k = stud(u, v, step, r); return k < 1 ? 0.62 * r * sqrt(1 - k * k) : 0; };
const isStud = (u, v, step, r) => stud(u, v, step, r) < 1.05;

const SLABS = plates(8.2, 511, 0.8);
const SCALES = plates(6.8, 512, 1.05);

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const BARREL = loft('crust', 'y', [[-3.4, 0, 0, 8.6, 7, 6.8], [0, 0, 0, 11, 8.6, 8.4], [4.4, 0, 0.2, 12.9, 10, 9.6], [8.4, 0, 0, 13.4, 9.9, 10.2], [12.2, 0, -0.6, 12.4, 8.4, 9.8], [15, 0, -1.4, 9.2, 6, 7.8], [17.2, 0, -1.8, 5, 3.4, 4.6]]);
const BULK = [BARREL, ell('crust', [0, 12, -5], [9.6, 5.4, 6])];
/** How far (x, y, z) is from him, in the space of his chest: what an arm must stay out of. */
export const girth = (x, y, z) => min(...BULK.map((s) => s.d(x, y, z)));

/** The mouth of the furnace: an arch `w` to either side, from `low` up to where its round begins at `mid`. */
const arch = (x, y, w, low, mid) => max(y < mid ? abs(x) - w : hypot(x, y - mid) - w, low - y);
const MOUTH = { w: 4.7, low: 0.2, mid: 4.8 };
const mouth = (x, y) => arch(x, y, MOUTH.w, MOUTH.low, MOUTH.mid);
export const DOOR_Z = 11;
const HEARTH = { d: (x, y, z) => max(mouth(x, y), 0.6 - z) };
const FRAME = { tag: 'frame', hard: true, d: (x, y, z) => max(mouth(x, y) - 1.8 - (abs(z - DOOR_Z + 0.4) < 0.7 ? 0.35 : 0), z - DOOR_Z + 0.1, 4 - z) };
/** The three hoops round him, by how high the middle of each is: the upper two are riveted from halves, and may come apart. */
export const HOOPS = { hoopHi: 12.8, hoopMid: 5.2, hoopLo: -1.9 };
const HOOP_H = 1.2;
const around = (x, z) => atan2(x, z) * 12.6;
const HOOP_STEP = (12.6 * 2 * PI) / 18;

/** The two flues out of his back. */
const FLUE = (s) => [[s * 5.2, 5, -8.6], [s * 6.2, 10, -11.6], [s * 6.4, 16, -12.4], [s * 6, 25.4, -12.8]];
export const FLUE_TOP = [6, 25.8, -12.8];
const flues = [-1, 1].flatMap((s) => [
  path('flue', FLUE(s), 2.3, 2, { hard: true }),
  ...[[6.25, 11.4, -11.9, 2.9], [6.35, 17.4, -12.45, 2.75]].map(([x, y, z, r]) => hoop('collar', [s * x, y, z], r - 0.6, 0.55, 'y', { h: 1.5 })),
  hoop('rim', [s * 6, 25.2, -12.8], 2.15, 0.62, 'y', { h: 1.3 }),
]);
const chest = () => ({
  K: 1.62, box: [-14.6, 14.6, -3.8, 26.8, -16.4, 11.6], blend: 1.4, shell: 1, core: CRUST[0], skin: 1.3,
  shapes: [
    ...BULK.map((s) => less(s, HEARTH)), less(FRAME, HEARTH),
    // A strap from the door up to the hoop over it, a ring of iron for his neck to turn in, and the flues.
    slab('strap', [0, 12.2, 8.6], [1.5, 2, 1.8], 0.4), hoop('collar', [0, 14.2, 3.4], 5.6, 0.9, 'y', { h: 1.5 }), ...flues.map((s) => (s.tag === 'flue' ? cut(s, (x, y, z) => max(y - 25.4, 24 - y > 0 ? -9 : 1.3 - hypot(abs(x) - 6, z + 12.8))) : s)),
    ...[-1, 1].map((s) => slab('lug', [s * 6.9, 3, DOOR_Z - 1], [0.8, 1.1, 1.2], 0.3)),
  ],
  paint(q) {
    const { x, y, z, tag, d } = q;
    const hot = mouth(x, y);
    if (tag === 'crust' && !(hot < 0.7 && z > 0)) {
      const away = hypot(x / 11, (y - 4) / 9, (z - 6) / 12);
      return crust(q, SLABS, z < -4 ? 0.34 : 0.8 - away * 0.5, { rise: 1, gap: 0.36, more: -0.1 });
    }
    if (d > 0) return 0;
    if (hot < 0.7 && z > 0 && z < DOOR_Z - 0.7) return melt(q, 0.96 - hypot(x / 7, (y - 3.4) / 9) * 0.5 - max(0, z - 5) * 0.05);
    if (tag === 'frame') return heated(q, 0.8 - hot * 0.5, isStud(atan2(x, y - 4) * 6.2, hot - 1.1, 2.2, 0.5) ? 0.4 : 0.06);
    if (tag === 'flue') return y > 24 && hypot(abs(x) - 6, z + 12.8) < 1.6 ? DEEP : y < 7.4 ? BAKED[2] : toneAt(SOOT, lit(q, y > 21 ? -0.24 : 0.1, { mottle: 0.3 }));
    return iron(q, tag === 'rim' ? 0.24 : 0.1);
  },
});

/** The coals in him, heaped. */
const HEART_AT = [0, 1.4, 5.4];
const COALS = [[-2.6, 0.2, 1.6, 1.7], [0.4, 0.4, 2.2, 1.8], [2.9, 0.1, 1.5, 1.6], [-1.2, 1.6, 0.2, 1.9], [1.8, 1.7, -0.2, 1.8], [0, 2.7, -1.6, 1.7], [-3, 1, -1.4, 1.7], [3.2, 1.2, -1.6, 1.6]];
const heart = () => ({
  K: 1.7, box: [-4.8, 4.8, -1.8, 9.4, -4.6, 4.6], blend: 0.2, core: HOT & 0xffffff,
  shapes: [slab('bed', [0, -0.4, 0], [4.5, 1, 4.2], 0.3), ...COALS.map(([x, y, z, r], i) => ell('coal', [x, y, z], [r, r * 0.82, r], { rot: [i * 0.7, i * 1.3, i * 0.4], hard: true })), flame(-1.8, 1.8, -0.6, 5.6, 1.5, 0.5, 0.4, 1), flame(1.6, 2, -1, 6.6, 1.6, -0.4, 0.5, 2), flame(0, 1, 1, 3.8, 1.2, 0.2, 0.3, 3)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'flame') return flameC(q, 0.06);
    if (q.tag === 'coal') return q.ny > 0.5 && vnoise(q.x * 0.9, 0, q.z * 0.9, 521) > 0.5 ? BAKED[2] : melt(q, 0.86 - q.ny * 0.34);
    return melt(q, 0.92);
  },
});

/** The door, from the middle of its hinges: `Y` is where the arch of it begins, and it reaches `W` to either side of its middle. */
const [W, Y] = [5.5, 0];
export const DOOR_AT = [-W - 0.3, MOUTH.mid, DOOR_Z];
const LOW = MOUTH.low - MOUTH.mid - 0.6;
const door2 = (x, y, w = W, low = LOW, mid = Y) => arch(x - W - 0.3, y, w, low, mid);
const pane = (x, y) => door2(x, y, 3.1, -1.7, 0.5);
const STRAP_Y = -3.3;
export const HANDLE_AT = [2 * W - 0.9, -0.6, 2.4];
const door = () => ({
  K: 2, box: [-1.2, 12.2, -6.2, 6.4, -0.8, 3.4], blend: 0.2, core: CAST[0],
  shapes: [
    { tag: 'leaf', hard: true, d: (x, y, z) => max(door2(x, y), -pane(x, y), abs(z - 0.4) - 0.6) },
    // The border of it, the lip round the grate, the strap across it with the hinges on its end.
    { tag: 'edge', hard: true, d: (x, y, z) => { const e = door2(x, y); return max(e, -1.1 - e, abs(z - 0.7) - 0.9 - dome(atan2(x - W, y + 1) * 5, e + 0.55, 1.9, 0.46)); } },
    { tag: 'lip', hard: true, d: (x, y, z) => { const e = pane(x, y); return max(e - 1, 0.05 - e, abs(z - 0.8) - 1.05); } },
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(y - STRAP_Y) - 0.85, abs(x - W) - W, abs(z - 0.8) - 0.95 - dome(x, y - STRAP_Y, 2.4, 0.5)) },
    ...[-1.55, 0, 1.55].map((x) => path('bar', [[W + 0.3 + x, -2, 0.7], [W + 0.3 + x, 3.8, 0.7]], 0.46, 0.46, { hard: true })),
    ...[STRAP_Y, 1.2].map((y) => lathe('hinge', [0, y + 1.3, 0.4], [[0, 0.85], [2.6, 0.85]], 'y')), slab('strap', [1.4, 1.2, 0.8], [1.5, 0.7, 0.95], 0.2),
    path('handle', [[HANDLE_AT[0], 0.9, 0.8], [HANDLE_AT[0], 0.7, 2.4], [HANDLE_AT[0], -1.9, 2.4], [HANDLE_AT[0], -2.1, 0.8]], 0.42, 0.42, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const e = pane(x, y);
    if (tag === 'bar') return q.nz < 0 ? FIRE : iron(q, 0.04);
    if (tag === 'lip') return e < 0.3 ? BAKED[2] : iron(q, 0.16);
    if (z < 0) return heated(q, 0.95 - e * 0.12);
    if (tag === 'edge') return iron(q, isStud(atan2(x - W, y + 1) * 5, door2(x, y) + 0.55, 1.9, 0.46) ? 0.3 : 0.1);
    if (tag === 'strap') return iron(q, isStud(x, y - STRAP_Y, 2.4, 0.5) ? 0.3 : 0.2);
    if (tag === 'leaf') return heated(q, 0.5 - e * 0.3, -0.04);
    return iron(q, 0.3);
  },
});

/** `gap`: over nothing where that part of it is there. */
const hoopOf = (k, gap) => () => {
  const y0 = HOOPS[k];
  const spun = y0 > 9 ? 0.5 : 0;
  return {
    K: 1.62, box: [-15.6, 15.6, y0 - 1.8, y0 + 1.8, -13, 12.4], blend: 0.1, core: CAST[0],
    shapes: [{ tag: 'iron', hard: true, d(x, y, z) { const r = BARREL.d(x, y, z); return max(r - 1.7 - dome(around(x, z) + spun * HOOP_STEP, y - y0, HOOP_STEP, 0.85), 0.5 - r, abs(y - y0) - HOOP_H, gap(x, y, z)); } }],
    paint: (q) => (q.d > 0 ? 0 : isStud(around(q.x, q.z) + spun * HOOP_STEP, q.y - y0, HOOP_STEP, 0.85) ? iron(q, 0.3) : iron(q, abs(q.y - y0) > 0.8 ? 0.16 : 0.04)),
  };
};

/* ------------------------------------------------------------ head ------------------------------------------------------------ */

const SKULL = loft('iron', 'y', [[-1.4, 0, -0.2, 4.4, 4.4, 4.2], [1.4, 0, 0, 5.8, 5.6, 5.2], [4.4, 0, 0, 6.1, 6, 5.6], [7.4, 0, -0.2, 5.8, 5.6, 5.4], [9.2, 0, -0.3, 4.4, 4.2, 4.2], [10, 0, -0.3, 2.6, 2.4, 2.6]]);
const GRATE = { d: (x, y, z) => max(abs(x) - 4.1, abs(y - 1.5) - 2.3, 1.2 - z) };
const SLITS = [-1, 1].map((s) => slab('slit', [s * 2.45, 5.5, 5.4], [1.7, 0.8, 2.6], 0.2, { rot: [0, 0, s * 0.26] }));
export const FLUE_AT = [0, 9.2, -0.9];
const STACK = lathe('stack', [0, 17.4, -0.9], [[0, 2.7], [1, 2.7], [1.05, 2.15], [6.6, 2.3], [6.65, 2.9], [8.2, 3.1]], 'y');
const head = () => ({
  K: 1.95, box: [-7.8, 7.8, -2, 18, -7, 8.4], blend: 0.5, core: CAST[0], skin: 1.4,
  shapes: [
    less(SKULL, GRATE, ...SLITS), cut(STACK, (x, y, z) => (y > 15.4 ? 1.75 - hypot(x, z + 0.9) : -9)),
    // The brow of it, a plate bent over the eyes; the seam down the back; the bolts he turns his head on; the lintel over the grate.
    path('brow', [[-6.1, 5.4, 2.2], [-4.4, 6.9, 5.2], [0, 6.1, 7], [4.4, 6.9, 5.2], [6.1, 5.4, 2.2]], 1.05, 1.05, { hard: true, flat: 0.8 }),
    path('brow', [[0, 6.2, 6.8], [0, 8.2, 5.4], [0, 10, 2.6]], 0.9, 0.7, { hard: true }),
    slab('lintel', [0, 4.15, 5.7], [4.6, 0.55, 0.9], 0.2),
    ...[-1, 1].flatMap((s) => [lathe('bolt', [s > 0 ? 5.6 : -7.4, 2.6, -0.2], [[0, 1.9], [1.8, 1.9]], 'x'), prism('nut', [s * 7.2, 2.6, -0.2], [s, 0, 0], 0.7, 1.35)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const slit = min(SLITS[0].d(x, y, z), SLITS[1].d(x, y, z));
    if (slit < 0.3 && z > 1.5) return z < 5.8 ? (hypot(abs(x) - 2.1, y - 5.3) < 1.2 ? WHITE : HOT) : CAST[0];
    if (GRATE.d(x, y, z) < 0.5 && z > 0.6) return z < 4.8 ? melt(q, 0.9 - abs(x) * 0.08 - max(0, z - 2) * 0.05) : BAKED[2];
    if (tag === 'stack') return y > 15.2 && hypot(x, z + 0.9) < 2.1 ? (y < 16.4 ? FIRE : RED) : y > 16.2 || y < 11 ? iron(q, 0.16) : toneAt(SOOT, lit(q, 0.06 - max(0, y - 12) * 0.05, { mottle: 0.3 }));
    if (tag === 'brow') return iron(q, 0.24);
    if (tag === 'nut') return iron(q, 0.36);
    if (tag === 'lintel') return q.ny < -0.3 ? BAKED[3] : iron(q, 0.16);
    // Rivets round him over the ears, and down both cheeks.
    if (isStud(atan2(x, z) * 5.6, y - 7.6, 2.5, 0.5) || (z > 2 && isStud(y, abs(x) - 5.1, 1.9, 0.46))) return iron(q, 0.42);
    return iron(q, (y < 1 ? -0.1 : 0) + 0.04);
  },
});
/** The grate he bites with, let down on its own hinges. */
export const JAW = [0, -0.6, 1.2];
const jaw = () => ({
  K: 2.1, box: [-5.6, 5.6, -2.4, 5, -1.6, 6.8], blend: 0.2, core: CAST[0],
  shapes: [
    path('lip', [[-4.9, 0.3, 0], [-4.4, -0.7, 3], [-2.4, -1, 4.9], [0, -1.1, 5.4], [2.4, -1, 4.9], [4.4, -0.7, 3], [4.9, 0.3, 0]], 0.95, 0.95, { hard: true }),
    ...[-2, -1, 0, 1, 2].map((i) => path('bar', [[i * 1.55, -0.6, 5.3 - i * i * 0.3], [i * 1.5, 4.3 - abs(i) * 0.15, 5 - i * i * 0.28]], 0.5, 0.44, { hard: true })),
    slab('floor', [0, -1, 1.6], [3.8, 0.45, 2.9], 0.2),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'floor' ? (q.ny > 0.3 ? melt(q, 0.7) : iron(q, -0.1)) : q.tag === 'bar' ? (q.nz < -0.2 ? FIRE : q.y < 0.6 ? BAKED[2] : iron(q, 0.1)) : iron(q, 0.2)),
});

/* ------------------------------------------------------------ the anvils ------------------------------------------------------------ */

/** Over each shoulder: a cap of iron plate, an anvil riveted to the top of it with its horn out to the side. */
export const FACE = 8.8;
const cap = (s) => {
  const lid = ell('cap', [s * 0.7, -0.4, 0], [6.7, 5.4, 6.9]);
  const inner = ell('', [s * 0.7, -0.4, 0], [5.4, 4.2, 5.6]);
  const rim = (x, y, z) => atan2(x - s * 0.7, z) * 6.4;
  return {
    K: 1.7, box: [-13, 13, -2.6, 10, -7.6, 7.6], blend: 0.3, core: CAST[0],
    shapes: [
      { tag: 'cap', hard: true, d: (x, y, z) => max(lid.d(x, y, z) - (y < 0.2 ? 0.5 : 0) - dome(rim(x, y, z), y + 0.7, 2.68, 0.62), -inner.d(x, y, z), -1.7 - y) },
      slab('foot', [s * 0.9, 4.7, 0], [4.3, 0.9, 3.6], 0.3), slab('waist', [s * 0.9, 5.9, 0], [2.6, 1.1, 2.1], 0.5),
      loft('anvil', 'y', [[6.2, s * 0.7, 0, 3.2, 2.2, 2.2], [7.1, s * 0.5, 0, 5.4, 3, 3], [8, s * 0.4, 0, 5.8, 3.3, 3.3], [FACE, s * 0.4, 0, 5.8, 3.3, 3.3]], { hard: true }),
      slab('anvil', [s * 0.4, 7.7, 0], [5.4, 1.1, 2.8], 0.25), path('horn', [[s * 5, 7.7, 0], [s * 7.8, 8, 0], [s * 10.4, 8.8, 0]], 2.1, 0.45, { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const u = (x - s * 0.4) * s;
      if (tag === 'cap') return iron(q, isStud(rim(x, y, z), y + 0.7, 2.68, 0.62) ? 0.3 : y < 0.2 ? 0.2 : 0.02);
      // Under the fire the face of it is red hot, and pale with hammering along the edge.
      if (q.ny > 0.6 && y > 8) { const h = 1.1 - hypot(u / 4.6, z / 3.2) * 0.9; return h > 0.3 ? molten(h * 0.75) : heated(q, h * 1.6 + 0.2, 0.3); }
      if (tag === 'anvil') return iron(q, y > 8 ? 0.3 : 0.08);
      return iron(q, tag === 'horn' ? 0.2 : 0);
    },
  };
};
/** The fire that stands on it. */
const flames = (s) => ({
  K: 1.6, box: [-6.4, 6.4, -1, 12.6, -5, 4.4], blend: 0.4, core: HOT & 0xffffff,
  shapes: [flame(0.2 * s, -0.8, 0, 10.6, 2, 0.8 * s, -1.8, s), flame(-2.6 * s, -0.8, 0.5, 7.4, 1.6, -0.5 * s, -1.6, 2 + s), flame(2.9 * s, -0.8, -0.3, 6.6, 1.5, 1.4 * s, -1.4, 5 + s), flame(0.8 * s, -0.8, 1.4, 4.8, 1.2, 0, 0.6, 8 + s)],
  paint: (q) => flameC(q),
});

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const hips = () => ({
  K: 1.6, box: [-11, 11, -7.4, 3, -8.8, 8.8], blend: 1.2, shell: 0.8, core: CRUST[0],
  shapes: [loft('crust', 'y', [[-7, 0, 0, 6, 4.4, 4.6], [-3.4, 0, 0, 8.8, 6.4, 6.6], [0.8, 0, 0, 8.8, 6.8, 6.6], [2.6, 0, 0, 7.4, 5.6, 5.4]])],
  paint: (q) => crust(q, SCALES, 0.5, { rise: 0.8 }),
});
/** An apron of iron scales, sewn on hide that has been singed often. */
const HEM = -9.4;
const BELL = loft('hide', 'y', [[HEM - 1, 0, 0, 12.4, 10.6, 9.6], [-5, 0, 0, 11.4, 9.4, 8.8], [-1.4, 0, 0, 10, 8, 7.8], [1.2, 0, 0, 9.6, 7.6, 7.4]]);
const ROW = 3.1;
const [BROAD, GIRT] = [3.4, 10.8];
/** Which scale a point is on: how far across it, and how far up from its lower edge. */
function scaleAt(x, y, z) {
  const a = atan2(x, z) * GIRT;
  let best = null;
  for (const k of [0, 1]) {
    const r = floor((y - HEM) / ROW) - k;
    const u = a / BROAD + (r & 1 ? 0.5 : 0);
    const across = (u - floor(u) - 0.5) * 2;
    const up = y - HEM - r * ROW - 0.75 * across * across + 0.35;
    if (up > 0) return { across, up, r, id: floor(u) };
    best ||= { across, up: 0, r, id: floor(u) };
  }
  return best;
}
const plated = (x, z) => (z > 0 ? 8.6 - abs(x) : 6.4 - abs(x));
const hem = (x, y, z) => HEM + (plated(x, z) > 0 ? 0 : 2.4 + 2.6 * vnoise(atan2(x, z) * 3.2, 1, 0, 531));
const skirts = () => ({
  K: 1.62, box: [-14.4, 14.4, HEM - 1, 1.4, -12, 13], blend: 0.1, core: SCORCHED[0],
  shapes: [
    { tag: 'hide', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 0.3 * sin(atan2(x, z) * 11)) - 0.5, y - 0.9, hem(x, y, z) - y) },
    { tag: 'scale', hard: true, d(x, y, z) { const on = plated(x, z); if (on < -1) return -on; const r = BELL.d(x, y, z); const { up } = scaleAt(x, y, z); return max(r - 1.35 + min(1, up / ROW) * 0.8, 0.2 - r, -on, y - 0.6, HEM - 0.5 - y); } },
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 0.7) - 0.75, abs(y - 0.1) - 0.8) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'belt') return iron(q, isStud(atan2(x, z) * 10, y - 0.1, 2.6, 0.5) ? 0.4 : 0.1);
    if (tag === 'hide') { const up = y - hem(x, y, z); return up < 0.6 ? (vnoise(x * 0.5, 1, z * 0.5, 532) > 0.4 ? FIRE : RED) : up < 1.3 ? DEEP : toneAt(SCORCHED, lit(q, 0.1 * sin(atan2(x, z) * 11) - 0.04, { mottle: 0.2, size: 3 })); }
    const { across, up, r, id } = scaleAt(x, y, z);
    // Some of them have rusted; each is worn along its lower edge.
    const v = vnoise(id * 1.7 + 9, r * 2.3, z > 0 ? 1 : 5, 533);
    if (up < 0.5) return CAST[4];
    if (up > ROW - 0.5 || abs(across) > 0.86) return CAST[1];
    return v > 0.72 ? 0x33211b : CAST[v > 0.42 ? 3 : 2];
  },
});

const thigh = (s) => ({
  K: 1.6, box: [-6.4, 6.4, -11.4, 4.6, -6, 6.4], blend: 1.2, shell: 0.8, core: CRUST[0],
  shapes: [loft('crust', 'y', [[-10.2, 0, 0, 4, 4, 4], [-5.6, s * 0.1, 0, 4.6, 4.7, 4.6], [0, 0, 0, 4.9, 5, 4.9], [3, 0, 0, 3.8, 4, 4]])],
  paint: (q) => crust(q, SCALES, 0.5 + q.y * 0.02, { rise: 0.8 }),
});
/** Below the knee he is cast, like the leg of a stove, with the fire showing at three slots. */
const CASE = loft('case', 'y', [[-9.2, 0, 0.2, 4.2, 4.4, 4.2], [-7, 0, 0, 3.8, 3.9, 3.9], [-2.6, 0, 0, 4.6, 4.7, 4.6], [0.4, 0, 0, 4.9, 5, 4.8], [1.8, 0, 0, 4.4, 4.4, 4.4]], { hard: true });
const slot = (y, x) => max(abs(((y + 60.8) % 1.9) - 0.95) - 0.42, abs(y + 4.2) - 2.4, abs(x) - 2.1);
const shin = (s) => ({
  K: 1.75, box: [-6.4, 6.4, -10, 4.4, -6, 7], blend: 0.4, core: CAST[0],
  shapes: [
    cut(CASE, (x, y, z) => (z > 0 ? -max(slot(y, x), 2.6 - z) : -9)),
    { tag: 'band', hard: true, d: (x, y, z) => max(CASE.d(x, y, z) - 0.65 - dome(atan2(x, z) * 4.6, y - 0.6, 2.4, 0.5), abs(y - 0.6) - 0.8) }, { tag: 'band', hard: true, d: (x, y, z) => max(CASE.d(x, y, z) - 0.6, abs(y + 8.5) - 0.55) },
    ell('knee', [0, 1.6, 2.4], [3.5, 2.7, 3.3], { hard: true }), path('knee', [[0, 3.4, 4], [0, 1.4, 5.9], [0, -0.6, 5.2]], 0.7, 0.5, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'case' && z > 0 && slot(y, x) < 0.3) return slot(y, x) < 0.12 && z < 3.8 ? melt(q, 0.6) : BAKED[1];
    if (tag === 'band') return iron(q, isStud(atan2(x, z) * 4.6, y - 0.6, 2.4, 0.5) ? 0.3 : 0.22);
    return iron(q, tag === 'knee' ? 0.02 + (abs(x) < 0.6 ? 0.08 : 0) : -0.04);
  },
});
const foot = (s) => ({
  K: 1.75, box: [-6, 6, -3.3, 2.6, -5, 9.4], blend: 0.7, core: CAST[0],
  shapes: [
    ell('paw', [0, -0.4, -0.2], [4.5, 2.6, 4.2]), slab('paw', [0, -2.2, 0.6], [4.4, 1, 4.6], 0.5, { hard: false }),
    ...[-1, 0, 1].flatMap((i) => [ell('toe', [i * 2.9 + s * 0.1, -1.5, 4.5 - abs(i) * 0.7], [1.65, 1.7, 2.4]), path('claw', [[i * 3 + s * 0.1, -1, 6.2 - abs(i) * 0.7], [i * 3.2 + s * 0.1, -1.7, 7.8 - abs(i) * 0.7], [i * 3.3 + s * 0.1, -2.9, 8.5 - abs(i) * 0.7]], 0.85, 0.3, { hard: true })]),
  ].map((o) => cut(o, (x, y) => -3.2 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? iron(q, 0.42) : iron(q, q.tag === 'toe' ? 0.12 : 0)),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const ARM = loft('crust', 'y', [[-10.4, 0, 0, 3.6, 3.6, 3.6], [-6, 0, 0, 4.3, 4.4, 4.2], [0, 0, 0, 4.7, 4.8, 4.8], [2.6, 0, 0, 4, 4, 4]]);
const arm = () => ({
  K: 1.6, box: [-6.8, 6.8, -11.6, 4.2, -6.8, 6.8], blend: 1.1, shell: 0.8, core: CRUST[0],
  shapes: [ARM, { tag: 'band', hard: true, d: (x, y, z) => max(ARM.d(x, y, z) - 1.1 - dome(atan2(x, z) * 5, y + 6, 2.62, 0.6), abs(y + 6) - 1) }],
  paint: (q) => (q.tag === 'band' ? (q.d > 0 ? 0 : iron(q, isStud(atan2(q.x, q.z) * 5, q.y + 6, 2.62, 0.6) ? 0.3 : 0.12)) : crust(q, SCALES, 0.52, { rise: 0.8 })),
});
/** The cuffs: cast in one from the elbow down, with a vent on the back of each. */
const CUFF = loft('cuff', 'y', [[-9.6, 0, 0, 3.9, 4, 3.9], [-7, 0, 0, 4.6, 4.7, 4.6], [-3, 0, 0, 5.4, 5.5, 5.4], [-0.6, 0, 0, 5.5, 5.6, 5.5]], { hard: true });
const vent = (y, z) => max(abs(((z + 60.95) % 1.9) - 0.95) - 0.42, abs(z) - 2.8, abs(y + 5.2) - 2.1 + abs(z) * 0.2);
const fore = (s) => ({
  K: 1.62, box: [-7, 7, -11.4, 4, -7, 7], blend: 0.6, shell: 0.5, core: CRUST[0],
  shapes: [
    ell('crust', [0, 0, 0], [4.2, 4, 4.2]), path('crust', [[0, -8, 0], [0, -11, 0]], 3, 2.6), cut(CUFF, (x, y, z) => (x * s > 0 ? -max(vent(y, z), 3 - x * s) : -9)),
    ...[[-1.4, 0.9], [-8.9, 0.65]].map(([y, h]) => ({ tag: 'band', hard: true, d: (x, yy, z) => max(CUFF.d(x, yy, z) - 0.65 - dome(atan2(x, z) * 5.4, yy - y, 2.82, h * 0.62), abs(yy - y) - h) })),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'crust') return crust(q, SCALES, 0.7, { rise: 0.5 });
    if (q.d > 0) return 0;
    if (tag === 'cuff' && x * s > 0 && vent(y, z) < 0.3) return vent(y, z) < 0.12 && x * s < 4.8 ? melt(q, 0.62) : BAKED[1];
    if (tag === 'band') return iron(q, isStud(atan2(x, z) * 5.4, y - (y > -5 ? -1.4 : -8.9), 2.82, 0.5) ? 0.3 : 0.24);
    return iron(q, 0.02);
  },
});
const HAND = 2.15;
/** Slag with knuckles of iron. */
const hand = (s) => ({
  K: 1.75, box: [-5.6, 5.6, -8.6, 5, -5.4, 5.8], blend: 0.5, core: CRUST[0],
  shapes: s > 0 ? fist(1, HAND) : palm(-1, HAND),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'finger') return q.shape.along(q.x, q.y, q.z) < 0.3 ? iron(q, 0.24) : toneAt(CRUST, lit(q, 0.1, { mottle: 0.24, size: 1.3 }));
    return q.crease > 0.55 ? BAKED[2] : toneAt(CRUST, lit(q, 0.02, { mottle: 0.26, size: 1.6 }));
  },
});

/* ------------------------------------------------------------ the maul ------------------------------------------------------------ */

/** Up the beam from his fist: the middle of the head, how far it reaches to the front and the back, and how thick it is. */
const HEAD_AT = 20.5;
const [REACH, THICK] = [9, 7.6];
const NEXT = 4.75;
const BUNDLE = [[0, 0, 0], ...Array.from({ length: 6 }, (_, i) => [cos((i * PI) / 3) * NEXT, sin((i * PI) / 3) * NEXT, i + 1])].map(([x, y, i]) => {
  const [front, back] = [[1, -0.4, 0.5, -0.9, 0.2, 0.7, -0.6][i], [0.4, 0.8, -0.7, 0.3, 1, -0.5, 0.2][i]];
  return prism('column', [x, HEAD_AT + y, -REACH - back + 0.6], [0, 0, 1], 2 * REACH + front + back - 0.6, 2.58, { cut: [((i % 3) - 1) * 0.12, ((i % 2) - 0.5) * 0.2] });
});
const BEAM = 1.55;
const STRAPS = [-4.4, 4.4];
const maul = () => ({
  K: 1.75, box: [-8.4, 8.4, -14.4, 30, -10.8, 10.8], blend: 0.1, core: DEEP & 0xffffff,
  shapes: [
    // What runs between the columns, just under their corners.
    { tag: 'melt', hard: true, d: (x, y, z) => max(hypot(x, y - HEAD_AT) - 6, abs(z) - REACH + 1.4) }, ...BUNDLE,
    ...STRAPS.map((z) => prism('strap', [0, HEAD_AT, z - 1.2], [0, 0, 1], 2.4, THICK + 0.6, { n: 12, turn: PI / 12 })),
    // The beam, squared with an adze; its foot shod, and a plate and a wedge where it comes through the top.
    slab('beam', [0, 3.6, 0], [BEAM, 15.6, BEAM], 0.35), slab('shoe', [0, -12.4, 0], [2.1, 1.5, 2.1], 0.4), slab('strap', [0, HEAD_AT - 7.8, 0], [2.7, 1.1, 5.4], 0.3), slab('strap', [0, HEAD_AT + 7.5, 0], [2.7, 0.8, 5.4], 0.3), slab('shoe', [0, HEAD_AT + 8.6, 0], [1.5, 0.9, 1.5], 0.3),
    ...[-6.4, 6.4].map((y) => slab('strap', [0, y, 0], [1.95, 0.8, 1.95], 0.25)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'column') { const c = columnC(q, { foot: 0, step: 6.2, more: 0.04 }); return abs(z) > REACH - 0.8 && abs(q.nz) > 0.6 ? toneAt(COLUMN, 0.62 + (vnoise(x * 0.8, y * 0.8, 0, 541) - 0.5) * 0.5) : c; }
    if (tag === 'melt') return melt(q, 0.62);
    if (tag === 'beam') return abs(abs(x) - abs(z)) < 0.2 ? SCORCHED[4] : toneAt(SCORCHED, 0.5 + q.ny * 0.1 + q.nz * 0.12 + (vnoise(x * 1.4, y * 0.16, z * 1.4, 542) - 0.5) * 0.6);
    return iron(q, tag === 'shoe' ? 0.2 : tag === 'strap' && abs(y - HEAD_AT) < 9 && isStud(atan2(x, y - HEAD_AT) * 7.6, abs(z) - 4.4, 3.98, 0.7) ? 0.32 : 0.1);
  },
});

/** Where the pieces that are his own hang, and what else of him the way he moves has to know. */
export const WARDEN_AT = { jaw: JAW, heart: HEART_AT, door: DOOR_AT, cap: WARDEN_BONES.shoulder, flame: [0.4, FACE, 0], maul: [HEAD_AT, REACH, THICK], butt: -13.9 };
const PIECES = { chest, heart, door, 
  hoopHiF: hoopOf('hoopHi', (x, y, z) => -z), hoopHiB: hoopOf('hoopHi', (x, y, z) => z), hoopLo: hoopOf('hoopLo', () => -9),
  // The middle one stops at the frame of the door on either side.
  hoopMid: (s) => hoopOf('hoopMid', (x, y, z) => max(-x * s, z > 0 ? 6.3 - abs(x) : -9))(),
  hips, skirts, head, jaw, maul, cap, flames, arm, fore, hand, thigh, shin, foot };

let form = null;
export function furnaceWardenForm() {
  return (form ||= joinCinder(PIECES, ['chest', 'heart', 'door', 'hoopHiF', 'hoopHiB', 'hoopLo', 'hips', 'skirts', 'head', 'jaw', 'maul'], ['cap', 'flames', 'hoopMid', 'arm', 'fore', 'thigh', 'shin', 'foot', 'hand']));
}
export { CIN_U };
