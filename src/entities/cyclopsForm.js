import { joinDwarf } from './dwarfForm.js';
import { ell, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, fist, lit, skinC, worked } from './manForm.js';
import { crackAt } from './plateForm.js';
import { GLOW } from './piratePaint.js';

/**
 * A cyclops for the carving kit's man (src/entities/manForm.js): all shoulders, belly and arms on short bowed legs, a head with
 * no forehead to speak of slung forward between the shoulders, and in it one eye as big as a shield, which turns, narrows and
 * shuts (the ball and its lid are pieces of their own, src/entities/cyclopsRig.js). The giants of the Titan's Fold carve what each
 * wears over it. One unit is CYC_U metres before they are made as big as they are; +z is the way he faces, his weapon's hand on +x.
 */
const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;
export const CYC_U = 0.042;
export const CYC_BONES = {
  hip: 18.4, waist: 1.2, neck: [0, 13.4, 3.8], shoulder: [10.4, 12, 0], arm: 9.6, grip: 11.6, wrist: 11.6, leg: [4.7, 0.5, 0], thigh: 8.2, shin: 7.4, sole: 3.3,
};
export const K = 1.9;
/** How finely hands and feet are carved, and a face. */
export const FINE = 2.1;
export const FACE = 2.5;

export const BONE = [0x4a4030, 0x786a4e, 0xa79a76, 0xcdbf9a, 0xe8dfc2, 0xf9f4e2];
export const HIDE = [0x1c100a, 0x321d11, 0x4d2f1b, 0x6b4527, 0x8b5f39, 0xac8052];
export const HAIR = [0x0c0807, 0x17100d, 0x251a14, 0x38291f, 0x4f3c2d];
/** His eye: yellowed white with red in it, and an iris that burns. */
const WHITE = [0x9c8a62, 0xc9b98c, 0xe6dbb4, 0xf6f0d6];
export const AMBER = [0x8a3a04, 0xd06c0a, 0xff9d1c, 0xffcc4c, 0xfff0ae].map((c) => c | GLOW);

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

/** From the belt to the neck: a belly over the belt, and a back like a hill. */
export const TRUNK = loft('body', 'y', [
  [-2.8, 0, 0.3, 7.6, 6.4, 5.2], [0, 0, 0.7, 8.4, 7.9, 5.4], [3, 0, 0.8, 8.9, 8.2, 5.8], [6.4, 0, 0.3, 9.3, 7, 6.6], [9.4, 0, -0.1, 9.9, 6, 7.4], [11.8, 0, -0.5, 9.4, 5.2, 7.6], [13.8, 0, -0.6, 7.2, 4.8, 6.6], [15.6, 0, 0, 4.4, 4, 4.8],
]);
/** The muscle on it: breasts, shoulders, the slabs of the back, the rolls at his sides, and the neck that carries his head before him. */
export const bulk = () => [
  { ...TRUNK, tag: 'skin' }, pair(ell('skin', [4.5, 9.7, 4], [4.7, 3.1, 2.9])), pair(ell('skin', [8.6, 12.2, -0.4], [4.2, 3.2, 4.2])), pair(ell('skin', [4.6, 10, -5.2], [3.6, 4.2, 2.6])),
  pair(ell('skin', [7.2, 0.9, 0.6], [2.6, 1.9, 4.4])), pair(path('skin', [[8.4, 13.6, -1.2], [3.6, 15.8, 0]], 2, 2.3)), path('skin', [[0, 13, 0.4], [0, 15.4, 4.4]], 4.6, 3.9),
];

/**
 * His skin, wherever nothing is worn over it. `scars` are cuts, as `crackAt` has them, seen from the front; `hair` the colours of
 * what grows on him, `furry` how much of it.
 */
