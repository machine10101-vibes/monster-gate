import { GLOW } from './piratePaint.js';
import { carveEven, carveForm, clamp01, ell, joinForms, loft, path, vnoise } from './giantForm.js';
import { dragonPaint, frac, girth, h1, spike, tone } from './dragonPaint.js';

/**
 * Grandiose, carved: the water dragon of the Drowned Grotto, a sea serpent twenty-six cells long. Blue-black down the
 * back and sea-blue on the flanks, every scale lapping the next, with broad pearl plates from his chin to his tail. A
 * line of lamps runs the length of either side of him, and a crown of branching mother-of-pearl sweeps back off his brow.
 *
 * Units are the rig's own (GRAND_U metres, before the monster's scale). Every joint is carved in a frame of its own: the
 * neck and the head run up +z from theirs, the body and the tail down -z, an arm down -y and a wing out along +x;
 * src/entities/grandioseModel.js hangs them together. The fins, the sail down his back and his feelers are not carved: they
 * are drawn afresh each frame (src/entities/finSail.js). Left limbs are carved and the right ones are their mirror image.
 */
export const GRAND_U = 0.06;
const { abs, atan2, hypot, max, min, floor, sin, PI } = Math;

/** The bones of the neck, from the shoulders to the skull, and how thick it is at each end of them. */
export const NECK = [9.2, 9, 8.6, 8.2, 7.6, 7];
export const NECK_R = [9, 8.1, 7, 6.1, 5.5, 5.2, 5];
/** The body and the tail, from the shoulders back: eleven bones of a length. */
export const BACK = 11.6;
export const BACK_R = [9, 9.4, 9.2, 8.6, 7.7, 6.7, 5.7, 4.8, 3.9, 3.1, 2.3, 1.6];
export const ARM = { upper: 8.4, fore: 8 };
export const WING = { arm: 11, fore: 9.4 };
/** Where the jaw hangs in the head, and how far ahead of the skull's joint the middle of his bite is. */
export const JAW = [0, -1.9, 2.4];
export const BITE_AT = 21;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const STORM = [0x02031a, 0x040a2a, 0x07133e, 0x0b1e55, 0x112e70, 0x1c458e, 0x3266ae];
const SEA = [0x02182a, 0x04283c, 0x073c50, 0x0b5668, 0x127684, 0x229a9e, 0x54c4b8];
const PEARL = [0x2e4a5c, 0x527684, 0x7ea2a6, 0xacc8c0, 0xd6e6d4, 0xf8fbee];
const NACRE = [0x4c4a6c, 0x7c7898, 0xaca4bc, 0xd8cdd8, 0xf4ebec, 0xffffff];
const TEETH = [0x8a8e90, 0xccd0c4, 0xf4f4e6, 0xffffff];
const LEAF = [0x1c0c40, 0x321a6a, 0x3f349c, 0x2f5fc4, 0x27a0d0, 0x54d8dc];
const MAW = [0x1c0a26, 0x3a1238, 0x642048, 0x963a5c];
const RIM = 0xb8f4ea;
const CORE = 0x060a24;
/** The lamps: these glow whatever the light. */
const LAMP = [0x0c6cb8, 0x18b8f0, 0x7cf0ff, 0xe4ffff].map((c) => c | GLOW);

const of = (HIDE) => dragonPaint({ HIDE, HORN: NACRE, PLATE: PEARL, TEETH, LEAF, RIM });
const back = of(STORM);
const flank = of(SEA);
const { hornOf, claw, tooth, ladder } = flank;
const RING = hornOf(11, 0.16);
const RINGS = hornOf(6, 0.2);

/* ------------------------------------------------------------ his hide ------------------------------------------------------------ */

/**
 * The hide of him anywhere along the serpent: `s` units from his skull, `r` thick, (x, y) across him with his crest at +y.
 * Dark over the back, brighter down the flank, the lamps along the side, and the plates under him.
 */
