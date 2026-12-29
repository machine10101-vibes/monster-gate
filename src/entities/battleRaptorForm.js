import { both, carveForm, clamp01, ell, finish, hoop, horn, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { SICKLE_FORM as F, sickleQuills, sickleSteps } from './sickleRaptorForm.js';
import { GLOW } from './piratePaint.js';

/**
 * The Battle Raptor: a Sickleclaw broken to the saddle. Under its harness it is the wild one, feather for feather
 * (sickleRaptorForm.js): every piece of that is carved here again with what it wears built out from its skin.
 *
 * What it wears is river steel, forged for Sobekar's own riders. It is cut as a crocodile's back is: lames that lap from the
 * head to the tail, each parted into scutes with a keel down the middle of every one, rimmed in old gold, and a row of gold
 * spines along the top. A mask with the brow of a crocodile, a breastplate about a lit eye, guards on wings, thighs and
 * shanks; and under the saddle a cloth of dark crimson.
 *
 * Units, joints and sides are the wild one's: each piece about its own joint, +z forward, +y up, x > 0 its left.
 */
const { abs, atan2, hypot, max, min, sin } = Math;
const frac = (v) => v - Math.floor(v);
const tri = (v) => 1 - abs(frac(v) * 2 - 1);

const STEEL = [0x03090e, 0x07151f, 0x0d2433, 0x15384c, 0x215268, 0x3f7f93, 0x74b0bd];
const GOLD = [0x2c1804, 0x55340b, 0x855a16, 0xb88426, 0xe2b250];
const HAIDE = [0x120604, 0x200d08, 0x32160d, 0x482113, 0x633420];
const CLOTH = [0x25040a, 0x3f0811, 0x5d0e19, 0x7e1826, 0xa02936];
const IRON = [0x23282b, 0x4d565a, 0x889297, 0xc6cfd2];
const TEAL = [0x04262b, 0x083f45, 0x0b5f64, 0x118583, 0x22ab9d];
const GEM = 0x35f2d4 | GLOW;

const steel = (up, o = 0) => toneAt(STEEL, clamp01(0.4 + up * 0.32 + o));
const gold = (up, o = 0) => toneAt(GOLD, clamp01(0.5 + up * 0.4 + o));
const hide = (up, o = 0) => toneAt(HAIDE, clamp01(0.5 + up * 0.34 + o));

/**
 * A plate at a point `e` inside its own edge: gold round the rim, river steel within. `lap` is how far down its lame a point is,
 * of `deep`, each lip standing over the lame below; `across` runs round it, a scute every `wide`. 0 outside it.
 */
function plate(q, e, { th = 0.5, up = q.ny, lap = 0, deep = 0, across = 0, wide = 0, rim = 0.5, tone = 0 } = {}) {
  if (e <= 0) return 0;
  const c = wide ? abs(frac(across / wide) - 0.5) * 2 : 0;
  const keel = wide ? max(0, 1 - c * 2.6) * 0.42 : 0;
  const t = th + (deep ? 0.34 * (1 - lap / deep) : 0) + keel;
  if (q.d > t - (e < 0.22 ? 0.25 : 0)) return 0;
  if (e < rim) return gold(up, e > rim * 0.5 ? 0.12 : -0.14);
  if (deep) {
    if (lap < 0.36) return gold(up, -0.1);
    if (deep - lap < 0.46) return STEEL[0];
  }
  if (wide && c > 0.86) return STEEL[0];
  return steel(up, tone + (wide ? (keel > 0.24 ? 0.24 : -c * 0.1) : 0) - (deep ? (lap / deep) * 0.16 : 0));
}

/** The wild one's piece with `paint` asked first, `more` shapes on it and its box and shell let out to hold them. */
const dressed = (piece, { shapes = [], shell = 1.2, grow = 0, box = null, tags = null, paint }) => ({
  ...piece,
  box: box || piece.box.map((v, i) => v + (i % 2 ? grow : -grow)),
  shell: max(shell, piece.shell || 0),
  shapes: [...piece.shapes, ...shapes],
  paint: (q) => (tags?.[q.tag] ? tags[q.tag](q) : (q.tag === 'hackle' ? 0 : paint?.(q)) || piece.paint(q)),
});
const spine = (q) => (q.d > 0 ? 0 : gold(q.ny, q.shape.along(q.x, q.y, q.z) * 0.36 - 0.1));
/** A row of gold spines along its back, leaning the way it goes: [y, z, how long] of each. */
const spines = (list, lean = 0.62, x = 0.62) => list.flatMap(([y, z, len]) => both((s) => horn('spine', [s * x, y, z], [s * 0.22, 1, -lean], len, 0.5, [0, 0, -0.3])));

/* ------------------------------------------------------------ trunk ------------------------------------------------------------ */

/** Its saddlecloth, for a point `z` units before the hips and `y` over them: 0 outside it. */
function cloth(q, x, y, z) {
  const along = z - 2.6;
  const hem = -1.9 + tri(along / 3 + 0.5) * 1.5;
  const e = min(7 - abs(along), y - hem);
  if (e <= 0 || q.d > 0.5) return 0;
  if (e < 0.44) return gold(q.ny, 0.02);
  if (e < 0.86) return CLOTH[0];
  if (e < 1.3) return toneAt(TEAL, 0.7);
  const f = abs(frac(along / 3 + 0.5) - 0.5) * 3 + abs(y - 1.2);
  if (f < 0.42) return GEM;
  if (f < 0.9) return gold(q.ny, 0.1);
  return toneAt(CLOTH, clamp01(0.5 + q.ny * 0.26 + (vnoise(x / 2, y / 2, z / 2, 5) - 0.5) * 0.3));
}

/** Where its lames cover it, over the back: how far inside their edge, and how far round. */
const over = (x, y, mid, r, wide) => {
  const round = atan2(abs(x), y - mid);
  return [(wide - round) * r, round * r];
};

const hips = (piece) => dressed(piece, {
  shell: 1.3, box: [-8, 8, -7.4, 9.4, -11, 8.4],
  shapes: spines([[5.4, -3.6, 1.7], [5, -6, 1.6], [4.4, -8.2, 1.4]]),
  tags: { spine },
  paint(q) {
    const c = cloth(q, q.x, q.y, q.z);
    if (c) return c;
    // Over its rump: lames from the cantle to the root of the tail.
    const [e, round] = over(q.x, q.y, 0.6, 4.6, 1.5 + max(0, -3 - q.z) * 0.03);
    const run = -4.2 - q.z;
    const p = plate(q, min(e, run + 0.1), { lap: ((run % 2.3) + 2.3) % 2.3, deep: 2.3, across: round, wide: 2.05 });
    return p;
  },
});

/** The seat, about the chest's own joint: how high its top is at a place, and how wide it is there. */
export const RAPTOR_SEAT = { y: 7.3, z: -3.2 };
const half = (z) => 3.5 - max(0, z - RAPTOR_SEAT.z - 1) * 0.16;
const seat = {
  tag: 'seat', hard: true,
  d(x, y, z) {
    const a = abs(x);
    const u = z - RAPTOR_SEAT.z;
    const top = RAPTOR_SEAT.y + (u / 4) ** 2 * 1.1 - max(0, a - half(z) + 1.1) ** 2 * 0.5;
    return max((y - top) * 0.9, a - half(z), 4.2 - y, abs(u) - 4.6);
  },
};
/** Its skirts, laid down over its ribs. */
const skirt = pair(path('skirt', [[2.4, 6.4, -2.6], [4.7, 3.6, -2.4], [5.3, 0.6, -1.9]], 3, 2.5, { hard: true, flat: 0.24 }));
/** Where each iron hangs, how far below it its tread is, and the leathers it hangs by. */
export const RAPTOR_IRON = { at: [6.7, -1.6, -0.1], tread: -2.7 };
const strap = pair(path('strap', [[4.4, 4.2, -0.9], [5.9, 1.6, -0.4], [6.6, -1.6, -0.1]], 0.6, 0.55, { hard: true, flat: 0.4 }));
const saddle = [
  seat, skirt, strap,
  // Cantle and pommel are cut like the back plates, high and pointed.
  ell('cantle', [0, 8.1, -7.7], [3.3, 2.7, 0.8], { hard: true, rot: [-0.3, 0, 0] }),
  path('bind', [[-3.2, 7.8, -7.7], [-2.2, 10.2, -8.3], [0, 11.3, -8.6], [2.2, 10.2, -8.3], [3.2, 7.8, -7.7]], 0.42, 0.42, { hard: true }),
  ell('cantle', [0, 8.2, 1.5], [2.5, 2, 0.8], { hard: true, rot: [0.24, 0, 0] }),
  path('bind', [[-2.4, 7.6, 1.6], [-1.5, 9.6, 1.9], [0, 10.5, 2.2], [1.5, 9.6, 1.9], [2.4, 7.6, 1.6]], 0.36, 0.36, { hard: true }),
  ell('gem', [0, 9, 2.5], [0.62, 0.72, 0.44], { hard: true }),
  // A rolled blanket strapped behind it.
  path('roll', [[-4, 6.9, -9.9], [4, 6.9, -9.9]], 1.35, 1.35, { hard: true }),
  ...[-2.4, 2.4].map((x) => hoop('strap', [x, 6.9, -9.9], 1.4, 0.26, 'x')),
];
const saddleTags = {
  seat(q) {
    if (q.d > 0) return 0;
    const a = abs(q.x);
    if (q.ny < 0.35) return abs(q.y - 6) < 0.2 ? gold(0, 0.1) : hide(q.ny, -0.1);
    if (abs(half(q.z) - a - 0.7) < 0.16) return frac(q.z / 0.8) < 0.6 ? GOLD[3] : HAIDE[1];
    return a < 1.9 ? toneAt(CLOTH, clamp01(0.62 - (min(tri((q.x + q.z) / 1.7), tri((q.x - q.z) / 1.7)) < 0.22 ? 0.34 : 0))) : hide(q.ny, 0.12);
  },
  cantle(q) {
    if (q.d > 0) return 0;
    const r = hypot(q.x, q.y - 9);
    return q.z < -8 && r < 0.62 ? GEM : q.z < -8 && r < 1.05 ? gold(q.ny, 0.2) : hide(q.ny, 0.04);
  },
  bind: (q) => (q.d > 0 ? 0 : gold(q.ny, 0.06)),
  gem: (q) => (q.d > 0 ? 0 : GEM),
  roll(q) {
    if (q.d > 0) return 0;
    const [y, z] = [q.y - 6.9, q.z + 9.9];
    if (abs(q.x) > 4.6) return frac(hypot(y, z) * 1.3 - atan2(y, z) / 6.283) < 0.4 ? TEAL[0] : TEAL[2];
    return abs(q.x) > 3.7 ? gold(q.ny) : toneAt(TEAL, clamp01(0.3 + q.ny * 0.34));
  },
  strap: (q) => (q.d > 0 ? 0 : hide(q.ny, 0.04)),
  skirt(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(abs(q.x), q.y, q.z);
    const e = min((1 - t) * 6, 2.6 - abs(q.z + 2.3 + t * 0.3));
    return e < 0.3 ? HAIDE[0] : e < 0.62 ? (frac((q.y + q.z) / 0.8) < 0.6 ? GOLD[3] : hide(q.ny)) : hide(q.ny, 0.12);
  },
};
const chest = (piece) => dressed(piece, {
  shell: 1.4, box: [-8.2, 8.2, -8.6, 12.6, -12, 12.4],
  shapes: [...saddle, ell('boss', [0, -1.2, 9.6], [1.7, 1.9, 0.9], { hard: true, rot: [0.42, 0, 0] }), ell('eye', [0, -1.1, 10.3], [0.95, 1.05, 0.5], { hard: true, rot: [0.42, 0, 0] })],
  tags: {
    ...saddleTags, boss: (q) => (q.d > 0 ? 0 : gold(q.ny, 0.1)),
    // Sobekar's eye: lit, and slit like a crocodile's.
    eye: (q) => (q.d > 0 ? 0 : abs(q.x) < 0.2 ? 0x031410 : GEM),
  },
  paint(q) {
    const { x, y, z } = q;
    const a = abs(x);
    // The breastplate: lames that lap downward round the breast, cut out for each wing.
    const wing = hypot(y + 0.4, z - 4.4) - 2.5;
    const e = min(z - 3.2 - max(0, 1 - y) * 0.1, wing, 3.4 - y + z * 0.1);
    const v = 6 - y + a * 0.2;
    const p = plate(q, e, { th: 0.55, lap: v % 2.5, deep: 2.5, across: a + (Math.floor(v / 2.5) & 1) * 1.05 + 1.05, wide: 2.1 });
    if (p) return p;
    const c = cloth(q, x, y + F.chest[1], z + F.chest[2]);
    if (c) return c;
    // The girth, and the strap from the breastplate to the saddle.
    if (z > -3.4 && z < -1.6 && y < 0 && q.d < 0.42) return min(z + 3.4, -1.6 - z) < 0.36 ? HAIDE[0] : hide(q.ny, 0.06);
    return 0;
  },
});

/* ------------------------------------------------------------ neck and head ------------------------------------------------------------ */

/** Lames down the back of the neck, from the poll to the shoulders. `from` and `to`: how far along the piece they go. */
const crinet = (pts, r, n, from, to, list) => (piece) => dressed(piece, {
  shell: 1.1, grow: 0.7,
  shapes: list, tags: { spine },
  paint(q) {
    const s = q.shape;
    if (!s.along) return 0;
    const t = s.along(q.x, q.y, q.z);
    const back = pts[0].map((v, i) => v + (pts[pts.length - 1][i] - v) * t);
    const round = atan2(abs(q.x), -(q.z - back[2]) * 0.85 + (q.y - back[1]) * 0.5);
    const len = 8.6;
    const e = min((1.36 - round) * r, (t - from) * len, (to - t) * len);
    const deep = (len * (to - from)) / n;
    const run = (to - t) * len;
    return plate(q, e, { th: 0.42, lap: ((run % deep) + deep) % deep, deep, across: round * r, wide: 1.7, rim: 0.36 });
  },
});
const neck = crinet([[0, -2, -2.8], [0, 5.5, 2.6]], 3.2, 3, 0.3, 1.02, spines([[1.6, -3.1, 1.5], [3.9, -1.7, 1.5]], 1.2, 0.5));
const nape = crinet([[0, -1, -0.6], [0, 4.1, 3.6]], 2.4, 2, 0, 0.72, spines([[1.4, -2.4, 1.3]], 1.2, 0.42));

const EYE = [1.75, 0.95, 2.6];
/** A mask with the ridged brow of a crocodile, down to a point over its nose; a headstall and a bit. */
const head = (piece) => dressed(piece, {
  shell: 0.9, box: [-4.2, 4.2, -3.4, 5, -4.6, 12.4],
  shapes: [
    ...both((s) => path('ridge', [[s * 0.8, 1.7, 5.6], [s * 1.75, 2.35, 3.6], [s * 2.05, 2.5, 1.6], [s * 1.7, 2.3, -0.6]], 0.2, 0.36, { hard: true })),
    horn('spine', [0, 1.15, 5.6], [0, 1, -0.7], 1.3, 0.42, [0, 0, -0.2]), horn('spine', [0, 0.95, 7.2], [0, 1, -0.7], 1, 0.36, [0, 0, -0.2]),
    ell('gem', [0, 1.95, 3.5], [0.5, 0.42, 0.62], { hard: true }),
    ...both((s) => hoop('ring', [s * 1.95, -0.55, 2.7], 0.56, 0.17, 'x')),
  ],
  tags: { spine, ridge: (q) => (q.d > 0 ? 0 : gold(q.ny, 0.04)), gem: (q) => (q.d > 0 ? 0 : GEM), ring: (q) => (q.d > 0 ? 0 : gold(q.ny, 0.14)) },
  paint(q) {
    if (q.tag !== 'hide') return 0;
    const { y, z } = q;
    const a = abs(q.x);
    const eye = hypot((z - EYE[2]) * 0.92, y - EYE[1]);
    const e = min(z + 1.6, (z < 3.4 ? 2.6 : 2.6 - (z - 3.4) * 0.36) - a, eye - 1.4, 9.4 - z, (y - 0.15 - max(0, 2.6 - z) * 0.3) * 1.2);
    if (e > 0) return plate(q, e, { th: 0.34, lap: z > 4.6 ? (9.4 - z) % 1.6 : 1, deep: z > 4.6 ? 1.6 : 0, rim: 0.28, tone: 0.1 });
    // Headstall behind the eye to the ring, and a strap about its nose.
    if (q.d < 0.26 && y > -0.9 && z < 2.6 && abs(z - 0.7 + (y + 0.6) * 0.42 - (0.6 - y) * 0.3) < 0.42) return hide(q.ny, 0.1);
    if (q.d < 0.24 && y > -0.7 && abs(z - 5.3) < 0.36) return hide(q.ny, 0.1);
    return 0;
  },
});

/* ------------------------------------------------------------ limbs and tail ------------------------------------------------------------ */

/** A shield on the outside of a limb, about `c` (y, z) and `r` across, in lames. */
const guard = ({ c, r, deep, wide, th = 0.5, out = 0.4, rim = 0.42, more = {} }) => (piece) => dressed(piece, {
  shell: 1.2, grow: 0.6, ...more,
  paint(q) {
    if (q.tag !== 'hide' || q.x < out) return 0;
    const [u, v] = [(q.y - c[0]) / r[0], (q.z - c[1]) / r[1]];
    // Round above and drawn to a point below.
    const e = (1 - hypot(u, v * (1 + max(0, -u) * 0.5))) * min(r[0], r[1]);
    const run = c[0] + r[0] - q.y + abs(q.z - c[1]) * -0.16 + 2;
    return plate(q, e, { th, lap: run % deep, deep, across: q.z - c[1] + wide / 2, wide, rim });
  },
});
const thighL = guard({ c: [-2.4, 0.1], r: [5, 3], deep: 2.3, wide: 1.9, out: 0.9, more: { box: [-4.2, 5.4, -14, 4.4, -6.6, 5.4] } });
const armL = guard({ c: [-1.4, 0], r: [2.9, 2], deep: 1.7, wide: 1.4, th: 0.4, rim: 0.34 });
const foreL = guard({ c: [-2.8, 0.2], r: [2.5, 1.4], deep: 1.7, wide: 1.4, th: 0.36, out: 0.2, rim: 0.32 });
/** A greave down the front of the long bone of its foot. */
const metaL = (piece) => dressed(piece, {
  shell: 1, grow: 0.6,
  paint(q) {
    const s = clamp01(-q.y / 7.6);
    // How far to the front of the bone.
    const front = (q.z - s * 5) * 0.84 + (q.y + 7.6 * s) * 0.55;
    const e = min(-q.y - 0.4, 6 + q.y, front + 0.5);
    const p = plate(q, e, { th: 0.42, lap: (6 + q.y) % 1.9, deep: 1.9, rim: 0.34 });
    return p && e > 0.4 && abs(q.x) < 0.26 ? gold(q.ny, 0.2) : p;
  },
});
const sickleL = (piece) => dressed(piece, {
  paint(q) {
    if (q.tag !== 'sickle') return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    return t > 0.08 && t < 0.2 && q.d < 0.22 ? gold(q.ny, 0.16) : 0;
  },
});
const RAD = [2.9, 2.2, 1.65];
const tail = (i) => (piece) => dressed(piece, {
  shell: 1.1, grow: 0.8,
  shapes: spines([[RAD[i] * 0.86, -1.4, 1.5 - i * 0.2], [RAD[i] * 0.8, -4, 1.4 - i * 0.2], ...(i < 2 ? [[RAD[i] * 0.72, -6.6, 1.3 - i * 0.2]] : [])], 0.9, 0.5 - i * 0.08), tags: { spine },
  paint(q) {
    const r = RAD[i] - (RAD[i] - 1.65) * clamp01(-q.z / 8) * 0.6;
    const [e, round] = over(q.x, q.y, 0, r, 1.62 - i * 0.12);
    const run = -q.z + 0.6;
    const deep = 2.2 - i * 0.24;
    return plate(q, min(e, run, (i < 2 ? 99 : 5.4) + q.z), { th: 0.4, lap: run % deep, deep, across: round, wide: 1.9 - i * 0.3, rim: 0.34 });
  },
});

/** A stirrup iron, hung by its top from the end of its leather. */
const iron = () => ({
  K: 3, box: [-1.7, 1.7, -3.4, 0.5, -1.3, 1.3], core: IRON[1], shell: 0, blend: 0.2,
  shapes: [path('iron', [[-1.1, -2.9, 0], [-1.05, -1.4, 0], [-0.5, -0.3, 0], [0, 0, 0], [0.5, -0.3, 0], [1.05, -1.4, 0], [1.1, -2.9, 0]], 0.27, 0.27, { hard: true }), slab('iron', [0, -2.95, 0], [1.25, 0.26, 0.95], 0.15)],
  paint: (q) => (q.d > 0 ? 0 : q.y > -2.8 && q.y < -2.6 && frac(q.z / 0.6) < 0.4 ? IRON[0] : toneAt(IRON, clamp01(0.5 + q.ny * 0.4))),
});

const WORN = { hips, chest, neck, nape, head, armL, foreL, thighL, metaL, sickleL, tailA: tail(0), tailB: tail(1), tailC: tail(2) };

let form = null;
/** Carves it, a piece at every `next()`. Its quills are the wild one's own. */
export function* battleRaptorSteps() {
  if (form) return form;
  const made = yield* sickleSteps((id, piece) => (WORN[id] ? WORN[id](piece) : piece), [['iron', () => carveForm(iron())]]);
  return (form = Object.assign(made, sickleQuills()));
}
export const battleRaptorForm = () => form ?? finish(battleRaptorSteps());