export const skinOf = (ramp, { scars = [], hair = HAIR, furry = 0.5 } = {}) => (q, more = 0) => {
  const { x, y, z } = q;
  const blotch = (vnoise(x * 0.5, y * 0.5, z * 0.5, 41) - 0.5) * 0.2;
  if (q.part === 'chest') {
    if (z > 2) {
      const c = scars.length ? crackAt(scars, x, y) : 9;
      if (c < 0.6) return ramp[5];
      if (c < 1.6) return ramp[1];
      if (hypot(x, (y - 2.6) * 0.8) < 0.8) return ramp[0];
      const nip = hypot(abs(x) - 5.2, y - 8.8);
      if (nip < 1) return nip < 0.5 ? ramp[0] : ramp[1];
      const grown = max(1 - hypot(x / 4.4, (y - 10.4) / 2.6), (1.2 - abs(x)) / 1.2 * (y < 9 ? 0.8 : 0));
      if (grown > 0 && vnoise(x * 2.2, y * 1.1, z * 2.2, 42) < furry * (0.45 + 0.4 * grown)) return hair[vnoise(x * 3, y * 2, 0, 43) > 0.5 ? 2 : 3];
    }
    // The gutter down his spine, with hair in it.
    if (z < -3 && abs(x) < 0.9 && y > 0) return abs(x) < 0.5 && vnoise(0, y * 1.6, 0, 44) < furry ? hair[2] : skinC(ramp, q, more - 0.3);
  }
  // Veins over the forearms.
  if (q.part === 'fore' && z > 0 && y < -1 && y > -8 && abs(x + sin(y * 0.8) * 0.9) < 0.3) return skinC(ramp, q, more + 0.2);
  if (q.part === 'fore' && z < 0.4 && y > -8 && vnoise(x * 2.4, y * 1.2, z * 2.4, 45) < furry * 0.55) return hair[3];
  return skinC(ramp, q, more + blotch);
};
/** The same paint told which of his pieces it is on. */
export const on = (part, paint) => (q) => { q.part = part; return q.d > 0 ? 0 : paint(q); };

