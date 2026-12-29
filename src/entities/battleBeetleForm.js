import { clamp01, ell, finish, hoop, pair, path, slab, toneAt } from './giantForm.js';
import { AMBER, GOLD, frac, tri } from './ironhidePaint.js';
import { BEETLE, beetleSteps } from './tuskBeetleForm.js';
import { GLOW } from './piratePaint.js';

/**
 * The Battle Beetle: a Tusk Beetle broken to the saddle. Under its harness it is the wild one, plate for plate
 * (tuskBeetleForm.js): every piece of that is carved here again with what it wears built out from its shell.
 *
 * Its rider sits up on the shield of its neck, between the roots of its long horns, clear of the wing cases, so that
 * those can open. The harness is what Varkarn's keepers made for their own processions: a cloth of midnight blue worked
 * with suns, bands of the same blue in enamel round the wing cases with rubies along them, a sun on the back of the
 * saddle, plates on its thighs, and a lamp hung from each horn. Its spikes are sawn off and its tusks tipped with gold, for the sake of whoever walks beside it.
 *
 * Units, joints and sides are the wild one's: 0.05 m, +z forward, +y up, x > 0 its left, the body where it stands over the ground.
 */
const { abs, atan2, hypot, max, min, PI } = Math;

const NIGHT = [0x070918, 0x0d1130, 0x151b48, 0x202962, 0x323e84];
const LEATHER = [0x190708, 0x2c0d0e, 0x431616, 0x5d2320, 0x7d3a30];
const WOOL = [0x6d5c40, 0x9c8a62, 0xc9b88c, 0xe8dbb6];
const IRON = [0x23282b, 0x4d565a, 0x889297, 0xc6cfd2];
const RUBY = 0xd01c34 | GLOW;
const RUBY_HI = 0xff9a9c | GLOW;

const night = (up, o = 0) => toneAt(NIGHT, clamp01(0.42 + up * 0.32 + o));
const hide = (up, o = 0) => toneAt(LEATHER, clamp01(0.5 + up * 0.34 + o));
const gilt = (q, o = 0) => toneAt(GOLD, clamp01(0.5 + q.ny * 0.34 + q.nz * 0.08 + o));
const gem = (q) => (q.d > 0 ? 0 : q.ny * 0.8 + q.nz * 0.4 > 0.8 ? RUBY_HI : RUBY);

/** A sun, for a point (u, v) from the middle of one `r` across: a ruby in a disc, and eight rays. 0 off it. */
function sun(u, v, r) {
  const p = hypot(u, v) / r;
  if (p > 1) return 0;
  if (p < 0.2) return RUBY;
  if (p < 0.3) return GOLD[0];
  if (p < 0.52) return GOLD[4];
  if (p < 0.6) return GOLD[1];
  return tri((atan2(u, v) / PI) * 4 + 0.5) > (p - 0.6) * 2 + 0.16 ? GOLD[p > 0.84 ? 3 : 4] : 0;
}

/** The wild one's piece with `paint` asked first, `more` shapes on it (and those it does without left out), and its box and shell let out to hold them. */
const dressed = (piece, { shapes = [], without = () => false, shell = 0.6, box = piece.box, tags = null, paint = null }) => ({
  ...piece, box, shell: max(shell, piece.shell || 0),
  shapes: [...piece.shapes.filter((s) => !without(s)), ...shapes],
  paint: (q) => (tags?.[q.tag] ? tags[q.tag](q) : (q.tag === 'lock' ? 0 : paint?.(q)) || piece.paint(q)),
});

/* ------------------------------------------------------------ the shield, and the saddle on it ------------------------------------------------------------ */

/** The seat: how high its top is in the middle of it, and where. */
export const BEETLE_SEAT = { y: 27.7, z: 8 };
/** Where each iron hangs, and how far below it its tread is. */
export const BEETLE_IRON = { at: [12.9, 19.2, 9.8], tread: -2.7 };
/** Where each lamp hangs from its horn. */
export const LAMP = [8.2, 27.2, 22.6];
/** How far round the shield from the middle of its back, in units. */
const about = (x, y) => atan2(abs(x), max(0.01, y - 13.2)) * 12.2;

