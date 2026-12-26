import { carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, foreArm, hide, lit, shin, thigh, trunk, upperArm, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';
import { crackAt, edged, gauntlet, keeled, KNIGHT_U, lapped, mail, plate, solid, steel, teeth } from './plateForm.js';

/**
 * The Demon Knight, carved in pieces over the kit's man: a suit of black iron edged in burnt copper with nothing in it but
 * hellfire, which shows through the slits of the helm and where the breastplate has split. A crown of iron blades, horned
 * shoulders, a torn red cloth between the plates of his skirt, a shield beaten into a demon's face and a long sword, sawn
 * down both edges, with its middle cracked open on the fire.
 */
const { abs, atan2, floor, hypot, max, min, sin, cos, PI } = Math;
const K = 2.2;
const FINE = 2.8;

const IRON = [0x050507, 0x0c0c10, 0x15151b, 0x202029, 0x2f2f3b, 0x454556, 0x676779, 0x9a9aac];
const COPPER = [0x120706, 0x24100c, 0x3d1c13, 0x5a2d1c, 0x7e462c, 0xb0744c];
const MAIL = [0x050506, 0x0d0d10, 0x18181d, 0x25252c, 0x363640];
const RED = [0x1a0406, 0x30070a, 0x4c0c0f, 0x6b1414, 0x8c211b];
const HIDE = [0x120a08, 0x20120d, 0x341d14, 0x4a2b1d];
const FIRE = [0x7a0a04, 0xc81a06, 0xff4210, 0xff8a26, 0xffd070, 0xfff4c8].map((c) => c | GLOW);

const iron = (q, more = 0) => steel(IRON, q, more + (vnoise(q.x * 1.9, q.y * 1.9, q.z * 1.9, 17) > 0.72 ? -0.1 : 0));
const copper = (q, more = 0) => steel(COPPER, q, more + 0.06);
const edge = (q, w) => edged(q, iron, copper, w);
/** A spike: black at its root and worn bright at the point. */
const spike = (q) => (q.d > 0 ? 0 : steel(IRON, q, -0.1 + 0.42 * q.shape.along(q.x, q.y, q.z) ** 1.5));
/** Fire seen through a split, `k` 0 at its heart and 1 at its lip. */
const fire = (k, more = 0) => FIRE[max(0, min(5, floor((1 - k) * 5.6 + more)))];

/** Where the breastplate has split, over his heart. */
const SPLIT = [
  { pts: [[5.2, 13.2], [4, 12], [3.7, 10.7], [2.1, 10.1], [2.3, 8.6], [0.5, 7.9], [0.4, 6.4], [-1.1, 5.7], [-1.2, 4.2]], w0: 0.36, w1: 0.36 },
  { pts: [[3.7, 10.7], [2.1, 10.1], [2.3, 8.6], [0.5, 7.9]], w0: 0.75, w1: 1.05 },
  { pts: [[0.5, 7.9], [0.4, 6.4], [-1.1, 5.7]], w0: 1.05, w1: 0.5 },
  { pts: [[2.3, 8.6], [3.6, 7.8], [3.8, 6.8]], w0: 0.5, w1: 0.2 },
  { pts: [[2.1, 10.1], [0.6, 10.9], [0.3, 12]], w0: 0.45, w1: 0.2 },
  { pts: [[0.4, 6.4], [-1.6, 7.6], [-2.9, 7.4]], w0: 0.42, w1: 0.2 },
];

const BREAST = loft('iron', 'y', [[2.4, 0, 0, 6.1, 4.8, 4.4], [5.2, 0, 0, 7.1, 5.8, 4.9], [8.6, 0, 0, 8.1, 6.4, 5.4], [11.4, 0, -0.1, 7.9, 5.7, 5.4], [13.6, 0, -0.3, 6.2, 4.3, 4.6], [15.2, 0, -0.4, 4.2, 3.2, 3.6]]);

const chest = () => carveForm({
  K, box: [-9.4, 9.4, -3.4, 20, -9.6, 8.4], blend: 1.2, core: IRON[0], skin: 1.5,
  shapes: [
    ...trunk('mail', 1.08, 1.06),
    lapped(loft('lame', 'y', [[-3, 0, 0, 5.7, 4.1, 3.9], [0, 0, 0, 5.4, 4.2, 3.8], [3, 0, 0, 5.9, 4.7, 4.1], [5.6, 0, 0, 6.8, 5.3, 4.5]]), 2.3, 0.5, { from: -3, dip: 0.3 }),
    solid('iron', keeled(BREAST, 0.9, 1.9), 0.62, (x, y, z) => max((z > 0 ? 3 + abs(x) * 0.42 : 4.4 + abs(x) * 0.12) - y, (abs(x) - 7.5) * 0.9, y - 14.2 + abs(x) * 0.08)),
    // A high collar, broken off in points; it is low before his face.
    plate('collar', loft('iron', 'y', [[12.4, 0, -0.4, 5.6, 4.6, 4.8], [15, 0, -0.5, 5.5, 5, 5.4], [18.6, 0, -1, 6.9, 6, 7.2]]), 0, 0.42, (x, y, z) => {
      const a = abs(atan2(x, z));
      return max(12.6 - y, (y - (15.1 + 3.1 * ramp01(0.55, 1.5, a) + 1.5 * teeth(a * 5 + 0.5, 2.35) * ramp01(0.4, 1.1, a))) * 0.8);
    }),
    // Spurs down his back.
    ...[[11.6, 4.6, 1.15], [8.2, 3.8, 1], [5, 2.8, 0.85]].map(([y, len, r]) => horn('spike', [0, y, -4.9], [0, 0.4, -1], len, r, [0, 1.4, 0])),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'spike') return spike(q);
    if (q.tag === 'mail') return d < -0.7 ? IRON[0] : mail(MAIL, q);
    if (q.tag === 'collar') return iron(q, q.shape.edge(x, y, z) < 0.4 ? 0.26 : -0.04);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, z);
      return d < -0.9 ? IRON[0] : l < 0.17 ? copper(q, -0.06) : iron(q, l > 0.8 ? -0.24 : 0);
    }
    if (z > 1) {
      const k = crackAt(SPLIT, x, y);
      if (k < 1) return d > -0.4 ? 0 : fire(k * 0.9);
      if (k < 1.35) return d > -0.12 ? 0 : IRON[0];
      if (k < 2.6 && abs(x) < 7) return iron(q, -0.12);
    }
    if (d < -0.8) return IRON[0];
    // Two bands riveted across to hold it together.
    const strap = z > 0 && [[5.4, 0.13], [11.2, -0.1]].some(([at, tilt]) => abs(y - at - x * tilt) < 0.62);
    if (strap && abs(x) > 2.4) return abs((abs(x) * 1 + 9.3) % 2 - 1) < 0.4 ? copper(q, 0.2) : iron(q, 0.13);
    return edge(q, 0.55);
  },
});

