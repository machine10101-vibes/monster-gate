import { carveForm, ell, joinForms, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cut, hide, lit, metal, skinC, stud, worked } from './manForm.js';
import { mail, steel } from './plateForm.js';
import { GLOW } from './piratePaint.js';

/**
 * A dark dwarf for the carving kit's man (src/entities/manForm.js): he comes up to an orc's chest and is as broad, on short
 * bowed legs, with a barrel for a body, a great nose under a shelf of a brow and a beard he can tuck in his belt. The Dark
 * Dwarf Warrior, Cannoneer and Hunter carve what each wears over it. One unit is DWARF_U metres; +z is the way he faces.
 */
const { abs, atan2, floor, max, sin, PI } = Math;
export const DWARF_U = 0.044;
export const DWARF_BONES = {
  hip: 17.4, waist: 1.2, neck: [0, 13, 1.2], shoulder: [9.6, 10.4, 0.4], arm: 8.1, grip: 9.2, wrist: 7.8, leg: [4.1, 0, 0], thigh: 7.6, shin: 7.2, sole: 2.8,
};
export const K = 1.9;
export const FINE = 2.4;
export const FACE = 2.7;

/** Skin like slate with a bruise under it. */
export const SKIN = [0x231a28, 0x3c2d3d, 0x594453, 0x795f68, 0x9b7f80, 0xbfa39c];
export const IRON = [0x11141b, 0x212732, 0x353e4c, 0x505d6e, 0x76848f, 0xadb9c0];
export const BRASS = [0x3a2208, 0x6a4210, 0x9c6a1a, 0xc9942f, 0xecc158, 0xffe8a0];
export const LEATHER = [0x170d08, 0x2a1810, 0x432819, 0x613c25, 0x815536, 0xa3754e];
export const BONE = [0x4a4234, 0x756a54, 0xa39678, 0xcabd9c, 0xe6dcc0, 0xfaf4e0];
export const WOOD = [0x1f120a, 0x362013, 0x52331e, 0x71492b, 0x92643c, 0xb58553];
export const PELT = [0x100d10, 0x1e191d, 0x30292d, 0x463d40, 0x605457, 0x7f7271];
/** A light of his own colour, from deep to white-hot. */
export const lights = (list) => list.map((c) => c | GLOW);
export const EMBER = lights([0x7a1c06, 0xc8420e, 0xff7a22, 0xffb45a, 0xfff0c0]);

export const iron = (q, more = 0) => steel(IRON, q, more);
export const brass = (q, more = 0) => metal(BRASS, q, more);
export const leather = (q, more = 0) => hide(LEATHER, q, more);
export const mailC = (q, more = 0) => mail(IRON, q, more);
/** Fur that hangs in strands, and the shape it hangs from. */
export const pelt = (ramp, q, more = 0) => toneAt(ramp, lit(q, more + (vnoise(q.x * 1.9, q.y * 0.42, q.z * 1.9, 17) - 0.5) * 0.62, { mottle: 0.1, fold: 0.3 }));
export const shaggy = (s, amp = 0.8, seed = 4) => worked(s, (x, y, z) => amp * (vnoise(x * 1.4, y * 0.4, z * 1.4, seed) - 0.35));
/** Hair combed along `u`, a number that is the same all down one strand. */
export const hairC = (ramp, q, u, more = 0) => toneAt(ramp, lit(q, more + 0.17 * sin(u) + 0.08 * sin(u * 2.7 + 1), { base: 0.52, top: 0.24, fold: 0.42, mottle: 0.08 }));
/** Rivets along the rim of a plate, `in` from its edge: true on one of them. `u` runs along the rim. */
export const riveted = (q, u, { step = 1.9, at = 1.35, r = 0.42 } = {}) => {
  const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9;
  return e < at + r && e > at - r && stud(u, e - at, step, r) < 1;
};

/* ------------------------------------------------------------ shapes ------------------------------------------------------------ */

/** His body from the belt to the neck: as deep as it is broad, and hardly narrower at the waist. */
export const BARREL = loft('body', 'y', [
  [-2.6, 0, 0.2, 6.9, 5.6, 4.9], [0, 0, 0.4, 7.3, 6.2, 5], [3, 0, 0.4, 7.9, 6.5, 5.2], [6.4, 0, 0.1, 8.6, 6.1, 5.6], [9.2, 0, -0.1, 8.8, 5.4, 5.8], [11.3, 0, -0.3, 7.8, 4.6, 5.3], [12.8, 0, -0.3, 5.2, 3.7, 4.2], [14, 0, -0.1, 3.4, 2.9, 3.2],
]);
export const neck = () => path('skin', [[0, 11.4, 0], [0, 15.4, 1]], 2.9, 2.6);

