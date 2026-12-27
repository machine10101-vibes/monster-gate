import { carveEven, carveForm, clamp01, ell, horn, joinForms, lathe, less, loft, pair, path, toneAt, vnoise, web } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { scaled } from './scales.js';
import { EMBER, GILL, HIDE, INK, LAMP, MOSS, MUD, PALE, REED, RUSH, THROAT, WART, WISP, caked, ember, fin, flat, frac, lit, nail, reed, rush, snail, strand, tooth, warty, weed, whorls } from './fenPaint.js';

/**
 * Quagmaw, the Mire Hydra, carved in pieces: a thing with the bones of a crocodile, so long in the mire that the mire is most
 * of it. A broad low body on four bowed legs, with a hill of peat on its back, and in that whatever has drowned there: grave
 * reeds, bulrushes, an eel-trap, lanterns still alight on their crooks. Gas burns in the gill slits down its flanks and in the
 * four mud chimneys along its spine. Its tail is a crocodile's, two rows of keels running into one. And out of its shoulders
 * three necks: in the middle the gator, plated, with the long jaws; on its left the toad, fat and warted, with a bladder
 * under its chin; on its right the eel, slack and smooth and longer than the others, with a jaw too big for it that is lit from inside.
 *
 * One unit is 0.05 m, +z the way it faces, x > 0 its left. The body is carved where it stands, the tail straight out behind
 * it. The necks are carved a link at a time, each standing up along +y from the joint it turns on with its throat toward +z;
 * the heads looking down +z from where they sit on the last link; the legs hanging straight down, their outer side toward +z.
 */
const { PI, abs, atan2, cos, floor, hypot, max, min, sin } = Math;
const TAU = PI * 2;
const K = 1.3;

/** Where the joints are, over the ground; the necks and legs, from what they hang on: how long each bone is, and where the foot rests. */
export const QUAGMAW = {
  body: [0, 25, 6], rump: [0, 25, -7],
  necks: {
    gator: { on: [0, 35, 21], links: [15.5, 15.5, 15, 13.5], r: [10, 8.5, 7.5, 6.8, 6.3], jaw: [0, -1.6, 2.4], mouth: 27 },
    toad: { on: [13, 31, 18.5], links: [13.6, 13.2, 12.6, 11.2], r: [8.8, 7.9, 7.3, 7.1, 7.2], jaw: [0, -1.4, 0.4], mouth: 15 },
    eel: { on: [-13, 31, 18.5], links: [15.4, 15, 14.6, 13], r: [7.6, 6.2, 5.3, 4.7, 4.3], jaw: [0, -1, 1], mouth: 22 },
  },
  lidGator: [5.9, 7.8, 6.2], lidToad: [7.7, 7.6, 6.6], pouch: [0, -5, 6], chin: [0, -6.4, 21],
  reeds: [2.6, 42, 2.4], rushes: [-4.6, 35, -17],
  lamps: [[16.4, 57.4, -4.4], [-14.8, 52, -23]],
  tail: [0, 21, -33], links: [15, 14, 13, 17],
  /** How high the middle of the tail has to be at each of its joints to be clear of the ground. */
  clear: [9.4, 7.6, 5.8, 3.9, 1.9],
  arm: { on: 'body', hip: [13, 22, 14], upper: 17, lower: 18, sole: 2.6, rest: [28.5, 21] },
  leg: { on: 'rump', hip: [12, 22, -17], upper: 18.5, lower: 18, sole: 2.6, rest: [28.5, -23] },
};
const S = QUAGMAW;

/** Where the gas comes out of her: a slit in her flank for each side four times over, then the chimneys. */
const SLITS = [[21.4, 27.5, 9.4], [21.6, 27.5, 5], [21.6, 27.5, 0.6], [21.2, 27.5, -3.8]];
const CHIMNEYS = [[-2.4, 46.6, -4.4], [2.6, 43.2, -12.6], [-1.6, 39.4, -20.6], [1.2, 35.6, -28]];
export const QUAGMAW_VENTS = [...SLITS, ...SLITS.map(([x, y, z]) => [-x, y, z]), ...CHIMNEYS];

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const TOAD = [0x15150a, 0x26260d, 0x3c3a12, 0x57501a, 0x776a26, 0x988838];
const EEL = [0x04070c, 0x0a121b, 0x111f2e, 0x1a3044, 0x284a5c, 0x41707c];
const GUM = [0x140306, 0x2c080c, 0x501418, 0x7a2a28, 0xa04a40];
const WICKER = [0x1c0f06, 0x3a220e, 0x5e3b18, 0x865a28, 0xae8044];
const IRON = [0x100e0d, 0x221d1a, 0x3a312b, 0x5a4a3e, 0x7a5636];
const PLATE = [0x2a2414, 0x463c20, 0x685a30, 0x8c7c48, 0xb0a068];
/** Gas: painted white, for what it is drawn with to colour (green, and fire when she rages). */
const GAS = [0x6a6a6a, 0x9c9c9c, 0xd8d8d8, 0xffffff].map((c) => c | GLOW);

const wavy = (x, z, s = 1) => (vnoise(x * 0.24, z * 0.24, s, 83) - 0.5) * 2;
/** Mud that lies on a thing down to `low`, where it breaks off along a ragged edge. */
const crust = (c, r, low, s) => less(ell('mud', c, r, { hard: true }), { d: (x, y, z) => y - low - wavy(x, z, s) * 1.8 });