const half = (z) => 3.7 - max(0, z - 9) * 0.3;
const seat = {
  tag: 'seat', hard: true,
  d(x, y, z) {
    const a = abs(x);
    const u = z - BEETLE_SEAT.z;
    const top = BEETLE_SEAT.y + (u / 3.6) ** 2 * 1.1 - max(0, a - half(z) + 1.2) ** 2 * 0.5;
    return max((y - top) * 0.9, a - half(z), 24.2 - y, abs(u) - 4);
  },
};
const CREST = [0, 30.6, 3.9];
const chest = (piece) => dressed(piece, {
  shell: 0.9, box: [-18, 18, 4, 36, 1.6, 34.4],
  // The spikes at its sides are sawn off, and capped.
  without: (s) => s.tag === 'spike',
  shapes: [
    seat,
    ell('cantle', [0, 28.4, 4], [3.8, 3.4, 0.85], { hard: true, rot: [-0.16, 0, 0] }),
    // The sun it was made under stands up behind the rider.
    ell('sun', CREST, [3.1, 3.1, 0.7], { hard: true, rot: [-0.16, 0, 0] }),
    path('bind', [[3.8, 27.2, 4], [3.4, 29.2, 3.8], [2.5, 30.4, 3.6]], 0.42, 0.42, { hard: true }), path('bind', [[-3.8, 27.2, 4], [-3.4, 29.2, 3.8], [-2.5, 30.4, 3.6]], 0.42, 0.42, { hard: true }),
    ell('cantle', [0, 27.6, 12.1], [2.5, 2, 0.8], { hard: true, rot: [0.24, 0, 0] }),
    path('bind', [[-2.5, 27, 12.2], [-1.6, 29, 12.5], [0, 29.9, 12.8], [1.6, 29, 12.5], [2.5, 27, 12.2]], 0.4, 0.4, { hard: true }),
    ell('gem', [0, 28.3, 13], [0.72, 0.84, 0.5], { hard: true }),
    path('roll', [[-4, 26.6, 2.4], [4, 26.6, 2.4]], 1.3, 1.3, { hard: true }),
    pair(hoop('strap', [2.5, 26.6, 2.4], 1.34, 0.26, 'x')),
    pair(path('strap', [[4, 26, 8.6], [8.6, 23.8, 9], [11.8, 20.8, 9.5], [12.9, 19, 9.8]], 0.55, 0.5, { hard: true })),
    pair(ell('cap', [11.8, 13.6, 9.4], [1.7, 1.8, 1.8], { hard: true })), pair(ell('cap', [10.9, 17.9, 6.9], [1.3, 1.35, 1.35], { hard: true })),
    // What each lamp hangs by.
    pair(hoop('ring', [LAMP[0], LAMP[1] + 0.9, LAMP[2]], 1.35, 0.34, 'z')),
  ],
  tags: {
    seat(q) {
      if (q.d > 0) return 0;
      const a = abs(q.x);
      if (q.ny < 0.35) return abs(q.y - 26.2) < 0.24 ? gilt(q, 0.1) : hide(q.ny, -0.1);
      if (abs(half(q.z) - a - 0.7) < 0.2) return frac(q.z / 0.9) < 0.6 ? GOLD[4] : LEATHER[1];
      // Tufted, with a gold stud wherever its seams cross.
      const [u, v] = [tri((a + q.z) / 2.6), tri((a - q.z) / 2.6)];
      return max(u, v) < 0.3 ? GOLD[4] : hide(q.ny, min(u, v) < 0.24 ? -0.3 : 0.16);
    },
    cantle: (q) => (q.d > 0 ? 0 : hide(q.ny, 0.02)),
    sun(q) {
      if (q.d > 0) return 0;
      return sun(q.x, q.y - CREST[1], 3.1) || NIGHT[1];
    },
    bind: (q) => (q.d > 0 ? 0 : gilt(q, 0.06)), ring: (q) => (q.d > 0 ? 0 : gilt(q, 0.1)), cap: (q) => (q.d > 0 ? 0 : q.crease > 0.6 ? GOLD[1] : gilt(q, 0.06)),
    gem,
    roll(q) {
      if (q.d > 0) return 0;
      const [y, z] = [q.y - 26.6, q.z - 2.4];
      if (abs(q.x) > 4.6) return WOOL[frac(hypot(y, z) * 1.2 - atan2(y, z) / 6.283) < 0.4 ? 0 : 2];
      return toneAt(WOOL, clamp01(0.5 + q.ny * 0.34 - (frac(q.x / 1.4 + 0.5) < 0.22 ? 0.4 : 0)));
    },
    strap: (q) => (q.d > 0 ? 0 : hide(q.ny, 0.1)),
  },
  paint(q) {
    if (q.tag !== 'shield' && q.tag !== 'shoulder' && q.tag !== 'hide') return 0;
    const { x, y, z } = q;
    // The girth.
    if (y < 11.4) return z > 8.4 && z < 10.8 && q.d < 0.4 ? (min(z - 8.4, 10.8 - z) < 0.4 ? LEATHER[0] : hide(q.ny, 0.06)) : 0;
    const w = about(x, y);
    // The skirts of the saddle, over the cloth.
    const s = min(9.4 - w, 2.7 - abs(z - 8.8 - w * 0.1), w - 2);
    if (s > 0) return q.d > (s < 0.3 ? 0.6 : 0.9) ? 0 : s < 0.34 ? LEATHER[0] : s < 0.72 ? (frac((w + z) / 0.9) < 0.6 ? GOLD[4] : hide(q.ny)) : hide(q.ny, 0.12);
    // The cloth: to a hem that hangs in points, each with a tassel.
    const hem = 15.4 + tri((z - 9.2) / 3) * 1.6;
    const e = min(hem - w, z - 8.7, 17.6 - z);
    if (e <= -1.3 || q.d > 0.5 || w < 1) return 0;
    if (e <= 0) return w > hem && tri((z - 9.2) / 3) > 0.74 && z > 8.7 && z < 17.6 && y > 9.4 ? WOOL[frac(z * 1.3) < 0.5 ? 1 : 3] : 0;
    if (e < 0.5) return gilt(q, 0.04);
    if (e < 0.9) return NIGHT[0];
    if (e < 1.36) return gilt(q, -0.14);
    const c = sun(w - 11.6, z - 13.6, 2.7);
    if (c) return c;
    return tri((w + z) / 3.1) > 0.9 && tri((w - z) / 3.1) > 0.9 ? GOLD[3] : night(q.ny);
  },
});

