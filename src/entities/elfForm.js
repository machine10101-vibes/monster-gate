import { carveForm, clamp01, ell, joinForms, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { cut, lit, skinC, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * A dark elf for the carving kit's man (src/entities/manForm.js): taller than an orc's shoulder and half as wide, long in the
 * leg, with a narrow face, slanting eyes that shine and ears as long as a hand. The Dark Elf Scout, Rogue and Mage
 * (src/entities/darkElfScoutForm.js and the rest) carve what each wears over it. One unit is ELF_U metres; +z is the way he faces.
 */
const { abs, atan2, floor, hypot, max, min, sin, sqrt } = Math;
export const ELF_U = 0.044;
export const ELF_BONES = {
  hip: 25.4, waist: 1.4, neck: [0, 14.6, 0.1], shoulder: [6.1, 11.8, -0.2], arm: 8.2, grip: 9.4, wrist: 7.9, leg: [2.65, 0, 0], thigh: 11.8, shin: 10.8, sole: 2.8,
};
export const K = 1.9;
export const FINE = 2.5;
/** His face is carved finer than the rest of him. */
export const FACE = 3;

export const SKIN = [0x1e1030, 0x332049, 0x4b3166, 0x654683, 0x8160a0, 0xa07fbc];
export const HAIR = [0x3c4456, 0x5d687c, 0x8490a4, 0xaeb9c8, 0xd6dee7, 0xfbfdff];
export const HIDE = [0x130b08, 0x24150d, 0x3a2214, 0x53321d, 0x70472a, 0x8f623c];
export const GOLD = [0x3a2208, 0x6a4210, 0x9c6a1a, 0xcc9630, 0xefc458, 0xffe9a0];
export const STEEL = [0x232a36, 0x3c4656, 0x5c697c, 0x8793a5, 0xb6c1cd, 0xe8eff5];
export const FUR = [0x4e5262, 0x757b8d, 0x9ea5b4, 0xc4cad4, 0xe4e8ed, 0xffffff];
/** His lips are nearly black. */
const LIP = 0x2a1236;
/** Worn leather in broad tones. */
export const worn = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { mottle: 0.16, size: 2.4, top: 0.3, fold: 0.4 }));
/** A light of his own colour: a ramp from deep to white-hot. */
export const lights = (list) => list.map((c) => c | GLOW);

/** Fur: it hangs in strands. */
export const furC = (ramp, q, more = 0) => toneAt(ramp, lit(q, more + (vnoise(q.x * 1.9, q.y * 0.42, q.z * 1.9, 17) - 0.5) * 0.62, { mottle: 0.1, fold: 0.3 }));
/** The shape grown out into strands `amp` long that hang down it. */
export const furry = (s, amp = 0.7, seed = 4) => worked(s, (x, y, z) => amp * (vnoise(x * 1.5, y * 0.4, z * 1.5, seed) - 0.35));
/** Hair, combed along `u` (a number that is the same all down one strand). */
export const hairC = (ramp, q, u, more = 0) => toneAt(ramp, lit(q, more + 0.16 * sin(u) + 0.08 * sin(u * 2.7 + 1), { base: 0.54, top: 0.26, fold: 0.4, mottle: 0.08 }));

/* ------------------------------------------------------------ shapes ------------------------------------------------------------ */

/**
 * A leaf from `a` to `b`, `w` wide and `th` thick either way, lying with its breadth along `side`; it bends by `bend` that way
 * toward its tip. `at(x, y, z)`: [how far along it, how far across (-1 to 1), how far off its middle].
 */
export function leaf(tag, a, b, side, w, th, { bend = 0, fat = 0.28 } = {}) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = hypot(...u);
  for (let i = 0; i < 3; i++) u[i] /= L;
  const dot = side[0] * u[0] + side[1] * u[1] + side[2] * u[2];
  const s = side.map((v, i) => v - u[i] * dot);
  const l = hypot(...s);
  for (let i = 0; i < 3; i++) s[i] /= l;
  const n = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
  const broad = (t) => (t < fat ? 0.6 + 0.4 * sqrt(max(0, 1 - ((fat - t) / fat) ** 2)) : 1 - ((t - fat) / (1 - fat)) ** 1.35);
  const at = (x, y, z) => {
    const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
    const t = (px * u[0] + py * u[1] + pz * u[2]) / L;
    const v = px * s[0] + py * s[1] + pz * s[2] - bend * t * t;
    return [t, v / max(0.12, w * broad(clamp01(t))), px * n[0] + py * n[1] + pz * n[2], v];
  };
  return {
    tag, hard: true, at,
    d(x, y, z) {
      const [t, , o, v] = at(x, y, z);
      const k = clamp01(t);
      return max((abs(v) - w * broad(k)) * 0.85, abs(o) - th * (1 - 0.65 * k), (t - 1) * L, -t * L);
    },
  };
}