/** The cap of a shoulder, on a joint of its own between his body and his arm. */
const pauldron = () => {
  const dome = ell('iron', [1.5, 0.1, 0], [5.4, 4.9, 5.4]);
  const low = ell('iron', [2, -2.2, 0], [5, 4.6, 5]);
  return carveForm({
    K, box: [-5, 10.4, -7.4, 12, -7, 7], blend: 0.4, core: IRON[0],
    shapes: [
      solid('iron', worked(dome, (x, y, z) => 0.55 * max(0, 1 - abs(z + 0.1) / 1.5)), 0.6, (x, y, z) => max(-1.5 - y + abs(z) * 0.28 - max(0, x - 3) * 0.2, (-3.2 - x) * 0.9)),
      solid('iron', low, 0.5, (x, y, z) => max(-5 - y + abs(z) * 0.34, y + 0.6, (-0.4 - x) * 0.9)),
      ...[[3.4, 3.7, 2.7, 5.2, 0.34], [3.9, 4, 0, 7.4, 0], [3.2, 3.7, -2.9, 5.4, -0.34]].map(([x, y, z, len, o]) => horn('spike', [x, y, z], [0.95, 1, o], len, 1.25, [-1.5, 1.8, 0])),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? spike(q) : edge(q, 0.55)),
  });
};