/* ------------------------------------------------------------ the rest of it ------------------------------------------------------------ */

/** Bands about its wing cases: enamel between two edges of gold, with a ruby at every step. */
const BANDS = [-4.9, -14.6];
const caseL = (piece) => dressed(piece, {
  shell: 0.5,
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'horn') return q.shape.along(x, y, z) > 0.62 && q.d <= 0 ? gilt(q, 0.12) : 0;
    if (tag !== 'case' || y < 12.4 || x < 0.75 || q.ny * (y - 11.6) + q.nx * x < 0) return 0;
    for (const at of BANDS) {
      const e = 1.75 - abs(z - at);
      if (e <= 0 || q.d > 0.5) continue;
      if (e < 0.56) return gilt(q, 0.06);
      if (e < 0.8) return NIGHT[0];
      const w = atan2(x, y - 11.6) * 12.6;
      const p = hypot((frac(w / 3.4 + 0.1) - 0.5) * 3.4, z - at);
      return p < 0.62 ? (p < 0.3 ? RUBY_HI : RUBY) : p < 0.95 ? GOLD[4] : night(q.ny, 0.06);
    }
    return 0;
  },
});
/** Its bridle: a ruby on its brow, a strap down its cheek, and a ring each side for the rein. */
export const BIT = [6.3, 9.3, 22.6];
const head = (piece) => dressed(piece, {
  shell: 0.5,
  shapes: [
    ell('stone', [0, 16, 23.6], [1.15, 1.3, 0.9], { hard: true, rot: [-0.7, 0, 0] }), ell('mount', [0, 15.8, 23.2], [1.8, 1.95, 0.9], { hard: true, rot: [-0.7, 0, 0] }),
    pair(hoop('bit', BIT, 0.95, 0.32, 'x')),
  ],
  tags: { stone: gem, mount: (q) => (q.d > 0 ? 0 : gilt(q, 0.1)), bit: (q) => (q.d > 0 ? 0 : gilt(q, 0.14)) },
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'nose') {
      const t = q.shape.along(x, y, z);
      return t > 0.3 && t < 0.46 && q.d < 0.4 ? (t < 0.33 || t > 0.43 ? gilt(q, 0.14) : tri(atan2(x, z - 30) * 1.3) > 0.6 ? RUBY : night(q.ny, 0.1)) : 0;
    }
    if (tag !== 'skull' || q.d > 0.4) return 0;
    // Across its brow, and down behind its eyes.
    const strap = abs(z - 19.4 - max(0, 13 - y) * 0.45);
    return strap < 0.85 ? (strap > 0.5 ? LEATHER[0] : frac((y + abs(x)) / 1.7) < 0.34 ? GOLD[4] : hide(q.ny, 0.1)) : 0;
  },
});
/** Its tusks are tipped, so that they turn aside what they meet and do not run it through. */
const tuskL = (piece) => dressed(piece, {
  shapes: [ell('tip', [5, 13.3, 42.6], [1.15, 1.15, 1.15], { hard: true })],
  tags: { tip: (q) => (q.d > 0 ? 0 : gilt(q, 0.12)) },
  paint(q) {
    if (q.tag !== 'tusk' || q.d > 0.36) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    if (t > 0.8) return q.d > 0 ? 0 : gilt(q, 0.06);
    return t > 0.14 && t < 0.26 ? (t < 0.16 || t > 0.24 ? gilt(q, 0.12) : night(q.ny, 0.1)) : 0;
  },
});
/** A plate of enamel down the outside of each thigh. */
const femur = (long) => (piece) => dressed(piece, {
  shell: 0.5,
  paint(q) {
    if (q.tag !== 'leg' || q.z < 0.3 || q.d > 0.44) return 0;
    const t = -q.y / long;
    const e = min((t - 0.12) * long, (0.84 - t) * long, q.z - 0.2);
    if (e <= 0) return 0;
    if (e < 0.5) return gilt(q, 0.08);
    return abs(q.x) < 0.6 && abs(t - 0.48) < 0.06 ? RUBY : abs(tri(t * 5) - 0.5) < 0.12 ? GOLD[3] : night(q.ny, 0.12);
  },
});
const shin = (long) => (piece) => dressed(piece, {
  shell: 0.4,
  paint(q) {
    if (q.tag !== 'leg' || q.d > 0.36) return 0;
    const t = -q.y / long;
    return t > 0.1 && t < 0.24 ? (t < 0.13 || t > 0.21 ? gilt(q, 0.1) : night(q.ny, 0.1)) : 0;
  },
});