/** His chest: narrow in the waist, his ribs and shoulders lean. */
export const LEAN = loft('body', 'y', [
  [-2.6, 0, 0, 4.3, 3.1, 3.1], [0, 0, 0.1, 4.05, 3, 2.8], [3, 0, 0.1, 4.3, 3.3, 3], [6.5, 0, 0, 5.2, 3.8, 3.5], [9.5, 0, -0.1, 5.9, 4, 3.8], [11.6, 0, -0.3, 5.7, 3.4, 3.6], [13.1, 0, -0.4, 3.9, 2.5, 2.9], [14.4, 0, -0.3, 2.2, 1.9, 2.1],
]);
export const neck = () => path('skin', [[0, 12.4, -0.5], [0, 16.6, 0.1]], 1.95, 1.7);

/** The bones of his face, down to his upper lip; his chin is a piece of its own, or he hides it. `y` 0 is where the head turns. */
export const skullOf = (chin = true) => {
  const face = [
    ell('skin', [0, 5.6, -0.45], [3.02, 3.7, 3.65]),
    ell('skin', [0, 3.4, 0.7], [2.45, 2.7, 2.5]),
  ];
  return [
    ...(chin ? face.map((s) => cut(s, (x, y, z) => (z > -0.2 ? 1.72 - y : -9))) : [...face, ...chinOf([0, 2.2, 0.2])]),
    pair(ell('skin', [1.72, 3.62, 2], [0.95, 0.62, 1], { rot: [0, 0.4, 0.25] })),
    pair(path('brow', [[0.4, 5, 3.2], [1.45, 5.55, 2.84], [2.6, 6.4, 1.7]], 0.36, 0.2)),
    path('nose', [[0, 4.8, 3.1], [0, 4, 3.5], [0, 3.05, 4.05]], 0.4, 0.52), ell('nose', [0, 2.9, 3.6], [0.78, 0.4, 0.5]),
    path('lip', [[-0.95, 1.86, 2.7], [0, 2, 3.18], [0.95, 1.86, 2.7]], 0.3, 0.3, { hard: true }),
  ];
};
/** His chin and lower lip, about the hinge of the jaw at `o`. */
export const chinOf = ([ox, oy, oz] = [0, 0, 0]) => [
  ell('skin', [ox, oy - 1.15, oz + 1.15], [1.85, 1, 1.75]),
  ell('skin', [ox, oy - 1.55, oz + 2.05], [1.05, 0.92, 0.95]),
  pair(path('skin', [[2.15, oy + 0.35, oz - 0.1], [1.75, oy - 0.85, oz + 0.9], [0.8, oy - 1.55, oz + 2]], 0.62, 0.6)),
  path('lip', [[ox - 0.72, oy - 0.72, oz + 2.42], [ox, oy - 0.78, oz + 2.78], [ox + 0.72, oy - 0.72, oz + 2.42]], 0.28, 0.28, { hard: true }),
];
/** Where the jaw turns. */
export const JAW = [0, 2.2, 0.2];

/**
 * His eye, as paint on the front of his face: slanted and full of light, in a dark socket. `glow` runs from deep to bright; 0 off it.
 */
export function elfEye(x, y, glow, { at = [1.36, 4.3], wide = 0.98, high = 0.5, slant = 0.4, lid = 0x140a20 } = {}) {
  const u = (abs(x) - at[0]) / wide;
  const v = (y - at[1] - (abs(x) - at[0]) * slant) / high;
  if (abs(u) > 1.3 || v > 1.7 || v < -1.6) return 0;
  const r = u * u + v * v * 0.9;
  if (r < 0.95) return glow[r < 0.22 ? glow.length - 1 : r < 0.6 ? glow.length - 2 : glow.length - 3];
  return r < 2.5 ? lid : 0;
}
/** Bare skin on his face: hollow cheeks, dark round the eyes, `lips` darker than the rest. */
export function faceC(q, more = 0) {
  const { x, y, z } = q;
  if (q.tag === 'lip') return LIP;
  if (q.tag === 'brow') return HAIR[y > 5.7 ? 2 : 1];
  const socket = z > 1 ? max(0, 1 - hypot((abs(x) - 1.4) / 1.5, (y - 4.4) / 1)) : 0;
  const hollow = z > 0 ? max(0, 1 - hypot((abs(x) - 2) / 0.9, (y - 2.2) / 1.1)) : 0;
  return skinC(SKIN, q, more + 0.12 - 0.42 * socket - 0.22 * hollow);
}
/** His jaw, a piece of its own: teeth behind the lip, and dark between them when he opens it. */
export const jaw = () => ({
  K: FACE, box: [-3, 3, -2.8, 1.2, -1.4, 3.6], blend: 0.7, core: 0x1c0a1c,
  shapes: [...chinOf(), slab('teeth', [0, -0.42, 1.75], [0.95, 0.26, 0.6], 0.1)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'teeth') return floor(q.x * 2.2 + 20) % 2 ? 0xd8d4e0 : 0x8f8a9c;
    if (q.y > -0.5 && abs(q.x) < 1.35 && q.z < 2.3 && q.tag !== 'lip') return 0x1c0a1c;
    return q.tag === 'lip' ? LIP : faceC({ ...q, y: q.y + JAW[1], z: q.z + JAW[2] }, -0.02);
  },
});