/** The broad plates across a belly or a throat, `run` along it and `wide` across: a dark line where each goes in under the next, embers showing here and there. */
function plated(q, run, wide, { size = 3, more = 0, seed = 1, ramp = PLATE, hot = 0.7 } = {}) {
  const v = run / size + abs(wide) * 0.03;
  const at = frac(v);
  if (q.d > 0.3 * at) return 0;
  if (at < 0.2) return toneAt(ramp, 0.06);
  if (vnoise(run / 2.6, wide / 2.6 + 30, seed, 78) > hot) return flat(q, EMBER, 0);
  return toneAt(ramp, lit(q, more + (at > 0.72 ? 0.1 : -0.06) + (vnoise(floor(v), 3, seed, 79) - 0.5) * 0.2));
}
/** Her hide: how far round her a point is decides whether that is mud run down from the hill on her back, hide, or the plates under her. */
function skin(q, cy, more = 0) {
  const { x, y, z } = q;
  const round = atan2(abs(x), y - cy);
  if (round > 2.24 + (vnoise(z * 0.3, 1, 1, 81) - 0.5) * 0.3) return plated(q, z + 60, x, { seed: 2 });
  const side = x > 0 ? 1 : 2;
  if (y > 35.4 - 11 * max(0, vnoise(z / 2.6, side, 4, 82) - 0.34)) return caked(q, { seed: 1, moss: 0.5 });
  if (round > 1.86 && vnoise(z * 0.42, side, 4, 86) > 0.56) return flat(q, EMBER, -0.04);
  return warty(q, 60 - z, round * 15 + 20, { size: 3.3, lip: 0.9, seed: 2, more });
}

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** The gill slit a point on her flank is in: how far across it (1 at its edge) in `u`, or 9. */
function slitAt(x, y, z) {
  if (abs(x) < 13) return 9;
  let best = 9;
  for (let i = 0; i < 4; i++) {
    const h = (y - 27.4) / (6.6 - i * 0.7);
    if (abs(h) > 1.3) continue;
    const u = abs(z - SLITS[i][2] + h * h * 1.5 - h * 0.5) / 1.05;
    best = min(best, max(u, abs(h) > 1 ? 1 + (abs(h) - 1) * 5 : 0, u + 0.6 * abs(h) ** 4));
  }
  return best;
}
const barnacles = (list) => list.map(([x, y, z, r, n]) => Object.assign(horn('shell', [x, y, z], n, r * 1.3, r), { at: [x, y, z], n }));
const barnacle = (q) => {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  return t > 0.86 ? INK : toneAt(PALE, clamp01(0.14 + t * 0.4 + (frac(atan2(q.nx, q.nz) * 1.6) < 0.4 ? -0.16 : 0.06)));
};
/** An eel-trap, a long basket with a neck, thrown up on her back and stove in: open toward +z, its axis lifted by `rise`. */
function trap(c, len, r) {
  const s = lathe('wicker', [0, 0, 0], [[0, r * 0.34], [len * 0.16, r * 0.4], [len * 0.34, r * 0.86], [len * 0.7, r], [len, r * 0.9]], 'z', { wall: 0.95 });
  const [ca, sa, cb, sb] = [cos(0.5), sin(0.5), cos(0.34), sin(0.34)];
  const own = [0, 0, 0];
  const into = (x, y, z) => {
    const [a, b, d] = [x - c[0], y - c[1], z - c[2]];
    const [a2, d2] = [a * cb + d * sb, -a * sb + d * cb];
    own[0] = a2;
    own[1] = b * ca - d2 * sa;
    own[2] = b * sa + d2 * ca;
    return own;
  };
  return { ...s, len, into, d: (x, y, z) => { const [a, b, d] = into(x, y, z); return max(s.d(a, b, d), 2.4 + wavy(a * 2, d * 2, 7) * 1.4 - hypot(a + r * 0.7, b - r * 0.7, d - len * 0.86)); } };
}
const wicker = (q) => {
  if (q.d > 0) return 0;
  const [a, b, d] = q.shape.into(q.x, q.y, q.z);
  const ring = frac(d / 3.4) < 0.3;
  const stake = frac((atan2(a, b) / TAU) * 11) < 0.42;
  return ring || stake ? toneAt(WICKER, clamp01((ring ? 0.62 : 0.42) + q.ny * 0.24)) : WICKER[0];
};
const crook = (pts, r) => path('pole', pts, r, r * 0.72, { hard: true });
const pole = (q) => (q.d > 0 ? 0 : toneAt(WICKER, clamp01(0.3 + q.ny * 0.2 + q.nx * 0.1 + (frac(q.shape.along(q.x, q.y, q.z) * 7) < 0.14 ? -0.26 : 0))));
/** A chimney of mud the gas comes out of. */
const chimney = ([x, y, z], tall) => Object.assign(lathe('chimney', [x, y, z], [[0, 1.9], [1, 2.5], [tall * 0.6, 3.1], [tall, 4.6]]), { top: [x, y, z] });
function chimneys(q) {
  const [x, y, z] = q.shape.top;
  const off = hypot(q.x - x, q.z - z);
  if (off < 1.5 && q.y > y - 2.4) return q.y > y - 1 ? 0 : GAS[off < 0.8 ? 3 : 2];
  if (off < 2.3 && q.y > y - 1) return q.d > 0 ? 0 : EMBER[1];
  return caked(q, { seed: 6, moss: 0.66 });
}
/** The keels a crocodile has down its back. */
const keel = (x, y, z, h, lean = 0.2) => Object.assign(ell('keel', [x, y, z], [1.15, h, h * 0.84], { hard: true, rot: [-0.55, 0, -lean] }), { foot: y });
const keels = (q) => (q.d > 0 ? 0 : toneAt(HIDE, clamp01(0.24 + (q.y - q.shape.foot) * 0.11 + abs(q.nx) * 0.08)));