const upper = (side) => () => carveForm({
  K, box: [-4.6, 4.6, -10.4, 3.4, -4.4, 4.4], blend: 1.2, core: IRON[0],
  shapes: [
    ...upperArm('mail', side, 1.12),
    solid('iron', loft('iron', 'y', [[-8.4, 0, 0, 2.6, 2.7, 2.7], [-5, side * 0.2, 0, 3.1, 3.2, 3.2], [-1, side * 0.3, 0, 3.3, 3.4, 3.4]]), 0.42, (x, y, z) => max(-7.6 - y + abs(z) * 0.3, y + 1.4, (-x * side - 1.4) * 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mail(MAIL, q) : edge(q, 0.45)),
});

const lower = (side) => () => carveForm({
  K, box: [-6.4, 6.4, -9.8, 4.2, -7.6, 4.6], blend: 0.9, core: IRON[0],
  shapes: [
    ...foreArm('mail', 1.12),
    solid('iron', keeled(loft('iron', 'y', [[-8.4, 0, 0, 2.1, 2.2, 2.2], [-5.4, 0, 0, 2.7, 2.7, 2.8], [-2.4, 0, 0, 3.3, 3.2, 3.4], [0.6, 0, 0, 3.6, 3.4, 3.7]]), 0.3, 1.2, true), 0.42, (x, y, z) => max(-8 - y, y + 0.9 - max(0, -z) * 0.4)),
    // The cop of his elbow, and the fins along the outside of the arm.
    solid('iron', ell('iron', [0, 0.5, -0.9], [3.5, 2.9, 2.9]), 0.5, (x, y, z) => z - 0.2),
    horn('spike', [0, 1, -3.3], [0, 0.45, -1], 3.8, 1.15, [0, 0.8, 0]),
    ...[[-2.6, 3.4, 0.85], [-5.4, 2.6, 0.7]].map(([y, len, r]) => horn('spike', [side * 2.7, y, -0.4], [side, 0.75, -0.35], len, r, [0, 0.9, 0])),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? spike(q) : q.tag === 'mail' ? mail(MAIL, q) : edge(q, 0.45)),
});

const hand = (side) => () => carveForm({
  K: FINE, box: [-4.6, 4.6, -2.8, 4, -3.4, 3.4], blend: 0.5, core: IRON[0], shapes: gauntlet(side, 1.3, 1.5),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'spike') return spike(q);
    if (q.tag === 'cuff') return q.y > 3.1 ? copper(q) : iron(q);
    // Each finger is three little plates.
    return q.tag === 'finger' ? iron(q, floor((q.y + q.x * 0.6) * 1.4 + 40) % 2 ? 0.1 : -0.14) : iron(q);
  },
});

const hips = () => carveForm({
  K, box: [-8, 8, -5.6, 3.8, -7, 7.4], blend: 1.1, core: IRON[0],
  shapes: [
    loft('mail', 'y', [[-5.2, 0, 0, 5.4, 3.2, 3.6], [-2, 0, 0, 6, 3.8, 4], [1, 0, 0, 5.6, 3.9, 3.8], [3.6, 0, 0, 5.2, 3.8, 3.5]]),
    lapped(loft('lame', 'y', [[-3.6, 0, 0, 7.2, 5, 5.2], [-1, 0, 0, 6.5, 4.6, 4.6], [1.2, 0, 0, 6, 4.4, 4.2]], { hard: true }), 1.7, 0.45, { from: -3.6, dip: 0.12 }),
    loft('belt', 'y', [[0.2, 0, 0, 6.4, 4.8, 4.6], [2.2, 0, 0, 6.3, 4.8, 4.5]], { hard: true }),
    // The face on his belt.
    ell('skull', [0, 1, 4.7], [1.9, 1.75, 1.2], { hard: true }), slab('skull', [0, -0.6, 4.9], [1.05, 0.75, 0.8], 0.4),
    pair(horn('spike', [1.4, 2.1, 4.9], [1, 0.7, 0.15], 2.9, 0.62, [0.1, 1.2, 0])),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'spike') return steel(COPPER, q, -0.1 + 0.4 * q.shape.along(x, y, q.z));
    if (q.tag === 'skull') {
      if (q.z > 4.8 && abs(abs(x) - 0.78) < 0.44 && abs(y - 1.05 - (abs(x) - 0.78) * 0.5) < 0.42) return d > -0.3 ? 0 : FIRE[3];
      if (q.z > 4.8 && y < -0.35 && floor(abs(x) * 2.6) % 2) return IRON[0];
      return copper(q, 0.08);
    }
    if (q.tag === 'belt') return y > 1.75 || y < 0.6 ? copper(q, -0.08) : hide(HIDE, q);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, q.z);
      return y < -3.5 ? 0 : l < 0.2 ? copper(q, -0.08) : iron(q, l > 0.8 ? -0.2 : 0);
    }
    return mail(MAIL, q);
  },
});