/** His left ear (+x), about its root: a long leaf swept up and back, hollow in front. `ring(q)`: what hangs in it. */
export const EAR = [2.75, 4.2, -0.3];
export const ear = (more = [], ring = null) => () => ({
  K: FINE, box: [-1.4, 7.6, -2.2, 6.4, -6.4, 2], blend: 0.5, core: SKIN[1], skin: 1.3,
  shapes: [leaf('ear', [-0.5, -0.5, 0.3], [6.2, 4.6, -4.6], [-0.35, 0.75, 0.1], 1.55, 0.62, { bend: 0.5, fat: 0.24 }), ell('ear', [-0.1, -0.2, 0.2], [0.9, 1.1, 0.9]), ...more],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'ear') return ring(q);
    if (!q.shape.at) return skinC(SKIN, q, -0.1);
    const [t, v, o] = q.shape.at(q.x, q.y, q.z);
    // The fold of its rim stands round a hollow.
    const inside = abs(v + 0.08) < 0.56 && t > 0.06 && t < 0.72 && o * EARSIDE > 0;
    if (inside) return o * EARSIDE > 0.26 * (1 - 0.65 * t) ? 0 : toneAt(SKIN, 0.26 + 0.12 * v);
    return skinC(SKIN, q, 0.06 + 0.16 * t);
  },
});
/** Which face of that leaf looks forward. */
const EARSIDE = 1;

/** Bare hands and gloves: `glove(q)` paints the palm and the back of the hand, `finger` the fingers. */
export const handOf = (shapes, glove, finger = (q) => skinC(SKIN, q, 0.02)) => () => ({
  K: FINE, box: [-2.6, 2.6, -4.6, 2.8, -2.4, 2.9], blend: 0.5, core: SKIN[1], shapes: shapes(),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? finger(q) : glove(q)),
});

/** A long soft boot from the ankle down, its toe drawn out to a point. */
export const elfBoot = (side, { toe = 5.6, wide = 0.94 } = {}) => [
  path('boot', [[0, 1.4, 0], [0, -0.6, -0.1]], 1.5 * wide, 1.7 * wide),
  loft('boot', 'z', [[-2.1, 0, -1.1, 1.15 * wide, 1.3, 1.1], [-0.8, 0, -0.9, 1.6 * wide, 1.7, 1.3], [1.4, side * 0.1, -1.1, 1.7 * wide, 1.35, 1.1], [3.6, side * 0.2, -1.4, 1.65 * wide, 0.95, 0.85], [toe - 0.6, side * 0.12, -1.55, 0.8 * wide, 0.6, 0.6], [toe, side * 0.05, -1.35, 0.3, 0.35, 0.4]]),
  slab('sole', [side * 0.12, -2.5, 1.2], [1.7 * wide, 0.3, 3], 0.28), slab('sole', [0, -2.45, -1.4], [1.55 * wide, 0.36, 1], 0.28),
];

/** Which way round him a point is: 0 before him, positive toward +x. */
export const round = (q) => atan2(q.x, q.z);

/**
 * All of him carved and joined. `P`: each piece as it is before it is carved; `both`: those made for either side
 * (`P.arm(side)`); `twins`: those carved for his left (+x) and turned over. `unit`: metres to a unit; `dye(piece)`: every piece
 * is passed through it before it is carved.
 */
export function joinElf(P, once, twins = [], { unit = ELF_U, dye = (f) => f } = {}) {
  const carved = (f) => () => carveForm(dye(f()));
  const list = once.map((k) => [k, carved(P[k])]);
  for (const k of twins) list.push([`${k}R`, carved(P[k]), { twin: `${k}L` }]);
  for (const k of ['arm', 'fore', 'thigh', 'shin', 'foot']) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, carved(P[k](s))]);
  list.push(['handR', carved(P.handR)], ['handL', carved(P.handL)]);
  return joinForms([], unit, list);
}