const body = () => carveForm({
  K, pivot: S.body, box: [-25, 25, 9, 62, -11, 34], shell: 0.9, blend: 5, core: HIDE[1], skin: 1.6,
  shapes: [
    loft('hide', 'z', [[-10, 0, 25, 18, 12, 11.6], [-4, 0, 25.4, 19.6, 13, 12.6], [4, 0, 25.8, 20, 14, 13], [13, 0, 26, 18.6, 14, 13], [21, 0, 26.4, 15, 12, 11.6], [27, 0, 27.4, 9.6, 8, 9], [30.4, 0, 28, 4.4, 4, 5]]),
    pair(ell('hide', [14, 24, 15], [7.4, 9, 8.6])), pair(path('hide', [[7, 26, 9], S.necks.toad.on], 10.6, 8.7)), path('hide', [[0, 28, 9], S.necks.gator.on], 12, 9.8),
    crust([0, 36, -1], [17.4, 9.4, 15], 33, 1), crust([4, 42, 2], [9.6, 5, 9], 38, 2),
    chimney(CHIMNEYS[0], 9), trap([-9.4, 42.4, -6.4], 17, 5.2),
    crook([[9.6, 38, -1], [12.6, 50, -4.6], [13, 59, -5.6], [15, 60.4, -5], [16.5, 58.8, -4.4]], 0.95),
    snail([10.6, 45.4, 4.4], 2.9),
    ...barnacles([[17.6, 35, 5, 1.7, [0.6, 0.8, 0.1]], [15.6, 37, 8, 1.3, [0.5, 0.9, 0.2]], [18.6, 34, 1.4, 1.2, [0.8, 0.6, 0]], [-17, 35.6, 8.6, 1.8, [-0.6, 0.8, 0.2]], [-18.6, 34, 4.6, 1.3, [-0.8, 0.6, 0]], [-15.6, 37.4, 11, 1.2, [-0.4, 0.9, 0.3]], [6, 21, 29.4, 1.5, [0.4, -0.2, 0.9]], [-7.4, 24, 29, 1.2, [-0.4, 0, 0.9]]]),
    ...[[18.8, 34, 11.6, 9, 1.2], [19.8, 33, -7, 11, 1.3], [-19, 34, 12.4, 11, 1.3], [-20, 33, -7.4, 8, 1.1], [9, 27, 28, 8, 1.1], [-5, 27, 30, 10, 1.2]].map(([x, y, z, len, r]) => strand([x, y, z], len, r, [Math.sign(x) * 1.6, -1])),
  ],
  paint(q) {
    switch (q.tag) {
      case 'mud': return caked(q, { seed: 1, moss: 0.46 });
      case 'chimney': return chimneys(q);
      case 'wicker': return wicker(q);
      case 'pole': return pole(q);
      case 'snail': return whorls(q);
      case 'shell': return barnacle(q);
      case 'weed': return weed(q);
      default:
    }
    const u = slitAt(q.x, q.y, q.z);
    if (u < 1) return q.d > -0.8 ? 0 : GAS[u < 0.42 ? 3 : u < 0.75 ? 2 : 1];
    if (u < 1.8) return flat(q.d > 0.85 ? q : { ...q, d: q.d - 0.85, nx: q.nx, ny: q.ny, nz: q.nz }, GILL, u < 1.45 ? 0.1 : -0.26);
    return skin(q, 25.6);
  },
});

const rump = () => carveForm({
  K, pivot: S.rump, box: [-23, 23, 9, 55, -36, -3], shell: 0.9, blend: 5, core: HIDE[1], skin: 1.4,
  shapes: [
    loft('hide', 'z', [[-35.6, 0, 21, 7.8, 8, 7.4], [-31, 0, 21.4, 10, 9.2, 8.8], [-24, 0, 22.8, 14.4, 10.8, 10.4], [-14, 0, 24.2, 18, 11.8, 11.4], [-4, 0, 25.2, 19.2, 12.6, 12.2]]),
    pair(ell('hide', [13, 22, -17], [8, 9.6, 9.6])),
    crust([-1, 33.4, -14], [13, 6.4, 12], 31, 3),
    ...CHIMNEYS.slice(1).map((c, i) => chimney(c, 8.6 - i)),
    crook([[-6, 34, -16], [-9, 46, -21], [-11, 53, -23], [-13.6, 54.4, -23.2], [-14.9, 53.2, -23]], 0.9),
    ...[[8.4, 33.6, -24, 3.4], [6.6, 31.4, -29, 3.2], [5.4, 29.6, -33.4, 3]].map(([x, y, z, h]) => pair(keel(x, y, z, h))),
    ...barnacles([[15, 31.6, -11, 1.6, [0.7, 0.7, 0]], [-15.4, 31.4, -8.6, 1.8, [-0.7, 0.7, 0]], [-13.6, 32.6, -12.4, 1.2, [-0.6, 0.8, 0]]]),
    strand([17.6, 28, -7.6], 9, 1.2, [1.4, -1]), strand([-17, 29, -13], 11, 1.3, [-1.4, -1.6]), strand([10.6, 27, -28], 8, 1, [1, -1]),
  ],
  paint(q) {
    if (q.tag === 'mud') return caked(q, { seed: 3, moss: 0.42 });
    if (q.tag === 'chimney') return chimneys(q);
    if (q.tag === 'keel') return keels(q);
    if (q.tag === 'pole') return pole(q);
    if (q.tag === 'shell') return barnacle(q);
    if (q.tag === 'weed') return weed(q);
    return skin(q, 23.6);
  },
});

/** What grows on her: grave reeds and bulrushes, in two clumps. */
const reeds = () => carveForm({
  K: 1.7, pivot: S.reeds, box: [-13, 19, 40, 76, -14, 15], blend: 0.3, core: 0x2a2408, skin: 0.8,
  shapes: [
    ...rush([2.6, 41, 2], [7, 73, -6], { bend: [0, 0.4, 1], head: 7, r: 0.62 }), ...rush([1, 41, 1], [-3, 66, -7], { bend: [0, 0.4, 0.8], head: 5.6, r: 0.56 }), ...rush([4, 41, 3.4], [12, 62, 1], { bend: [-0.4, 0.8, 0], head: 5, r: 0.52 }),
    ...rush([3, 41, 4], [17, 56, 6], { bend: [-1, 2.4, 0], wide: 1.5, n: [0.4, 0, 1] }), ...rush([1.6, 41, 3], [-9, 57, 5], { bend: [0.8, 2, 0], wide: 1.4, n: [-0.4, 0, 1] }), ...rush([3.4, 41, 0], [9, 64, -12], { bend: [0, 1, 1], wide: 1.4, n: [1, 0, 0.5] }),
    ...rush([1, 41, 2], [-6, 52, 12], { bend: [0, 2, -0.6], wide: 1.4, n: [1, 0, 0.4] }), ...rush([4, 41, 3], [10, 51, 13], { bend: [0, 2, -0.6], wide: 1.4, n: [1, 0, -0.5] }),
  ],
  paint: reed,
});
const rushes = () => carveForm({
  K: 1.7, pivot: S.rushes, box: [-17, 8, 33, 60, -30, -6], blend: 0.3, core: 0x2a2408, skin: 0.8,
  shapes: [
    ...rush([-4.6, 34, -17], [-5, 58, -26], { bend: [0, 0.4, 0.9], head: 5.6, r: 0.56 }), ...rush([-4, 34, -16], [2, 52, -23], { bend: [0, 0.4, 0.6], head: 4.6, r: 0.5 }),
    ...rush([-5, 34, -16], [-15.6, 46, -12], { bend: [0.8, 2, 0], wide: 1.3, n: [-0.3, 0, 1] }), ...rush([-3.6, 34, -15], [6, 46, -10], { bend: [-0.6, 2, 0], wide: 1.3, n: [0.3, 0, 1] }), ...rush([-4.4, 34, -18], [-2, 47, -29], { bend: [0, 1.6, 0.8], wide: 1.3, n: [1, 0, 0.2] }),
  ],
  paint: reed,
});
/** A drowned lantern, hung by its ring: rusted, and still alight. */
const lamp = () => carveForm({
  K: 2.1, box: [-3.4, 3.4, -9.6, 1, -3.4, 3.4], blend: 0.3, core: IRON[0], skin: 0.7,
  shapes: [
    lathe('iron', [0, 0.6, 0], [[0, 0.5], [1.2, 0.6], [1.4, 1.5], [2.8, 2.9], [3.3, 2.9]]), lathe('glass', [0, -2.6, 0], [[0, 2.2], [4.6, 2.2]]), lathe('iron', [0, -7.1, 0], [[0, 2.8], [1, 2.8], [1.6, 1.6], [2.2, 0.6]]),
    strand([1.8, -7.6, 1], 1.8, 0.5, [0, 0]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'weed') return weed(q);
    if (q.tag === 'iron') return toneAt(IRON, clamp01(0.4 + q.ny * 0.3 + (vnoise(q.x, q.y, q.z, 88) - 0.5) * 0.5));
    if (frac((atan2(q.x, q.z) / TAU) * 4 + 0.09) < 0.18) return IRON[1];
    return LAMP[max(1, min(4, floor(4.6 - abs(q.y + 5.2) * 1.1)))];
  },
});