/** One of the two plates that hang over his thighs, for the left (+x). */
const tasset = () => {
  const on = loft('iron', 'y', [[-9.4, 0, -0.6, 3.3, 3.9, 4], [-5, 0, -0.4, 3.8, 4.3, 4.4], [0, 0, 0, 4, 4.2, 4.4], [1.6, 0, 0, 3.8, 3.9, 4.2]]);
  return carveForm({
    K, box: [-5, 6, -10.6, 2, -5.4, 5.4], blend: 0.3, core: IRON[0],
    shapes: [
      // The lower lame under the upper one: open to the inside and behind.
      plate('iron', keeled(on, 0.4, 1.4), 0, 0.42, (x, y, z) => max((-9.4 + hypot(x - 1, z - 1.6) * 0.62 - y) * 0.85, y + 3.6, (-2.4 - x) * 0.9, -2.6 - z)),
      plate('iron', keeled(on, 0.4, 1.4), 0.7, 0.45, (x, y, z) => max((-5.8 + hypot(x - 1, z - 1.6) * 0.42 - y) * 0.9, y - 1.3, (-2.7 - x) * 0.9, -3 - z)),
      horn('spike', [3.4, -2.2, 2.6], [0.9, 0.25, 0.7], 2.4, 0.8, [0, 0.7, 0]),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? spike(q) : edge(q, 0.5)),
  });
};

/** The cloth between the plates: a long strip before and a broader one behind, burnt and torn along the hem. */
const skirts = () => {
  const torn = (x, s) => 1.9 * vnoise(x * 0.8 + s, 3, 0, 8) + 2.6 * max(0, sin(x * 1.7 + s)) ** 3;
  const front = { tag: 'front', hard: true, d: (x, y, z) => max(abs(z - 4.5 + y * 0.055 - 0.3 * cos(x * 1.5)) - 0.36, abs(x) - 2.5 - y * -0.045, y - 1, -17.6 + torn(x, 2) - y) };
  const back = { tag: 'back', hard: true, d: (x, y, z) => max(abs(z + 4.5 - y * 0.075 - 0.35 * cos(x * 1.25)) - 0.36, abs(x) - 4.4 + y * 0.03, y - 1, -18.6 + torn(x, 5) - y) };
  return carveForm({
    K, box: [-6, 6, -18.8, 1, -7.6, 7], blend: 0.2, core: RED[1], shapes: [front, back],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const hem = y + 18.2 - torn(x, q.tag === 'front' ? 2 : 5) * 0.9;
      const [wide, fold] = q.tag === 'front' ? [2.5 - y * 0.045, cos(x * 1.5)] : [4.4 - y * 0.03, cos(x * 1.25)];
      if (hem < 1.8) return toneAt([0x070405, 0x0e0708, 0x190a0a], lit(q));
      if (wide - abs(x) < 0.55) return copper(q, -0.24);
      // A burning brand, worked in copper thread: three tongues over a bar.
      if (q.tag === 'front' && q.z > 4.6 - y * 0.055 && y < -4 && y > -11.6) {
        const v = (y + 11.6) / 7.6;
        const u = abs(x + 0.16 * sin(y * 1.6));
        if (u < 0.34 + 0.42 * sin(v * PI) || (abs(u - 1.35 + (v - 0.35) * 0.9) < 0.3 && v < 0.68) || (v < 0.07 && abs(x) < 1.7)) return copper(q, -0.02);
      }
      return cloth(RED, q, fold * 0.13 + 0.04 - 0.2 * (1 - clamp01((hem - 1.8) / 3)));
    },
  });
};