/** His arm to the elbow and to the wrist: the shoulder like a boulder, the forearm the thicker of the two. `side` 1 or -1. */
export const armOf = (tag, side, r = 1) => [
  ell(tag, [side * 0.7, -0.9, 0], [4 * r, 4.3 * r, 4.2 * r]), ell(tag, [side * 0.2, -5, 1], [2.9 * r, 3.7, 2.7 * r]), ell(tag, [side * 0.3, -4.4, -1.3], [2.8 * r, 3.8, 2.5 * r]),
  loft(tag, 'y', [[-10.6, 0, 0, 2.3 * r, 2.4 * r, 2.4 * r], [-8, 0, 0, 2.5 * r, 2.6 * r, 2.6 * r], [-4, 0, 0, 2.9 * r, 2.9 * r, 2.9 * r], [0, 0, 0, 3 * r, 3 * r, 3 * r]]),
];
export const foreOf = (tag, r = 1) => [
  loft(tag, 'y', [[-10.2, 0, 0, 1.8 * r, 2 * r, 1.9 * r], [-7.6, 0, 0.1, 2.3 * r, 2.4 * r, 2.2 * r], [-3.6, 0, 0.2, 3.3 * r, 3.3 * r, 3.1 * r], [0, 0, 0, 2.8 * r, 2.8 * r, 2.9 * r], [1.4, 0, 0, 2.2 * r, 2.2 * r, 2.4 * r]]),
];
/** His legs: thick, short and bowed. */
export const thighOf = (tag, side, r = 1) => [
  loft(tag, 'y', [[-8.8, 0, 0.1, 3 * r, 3.1 * r, 2.8 * r], [-6, side * 0.3, 0.2, 3.5 * r, 3.7 * r, 3.2 * r], [-3, side * 0.5, 0.1, 4.1 * r, 4.2 * r, 4 * r], [0, side * 0.3, 0, 4.2 * r, 4.2 * r, 4.6 * r], [2, 0, 0, 3.4 * r, 3.8 * r, 4 * r]]),
];
export const shinOf = (tag, r = 1) => [
  loft(tag, 'y', [[-7.8, 0, 0, 2.3 * r, 2.3 * r, 2.4 * r], [-5.4, 0, -0.1, 2.5 * r, 2.4 * r, 2.9 * r], [-2.6, 0, -0.1, 3 * r, 2.8 * r, 3.4 * r], [0.8, 0, 0.1, 2.9 * r, 3.1 * r, 2.7 * r]]), ell(tag, [0, 0.4, 1.6], [2.2 * r, 2, 1.7]),
];
/** A bare foot as broad as a shield, the great toe on the inside of it. */
const TOES = [[-1.95, 4.5, 1.25], [-0.45, 4.9, 1], [0.95, 4.6, 0.92], [2.25, 3.9, 0.82]];
export const footOf = (side) => [
  path('skin', [[0, 1.6, 0], [0, -0.4, 0.2]], 2.4, 2.7), ell('skin', [0, -1.6, -1.6], [2.2, 1.45, 2.2]),
  loft('skin', 'z', [[-2.4, 0, -1.5, 1.8, 1.4, 1.5], [0, side * 0.1, -1.1, 2.5, 1.9, 1.9], [2.6, side * 0.2, -1.5, 3.1, 1.5, 1.5], [4.4, side * 0.2, -1.8, 3, 1, 1.2]]),
  ...TOES.map(([x, z, r]) => ({ ...ell('toe', [side * (x + 0.2), -3 + r, z], [r * 0.95, r, r * 1.5]), nail: [side * (x + 0.2), -3 + r, z + r * 0.6, r] })),
];
/** Its paint: a nail like horn on every toe, and the grime he walks in. */
export const footC = (ramp) => (q) => {
  if (q.d > 0) return 0;
  const n = q.shape.nail;
  if (n && q.z > n[2] && q.y > n[1] + 0.05 && abs(q.x - n[0]) < n[3] * 0.66) return BONE[q.z > n[2] + n[3] * 0.5 ? 1 : 2];
  return skinC(ramp, q, q.y < -1.9 ? -0.34 : n && q.crease > 0.3 ? -0.3 : -0.04);
};
/** His fist, closed on whatever goes through it. */
export const handOf = (ramp, r = 1.45) => (side) => () => ({
  K: FINE, box: [-3.6, 3.6, -3.4, 4, -3.2, 3.4], blend: 0.5, core: ramp[0], shapes: fist(side, r),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? skinC(ramp, q, q.shape.along(q.x, q.y, q.z) > 0.9 ? 0.26 : 0.06) : skinC(ramp, q, q.y > 1 && q.z < 0 ? -0.1 : 0)),
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** Where the ball of the eye turns, in the head; how big it is; and where his jaw hangs. */
export const EYE = [0, 5.2, 2];
export const BALL = 2.95;
export const JAW = [0, 1.5, 0.2];
const socket = ell('', EYE, BALL + 1.05);
/** The bones of it down to his upper lip. `y` 0 is where it turns. */
export const skullOf = ({ nose = 1, brow = 1, ears = true } = {}) => [
  ...[ell('skin', [0, 5.4, -0.8], [5.1, 4.5, 5]), ell('skin', [0, 7.4, -1.6], [4.3, 3.6, 4.4]), ell('skin', [0, 2.8, 1], [4.7, 3.1, 3.6])].map((s) => less(s, socket, slab('', [0, -2.4, 4], [9, 3, 4.4], 0.6))),
  // The brow, a lintel over the eye, and the fold under it.
  { ...path('brow', [[-4.7, 5.6, 1.8], [-3.5, 8, 3.2], [0, 8.9, 4.7], [3.5, 8, 3.2], [4.7, 5.6, 1.8]], 1.35 * brow, 1.35 * brow), seam: 1 }, less(path('bag', [[-3.9, 4, 2.5], [-2.2, 2.6, 3.9], [0, 2.1, 4.7], [2.2, 2.6, 3.9], [3.9, 4, 2.5]], 1.05, 1.05), socket),
  pair(ell('cheek', [3.7, 2.4, 2.3], [1.9, 1.7, 2])), path('lip', [[-3, 0.5, 3], [0, 0.95, 4.9], [3, 0.5, 3]], 0.75, 0.75),
  path('nose', [[0, 2.8, 4.7], [0, 2, 5.7]], 0.9 * nose, 1.35 * nose), pair(ell('nose', [1.25 * nose, 1.6, 5.2], [1, 0.85, 1.1])),
  ...(ears ? [pair(ell('ear', [5.5, 4.6, -0.8], [0.8, 2.2, 1.6], { rot: [0.2, 0.5, -0.25] }))] : []),
];
/** His face: `mark(q)` whatever is drawn on it; the mouth behind the lip is dark. */
export function faceC(ramp, q, { mark = null, brows = HAIR } = {}) {
  const { x, y, z } = q;
  if (hypot(x, y - EYE[1], z - EYE[2]) < BALL + 1.35 && z > 0.5 && q.tag !== 'brow' && q.tag !== 'bag') return ramp[0];
  if (y < 1 && z > 1.4 && abs(x) < 3.2 && q.tag === 'skin') return 0x1c0a0a;
  const m = mark?.(q);
  if (m) return m;
  switch (q.tag) {
    // One eyebrow for the one eye.
    case 'brow': return brows && q.ny > -0.15 && y > 7.4 + abs(x) * 0.1 && y < 9.6 && z > 1.6 + abs(x) * 0.1 ? toneAt(brows, lit(q, 0.2 * sin(x * 6 + y * 3))) : skinC(ramp, q, 0.04);
    case 'bag': return skinC(ramp, q, -0.18);
    case 'lip': return skinC(ramp, q, -0.22);
    case 'ear': return abs(x) > 5.4 && hypot(y - 4.6, z + 0.4) < 1.2 ? ramp[0] : skinC(ramp, q, -0.04);
    case 'nose': return q.ny < -0.3 && abs(abs(x) - 1.2) < 0.55 ? ramp[0] : skinC(ramp, q, 0.08);
    // Wrinkles over the crown, and warts.
    default: return z > -1 && y > 8.6 && abs(((y + abs(x) * 0.16) * 0.8 + 20) % 1 - 0.5) < 0.12 ? skinC(ramp, q, -0.22) : vnoise(x * 1.1, y * 1.1, z * 1.1, 46) > 0.86 ? ramp[1] : skinC(ramp, q, 0.02);
  }
}
/** The ball, about its own middle: looking out along +z. */
export const eyeball = ({ iris = AMBER, slit = 1, ramp = WHITE } = {}) => () => ({
  K: 2.6, box: [-3.4, 3.4, -3.4, 3.4, -3.4, 3.4], core: 0x3a1410, shapes: [ell('eye', [0, 0, 0], BALL, { hard: true })],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (z < -0.6) return 0x3a1410;
    const r = hypot(x, y);
    if (hypot(x + 0.62, y - 0.72) < 0.42) return 0xffffff | GLOW;
    if (hypot(x * slit, y / (slit > 1 ? 1.4 : 1)) < 0.72) return 0x0c0604;
    const a = atan2(y, x);
    if (r < 1.62) return iris[r < 1 ? 4 : r < 1.32 ? 3 : (floor(a * 3.2 + 20) % 2 ? 2 : 1)];
    if (r < 1.86) return 0x40180a;
    // Red veins in from the edges.
    if (r > 2.05 && abs(sin(a * 4 + sin(r * 3) * 0.7)) < 0.2) return 0xb8584a;
    return toneAt(ramp, lit(q, r > 2.4 ? -0.16 : 0.24));
  },
});
/** The upper lid: a hood of skin over the ball that turns about its middle; the lashes are along its rim (y 0, before him). */
export const lidOf = (ramp) => () => ({
  K: 2.6, box: [-4.2, 4.2, -0.6, 4.2, -4.2, 4.2], core: ramp[0],
  shapes: [{ tag: 'lid', hard: true, d: (x, y, z) => max(abs(hypot(x, y, z) - BALL - 0.5) - 0.42, -y - 0.1, -1.4 - z) }],
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.4 ? ramp[0] : abs(((q.y * 0.9 + 20) % 1) - 0.5) < 0.1 ? skinC(ramp, q, -0.3) : skinC(ramp, q, -0.1)),
});
/**
 * His jaw, about its hinge: it juts out past the upper lip, with a row of teeth like fence posts and a tusk either side of them
 * `tusk` long. `more`: shapes that hang from it, and `wear(q)` their paint.
 */