function hide(q, s, r, x = q.x, y = q.y) {
  const a = atan2(x, y);
  const side = abs(a);
  const under = 2.12 + 0.05 * sin(s * 0.7);
  if (side > under) return ladder(q, s + (side - PI) ** 2 * 1.6, { len: 4.4, lip: 1 });
  // The lamps: a lozenge to every other scale, sunk in a dark line that runs from his cheek to his fluke.
  const off = abs(side - 1.5) * r;
  const f = frac(s / 5.8);
  const lamp = 1.25 * min(1, r / 5) * (1 - abs(f - 0.5) * 2.4);
  if (off < lamp) return q.d > 0.25 ? 0 : LAMP[off < lamp * 0.5 ? 2 : 1];
  if (off < 0.36) return q.d > 0 ? 0 : LAMP[0];
  if (off < 1.5 * min(1, r / 5) * (0.55 + 0.45 * (1 - abs(f - 0.5) * 2))) return q.d > 0.1 ? 0 : STORM[1];
  // The dark of the back comes down the flank in saddles.
  const edge = 0.98 + 0.2 * sin(s * 0.29) + (vnoise(s * 0.3, a * 2, 3, 71) - 0.5) * 0.26;
  const paint = side < edge ? back : flank;
  const pale = h1(floor(s / 4) * 5 + floor(side * 7), 72) > 0.95 ? 0.16 : 0;
  return paint.scales(q, s, a * r, { len: 4, wide: 4.2, lip: 0.85, lvl: (side < edge ? (side - edge) * 0.2 : 0.04 - (side - edge) * 0.1) + pale, seed: side < edge ? 0 : 4 });
}

/** The scutes that stand along his crest, one to each spine of the sail. */
const scute = (y, z, k) => ell('scute', [0, y, z], [1.15 * k, 1.5 * k, 1.9 * k], { hard: true });
const scutes = (q) => (q.d > 0 ? 0 : tone(STORM, 0.52 + q.ny * 0.3 + (q.y > 0 ? 0.08 : 0)));

/** One bone of him from z0 to z1, `s0` from the skull at z0 and `s1` at z1. */
function barrel(z0, z1, r0, r1, s0, s1, extra = [], paintMore = null) {
  const [a, b] = z0 < z1 ? [z0, z1] : [z1, z0];
  const R = max(r0, r1) + 1.6;
  const step = (s1 - s0) / (z1 - z0);
  const shapes = [path('hide', [[0, 0, z0], [0, 0, z1]], r0, r1, { flat: 0.95 }), ...extra];
  for (const t of [0.17, 0.5, 0.83]) {
    const r = r0 + (r1 - r0) * t;
    shapes.push(scute(r * 0.97, z0 + (z1 - z0) * t, 0.55 + r * 0.06));
  }
  return carveEven({
    K: 1.44, box: [0, extra.length ? R + 3 : R, -R, R + 1.6, a - R, b + R], shapes, blend: 2, shell: 0.85, core: CORE,
    paint(q) {
      if (q.tag === 'scute') return scutes(q);
      const more = paintMore?.(q);
      if (more != null) return more;
      const t = clamp01((q.z - z0) / (z1 - z0));
      return hide(q, s0 + (q.z - z0) * step, r0 + (r1 - r0) * t);
    },
  });
}

/** How far down him a bone begins, from the skull. */
const LONG = NECK.reduce((a, b) => a + b, 0);
const neckAt = (i) => LONG - NECK.slice(0, i).reduce((a, b) => a + b, 0);
const neck = (i) => barrel(0, NECK[i], NECK_R[i], NECK_R[i + 1], neckAt(i), neckAt(i) - NECK[i]);
/** The shoulders, where the wings and the arms are rooted, are the first bone of the back. */
const spine = (i) => barrel(0, -BACK, BACK_R[i], BACK_R[i + 1], LONG + i * BACK, LONG + (i + 1) * BACK, i === 0
  ? [ell('hide', [5.6, 1.4, -2], [4.2, 4.4, 5.6], { rot: [0.2, 0, -0.3] }), ell('hide', [4.6, -4, -5], [4, 4.4, 5])] : []);

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** The top line of the snout, for what stands along it. */
const brow = (z) => 5.9 - 2.9 * clamp01((z - 6) / 20);