const cuisse = (side) => () => carveForm({
  K, box: [-4.6, 4.6, -13.4, 3, -4.4, 5], blend: 1, core: IRON[0],
  shapes: [
    ...thigh('mail', side, 1.08),
    solid('iron', keeled(lapped(loft('iron', 'y', [[-11.4, 0, 0.1, 2.7, 3, 2.6], [-8, side * 0.05, 0.1, 3, 3.3, 3], [-4, side * 0.15, 0.1, 3.5, 3.7, 3.4], [0, side * 0.1, 0, 3.7, 3.9, 3.8]]), 3.8, 0.35, { from: -11.6, dip: 0.12 }), 0.5, 1.3), 0.42, (x, y, z) => max(-10.9 - y - abs(x) * 0.2, y + 0.4, (-1.7 - z) * 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mail(MAIL, q) : edge(q, 0.45)),
});

const greave = (side) => () => carveForm({
  K, box: [-5.4, 5.4, -11.4, 5.4, -5.2, 8.2], blend: 0.8, core: IRON[0],
  shapes: [
    ...shin('mail', 1.12),
    solid('iron', keeled(loft('iron', 'y', [[-10.6, 0, 0, 2.5, 2.7, 2.6], [-9, 0, 0, 2.2, 2.4, 2.4], [-7, 0, 0, 2.4, 2.5, 2.8], [-4, 0, -0.1, 3, 3, 3.5], [-1, 0, 0, 3.2, 3.4, 3.1], [1, 0, 0, 3.3, 3.6, 3]]), 0.75, 1.3), 0.45, (x, y, z) => max(-10.6 - y, y - (z > 0 ? 0.3 - abs(x) * 0.7 : -1.6))),
    // The knee: a cap with a wing outside it and a horn on it.
    solid('iron', keeled(ell('iron', [0, 0.6, 0.9], [3.2, 2.9, 3]), 0.4, 1.3), 0.5, (x, y, z) => -0.2 - z),
    ell('iron', [side * 2.9, 0.6, 0.2], [0.75, 2.5, 2.3], { hard: true }),
    horn('spike', [0, 1.4, 3.7], [0, 1, 0.75], 3.6, 1.05, [0, 0.9, -0.4]),
    ...[[-3.6, 2.6], [-6.4, 2]].map(([y, len]) => horn('spike', [side * 2.5, y, -0.6], [side, 0.8, -0.5], len, 0.7, [0, 0.8, 0])),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? spike(q) : q.tag === 'mail' ? mail(MAIL, q) : edge(q, 0.45)),
});

const sabaton = (side) => () => carveForm({
  K, box: [-3.8, 3.8, -2.8, 3.2, -4.2, 8.6], blend: 0.7, core: IRON[0],
  shapes: [
    lapped(loft('iron', 'z', [[-2.9, 0, -0.8, 1.5, 1.9, 1.8], [-1.4, 0, -0.5, 2.2, 2.6, 2.2], [1, side * 0.1, -0.8, 2.4, 2.2, 1.9], [3.6, side * 0.2, -1.2, 2.5, 1.5, 1.5], [5.2, side * 0.2, -1.6, 1.9, 0.8, 1.1]], { hard: true }), 1.75, 0.35, { axis: 'z', from: 5.2, dip: 0.24 }),
    loft('iron', 'y', [[-1.6, 0, 0, 2.2, 2.3, 2.4], [1.4, 0, 0, 2.1, 2.2, 2.3], [2.6, 0, 0, 2.4, 2.5, 2.5]], { hard: true }),
    slab('sole', [side * 0.12, -2.5, 1], [2.3, 0.3, 4], 0.25),
    ...[-1.35, 0.1, 1.5].map((x) => horn('spike', [x + side * 0.15, -1.5, 4.7], [x * 0.18, -0.16, 1], 2.9, 0.82, [0, -0.35, 0])),
    horn('spike', [0, -0.7, -2.4], [0, 0.35, -1], 1.7, 0.62),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'spike') return spike(q);
    if (q.tag === 'sole') return IRON[0];
    if (!q.shape.lame) return q.y > 2 ? copper(q, -0.06) : iron(q);
    const l = q.shape.lame(q.x, q.y, q.z);
    return l > 0.8 ? copper(q, -0.12) : iron(q, l < 0.16 ? -0.22 : 0);
  },
});

/** How far a point of his face is from the slit he looks through, over its height: it slants down to the nose. */
const slit = (x, y) => max(abs(y - 3.95 - (abs(x) - 1.7) * 0.42) / (1.02 - abs(abs(x) - 1.7) * 0.12), (abs(x) - 3.3) * 4 + 1);
const helm = () => {
  const skull = loft('iron', 'y', [[-0.9, 0, -0.1, 3.5, 3.8, 3.9], [1.5, 0, 0, 3.9, 4.4, 4.2], [4, 0, 0, 4.1, 4.7, 4.5], [6.6, 0, -0.1, 3.9, 4.3, 4.4], [8.6, 0, -0.2, 2.7, 3, 3.2], [9.7, 0, -0.3, 1, 1.2, 1.4]]);
  const crown = [[0, 8.2, 1.35], [0.62, 5, 1], [1.2, 6.6, 1.2], [1.85, 5, 1], [2.5, 4.6, 0.95]];
  return carveForm({
    K: FINE, box: [-7.4, 7.4, -3.4, 16.6, -8.2, 8.4], blend: 0.7, core: IRON[0], skin: 2.4,
    shapes: [
      less(keeled(skull, 0.45, 1.3, true), ell('hollow', [0, -2.4, 0], [3, 2.6, 3.2])),
      // The muzzle of it, thrust forward under the slit, and its fangs.
      less(keeled(loft('iron', 'y', [[-1.6, 0, 1.6, 2.3, 2.4, 2], [0.4, 0, 1.8, 3.1, 3.4, 2], [2.6, 0, 1.7, 3.3, 3.5, 2], [3.6, 0, 1.6, 2.9, 3, 2]], { hard: true }), 0.8, 1.5)),
      ...[[0.95, 5, 2.2], [2.35, 3.8, 2.7]].map(([x, z, len]) => pair(horn('spike', [x, -0.9, z], [0.05, -1, 0.12], len, 0.68, [0, 0, 0.5]))),
      // The brow comes down in the middle like a frown.
      pair(path('brow', [[0, 4.35, 5.5], [1.6, 5.1, 5.05], [3.4, 6.3, 3.2], [4.3, 7.2, 0.8]], 0.78, 0.5, { hard: true })),
      loft('band', 'y', [[6.5, 0, -0.1, 4.45, 4.9, 4.9], [7.8, 0, -0.15, 4.2, 4.5, 4.6]], { hard: true }),
      // The crown: iron blades standing out of the band, the tallest over his brow.
      ...crown.flatMap(([a, len, r]) => (a ? [a, -a] : [a]).map((t) => horn('spike', [sin(t) * 3.9, 7.1, cos(t) * 4.2 - 0.15], [sin(t) * 0.62, 1, cos(t) * 0.5], len, r, [sin(t) * -0.7, 0.9, cos(t) * -0.9]))),
      horn('spike', [0, 7, -4.3], [0, 0.8, -0.8], 5, 1.05, [0, 1.4, 0]),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'spike') return spike(q);
      if (z > 1 && q.tag !== 'brow' && q.tag !== 'band') {
        const s = slit(x, y);
        if (s < 1) return d > -0.8 ? 0 : (s < 0.8 && abs(abs(x) - 1.8) < 1.25 ? fire(clamp01(hypot((abs(x) - 1.7) / 1.35, s) * 0.8), 0.5) : 0x050204);
        // Slits he breathes through, red at the back.
        if (y < 2.4 && y > -0.9 && z > 2.2) {
          const u = abs(x);
          if ([0.95, 1.8, 2.65].some((at) => abs(u - at - (y - 1) * 0.06) < 0.27) && y < 2.5 - u * 0.32) return d > -0.5 ? 0 : FIRE[y < 0.3 ? 3 : y < 1.3 ? 2 : 1];
        }
        if (s < 1.45) return d > -0.05 ? 0 : IRON[1];
      }
      if (d < -0.9) return IRON[0];
      if (q.tag === 'band') return y > 7.45 || y < 6.85 ? copper(q, 0.04) : abs(((atan2(x, z) * 4.3 + 40) % 1.7) - 0.85) < 0.34 ? copper(q, 0.2) : iron(q, -0.1);
      if (q.tag === 'brow') return iron(q, 0.14);
      return iron(q, abs(x) < 0.3 && y > 7.9 ? 0.16 : 0);
    },
  });
};

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