export const jawOf = (ramp, { tusk = 2.6, more = [], wear = () => 0, stubble = 0, band = null, box = null } = {}) => () => ({
  K: FACE, box: box || [-5.4, 5.4, -5.4, 4.4, -3, 8], blend: 0.8, core: ramp[0], skin: 1.4,
  shapes: [
    ell('skin', [0, -1.9, 2.2], [4.6, 2, 3.6]), ell('skin', [0, -2.6, 4.6], [2.8, 1.7, 1.9]), pair(ell('skin', [3.9, -0.9, 0.6], [1.4, 2.1, 2.4])),
    path('lip', [[-3.4, -0.5, 3.4], [-2, -0.65, 5.3], [0, -0.75, 6], [2, -0.65, 5.3], [3.4, -0.5, 3.4]], 0.72, 0.72),
    ...[-1.5, -0.5, 0.5, 1.5].map((x, i) => slab('tooth', [x, 0.05, 5.4 - abs(x) * 0.3], [0.42, 0.75 - 0.14 * (i % 2), 0.4], 0.16)),
    pair(path('tusk', [[2.4, -1, 4.6], [2.95, 0.6, 5.4], [2.9, tusk, 5.2]], 0.86, 0.28, { hard: true })), ...more,
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const w = wear(q);
    if (w) return w;
    if (q.tag === 'tusk') { const t = q.shape.along(x, y, z); return band && abs(t - 0.5) < 0.12 ? band(q) : toneAt(BONE, lit(q, t * 0.3 + 0.1)); }
    if (q.tag === 'tooth') return BONE[y > 0.4 ? 4 : 3];
    if (q.tag === 'lip') return skinC(ramp, q, -0.24);
    if (y > -0.7 && abs(x) < 3 && z > 0 && z < 5) return 0x1c0a0a;
    return stubble && y < -0.6 && vnoise(x * 2.6, y * 2.6, z * 2.6, 47) < stubble ? HAIR[2] : skinC(ramp, q, 0);
  },
});