function skin(q, s, more = 0) {
  const top = q.ny > 0.28 || q.y > 4.4;
  const paint = top ? back : flank;
  return paint.scales(q, s, girth(q.x, q.y + 1, 5), { len: 2.1, wide: 2.3, lip: 0.4, lvl: (top ? 0 : 0.06) + more, seed: 9 });
}

function skull() {
  const shapes = [
    loft('hide', 'z', [
      [-4, 0, 0.4, 4.4, 4.2, 4.8], [0, 0, 1, 5.4, 4.8, 4.6], [4, 0, 1.4, 6.1, 4.9, 4], [8, 0, 1.6, 5.7, 4.5, 3.4], [12, 0, 1.4, 4.7, 3.6, 3.1],
      [17, 0, 1, 3.9, 2.8, 2.7], [22, 0, 0.8, 3.5, 2.4, 2.4], [26, 0, 0.9, 3.6, 2.5, 2.3], [28.6, 0, 0.9, 3.1, 2.2, 2], [30.4, 0, 0.6, 1.8, 1.4, 1.2],
    ]),
    // The brow, a ridge of bone from the snout back into the crown.
    path('brow', [[2, 4.2, 17.6], [4, 5.7, 12.8], [5.5, 6.9, 8.4], [6.2, 7.4, 3.4], [5.8, 7.8, -1.6]], 0.85, 1.6, { hard: true }),
    ell('socket', [4.9, 3.5, 9.8], [1.7, 2.3, 3.2], { hard: true }),
    ell('eye', [5.4, 3.5, 10], [1.9, 1.75, 2.4], { hard: true }),
    // The plate over his gills, and the slits behind it.
    ell('cheek', [4.6, -0.6, 2.4], [3.3, 4.4, 5.4], { hard: true }),
    ...[0, 1, 2].map((i) => path('gill', [[5.2 - i * 0.2, 3.4, -2.2 - i * 1.5], [6.2 - i * 0.3, 0, -3.4 - i * 1.6], [5 - i * 0.3, -3.6, -2.4 - i * 1.5]], 0.95, 0.75, { hard: true })),
    path('lip', [[5.3, -1.8, 5], [4.4, -2, 11], [3.7, -1.9, 18], [3.5, -1.8, 24], [2.9, -1.7, 28], [0.4, -1.6, 30.2]], 0.72, 0.62, { hard: true }),
    ell('nose', [2.3, 2.7, 27.4], [1.5, 1.2, 1.9], { hard: true }),
    ell('nostril', [2.7, 3.2, 28.6], [0.8, 0.7, 0.9], { hard: true }),
    // The roof of his mouth.
    ell('maw', [0, -1.7, 15], [3.4, 1.1, 13], { hard: true }),
    // Down the snout, blades of shell, the last of them a horn.
    ...[[27.4, 3.6, 1.05], [22.6, 2.5, 0.85], [18.6, 2.8, 0.9], [14.6, 3.2, 0.95], [10.4, 3.7, 1.05]].map(([z, h, r]) => spike('spine', [[0, brow(z) - 1.4, z + 0.8], [0, brow(z) + h * 0.55, z - 0.6], [0, brow(z) + h, z - 2.7]], r, 0.26, { flat: 0.7 })),
  ];
  // Fangs: two long ones on either side, and the lesser between and behind them.
  for (const [z, l, r] of [[28.4, 2.4, 0.7], [26, 5.4, 1], [23.2, 2.2, 0.66], [20.8, 3, 0.74], [18.4, 4.4, 0.92], [15.8, 2.2, 0.66], [13.4, 2.7, 0.7], [11, 1.9, 0.62], [8.8, 1.5, 0.55]]) {
    const x = 3.3 + (z < 22 ? (22 - z) * 0.11 : (22 - z) * 0.1);
    shapes.push(spike('tooth', [[x, -1.6, z], [x * 1.05, -2 - l * 0.6, z - 0.1], [x * 1.02, -2 - l, z - l * 0.16]], r, 0.2));
  }
  return carveEven({
    K: 2.3, box: [0, 9.6, -8.6, 11.4, -8.6, 31.6], shapes, blend: 1.6, shell: 0.45, core: CORE,
    paint(q) {
      const { x, y, z, tag } = q;
      const t = q.shape.along?.(x, y, z) ?? 0;
      if (tag === 'tooth') return tooth(q, t);
      if (tag === 'spine') return RINGS(q, t);
      if (q.d > 0 && tag !== 'hide' && tag !== 'cheek' && tag !== 'nose') return 0;
      if (tag === 'eye') return abs(z - 10.2) < 0.4 ? 0x02030c : LAMP[hypot(y - 3.5, z - 10.2) < 1 ? 3 : hypot(y - 3.5, z - 10.2) < 1.6 ? 2 : 1];
      if (tag === 'socket') return STORM[1];
      if (tag === 'brow') return tone(STORM, 0.5 + q.ny * 0.34 - (frac(t * 8) < 0.2 ? 0.26 : 0));
      if (tag === 'nostril') return 0x03040f;
      if (tag === 'maw') return frac(z / 2.2) < 0.3 ? MAW[1] : MAW[2];
      if (tag === 'lip') return frac(t * 17) < 0.16 ? SEA[1] : tone(PEARL, 0.44 + q.ny * 0.26);
      // The slits of his gills are lit from inside him.
      if (tag === 'gill') return abs(q.nx) < 0.55 && q.nz < 0 ? LAMP[t > 0.3 && t < 0.7 ? 2 : 1] : tone(SEA, 0.4 + q.ny * 0.3);
      if (tag === 'cheek') {
        // One broad plate, ridged like a shell from its hinge, its edge pearl.
        const r = hypot((y + 0.6) / 4.4, (z - 2.4) / 5.4);
        if (q.d > 0.3) return 0;
        if (r > 0.86 && z < 4) return tone(PEARL, 0.52 + q.ny * 0.3);
        const ray = frac((atan2(y + 0.6, 8 - z) + 1.2) * 4.2);
        return tone(SEA, 0.42 + q.ny * 0.26 + (ray < 0.2 ? -0.26 : ray > 0.76 ? 0.14 : 0) + (0.8 - r) * 0.12);
      }
      if (z > 6 && q.ny < -0.5) return q.d > 0 ? 0 : MAW[1];
      if (z < 6 && q.ny < -0.45) return ladder(q, z * -1 + 60, { len: 3.4, lip: 0.4 });
      return skin(q, 30 - z);
    },
  });
}