/** How broad his shield is, `y` up it. */
const wideAt = (y) => (y > -1 ? 8.6 * max(0, 1 - ((y + 1) / 13.5) ** 3) ** 0.42 : 8.6 * max(0, 1 - ((-1 - y) / 15.5) ** 1.75) ** 0.68);
/** How far forward its face is at (x, y): it is bent round him. */
const bowed = (x, y) => -(x * x) / 30 - ((y + 1) ** 2) / 170;
const shield = () => {
  const board = (tag, back, front, inset, hole = null) => ({ tag, hard: true, d: (x, y, z) => {
    const s = z - bowed(x, y);
    const out = (abs(x) - wideAt(y) + inset) * 0.8;
    return max(s - front, back - s, out, hole ? (wideAt(y) - hole - abs(x)) * 0.8 : -9, abs(y + 1.4) - 14.4 + inset);
  } });
  const eye = { d: (x, y) => { const u = abs(x); return max(abs(y - 2.3 - (u - 3.4) * 0.62) - 1.35 * (1 - ((u - 3.3) / 2.7) ** 2), 0.9 - u); } };
  const maw = { d: (x, y) => { const u = abs(x); return max(abs(y + 6.6 - u * u * 0.05) - 2.3 + u * 0.16, u - 5.2); } };
  const on = (x, y, z) => [x, y, z + bowed(x, y)];
  const fangs = [];
  for (const [x, up, len] of [[0.9, 1, 2.4], [2.5, 1, 3.4], [4.1, 1, 2.4], [1.7, -1, 2.6], [3.4, -1, 2.9]]) fangs.push(pair(path('fang', [on(x, -6.6 + x * x * 0.05 + up * 2.7, 0.9), on(x * 0.96, -6.6 + x * x * 0.05 + up * (2.7 - len), 1.25)], 0.85, 0.2, { hard: true })));
  const rim = [];
  for (const [y, len, up] of [[6.5, 2.6, 0.7], [2.2, 2.4, 0.35], [-2.4, 2.4, 0], [-6.6, 2.2, -0.4]]) rim.push(pair(horn('spike', on(wideAt(y) - 0.3, y, 0), [1, up, 0.1], len, 0.85, [0, up * 0.4, 0])));
  return carveForm({
    K: 2.1, box: [-12.4, 12.4, -18.6, 18.6, -5.2, 4.6], pivot: [0, 0, -2.2], blend: 0.8, core: IRON[0], skin: 1.6,
    shapes: [
      board('board', -0.5, 0.35, 0.6), board('rim', -0.75, 0.85, 0, 1.15),
      // The face: brows, nose, cheeks and the lips drawn back from the teeth.
      pair(path('brow', [on(0.2, 1.9, 1), on(2.4, 3.2, 1.2), on(5.2, 5.4, 0.9), on(6.8, 7.8, 0.4)], 1.35, 0.7)),
      path('face', [on(0, 5.6, 0.5), on(0, 2.4, 1.2), on(0, -1.6, 1.9)], 0.95, 1.25), pair(ell('face', on(1.1, -1.9, 1), [1.1, 0.8, 0.9])),
      pair(path('face', [on(2, -2.5, 0.9), on(4.4, -2.7, 1), on(6.3, -4.6, 0.6), on(5.9, -7.6, 0.4)], 0.95, 0.6)),
      pair(path('face', [on(0, -9.9, 0.7), on(2.4, -9.7, 0.8), on(4.9, -8.6, 0.6)], 1, 0.6)),
      ...fangs, ...rim,
      // Two horns of its own over the top edge.
      pair(horn('spike', on(4.6, 9.6, 0.2), [0.5, 1, 0.25], 7, 1.5, [-1.6, 1, 0.4])),
      horn('spike', [0, 11.4, -0.4], [0, 1, 0], 3.6, 1.1), horn('spike', [0, -14.6, -0.8], [0, -1, 0], 3.2, 1),
      // The strap and the grip behind.
      slab('strap', [0, 0, -2.1], [1.1, 0.5, 0.5], 0.3), path('strap', [[-3.2, 0, -0.8], [-1.4, 0, -2.3], [1.4, 0, -2.3], [3.2, 0, -0.8]], 0.4, 0.4, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'spike') return spike(q);
      if (q.tag === 'strap') return hide(HIDE, q);
      if (q.tag === 'fang') return steel(IRON, q, 0.16 + 0.34 * q.shape.along(x, y, z));
      const s = z - bowed(x, y);
      if (s > 0) {
        const e = eye.d(x, y);
        if (e < 0 && q.tag === 'board') return s > -0.2 && s > 0.02 ? 0 : fire(clamp01(1.05 + e * 0.95), 0.4);
        const w = maw.d(x, y);
        if (w < 0 && q.tag === 'board') return s > 0.02 ? 0 : fire(clamp01(0.9 + w * 0.42 + (vnoise(x * 1.4, y * 1.4, 0, 3) - 0.5) * 0.5));
        if (min(e, w) < 0.35 && q.tag === 'board') return IRON[0];
      } else if (q.tag === 'board') {
        const [e, w] = [eye.d(x, y), maw.d(x, y)];
        if (s > -0.4 && e < 0) return fire(clamp01(1.05 + e * 0.95), 0.4);
        if (s > -0.4 && w < 0) return fire(clamp01(0.9 + w * 0.42 + (vnoise(x * 1.4, y * 1.4, 0, 3) - 0.5) * 0.5));
        return s < -0.3 ? hide(HIDE, q, floor((x + 40) / 1.7) % 2 ? 0.06 : -0.1) : IRON[0];
      }
      if (q.tag === 'rim') return copper(q, abs(((atan2(x, y + 1) * 9 + 60) % 3) - 1.5) < 0.42 && s > 0.4 ? 0.26 : -0.04);
      if (q.tag === 'brow') return copper(q, 0.02);
      // Hairline cracks run out over the iron from the eyes and the mouth.
      const near = min(eye.d(x, y), maw.d(x, y));
      if (q.tag === 'board' && near < 3 && abs(sin(atan2(y + 2, abs(x) - 3) * 5 + vnoise(x, y, 0, 6) * 2.2)) < 0.12 + 0.1 * (1 - near / 3)) return FIRE[near < 1.5 ? 2 : 1];
      return iron(q, q.tag === 'face' ? 0.06 : -0.02);
    },
  });
};