/* ------------------------------------------------------------ what they wear ------------------------------------------------------------ */

/** Fur that hangs in strands. */
export const furC = (ramp, q, more = 0) => toneAt(ramp, lit(q, more + (vnoise(q.x * 1.9, q.y * 0.42, q.z * 1.9, 17) - 0.5) * 0.66, { mottle: 0.1, fold: 0.3 }));
export const shaggy = (s, amp = 0.9, seed = 4) => worked(s, (x, y, z) => amp * (vnoise(x * 1.2, y * 0.36, z * 1.2, seed) - 0.35));
/** A limb wound round with a strip of hide, `pitch` from one turn to the next: how far proud of it a point's turn stands, 0 to 1. */
export const turns = (q, pitch = 1.9) => { const v = q.y / pitch + around(q) / (2 * PI); return v - floor(v); };
export const woundOn = (tag, s, y0, y1, th = 0.55, pitch = 1.9) => ({ tag, hard: true, d: (x, y, z) => { const v = y / pitch + atan2(x, z) / (2 * PI); return max(s.d(x, y, z) - th * (0.5 + 0.5 * (v - floor(v))), y0 - y, y - y1); } });
/** A belt round him at `y`, `h` high either way, `out` from his `trunk`; the way round him, by lengths of itself. */
export const belt = (y = 0.4, h = 1.3, out = 0.6, trunk = TRUNK) => ({ tag: 'belt', hard: true, d: (x, yy, z) => max(abs(trunk.d(x, max(-1.8, yy), z) - out) - 0.6, abs(yy - y) - h) });
export const way = (q) => around(q) * 8;
/** A skull no bigger than his fist, looking out along +z: a hunter's. */
export const skullAt = ([cx, cy, cz], r) => { const e = ell('skull', [cx, cy, cz], [r, r * 1.02, r * 1.1], { hard: true }); const j = slab('skull', [cx, cy - r * 0.95, cz + r * 0.3], [r * 0.6, r * 0.42, r * 0.62], 0.3); return { ...e, d: (x, y, z) => min(e.d(x, y, z), j.d(x, y, z)), at: [cx, cy, cz, r] }; };
export const skullC = (q) => {
  const [cx, cy, cz, r] = q.shape.at;
  const [x, y] = [abs(q.x - cx) / r, (q.y - cy) / r];
  if (q.z > cz) {
    if (hypot(x - 0.42, y + 0.12) < 0.27 || (x < 0.13 && abs(y + 0.5) < 0.14)) return 0x140c08;
    if (y < -0.72 && y > -1.05 && floor(q.x * 2.4 + 40) % 2) return BONE[1];
  }
  return toneAt(BONE, lit(q, 0.06));
};

/** All of him carved and joined; `twins`: the pieces carved for his left and turned over. */
export const joinCyclops = (P, once, twins = []) => joinDwarf(P, once, twins, CYC_U);