/** Mother of pearl: ringed at the root, white above, and a light in the points. */
function pearl(q, t) {
  if (t > 0.95) return q.d > 0.1 ? 0 : LAMP[2];
  const c = RING(q, t);
  // Rose and sea-green run through the white of it.
  if (!c || t < 0.2) return c;
  const n = vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 74);
  return q.ny < -0.3 ? c : n > 0.66 ? 0xe8c6d4 : n < 0.32 ? 0xb8dcdc : c;
}
/** His crown: two beams swept back from the brow, three tines to each, and a lesser pair of horns behind his cheeks. */
function crown() {
  return carveEven({
    K: 2.15, box: [0, 17, -0.6, 34, -23, 8], shapes: [
      spike('horn', [[3.6, 5, 2.4], [5.8, 10, -1.2], [8.6, 16.4, -6.6], [9.8, 22.4, -13.6], [8.6, 26.6, -21]], 2.1, 0.4),
      spike('horn', [[5.4, 9.4, -0.8], [8.6, 12.8, 1.2], [10.6, 17.6, 3.8]], 1.25, 0.32),
      spike('horn', [[8, 15.2, -5.4], [12, 18.6, -5.4], [14.8, 24, -3.6]], 1.25, 0.32),
      spike('horn', [[9.7, 21, -11.8], [8, 25.8, -11], [6.6, 30.6, -11.6]], 1.1, 0.3),
      spike('horn', [[6, 2.2, -1.4], [9.6, 3.4, -6], [12, 6.6, -11.4]], 1.35, 0.32),
    ],
    blend: 1, core: NACRE[1], paint: (q) => pearl(q, q.shape.along(q.x, q.y, q.z)),
  });
}