/** The sword, its grip at the origin and its blade up along y, an edge to the front (+z) and one behind. */
const sword = () => {
  const [Y0, L] = [3.2, 33];
  const wide = (y) => (y < L - 5 ? 1.75 + 0.25 * sin(((y - Y0) / (L - Y0)) * PI) : 1.8 * max(0, 1 - ((y - L + 5) / 5) ** 1.5));
  /** Teeth all the way up, raked toward the point. */
  const saw = (y, from) => (y < Y0 + 2 || y > L - 4.5 ? 0 : 1.05 * (1 - (((y + from) / 2.9) % 1)) ** 1.6);
  const blade = { tag: 'steel', hard: true, d(x, y, z) {
    const w = wide(y) + saw(y, z > 0 ? 0 : 1.45);
    const u = abs(z) / max(0.05, w);
    const thick = u < 0.42 ? 0.72 : 0.72 - 0.56 * ((u - 0.42) / 0.58);
    return max(abs(x) - thick, (abs(z) - w) * 0.8, Y0 - y, y - L);
  } };
  const run = (y) => 0.32 * sin(y * 0.62) + 0.2 * sin(y * 1.7 + 1);
  return carveForm({
    K: 2.6, box: [-2.6, 2.6, -7.4, 33.2, -7.6, 7.6], blend: 0.4, core: IRON[0], skin: 0.9,
    shapes: [
      blade,
      path('grip', [[0, -3.6, 0], [0, 1.6, 0]], 0.74, 0.78, { hard: true }),
      // The guard: two horns, two under them and a coal between.
      ...[-1, 1].flatMap((s) => [
        path('horn', [[0, 2.6, 0], [0, 2.9, s * 3], [0, 3.8, s * 5.4], [0, 6.4, s * 6.8]], 1.05, 0.26, { hard: true }),
        path('horn', [[0, 2, s * 0.8], [0, 1.1, s * 2.3], [0, -0.5, s * 2.6]], 0.66, 0.2, { hard: true }),
      ]),
      ell('boss', [0, 2.7, 0], [1.35, 1.5, 1.75], { hard: true }),
      ell('horn', [0, -4.3, 0], [1.1, 0.9, 1.1], { hard: true }), horn('spike', [0, -4.8, 0], [0, -1, 0], 2.2, 0.7),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'spike') return spike(q);
      if (q.tag === 'grip') return hide(HIDE, q, floor(y * 1.5 + z * 0.5 + 20) % 2 ? 0.16 : -0.14);
      if (q.tag === 'horn') return copper(q, q.shape.along ? 0.3 * q.shape.along(x, y, z) - 0.06 : 0);
      if (q.tag === 'boss') return hypot(y - 2.7, z) < 0.85 ? (abs(x) > 1.15 ? 0 : FIRE[hypot(y - 2.7, z) < 0.45 ? 4 : 2]) : copper(q);
      const w = wide(y) + saw(y, z > 0 ? 0 : 1.45);
      const c = abs(z - run(y));
      const hot = 0.62 * (1 - ((y - Y0) / (L - Y0)) ** 1.6) * (0.75 + 0.5 * vnoise(y * 0.9, 0, 0, 8));
      if (y < L - 6 && c < hot) return abs(x) > 0.42 ? 0 : fire(clamp01(c / hot + 0.28 * ((y - Y0) / L)));
      // Smaller cracks from it out to the teeth.
      if (y < L * 0.72 && (y + abs(z) * 0.8 + (z > 0 ? 0 : 2.2)) % 4.4 < 0.34 && abs(z) < 1.5) return FIRE[abs(z) < 0.95 ? 2 : 1];
      if (c < hot + 0.36 && y < L - 6) return IRON[0];
      const from = w - abs(z);
      return from < 0.34 ? IRON[7] : from < 0.75 ? IRON[6] : toneAt(IRON, clamp01(0.4 + (x > 0 ? 0.06 : -0.02) + (vnoise(y * 0.8, z, x, 4) - 0.5) * 0.34));
    },
  });
};

/** Where the pieces that are his own hang. */
export const DEMON_AT = { pauldron: [8.6, 12.2, -0.1], tasset: [4.6, -0.4, 0.5] };

let form = null;
export function demonKnightForm() {
  return (form ||= joinForms([], KNIGHT_U, [
    ['chest', chest], ['hips', hips], ['skirts', skirts], ['head', helm], ['pauldronR', pauldron, { twin: 'pauldronL' }], ['tassetR', tasset, { twin: 'tassetL' }],
    ['armR', upper(1)], ['armL', upper(-1)], ['foreR', lower(1)], ['foreL', lower(-1)], ['handR', hand(1)], ['handL', hand(-1)],
    ['thighR', cuisse(1)], ['thighL', cuisse(-1)], ['shinR', greave(1)], ['shinL', greave(-1)], ['footR', sabaton(1)], ['footL', sabaton(-1)],
    ['sword', sword], ['shield', shield],
  ]));
}