/** The bones of his face down to his upper lip. `y` 0 is where the head turns. */
export const skullOf = () => [
  ...[ell('skin', [0, 5.2, -0.4], [3.7, 3.9, 3.9]), ell('skin', [0, 3.1, 0.7], [3.3, 2.8, 2.9])].map((s) => cut(s, (x, y, z) => (z > -0.4 ? 1.7 - y : -9))),
  pair(ell('skin', [2.05, 3.1, 2.4], [1.25, 0.95, 1.1])),
  path('brow', [[-2.7, 5.35, 2.4], [-1.3, 5.45, 3.5], [0, 5, 3.75], [1.3, 5.45, 3.5], [2.7, 5.35, 2.4]], 0.72, 0.72),
  path('nose', [[0, 4.9, 3.4], [0, 4, 4.1], [0, 3.2, 4.7]], 0.62, 0.95), ell('nose', [0, 2.9, 4.55], [1.15, 0.95, 1]), pair(ell('nose', [0.95, 2.65, 3.95], [0.62, 0.52, 0.62])),
];
export const JAW = [0, 2.3, 0.4];
/** His eyes: small, set deep, and lit from inside. */
export function dwarfEye(x, y, glow, { at = [1.55, 4.35], wide = 0.92, high = 0.5 } = {}) {
  const u = (abs(x) - at[0]) / wide;
  const v = (y - at[1] - (abs(x) - at[0]) * 0.16) / high;
  if (abs(u) > 1.4 || v > 1.9 || v < -1.7) return 0;
  const r = u * u + v * v;
  if (r < 1) return glow[r < 0.24 ? glow.length - 1 : r < 0.62 ? glow.length - 2 : glow.length - 3];
  return r < 2.8 ? 0x140c12 : 0;
}
/** His face: red across the nose and cheeks with cold and drink, black in the sockets. */
export function faceC(q, brow, more = 0) {
  if (q.tag === 'brow') return hairC(brow, q, q.x * 7, 0);
  const ruddy = q.tag === 'nose' || (q.z > 1.6 && abs(abs(q.x) - 2.05) < 1 && abs(q.y - 3.1) < 0.8);
  return skinC(ruddy ? RUDDY : SKIN, q, more + (q.tag === 'nose' ? 0.08 : 0.04));
}
const RUDDY = [0x32181f, 0x552832, 0x7c4148, 0xa05f5f, 0xbf817a, 0xdaa89c];
/** The dark of his mouth, between his teeth. */
const MAW = 0x1c090c;
/**
 * His jaw, about its hinge: lower lip, teeth, and the top of the beard that grows from it. `ramp`: its colour; `more`: shapes
 * tagged 'gold' or 'beard' for how he wears it.
 */
export const jawOf = (ramp, more = [], gold = brass) => () => ({
  K: FACE, box: [-4.6, 4.6, -7.6, 1.6, -2.6, 6.8], blend: 0.8, core: ramp[0], skin: 1.4,
  shapes: [
    ell('skin', [0, -1.2, 1.4], [2.7, 1.2, 2.2]),
    loft('beard', 'y', [[-6.8, 0, 3.6, 1.6, 1.2, 1.4], [-4.6, 0, 3, 2.9, 1.8, 2.2], [-2.4, 0, 2.2, 3.7, 2.4, 3], [-0.9, 0, 1.4, 3.9, 2.5, 3.2], [0.5, 0, 0.6, 3.7, 1.2, 2.6]]),
    pair(path('beard', [[3.4, 1.2, -0.2], [3.7, -0.6, 0.6], [3.3, -2.4, 1.8]], 0.9, 1.2)),
    path('lip', [[-1.15, -0.62, 3.2], [0, -0.7, 3.75], [1.15, -0.62, 3.2]], 0.36, 0.36, { hard: true }),
    ...more,
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'gold') return gold(q, 0);
    if (q.tag === 'lip') return 0x5a2a34;
    if (y > -0.62 && abs(x) < 1.55 && z < 3.4 && z > 0) return y < -0.36 && z > 2.5 ? (floor(x * 1.9 + 20) % 2 ? 0xd9cfb4 : 0x988a6c) : MAW;
    return q.tag === 'skin' ? skinC(SKIN, q) : hairC(ramp, q, atan2(x, z - 0.6) * 11 + y * 0.35, 0.02);
  },
});
/** What his lip hides when he shuts his mouth: painted on the head, over the jaw. */
export const mawAt = (x, y, z) => y < 1.95 && z > 0.6 && z < 3.4 && abs(x) < 1.6;