function jaw() {
  const shapes = [
    loft('hide', 'z', [[-3, 0, -0.6, 4.2, 1.6, 2.4], [2, 0, -1, 4.7, 1.3, 2.8], [8, 0, -1.3, 4.1, 1, 2.5], [15, 0, -1.2, 3.2, 0.9, 2], [21, 0, -1, 2.8, 0.9, 1.7], [24.4, 0, -0.8, 2.3, 0.9, 1.6], [26.4, 0, -0.5, 1.1, 0.8, 0.9]]),
    ell('maw', [0, -0.2, 11], [2.9, 0.8, 12], { hard: true }),
    path('tongue', [[0, 0.2, 2], [0, 0.9, 10], [0, 0.7, 17], [0, 1.4, 21.5]], 1.35, 0.55, { hard: true, flat: 1.6 }),
    path('lip', [[4.3, -0.6, 3], [3.6, -0.5, 9], [2.8, -0.3, 16], [2.4, -0.2, 22], [0.4, 0, 26]], 0.85, 0.75, { hard: true }),
  ];
  for (const [z, l, r] of [[24.6, 4, 0.86], [22, 1.8, 0.6], [19.4, 2.4, 0.64], [16.6, 1.9, 0.6], [13.8, 2.2, 0.6], [11, 1.6, 0.55]]) {
    const x = 2.1 + (24.6 - z) * 0.09;
    shapes.push(spike('tooth', [[x, -0.4, z], [x * 1.05, l * 0.6, z], [x * 1.02, l, z - l * 0.14]], r, 0.2));
  }
  return carveEven({
    K: 2.3, box: [0, 6, -5.4, 5.2, -6, 27.6], shapes, blend: 1.4, shell: 0.45, core: CORE,
    paint(q) {
      const { x, y, z, tag } = q;
      const t = q.shape.along?.(x, y, z) ?? 0;
      if (tag === 'tooth') return tooth(q, t);
      if (q.d > 0 && tag !== 'hide') return 0;
      if (tag === 'tongue') return x < 0.3 ? MAW[2] : MAW[3];
      if (tag === 'maw') return MAW[1];
      if (tag === 'lip') return frac(t * 15) < 0.16 ? SEA[1] : tone(PEARL, 0.44 + q.ny * 0.26);
      if (q.ny > 0.5) return q.d > 0 ? 0 : MAW[1];
      if (q.ny < -0.32) return ladder(q, 60 - z, { len: 3.1, lip: 0.4 });
      return skin(q, 30 - z);
    },
  });
}

/* ------------------------------------------------------------ limbs ------------------------------------------------------------ */