/** A stirrup iron, hung by its top from the end of its leather. */
const iron = () => ({
  K: 3, box: [-1.7, 1.7, -3.4, 0.5, -1.3, 1.3], core: IRON[1], shell: 0, blend: 0.2,
  shapes: [path('iron', [[-1.1, -2.9, 0], [-1.05, -1.4, 0], [-0.5, -0.3, 0], [0, 0, 0], [0.5, -0.3, 0], [1.05, -1.4, 0], [1.1, -2.9, 0]], 0.27, 0.27, { hard: true }), slab('iron', [0, -2.95, 0], [1.25, 0.26, 0.95], 0.15)],
  paint: (q) => (q.d > 0 ? 0 : q.y > -2.8 && q.y < -2.6 && frac(q.z / 0.6) < 0.4 ? IRON[0] : toneAt(IRON, clamp01(0.5 + q.ny * 0.4))),
});
/** A lamp: amber out of the seams of the Hollow, in a cage of gold. */
const lamp = () => ({
  K: 3, box: [-2.2, 2.2, -7.6, 0.9, -2.2, 2.2], core: GOLD[1], shell: 0, blend: 0.2,
  shapes: [
    hoop('chain', [0, 0, 0], 0.62, 0.24, 'x', { hard: true }), hoop('chain', [0, -1.1, 0], 0.62, 0.24, 'z', { hard: true }),
    { tag: 'roof', hard: true, d: (x, y, z) => max(max(abs(x), abs(z)) - 0.5 - max(0, -1.6 - y) * 0.95, y + 1.6, -3.4 - y) * 0.8 },
    { tag: 'light', hard: true, d: (x, y, z) => max(abs(x), abs(z), abs(y + 4.8) - 0.5) - 1.05 },
    ...[-1, 1].flatMap((s) => [-1, 1].map((r) => slab('post', [s * 1.3, -4.9, r * 1.3], [0.28, 1.7, 0.28], 0.05))),
    slab('foot', [0, -6.6, 0], [1.8, 0.36, 1.8], 0.15), ell('foot', [0, -7, 0], [0.6, 0.55, 0.6], { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'light' ? AMBER[abs(q.y + 4.9) < 0.7 && min(abs(q.x), abs(q.z)) < 0.45 ? 3 : 2] : q.tag === 'roof' && q.y < -3 ? GOLD[4] : gilt(q, q.tag === 'post' ? 0.1 : 0)),
});

const WORN = { chest, head, caseL, tuskL, ...Object.assign({}, ...BEETLE.legs.map(({ upper, lower }, i) => ({ [`femurL${i}`]: femur(upper), [`shinL${i}`]: shin(lower) }))) };

let form = null;
/** Carves it, a piece at every `next()`. */
export function* battleBeetleSteps() {
  if (form) return form;
  return (form = yield* beetleSteps((id, piece) => (WORN[id] ? WORN[id](piece) : piece), [['iron', iron], ['lamp', lamp]]));
}
export const battleBeetleForm = () => form ?? finish(battleBeetleSteps());