/* ------------------------------------------------------------ the tail ------------------------------------------------------------ */

const FROM = S.links.map((_, i) => S.tail[2] - S.links.slice(0, i).reduce((s, v) => s + v, 0));
const TY = S.tail[1];
/** The two rows of keels run into one, a third of the way down it. */
const TAIL_KEELS = [[4.4, 28.4, -38, 3], [3.6, 27.4, -42.6, 3], [2.8, 26.6, -47, 3], [1.6, 26, -51.6, 3.2], [0, 26, -56, 3.8], [0, 25.4, -61, 3.8], [0, 24.6, -66, 3.7], [0, 23.8, -71, 3.5], [0, 23, -76, 3.3], [0, 22.4, -81, 3], [0, 21.8, -85.6, 2.6], [0, 21.2, -89.6, 2]];
const link = (i) => () => {
  const [z0, z1] = [FROM[i], FROM[i] - S.links[i]];
  const last = i === 3;
  return carveEven({
    K, pivot: [0, TY, z0], box: [-10, 10, 11, 33, last ? z1 - 1 : z1 - 0.8, z0 + 1], shell: 0.7, blend: 1, core: HIDE[1], skin: 1.3,
    shapes: [
      loft('hide', 'z', [[-92.6, 0, 20.4, 0.8, 1, 0.8], [-84, 0, 20.6, 2, 2.4, 2], [-74, 0, 20.8, 3.2, 3.8, 3.2], [-60, 0, 21, 4.8, 5.4, 4.8], [-46, 0, 21, 6.4, 7, 6.4], [-32, 0, 21, 8.8, 8.8, 8.2]]),
      ...TAIL_KEELS.map(([x, y, z, h]) => (x ? pair(keel(x, y, z, h, 0.16)) : keel(0, y, z, h, 0))),
    ].map((s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), last ? -99 : z1 - 0.6 - z, z - z0 - 1) })),
    paint(q) {
      if (q.tag === 'keel') return keels(q);
      const round = atan2(abs(q.x), q.y - TY);
      if (round > 2.2) return plated(q, q.z + 100, q.x, { seed: 4 });
      // Barred with embers, as a newt's is.
      if (round > 0.9 && frac(q.z / 9.4 + vnoise(q.y / 3, 1, 2, 87) * 0.3) < 0.24) return flat(q, EMBER, -0.1);
      return warty(q, 60 - q.z, round * 6 + 20, { size: 2.8, lip: 0.6, seed: 5 });
    },
  });
};

/* ------------------------------------------------------------ the necks ------------------------------------------------------------ */