/** A plait from `pts`, each turn of it a knot; `twist` turns in its length. */
export const plait = (tag, pts, r0, r1, twist = 5) => {
  const s = path(tag, pts, r0, r1, { hard: true });
  return { ...s, d: (x, y, z) => s.d(x, y, z) - 0.24 * r0 * (abs(sin(s.along(x, y, z) * twist * PI)) - 0.5) };
};
/** Its paint: strands that cross over one another at each turn. */
export const plaitC = (ramp, q, twist = 5) => {
  const t = q.shape.along(q.x, q.y, q.z) * twist;
  return hairC(ramp, q, ((floor(t) % 2 ? 1 : -1) * (q.x + q.z) + t * 1.4) * 3.6, 0.03 - 0.26 * (1 - abs(sin(t * PI))) ** 3);
};

/** The leg to the knee and to the ankle: thick, and a little bowed. */
export const thighOf = (tag, side, r = 1) => [
  loft(tag, 'y', [[-8.2, 0, 0.1, 2.9 * r, 3 * r, 2.8 * r], [-6, side * 0.2, 0.1, 3.2 * r, 3.3 * r, 3.1 * r], [-3, side * 0.35, 0.1, 3.6 * r, 3.7 * r, 3.6 * r], [0, side * 0.2, 0, 3.7 * r, 3.8 * r, 4 * r], [1.8, 0, 0, 3.1 * r, 3.4 * r, 3.6 * r]]),
];
export const shinOf = (tag, r = 1) => [
  loft(tag, 'y', [[-7.6, 0, 0, 2.2 * r, 2.2 * r, 2.3 * r], [-5, 0, 0, 2.5 * r, 2.4 * r, 2.8 * r], [-2.4, 0, 0, 2.9 * r, 2.8 * r, 3 * r], [0.8, 0, 0.1, 2.7 * r, 2.8 * r, 2.6 * r]]),
];
/** A boot like a block, capped with iron at the toe, nails round the sole. */
export const bootOf = (side, { toe = 5, wide = 1 } = {}) => [
  path('boot', [[0, 1.6, 0], [0, -0.4, 0]], 2.4 * wide, 2.5 * wide),
  loft('boot', 'z', [[-2.9, 0, -1, 1.8 * wide, 1.5, 1.2], [-1.4, 0, -0.8, 2.45 * wide, 1.9, 1.5], [1.2, side * 0.15, -1, 2.6 * wide, 1.6, 1.3], [2.4, side * 0.2, -1.1, 2.6 * wide, 1.4, 1.2]]),
  loft('cap', 'z', [[1.6, side * 0.2, -1.1, 2.7 * wide, 1.6, 1.3], [3.4, side * 0.25, -1.2, 2.75 * wide, 1.45, 1.2], [toe - 0.6, side * 0.25, -1.4, 2.2 * wide, 1.05, 1], [toe, side * 0.22, -1.5, 1.4 * wide, 0.6, 0.8]], { hard: true }),
  slab('sole', [side * 0.15, -2.45, 1], [2.75 * wide, 0.35, 3.7], 0.3),
];
export const bootC = (cap) => (q) => {
  if (q.d > 0) return 0;
  if (q.tag === 'sole') return abs(((q.z * 0.8 + 20) % 1) - 0.5) < 0.2 ? IRON[3] : LEATHER[0];
  if (q.tag === 'cap') return cap(q, q.z < 2.2 ? -0.2 : 0);
  return abs(q.y - 0.9) < 0.42 ? cap(q, -0.1) : leather(q, q.z > 0 && abs(q.x) < 0.9 && floor(q.y * 1.9 + 20) % 2 ? 0.16 : 0);
};
/** A cuff of iron or hide over the wrist, and the fist in its glove. */
export const gloveOf = (shapes, back, finger = (q) => leather(q, 0.1)) => () => ({
  K: FINE, box: [-3.4, 3.4, -4.8, 3.6, -3, 3.4], blend: 0.5, core: LEATHER[0], shapes: shapes(),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? finger(q) : back(q)),
});

/** A broad belt round him at `y`, `h` high; the way round him, by lengths of itself. */
export const belt = (y = 0.4, h = 1.25, out = 0.55) => ({ tag: 'belt', hard: true, d: (x, yy, z) => max(abs(BARREL.d(x, max(-1.5, yy), z) - out) - 0.5, abs(yy - y) - h) });
export const way = (q) => around(q) * 7;

const carved = (f) => () => carveForm(f());
/** All of him carved and joined: `P` each piece, `once` those there is one of, `twins` those carved for his left and turned over, `unit` the metres in one of its units. */
export function joinDwarf(P, once, twins = [], unit = DWARF_U) {
  const list = once.map((k) => [k, carved(P[k])]);
  for (const k of twins) list.push([`${k}R`, carved(P[k]), { twin: `${k}L` }]);
  for (const k of ['arm', 'fore', 'thigh', 'shin', 'foot']) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, carved(P[k](s))]);
  list.push(['handR', carved(P.handR)], ['handL', carved(P.handL)]);
  return joinForms([], unit, list);
}