const limb = (q, len) => (q.shape.tag === 'fin' ? 0 : q.nz < -0.15 && q.x > -1 ? back : flank).scales(q, q.y * -1 + len, girth(q.x, q.z, 3), { len: 2.5, wide: 2.6, lip: 0.5, lvl: 0.08, seed: 12 });
/** The arm hangs from his shoulder down -y. */
function upperArm() {
  return carveForm({
    K: 1.8, box: [-5, 5, -12, 5, -5, 5], blend: 1.4, shell: 0.55, core: CORE,
    shapes: [path('hide', [[0, 1, 0], [0, -4, 0.3], [0, -ARM.upper, 0]], 3.7, 2.4), ell('hide', [0.4, -3, -0.8], [3, 4, 3])],
    paint: (q) => limb(q, 20),
  });
}
function foreArm() {
  return carveForm({
    K: 1.8, box: [-4.4, 4.4, -11, 7, -9, 4], blend: 1.2, shell: 0.55, core: CORE,
    shapes: [path('hide', [[0, 0, 0], [0, -3.4, 0.4], [0, -ARM.fore, 0]], 2.5, 1.5), spike('horn', [[0, 0.6, -1.4], [0, 2.4, -4.4], [0, 5.6, -7]], 1.05, 0.28), spike('horn', [[0, -3, -1.6], [0, -2, -4], [0, 0, -6]], 0.8, 0.26)],
    paint: (q) => (q.tag === 'horn' ? RINGS(q, q.shape.along(q.x, q.y, q.z)) : limb(q, 30)),
  });
}
/** A hand of four fingers, webbed between; it hangs from the wrist with its palm facing back. */
function hand() {
  const toes = [[-3.4, -4.6, 1.6], [-1.2, -6, 2.4], [1.3, -6, 2.4], [3.5, -4.4, 1.5]];
  return carveForm({
    K: 1.95, box: [-6, 6, -12, 3, -3, 6], blend: 1, shell: 0.4, core: CORE,
    shapes: [
      ell('hide', [0, -1.6, 0.2], [2.5, 2.7, 1.5]),
      ...toes.flatMap(([x, y, z]) => [path('hide', [[x * 0.3, -2, 0.4], [x, y, z]], 1.15, 0.95), spike('claw', [[x, y + 0.4, z], [x * 1.16, y - 2, z + 0.6], [x * 1.2, y - 4, z - 0.8]], 0.95, 0.22)]),
    ],
    paint: (q) => (q.tag === 'claw' ? claw(q, q.shape.along(q.x, q.y, q.z)) : flank.scales(q, 40 - q.y, girth(q.x, q.z, 2.4), { len: 2, wide: 2.1, lip: 0.35, lvl: 0.04, seed: 13 })),
  });
}
/** The bones of a wing run out along +x, their leading edge at +z. */
const wingBone = (len, r0, r1, spur) => () => carveForm({
  K: 1.9, box: [-r0 - 1, len + r1 + 1, -r0 - 0.8, r0 + 0.8, -r0 - 1, r0 + 5], blend: 1.2, shell: 0.55, core: CORE,
  shapes: [path('hide', [[0, 0, 0], [len * 0.5, 0.5, 0.4], [len, 0, 0]], r0, r1), ...(spur ? [spike('horn', [[len, 0, 0.6], [len + 0.4, 0.4, 3], [len - 1, 0.8, r0 + 4]], 0.9, 0.24)] : [])],
  paint: (q) => (q.tag === 'horn' ? RINGS(q, q.shape.along(q.x, q.y, q.z)) : (q.ny > -0.2 ? back : flank).scales(q, q.x, girth(q.z, q.y, r0), { len: 2.4, wide: 2.5, lip: 0.5, lvl: 0.1, seed: 14 })),
});
const wingHand = () => carveForm({ K: 1.9, box: [-3, 3.4, -2.4, 2.4, -3, 3], blend: 1, core: CORE, shapes: [ell('hide', [0.3, 0, 0], [2.3, 1.6, 2])], paint: (q) => (q.d > 0 ? 0 : tone(STORM, 0.5 + q.ny * 0.3)) });
/** The last knuckle of the tail, that the fluke fans out of. */
const stump = () => carveEven({ K: 2.1, box: [0, 2.6, -2.6, 2.6, -4.4, 2.4], blend: 1, core: CORE, shapes: [ell('hide', [0, 0, -0.8], [1.5, 1.9, 3])], paint: (q) => (q.d > 0 ? 0 : tone(STORM, 0.5 + q.ny * 0.3)) });

let form = null;
export function grandioseForm() {
  if (form) return form;
  const lie = { twin: null };
  form = joinForms([], GRAND_U, [
    ...NECK.map((_, i) => [`neck${i}`, () => neck(i), lie]),
    ...Array.from({ length: BACK_R.length - 1 }, (_, i) => [`s${i}`, () => spine(i), lie]),
    ['head', skull], ['head', crown], ['jaw', jaw], ['fluke', stump],
    ['armL', upperArm, { twin: 'armR' }], ['foreL', foreArm, { twin: 'foreR' }], ['handL', hand, { twin: 'handR' }],
    ['wingArm', wingBone(WING.arm, 2.9, 2, false)], ['wingFore', wingBone(WING.fore, 2.1, 1.5, true)], ['wingHand', wingHand],
  ]);
  return form;
}

/** What his fins are made of: the skin of them, their ribs, and the light at the tips. */
export const FIN = { LEAF, RIM, NACRE, STORM, SEA, LAMP };