/** What is seen of a neck when its head is off: raw, with a bone in it. */
const stump = (q) => (q.d > 0 ? 0 : hypot(q.x, q.z + 1.4) < 1.7 ? PALE[3] : toneAt(GUM, 0.3 + vnoise(q.x / 1.4, q.z / 1.4, 3, 77) * 0.6));
/** A link of a neck: round at the foot, where it turns in the end of the one before; cut off square at its top, where the next one turns. */
const neck = (kind, i, { shapes = () => [], paint, shell = 0.5, thick = 1 }) => () => {
  const { links, r } = S.necks[kind];
  const [L, a, b] = [links[i], r[i], r[i + 1]];
  const from = links.slice(0, i).reduce((s, v) => s + v, 0);
  const w = max(a, b) + 3.4;
  return carveEven({
    K: 1.35, box: [-w, w, -a - 0.4, L + 1.4, -w - 3, w], shell, blend: 1.4, core: HIDE[1], skin: 1.3,
    shapes: [path('hide', [[0, 0, 0], [0, L, 0]], a, b, { flat: thick }), ...shapes({ L, a, b, from })].map((s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), y - L - (s.tag === 'hide' ? 0 : 1.2)) })),
    paint: (q) => (i === 3 && q.y > L - 1.2 && hypot(q.x, q.z) < b - 0.9 ? stump(q) : paint(q, atan2(abs(q.x), -q.z), from + q.y, (a + b) / 2)),
  });
};
/** The gator's: rows of plate down the back of it, two keels to a row, and a ribbed throat. */
const gatorNeck = (i) => neck('gator', i, {
  shapes: ({ L, a, b }) => [0.24, 0.72].map((t) => { const r = a + (b - a) * t; return pair(ell('keel', [r * 0.42, L * t, -r * 0.92], [1.2, 2.9, 2.5], { hard: true, rot: [0.5, 0, 0] })); }),
  paint(q, round, run, r) {
    if (q.tag === 'keel') return q.d > 0 ? 0 : toneAt(HIDE, clamp01(0.3 + (-q.z - r * 0.8) * 0.13 + q.ny * 0.1));
    if (round > 2.05) return plated(q, run, (PI - round) * r, { seed: 6, hot: 0.8 });
    if (round > 1.8 && vnoise(run * 0.4, q.x > 0 ? 1 : 2, 3, 85) > 0.5) return flat(q, EMBER, -0.06);
    return scaled(q, 100 - run, round * r + 20, { ramp: HIDE, size: 3, wide: 3.2, lip: 0.6, vary: 0.24, more: -0.04, seed: 3 });
  },
});
/** The toad's: rolls of fat with warts on them, and embers at its throat. */
const toadNeck = (i) => neck('toad', i, {
  shell: 0.9, thick: 1.12,
  paint(q, round, run, r) {
    // Folds, that go in under one another.
    const fold = frac(run / 4.4 + sin(round * 2) * 0.12);
    const out = 0.6 * sin(PI * fold) ** 0.7;
    if (q.d > out + 0.5) return 0;
    if (fold < 0.13) return q.d > 0 ? 0 : TOAD[0];
    const own = { x: q.x, y: q.y, z: q.z, d: q.d - out, nx: q.nx, ny: q.ny, nz: q.nz, crease: 0 };
    if (round > 2) return vnoise(run / 1.8, round * r / 1.8, 5, 84) > 0.62 ? flat(own, TOAD, -0.3) : flat(own, EMBER, 0.02);
    return warty(own, 100 - run, round * r + 20, { ramp: TOAD, size: 2.9, lip: 0.5, seed: 7 });
  },
});
/** The eel's: smooth, a fin down the back of it, and a row of lights down each side. */
const eelNeck = (i) => neck('eel', i, {
  shapes: ({ L, a, b, from }) => [{ tag: 'fin', hard: true, d: (x, y, z) => max(abs(x) - 0.8, (-z - (a + ((b - a) * y) / L) - 1.5 - 1.7 * abs(sin((y + from) * 0.52))) * 0.7, z + a * 0.6) }],
  paint(q, round, run, r) {
    if (q.d > 0) return 0;
    if (q.tag === 'fin') return toneAt(EEL, clamp01(0.3 + (-q.z - r) * 0.16 + (frac(run / 1.8) < 0.3 ? -0.2 : 0)));
    const dot = hypot((round - 1.5) * r, (frac(run / 4.2) - 0.5) * 4.2);
    if (dot < 0.8) return WISP[2];
    if (dot < 1.5) return EEL[0];
    if (round > 2.2) return toneAt(PALE, lit(q, -0.24 + (frac(run / 2.6) < 0.2 ? -0.16 : 0)));
    return toneAt(EEL, lit(q, (vnoise(run / 4, round * r / 3, 6, 80) > 0.56 ? -0.2 : 0.04) + (q.ny > 0.3 ? 0.1 : 0)));
  },
});

/* ------------------------------------------------------------ the heads ------------------------------------------------------------ */

/** An eye in a head: `look` the way it looks; its pupil a slit standing up, or lying down as a toad's does. */
const eyeball = (c, r, look, lying) => Object.assign(ell('eye', c, r, { hard: true }), { c, r, look, lying });
function eyes(q) {
  if (q.d > 0) return 0;
  const { c, r, look: [lx, ly, lz], lying } = q.shape;
  const [a, h, b] = [(q.x - c[0]) / r, (q.y - c[1]) / r, (q.z - c[2]) / r];
  const ahead = a * lx + h * ly + b * lz;
  if (ahead < 0.2) return INK;
  const s = a * lz - b * lx;
  const u = h - ahead * ly;
  if (hypot(s + 0.34, u - 0.42) < 0.2) return 0xffffff | GLOW;
  if (lying ? hypot(s / 0.62, u / 0.26) < 1 : abs(s) < 0.2 && abs(u) < 0.66) return 0x040504;
  const far = hypot(s, u);
  return far < 0.56 ? LAMP[2] : far < 0.8 ? 0xe89614 | GLOW : 0xa85008 | GLOW;
}
/** Its lid: half a shell, turned down over the eye to shut. */
const lid = (r, ramp) => () => carveForm({
  K: 2, box: [-r - 1.2, r + 1.2, -0.6, r + 1.4, -r - 1.2, r + 1.2], blend: 0.2, core: ramp[1], skin: 0.8,
  shapes: [less(ell('lid', [0, 0, 0], r + 0.75, { hard: true }), { d: (x, y) => y + 0.1 }, ell('eye', [0, 0, 0], r + 0.1))],
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.7 ? toneAt(ramp, 0.24) : toneAt(ramp, clamp01(0.3 + q.y * 0.1))),
});
const row = (list, tag = 'tooth') => list.map(([x, y, z, len, r, out = 0.12, fwd = 0]) => pair(horn(tag, [x, y, z], [out, len > 0 ? 1 : -1, fwd], abs(len), r)));

/* The gator. The line of its mouth goes up and down as a crocodile's does, and where it goes up a tooth of the lower jaw stands outside. */
const GL = S.lidGator;
const biteAt = (z) => -1.4 + 0.75 * sin(z * 0.36 - 1.2) - (z < 5 ? (5 - z) * 0.14 : 0) + (z > 23 ? 0.5 : 0);
const SNOUT = [[-6, 0, 1.4, 6, 5.4, 6], [-1, 0, 1.8, 8, 6.2, 6], [4, 0, 1.8, 8.6, 5.8, 6], [9, 0, 1.4, 7, 4.2, 6], [14, 0, 1.2, 5.4, 3.2, 6], [20, 0, 1, 5, 2.9, 6], [24.4, 0, 1.2, 5.6, 3.5, 6], [27, 0, 1.2, 4.4, 2.8, 6], [28.4, 0, 1, 2.4, 1.6, 6]];
const gator = () => carveEven({
  K: 1.75, box: [-11, 11, -7.4, 12, -8, 30], shell: 0.7, blend: 1.8, core: HIDE[1], skin: 1.1,
  shapes: [
    less(loft('hide', 'z', SNOUT), { d: (x, y, z) => y - biteAt(z) }),
    pair(ell('hide', [4.4, 6.4, 4.4], [3, 3.1, 3.8])), pair(ell('hide', [2.2, 4.4, 25], [1.7, 1.4, 1.9])), pair(ell('hide', [7, -0.6, 1], [2.6, 3.6, 4])),
    pair(eyeball(GL, 2.4, [0.8, 0.12, 0.59], false)),
    pair(ell('keel', [2.6, 7, -3], [1, 2, 2.4], { hard: true, rot: [-0.5, 0, -0.2] })), pair(ell('keel', [6, 5.8, -3.4], [1, 1.9, 2.2], { hard: true, rot: [-0.5, 0, -0.5] })),
    ...row([[7.6, -1, 6.6, -2.2, 0.85], [6.9, -0.8, 9.4, -3, 1], [5.9, -0.6, 12.2, -2.4, 0.9], [5.3, -1, 15, -3.4, 1.1], [5, -1.4, 18, -2.4, 0.9], [5.1, -1.2, 22.6, -3.8, 1.15], [4.8, -0.9, 25.6, -2.8, 0.95], [2.4, -0.9, 27.8, -2.4, 0.8, 0.05, 0.3]]),
    ...barnacles([[4.4, 4.2, 13, 1.1, [0.5, 0.8, 0]]]), strand([6.6, 0, 11], 5, 0.7, [0.5, -0.6]),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return tooth(q);
    if (tag === 'eye') return eyes(q);
    if (tag === 'keel') return q.d > 0 ? 0 : toneAt(HIDE, clamp01(0.36 + (y - 5.6) * 0.14));
    if (tag === 'shell') return barnacle(q);
    if (tag === 'weed') return weed(q);
    const lip = y - biteAt(z);
    if (lip < 0.7 && q.ny < -0.5) return q.d > 0 ? 0 : toneAt(GUM, 0.3 + abs(frac(z / 2.4) - 0.5) * 0.7);
    if (lip < 0.9) return flat(q, GUM, 0.02);
    if (hypot(x - 2.2, y - 5.2, z - 26) < 0.95) return q.d > -0.5 ? 0 : INK;
    if (lip < 2.1 && x > 3) return flat(q, PLATE, -0.1);
    return scaled(q, 40 - z, x * 1.1 + (8 - y) * 0.7 + 20, { ramp: HIDE, size: 2.3, wide: 2.3, lip: 0.5, vary: 0.26, more: 0.02, seed: 8 });
  },
});
const GJ = S.necks.gator.jaw;
const gatorJaw = () => carveEven({
  K: 1.75, pivot: GJ, box: [-10.6, 10.6, -9.6, 5, -5.4, 29], shell: 0.5, blend: 1.6, core: GUM[1], skin: 1.1,
  shapes: [
    less(loft('hide', 'z', [[-4, 0, -1.6, 5.6, 6, 4.4], [2, 0, -1.6, 7.8, 6, 5.2], [8, 0, -1.6, 6.8, 6, 4.4], [14, 0, -1.6, 5, 6, 3.6], [21, 0, -1.6, 4.6, 6, 3.4], [25, 0, -1.6, 4.4, 6, 3.2], [27.4, 0, -1.6, 2.4, 6, 1.8]]), { d: (x, y, z) => biteAt(z) - 0.15 - y }),
    ell('tongue', [0, -1.7, 11], [3, 1.4, 8.6], { hard: true }),
    ...row([[6.3, -2, 8, 2.2, 0.8, -0.05], [5.6, -1.8, 11, 2, 0.75, -0.05], [4.4, -1.8, 13.8, 2, 0.75, -0.05], [5.2, -1.6, 20.4, 4.2, 1.25, 0.14], [4, -1.6, 24, 2.6, 0.9, -0.05], [2, -1.6, 26.4, 3.2, 0.95, 0.05, 0.3]]),
    strand([4.6, -4.4, 7], 4.6, 0.7, [0.3, -0.5]),
  ],
  paint(q) {
    if (q.tag === 'tooth') return tooth(q);
    if (q.tag === 'weed') return weed(q);
    if (q.tag === 'tongue') return flat(q, THROAT, 0.02);
    const lip = biteAt(q.z) - q.y;
    if (q.ny > 0.5 && lip < 1.2) return q.d > 0 ? 0 : toneAt(GUM, abs(q.x) < 4 ? 0.34 : 0.6);
    if (lip < 0.8) return flat(q, GUM, 0.02);
    return q.ny < -0.2 || lip > 2.4 ? plated(q, q.z + 60, q.x, { size: 2.6, more: 0.02, seed: 9, hot: 0.84 }) : flat(q, PLATE, -0.14);
  },
});

/* The toad. */
const TL = S.lidToad;
const grinAt = (x, z) => -1.2 + clamp01((9 - z) / 8) * 1.5 - 0.004 * x * x;
const BROW = [ell('hide', [0, 1.6, 4], [12, 6.4, 10]), ell('hide', [0, 0.4, 8], [9.6, 5, 7])];
const toad = () => carveEven({
  K: 1.75, box: [-15, 15, -3.6, 13.4, -8, 17], shell: 0.8, blend: 2.4, core: TOAD[1], skin: 1.1,
  shapes: [
    ...BROW.map((s) => less(s, { d: (x, y, z) => y - grinAt(x, z) })), pair(ell('hide', [9.4, 3.4, -2], [3.4, 3.2, 5.2])), pair(ell('hide', [7, 6.2, 5.6], [3.8, 3.2, 4])),
    pair(eyeball(TL, 3.7, [0.72, 0.2, 0.66], true)),
    ...[[3, 7.4, 1, 1.3], [5.4, 5.4, 11, 1.1], [2, 5.6, 12, 0.9], [10.6, 1.6, 6.4, 1.2], [0, 8, -3, 1.4]].map(([x, y, z, r]) => pair(ell('boil', [x, y, z], r, { hard: true }))),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'eye') return eyes(q);
    if (tag === 'boil') return q.d > 0 ? 0 : toneAt(WART, clamp01(0.4 + q.ny * 0.4));
    const lip = y - grinAt(x, z);
    if (z > -2 && lip < 0.7 && q.ny < -0.5) return q.d > 0 ? 0 : toneAt(THROAT, clamp01(0.3 + abs(frac(z / 2.4) - 0.5) * 0.6));
    if (lip < 0.8 && z > -1) return flat(q, THROAT, 0.02);
    if (hypot(x - 2, y - 3.4, z - 14.6) < 0.95) return q.d > -0.5 ? 0 : INK;
    // The glands behind its eyes, that the poison comes from.
    if (x > 7.4 && z < 2.4 && y > 1.4) return vnoise(x * 0.9, y * 0.9, z * 0.9, 89) > 0.64 ? flat(q, EMBER, 0.04) : warty(q, 40 - z, y + 20, { ramp: TOAD, size: 1.9, lip: 0.4, seed: 9 });
    if (lip < 2.6 && vnoise(atan2(x, z) * 6, 1, 1, 90) > 0.5) return flat(q, EMBER, -0.04);
    return warty(q, 40 - z, x * 1.1 + (8 - y) * 0.7 + 20, { ramp: TOAD, size: 2.5, lip: 0.6, seed: 8 });
  },
});
const TJ = S.necks.toad.jaw;
const toadJaw = () => carveEven({
  K: 1.75, pivot: TJ, box: [-14, 14, -8, 2, -7, 16.4], shell: 0.4, blend: 1.8, core: THROAT[1], skin: 1.1,
  shapes: [
    ...[ell('hide', [0, -1.6, 4], [11.6, 4.8, 9.6]), ell('hide', [0, -2, 8], [9.2, 3.6, 6.6])].map((s) => less(s, { d: (x, y, z) => grinAt(x, z) - 0.2 - y })),
    ell('tongue', [0, -1.7, 6.4], [4.4, 1.8, 7], { hard: true }),
  ],
  paint(q) {
    if (q.tag === 'tongue') return flat(q, THROAT, 0.24);
    const lip = grinAt(q.x, q.z) - q.y;
    if (q.ny > 0.5 && lip < 1.4) return q.d > 0 ? 0 : toneAt(THROAT, 0.3);
    if (lip < 0.9) return flat(q, THROAT, 0.02);
    if (q.d > 0) return 0;
    return vnoise(q.x / 1.6, q.y / 1.6, q.z / 1.6, 87) > 0.64 ? toneAt(EMBER, lit(q, 0)) : toneAt(PALE, lit(q, -0.2));
  },
});
/** The bladder under its chin. */
const pouch = () => carveEven({
  K: 1.5, pivot: S.pouch, box: [-10, 10, -9.6, -1, -4, 14.6], blend: 0.6, core: PALE[1], skin: 1.1,
  shapes: [ell('hide', [0, -5, 5], [8.6, 3.6, 8])],
  paint: (q) => (q.d > 0 ? 0 : abs(vnoise(q.x / 3, q.y / 3, q.z / 3, 88) - 0.5) < 0.05 ? EMBER[1] : toneAt(PALE, lit(q, -0.04))),
});

/* The eel: a small blind head, and a jaw hung under it like a lantern. */
const gapeAt = (z) => -0.8 - z * 0.03;
const eel = () => carveEven({
  K: 1.9, box: [-9, 9, -3, 9, -8, 20], shell: 0.3, blend: 1.4, core: EEL[1], skin: 1,
  shapes: [
    less(loft('hide', 'z', [[-6, 0, 0.6, 4.2, 4.6, 5], [0, 0, 1, 5.6, 5.2, 5], [6, 0, 0.8, 5.2, 4.2, 5], [12, 0, 0.4, 3.6, 2.8, 5], [17, 0, 0, 2.2, 1.8, 5], [19, 0, -0.2, 1, 1, 5]]), { d: (x, y, z) => y - gapeAt(z) }),
    pair(ell('eye', [4.4, 2.6, 6.6], 1.35, { hard: true })),
    { tag: 'fin', hard: true, d: (x, y, z) => max(abs(x) - 0.7, (y - 6.4 - 1.6 * abs(sin(z * 0.6)) - z * -0.1) * 0.7, z - 6, 2 - y) },
    ...row([[4.4, -0.6, 7, -2.6, 0.6], [3.9, -0.8, 9.6, -4, 0.7], [3.1, -0.9, 12.4, -3, 0.6], [2.4, -1, 14.8, -4.6, 0.75, 0.1, 0.1], [1.2, -1.1, 17.4, -3.4, 0.6, 0.05, 0.3]]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return tooth(q);
    if (tag === 'eye') return hypot(y - 2.6, z - 6.9) < 0.6 ? WISP[4] : WISP[1];
    if (tag === 'fin') return toneAt(EEL, clamp01(0.4 + (y - 6) * 0.12 + (frac(z / 1.8) < 0.3 ? -0.2 : 0)));
    const lip = y - gapeAt(z);
    if (lip < 0.6 && q.ny < -0.5) return WISP[0] & 0xffffff;
    if (lip < 0.7) return EEL[4];
    // Pits along its nose, that light shows in.
    if (z > 7 && hypot(y - 1.4, (frac(z / 3) - 0.5) * 3) < 0.6 && x > 1.4) return WISP[2];
    return toneAt(EEL, lit(q, vnoise(z / 3.4, x / 2, 6, 80) > 0.58 ? -0.18 : 0.06));
  },
});
const EJ = S.necks.eel.jaw;
const eelJaw = () => carveEven({
  K: 1.9, pivot: EJ, box: [-9.4, 9.4, -13.4, 6.4, -6, 25], shell: 0.3, blend: 1.4, core: EEL[1], skin: 1,
  shapes: [
    // A scoop: the floor of it lit, the lip of it all teeth.
    less(loft('hide', 'z', [[-5, 0, -1.6, 3.6, 5, 3], [1, 0, -1.6, 5.8, 5, 5.4], [8, 0, -1.8, 6, 5, 6.4], [15, 0, -2.2, 5, 5, 5.6], [20, 0, -2.4, 3.6, 5, 4], [23.6, 0, -2.4, 1.8, 5, 1.8]]),
      { d: (x, y, z) => gapeAt(z) - 0.2 - 0.02 * z - y }, { d: (x, y, z) => hypot(x / 4.3, (y + 1.6) / 4.2, (z - 11) / 9.4) * 4.2 - 4.2 }),
    ...row([[5.2, -1.6, 6, 3.4, 0.65], [5.4, -1.8, 9, 5, 0.8], [5, -2, 12, 3.6, 0.65], [4.4, -2.2, 15, 5.4, 0.8], [3.6, -2.4, 18, 4, 0.7], [2.2, -2.6, 21, 6, 0.85, 0.05, 0.2], [0.7, -2.4, 23, 3.6, 0.6, 0, 0.4]]),
    path('barb', [[0, -5.6, 20], [0, -8, 22], [0, -9.4, 22]], 0.6, 0.45, { hard: true }), ell('bulb', [0, -11, 22], [1.7, 2, 1.7], { hard: true }),
    pair(path('barb', [[3, -6, 17], [4.4, -8.6, 18.4], [4.8, -11, 17]], 0.55, 0.4, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return tooth(q);
    if (tag === 'barb') return toneAt(EEL, 0.5);
    if (tag === 'bulb') return WISP[y < -11.4 ? 4 : 3];
    // Inside it, the light.
    const into = hypot(x / 4.3, (y + 1.6) / 4.2, (z - 11) / 9.4);
    if (into < 1.24 && y < gapeAt(z) - 0.8 && q.ny > -0.4) return WISP[into < 1 ? 3 : y < -4.4 ? 2 : y < -3 ? 1 : 0];
    // And through the skin of it, between the bones.
    const rib = frac(z / 3);
    if (y < -3 && z > 1 && z < 21 && x > 1.4 && abs(rib - 0.5) < 0.2) return WISP[y < -5.4 ? 1 : 0];
    if (y > gapeAt(z) - 1) return EEL[4];
    return toneAt(EEL, lit(q, 0.02));
  },
});

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const { arm: A, leg: H } = S;
/** A limb of hide barred with embers on the outer side, a row of keels down that. */
const limb = (len, pts, r0, r1, wide, spurs, more = []) => () => carveForm({
  K, box: [-wide, wide, -len - r1 - 0.6, wide, -wide, wide + 2.4], shell: 0.7, blend: 2.4, core: HIDE[1], skin: 1.3,
  shapes: [path('hide', pts, r0, r1), ...more, ...spurs.map(([t, r, h]) => Object.assign(ell('keel', [0, -len * t, r], [1.1, h, h * 0.8], { hard: true, rot: [-0.4, 0, 0] }), { foot: r }))],
  paint(q) {
    // (Its end is in the foot, and no lower than the sole of that.)
    if (q.y < -len - 1.6) return 0;
    if (q.tag === 'keel') return q.d > 0 ? 0 : toneAt(HIDE, clamp01(0.3 + (q.z - q.shape.foot) * 0.13));
    if (q.tag === 'weed') return weed(q);
    if (q.nz > -0.1 && frac((-q.y / len) * 2.6 + 0.3) < 0.24 && vnoise(q.x / 2, q.y * 0.3, 1, 90) > 0.3) return flat(q, EMBER, -0.1);
    if (q.nz < -0.62) return flat(q, PLATE, -0.24);
    return warty(q, 40 - q.y, atan2(q.x, q.z) * 5 + 20, { size: 2.8, lip: 0.6, seed: 6 });
  },
});
const arm = limb(A.upper, [[0, 1.4, -1], [0, -7, 1.2], [0, -A.upper, 0]], 7, 4.8, 9.4, [[0.6, 6.4, 2.6]], [strand([3.4, -4, 5], 8, 1, [0.6, 0.4])]);
const fore = limb(A.lower, [[0, 0, 0], [0, -6, 0.9], [0, -A.lower + 0.6, 0]], 5.1, 3.7, 7, [[0.02, 4.6, 2.6], [0.4, 4.7, 2.4]]);
const thigh = limb(H.upper, [[0, 1.4, -0.6], [0, -8, 1.6], [0, -H.upper, 0]], 8.2, 5, 10.6, [[0.62, 6.8, 2.6]], [strand([-4, -4, 5], 9, 1, [-0.6, 0.4])]);
const shank = limb(H.lower, [[0, 0, 0], [0, -6, 1.2], [0, -H.lower + 0.6, 0]], 5.3, 3.7, 7.4, [[0.02, 4.8, 2.6], [0.4, 5.1, 2.4]]);
/** A webbed foot, flat on the ground: `toes` lists which way each points (from straight ahead round to its outer side) and how long it is. */
const foot = (toes, r) => () => {
  const low = -A.sole;
  const end = ([a, len], t = 1, y = low + r) => [sin(a) * len * t, y, cos(a) * len * t];
  return carveForm({
    K: 1.6, box: [-12, 18, low, 5, -11, 19], blend: 1.6, core: HIDE[1], skin: 0.9,
    shapes: [
      ell('hide', [0.6, 0.2, 0.8], [4.6, 3.4, 4.8]),
      ...toes.flatMap((t) => [path('toe', [[0, 0, 0], end(t, 0.6, low + r * 1.6), end(t)], r * 1.35, r * 1.05), horn('nail', end(t, 0.96, low + r * 1.3), [sin(t[0]), -0.24, cos(t[0])], 4.4, r * 0.86)]),
      ...toes.slice(1).map((t, i) => web('web', [0, low + 0.9, 0], end(toes[i], 0.94, low + 0.9), [0.1, low + 0.9, 0.1], end(t, 0.94, low + 0.9), 0.75, { dip: 0.3 })),
    ],
    paint: (q) => (q.d > 0 || q.y < low ? 0 : q.tag === 'nail' ? nail(q) : q.tag === 'web' ? toneAt(EMBER, 0.08 + (frac(hypot(q.x, q.z) / 2.6) < 0.36 ? 0.16 : 0)) : q.tag === 'toe' && frac(hypot(q.x, q.z) / 3.4) < 0.24 ? toneAt(HIDE, 0.1) : flat(q, HIDE, 0.06)),
  });
};
const hand = foot([[-0.42, 10], [0.12, 12.4], [0.66, 12], [1.24, 9.6]], 1.35);
const sole = foot([[-0.36, 9.6], [0.12, 13], [0.6, 13.6], [1.12, 11.4]], 1.4);

let form = null;
export function quagmawForm() {
  return (form ||= joinForms([], 0.05, [
    ['body', body], ['rump', rump], ['reeds', reeds], ['rushes', rushes], ['lampA', lamp], ['lampB', lamp],
    ...S.links.map((_, i) => [`tail${i}`, link(i)]),
    ...[0, 1, 2, 3].flatMap((i) => [[`gator${i}`, gatorNeck(i)], [`toad${i}`, toadNeck(i)], [`eel${i}`, eelNeck(i)]]),
    ['gatorHead', gator], ['gatorJaw', gatorJaw], ['toadHead', toad], ['toadJaw', toadJaw], ['pouch', pouch], ['eelHead', eel], ['eelJaw', eelJaw],
    ['lidGatorL', lid(2.4, HIDE), { twin: 'lidGatorR' }], ['lidToadL', lid(3.7, TOAD), { twin: 'lidToadR' }],
    ['armL', arm, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', hand, { twin: 'handR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['footL', sole, { twin: 'footR' }],
  ]));
}
