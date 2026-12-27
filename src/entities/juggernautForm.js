import { hash3 } from '../engine/voxel.js';
import { AZURE, azure, FINE, gilt, glass, PALE, sunAt, sunny } from './dawnForm.js';
import { clamp01, ell, horn, loft, pair, path, ramp01, slab, vnoise } from './giantForm.js';
import { gold, HIDE, light, MAIL } from './holyKnightForm.js';
import { cloth, cut as trimmed, fist, foreArm, hide, shin, thigh, trunk, upperArm, worked } from './manForm.js';
import { cross, edged, joinKnight, lapped, mail, plate, solid, steel } from './plateForm.js';

/**
 * The Holy Juggernaut, carved in pieces over the kit's man: the white castle of Dawnspire, walking. His plate is marble laid in
 * courses like a wall. There is a round bastion with lit windows on either shoulder, a turret with a blue roof behind each, a wall about
 * his neck, a rose window burning in his breast with the beams of the sun round it, and on his great helm the crown that is made like
 * battlements. The sun stands behind his head, and the banners of Dawnspire hang down his back. In his fists is Dawnbreaker, a chapel on a haft.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin, sqrt } = Math;
const K = 2;
const TAU = PI * 2;
/** Broader than any man, short in the leg and long in the arm. */
export const JUG_BONES = { hip: 22, waist: 2, neck: [0, 16, 1], shoulder: [12.6, 12.4, -0.4], arm: 10, grip: 11.4, wrist: 9.8, leg: [5.8, 0, 0], thigh: 9.6, shin: 9.6, sole: 2.8 };

/* ------------------------------------------------------------ what he is built of ------------------------------------------------------------ */

const MARBLE = [0x33373f, 0x595e69, 0x868b95, 0xb0b3ba, 0xd2d3d5, 0xe8e7e4, 0xf7f5f0, 0xffffff];
/** White marble with a grey vein in it here and there. */
const marble = (q, more = 0) => steel(MARBLE, q, more + 0.2 - (abs(vnoise(q.x * 0.21, q.y * 0.21, q.z * 0.21, 31) - 0.5) < 0.016 ? 0.16 : 0));
/** The same laid in courses `h` high of blocks `w` long: `u` along the wall, `v` up it. */
const ashlar = (q, u, v, { w = 4.2, h = 2.6, more = 0, line = 0.3 } = {}) => {
  const row = floor(v / h);
  const at = u / w + (row & 1) * 0.5;
  const k = floor(at);
  const joint = min(v - row * h, (row + 1) * h - v, (at - k) * w, (k + 1 - at) * w);
  return marble(q, more + (joint < 0.3 ? -line : (hash3(k + 40, row + 40, 7, 5) - 0.5) * 0.4 * line));
};
/** Plate with a rim of gold, `w` broad, whose face is laid in courses. */
const walled = (q, u, v, o, w = 0.75) => edged(q, (p, more) => ashlar(p, u, v, { ...o, more: (o?.more || 0) + more }), gold, w);
const round9 = (x, z) => atan2(x, z);

/** How far a point is outside a pointed window `half` wide either way, its arch springing `tall` above its sill (below zero in it). */
const lancet = (u, v, half, tall) => max(v < tall ? abs(u) - half : hypot(abs(u) + half, v - tall) - 2 * half, -v);
/** Such a window, lit from inside, in a frame of gold; undefined off it, 0 where it is cut in. */
const windowed = (q, u, v, half, tall, frame = 0.62) => {
  const d = lancet(u, v, half, tall);
  if (d < 0) return q.d > -0.42 ? 0 : glass(clamp01(0.12 + 0.75 * (1 - v / (tall + half * 1.7)) + (d > -0.2 ? 0.2 : 0)));
  return d < frame ? gilt(q, 0.06) : undefined;
};
/**
 * A rose window `R` across from its middle: `n` petals of lit glass and a bead of gold light between each and the next, round a white
 * heart, set in blue enamel in a rim of gold. Its glass lies `deep` under the face it is in.
 */
const rose = (q, u, v, R, { deep = 0.5, n = 8, rim = 0.9 } = {}) => {
  const r = hypot(u, v);
  if (r > R + rim) return undefined;
  if (r > R) return gilt(q, r > R + rim * 0.6 ? -0.16 : 0.1);
  const pane = (c) => (q.d > -deep ? 0 : c);
  if (r < R * 0.17) return pane(sunny(clamp01(r / (R * 0.2)) * 0.6));
  if (r < R * 0.3) return gilt(q, 0.1);
  const a = (atan2(u, v) / TAU) * n;
  const near = (k) => { const t = ((a - k) * TAU) / n; return [r * cos(t), r * sin(t)]; };
  const [out, across] = near(round(a));
  const petal = hypot((out - R * 0.64) / (R * 0.29), across / (R * (n > 9 ? 0.15 : n < 7 ? 0.24 : 0.2)));
  if (petal < 1) return pane(glass(0.2 + 0.55 * petal * petal));
  if (petal < 1.34) return gilt(q, 0.06);
  const [o2, a2] = near(floor(a) + 0.5);
  if (hypot(o2 - R * 0.84, a2) < R * 0.115) return pane(sunny(0.35));
  return steel(AZURE, q, -0.34);
};
/** Whether the way round `a` is at a merlon of a wall with `n` of them (below zero) or at a gap, in radians to the nearest edge. */
const merlon = (a, n, share = 0.58) => { const c = (a / TAU) * n + 40; return ((abs(c - round(c)) - share / 2) * TAU) / n; };

/* ------------------------------------------------------------ his trunk ------------------------------------------------------------ */

const BREAST = loft('wall', 'y', [[-1, 0, 0, 8.4, 6.6, 6.2], [3, 0, 0, 10.3, 8.4, 7.4], [8, 0, 0, 12, 9.9, 8.3], [12, 0, -0.2, 11.8, 9, 8.2], [15, 0, -0.4, 9.4, 7, 7.2], [17.4, 0, -0.5, 7, 5.6, 6]]);
/** The foot of the great window in his breast, how high over it the middle of the rose is, and how far a point is outside its arch. */
const [SILL, ROSE] = [2, 5.6];
const arch = (u, v) => lancet(u, v, 4.9, 4.6);
const RIM = loft('wall', 'y', [[12.6, 0, -0.2, 8.8, 7.4, 7.6], [15.6, 0, 0, 7.6, 7, 7.4], [19, 0, 0, 7.6, 7, 7.6], [23, 0, -0.2, 8.6, 7.8, 8.6]]);
const chest = () => {
  /** The top of the wall about his neck: low before his face and high behind it. */
  const top = (a) => 15.9 + 4.6 * ramp01(0.7, 2.3, abs(a)) - (merlon(a, 14) > 0 ? 1.5 : 0);
  return ({
    K, box: [-13.6, 13.6, -4.4, 24, -12.2, 11.4], blend: 1.4, core: MAIL[0], skin: 1.5,
    shapes: [
      ...trunk('mail', 1.6, 1.7),
      lapped(loft('lame', 'y', [[-4, 0, 0, 8.6, 6.6, 6.2], [0, 0, 0, 8.4, 6.8, 6], [3, 0, 0, 9, 7.4, 6.4], [6, 0, 0, 9.8, 8, 7]]), 2.4, 0.5, { from: -4, dip: 0.12 }),
      solid('wall', BREAST, 0.6, (x, y, z) => max((z > 0 ? 0.4 + abs(x) * 0.36 : 2.4) - y, (abs(x) - 11.6) * 0.9, y - 14.6)),
      { tag: 'wall', hard: true, d: (x, y, z) => max(BREAST.d(x, y, z) - 1.3, -z, abs(arch(x, y - SILL) - 0.5) - 0.55) },
      plate('collar', RIM, 0, 0.75, (x, y, z) => max(12.6 - y, y - top(round9(x, z)))),
      // The rod his banners hang from, and the arm that carries the sun.
      path('gold', [[-12.4, 12.8, -9.4], [12.4, 12.8, -9.4]], 0.62, 0.62, { hard: true }), pair(ell('gold', [12.4, 12.8, -9.4], [1, 1, 1], { hard: true })), pair(slab('gold', [5, 12.8, -8.6], [0.7, 1, 1.2], 0.3)),
      path('gold', [[0, 14, -7.6], [0, 19, -9.2], [0, 23.4, -8.4]], 1.1, 0.7, { hard: true }),
      // What carries his spires.
      pair(path('gold', [[9, 12.4, -7.4], [14.8, 11, -9.6]], 1.1, 0.8, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'mail') return d < -0.7 ? MAIL[0] : mail(MAIL, q);
      if (q.tag === 'gold') return gilt(q, 0.02);
      if (q.tag === 'collar') {
        const a = round9(x, z);
        return top(a) - y < 0.7 ? gold(q, 0.08) : ashlar(q, a * 7.6, y + 0.2, { w: (7.6 * TAU) / 14, h: 1.9 });
      }
      if (q.tag === 'lame') {
        const l = q.shape.lame(x, y, z);
        return d < -0.9 ? MAIL[0] : l < 0.24 ? gold(q, -0.02) : ashlar(q, x, y, { w: 5.4, h: 99, more: l > 0.82 ? -0.32 : 0 });
      }
      if (d < -1.1) return MAIL[0];
      if (z > 1) {
        // The great window: a rose over a row of lancets, in one pointed arch.
        const [u, v] = [x, y - SILL];
        const out = arch(u, v);
        if (out < 0) {
          if (d > -0.5) return 0;
          const w = rose(q, u, v - ROSE, 3.9, { deep: 0.5, rim: 0.6, n: 6 });
          if (w !== undefined) return w;
          return steel(AZURE, q, out > -0.5 ? -0.4 : -0.24);
        }
        if (out < 1.05) return gilt(q, out < 0.5 ? 0.16 : -0.08);
      }
      return walled(q, x, y - 0.8, { w: 5, h: 2.7 });
    },
  });
};

/** One of the turrets behind his shoulders, from the foot of its drum. */
const turret = () => {
  const drum = loft('wall', 'y', [[-7, 0, 0, 0.6, 0.6, 0.6], [-3.4, 0, 0, 1.9, 1.9, 1.9], [0, 0, 0, 2.9, 2.9, 2.9], [4, 0, 0, 2.7, 2.7, 2.7], [9, 0, 0, 2.7, 2.7, 2.7]]);
  const roof = (y) => 3 * (1 - (y - 11) / 10.6) ** 1.12;
  return ({
    K: 2.2, box: [-4.2, 4.2, -8, 26.6, -4.2, 4.2], blend: 0.2, core: AZURE[1], skin: 1.2,
    shapes: [
      { ...drum, hard: true },
      loft('gold', 'y', [[-0.7, 0, 0, 3.2, 3.2, 3.2], [0.5, 0, 0, 3.3, 3.3, 3.3]], { hard: true }), ell('gold', [0, -7, 0], [0.95, 1, 0.95], { hard: true }),
      { tag: 'parapet', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(r - 2.7 - 0.8 * clamp01((y - 8.4) / 1.2), 2.4 - r, 8.4 - y, y - (merlon(atan2(x, z), 8) < 0 ? 12.4 : 11)); } },
      { tag: 'roof', hard: true, d: (x, y, z) => max((hypot(x, z) - roof(clamp01((y - 11) / 10.6) * 10.6 + 11)) * 0.92, 10.4 - y, y - 21.4) },
      ell('gold', [0, 21.6, 0], [1.35, 1.2, 1.35], { hard: true }), horn('gold', [0, 22, 0], [0, 1, 0], 4.6, 0.95),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const a = atan2(x, z);
      if (q.tag === 'gold') return gilt(q, y > 20 ? 0.24 : 0.04);
      if (q.tag === 'roof') {
        // Slates, each row lapped over the next.
        const row = floor(y / 1.5);
        return (y / 1.5 - row) < 0.34 ? steel(AZURE, q, -0.26) : steel(AZURE, q, 0.06 + (hash3(floor((a * 8) / TAU + (row & 1) * 0.5) + 9, row, 3, 8) - 0.5) * 0.24);
      }
      if (q.tag === 'parapet') return y > (merlon(a, 8) < 0 ? 11.7 : 10.3) ? gold(q, 0.1) : marble(q, y < 9.6 ? -0.16 : 0.04);
      const k = round(a / (PI / 2));
      return (y > 0.6 ? windowed(q, (a - (k * PI) / 2) * 2.8, y - 2.4, 0.6, 3.2, 0.6) : undefined) ?? ashlar(q, a * 2.8, y, { w: (2.8 * TAU) / 5, h: 2, more: 0.04 });
    },
  });
};

/** The bastion on his left shoulder: its middle, from the joint of the arm. */
const [BX, BR] = [1.2, 7.4];
const pauldron = () => {
  const wall = loft('wall', 'y', [[-10, BX + 0.9, 0, 5.4, 5.6, 5.6], [-5, BX + 0.4, 0, 6.6, 6.6, 6.6], [0, BX, 0, BR, BR, BR], [5, BX, 0, BR - 0.2, BR - 0.2, BR - 0.2]]);
  const at = (x, z) => [atan2(x - BX, z), hypot(x - BX, z)];
  return ({
    K, box: [-7.8, 10.4, -10.6, 10.4, -9.2, 9.2], blend: 0.2, core: MAIL[0], skin: 1.3,
    shapes: [
      solid('wall', wall, 0, (x, y) => max(-3.4 - y, y - 3.9)),
      // Two courses hang under it over his arm.
      { ...solid('lame', lapped(wall, 3.1, 0.5, { from: -9.8 }), -0.9, (x, y, z) => max(-9.6 - y + abs(z) * 0.24, y + 3, (-1.4 - x) * 0.9)), lame: (x, y) => ((y + 9.8) / 3.1) % 1 },
      // Corbels, a walk behind a wall, and the wall's teeth.
      { tag: 'corbel', hard: true, d: (x, y, z) => { const [a, r] = at(x, z); return max(r - BR - 0.9 * clamp01((y - 3.4) / 1.5) + (merlon(a, 20, 0.6) > 0 ? 0.8 : 0), 3.4 - y, y - 5); } },
      { tag: 'parapet', hard: true, d: (x, y, z) => { const [a, r] = at(x, z); return max(abs(r - BR - 0.4) - 0.75, 4.8 - y, y - (merlon(a, 10) < 0 ? 9.6 : 7.2)); } },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const [a, r] = at(x, z);
      if (q.tag === 'lame') { const l = q.shape.lame(x, y); return q.shape.deep(x, y, z) > 0.9 ? MAIL[0] : l < 0.22 ? gold(q, 0.02) : ashlar(q, a * 6, l > 0.86 ? 0 : 1, { w: (6 * TAU) / 10, h: 3 }); }
      if (q.tag === 'corbel') return r < BR - 0.6 ? marble(q, -0.42) : marble(q, -0.1);
      if (q.tag === 'parapet') return y > (merlon(a, 10) < 0 ? 8.8 : 6.4) ? gold(q, 0.1) : ashlar(q, a * 8, y, { w: (8 * TAU) / 20, h: 1.8 });
      if (y < -2.7) return gold(q, -0.02);
      // Five windows look out of it, from before him round to his back.
      const k = max(0, min(4, round(a / (PI / 4))));
      return windowed(q, (a - (k * PI) / 4) * BR, y + 1.7, 0.78, 2.9, 0.66) ?? ashlar(q, a * BR, y + 3.4, { w: (BR * TAU) / 12, h: 2.4 });
    },
  });
};

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const upper = (side) => () => ({
  K, box: [-6, 6, -12.4, 4.6, -6, 6], blend: 1.2, core: MAIL[0],
  shapes: [
    ...upperArm('mail', side, 1.62),
    lapped(solid('wall', loft('wall', 'y', [[-9.4, 0, 0, 3.9, 4, 4], [-4, 0, 0, 4.4, 4.5, 4.5], [1, 0, 0, 4.6, 4.7, 4.7]]), 0.2, (x, y, z) => max(-9.4 - y + max(0, z) * 0.3, y - 1.4)), 3, 0.45, { from: -9.4 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mail') return mail(MAIL, q);
    const l = q.shape.lame(q.x, q.y, q.z);
    return l < 0.22 ? gold(q, 0) : ashlar(q, atan2(q.x, q.z) * 4.6, l > 0.86 ? 0 : 1, { w: (4.6 * TAU) / 8, h: 3, line: 0.16 });
  },
});

/** His forearm is a tower lying down: its battlements at the elbow, a window on its outer side. */
const lower = (side) => () => {
  const wall = loft('wall', 'y', [[-9.8, 0, 0, 3.5, 3.6, 3.6], [-5, 0, 0, 4.1, 4.1, 4.2], [-1, 0, 0, 4.8, 4.6, 4.9], [2, 0, 0, 5, 4.7, 5.1]]);
  return ({
    K, box: [-6.6, 6.6, -11.2, 5, -7, 6.6], blend: 0.9, core: MAIL[0],
    shapes: [
      ...foreArm('mail', 1.62),
      solid('wall', wall, 0.3, (x, y, z) => max(-9.6 - y, y - 1.2 + max(0, z) * 0.55)),
      { tag: 'parapet', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(abs(r - 5.1) - 0.72, 0.4 - y, y - (merlon(atan2(x, z), 10) < 0 ? 3.9 : 2), z - 0.6); } },
      ell('mail', [0, 0.6, -0.4], [4.2, 4, 4.2]),
      loft('gold', 'y', [[-10.2, 0, 0, 4.2, 4.2, 4.3], [-9, 0, 0, 4.2, 4.3, 4.3]], { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'mail') return mail(MAIL, q);
      if (q.tag === 'gold') return gold(q, 0.04);
      const a = atan2(x, z);
      if (q.tag === 'parapet') return y > (merlon(a, 10) < 0 ? 3.2 : 1.3) ? gold(q, 0.08) : marble(q, 0.02);
      const s = windowed(q, (a - side * (PI / 2)) * 4.5, y + 6.4, 0.85, 3.4, 0.66);
      return s ?? walled(q, a * 4.6, y + 9.6, { w: (4.6 * TAU) / 7, h: 2.5, line: 0.16 }, 0.6);
    },
  });
};

const hand = (side) => () => ({
  K: 2.4, box: [-5.4, 5.4, -3.8, 4.4, -4.6, 4.6], blend: 0.6, core: MAIL[0],
  shapes: [
    ...fist(side, 1.85),
    trimmed({ tag: 'cuff', hard: true, d: (x, y, z) => abs(hypot(x, z) - 2.7 - 0.3 * (y - 1)) - 0.5 }, (x, y) => max(1 - y, y - 3.8)),
    ...[-1.95, -0.6, 0.72, 2].map((z) => horn('stud', [side * 1.9, -0.5, z], [side, -0.1, 0], 1.3, 0.72)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cuff') return q.y > 2.9 || q.y < 1.6 ? gold(q, 0.04) : marble(q);
    if (q.tag === 'stud') return gold(q, 0.12);
    return marble(q, q.tag === 'finger' ? (floor((q.y + q.x * 0.6) * 1.1 + 40) % 2 ? 0.26 : 0) : 0.18);
  },
});

const hips = () => ({
  K, box: [-13, 13, -8.4, 5, -10.2, 11.2], blend: 1.2, core: MAIL[0], skin: 1.3,
  shapes: [
    loft('mail', 'y', [[-6.4, 0, 0, 9.4, 5.6, 6], [-2, 0, 0, 9.6, 6.2, 6.2], [2, 0, 0, 8.4, 6.2, 5.8], [4.6, 0, 0, 8, 6, 5.6]]),
    lapped(solid('wall', loft('wall', 'y', [[-7.4, 0, 0, 11.6, 8, 8.2], [-3, 0, 0, 10.4, 7.6, 7.4], [1.4, 0, 0, 9, 7, 6.6]]), 0, (x, y, z) => max(-7.4 - y, y - 1.2, z > 0 ? (4 - abs(x)) * 0.9 : -9)), 2.9, 0.5, { from: -7.4 }),
    loft('belt', 'y', [[0.2, 0, 0, 9.6, 7.5, 7.1], [3.2, 0, 0, 9.4, 7.5, 7]], { hard: true }),
    slab('buckle', [0, 1.7, 7.7], [3, 3, 1], 0.6),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'buckle') {
      const c = z > 8 ? cross(x, y - 1.7, 2.1) : 1;
      return c < 0 ? (d > -0.3 ? 0 : light(clamp01(1 + c * 1.6))) : gold(q, 0.06);
    }
    if (q.tag === 'belt') {
      if (y > 2.6 || y < 0.8) return gold(q, -0.02);
      const u = ((atan2(x, z) * 9 + 60) % 3.6) - 1.8;
      return abs(u) + abs(y - 1.7) < 0.95 ? light(0.5) : gold(q, abs(u) > 1.5 ? -0.22 : 0.12);
    }
    if (q.tag === 'wall') {
      const l = q.shape.lame(x, y, z);
      return l < 0.22 ? gold(q, 0) : ashlar(q, atan2(x, z) * 11, l > 0.86 ? 0 : 1, { w: (11 * TAU) / 14, h: 3 });
    }
    return mail(MAIL, q);
  },
});

/** The shield that hangs over his left thigh, with the sun on it. */
const tasset = () => {
  const on = loft('field', 'y', [[-12, 0.4, 0, 5.4, 6.4, 6.4], [-5, 0, 0, 5.4, 6.2, 6.2], [1.6, 0, 0, 5, 5.6, 5.6]]);
  const across = (x, z) => (atan2(x, z) - 0.66) * 6;
  /** A heater shield: how far a point is outside its edge. */
  const edge = (u, v) => max(abs(u) - 4.4 * sqrt(clamp01(1 - (max(0, -v - 3.4) / 8.4) ** 2)), v - 1.2);
  return ({
    K, box: [-3, 7.4, -12.8, 2, -4, 8], blend: 0.3, core: MAIL[0], skin: 1.3,
    shapes: [plate('field', on, 0.4, 0.6, (x, y, z) => edge(across(x, z), y) * 0.85)],
    paint(q) {
      if (q.d > 0) return 0;
      const [u, v] = [across(q.x, q.z), q.y];
      const e = -edge(u, v);
      if (hypot(q.x, q.z) < 5.4) return MAIL[1];
      if (e < 0.7) return gold(q, 0.04);
      if (e < 1.5) return marble(q, 0.06);
      return sunAt(q, u, v + 3.9, { core: 1, ring: 0.5, long: 3.4, short: 0.7, n: 12, wide: 0.55, deep: -9, heart: () => 0xfff0b8, more: 0.1 }) ?? steel(AZURE, q, -0.02);
    },
  });
};

/** The panel of blue before him, down between his knees, and a shorter one behind. */
const skirts = () => {
  const FOOT = 18.4;
  const half = (y) => 3.6 - y * 0.05;
  const low = (x) => -FOOT + abs(x) * 0.62;
  const front = { tag: 'front', hard: true, d: (x, y, z) => max(abs(z - 7.4 + y * 0.03 - 0.3 * cos(x * 1.15)) - 0.45, abs(x) - half(y), y - 1, low(x) - y) };
  const back = { tag: 'back', hard: true, d: (x, y, z) => max(abs(z + 7 - y * 0.05 - 0.36 * cos(x * 1.15)) - 0.45, abs(x) - 6.4 + y * 0.05, y - 1, -14 - y) };
  return ({
    K, box: [-7.8, 7.8, -19, 1.2, -9, 9], blend: 0.2, core: AZURE[1], shapes: [front, back],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const fold = cos(x * 1.15);
      if (q.tag === 'back') return azure(q, -fold, min(6.4 - y * 0.05 - abs(x), y + 14), 0.75);
      const rim = min(half(y) - abs(x), (y - low(x)) * 0.85);
      if (rim < 0.7) return gold(q, -0.04);
      if (rim < 1.3) return cloth(PALE, q, 0.1);
      return sunAt(q, x, y + FOOT - 6.4, { core: 0.9, ring: 0.45, long: 3, short: 0.72, n: 12, wide: 0.46, deep: -9, heart: () => 0xfff0b8, more: 0.06 }) ?? azure(q, fold);
    },
  });
};

const cuisse = (side) => () => ({
  K, box: [-6.4, 6.4, -11.6, 3.6, -6.2, 6.6], blend: 1, core: MAIL[0],
  shapes: [
    ...thigh('mail', side, 1.5),
    lapped(solid('wall', loft('wall', 'y', [[-9, 0, 0.1, 4.3, 4.6, 4.3], [-4, side * 0.1, 0.1, 5, 5.2, 5], [1, side * 0.1, 0, 5.2, 5.3, 5.2]]), 0.1, (x, y, z) => max(-8.8 - y, y - 0.4, (-2.4 - z) * 0.9)), 3, 0.45, { from: -8.8 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mail') return mail(MAIL, q);
    const l = q.shape.lame(q.x, q.y, q.z);
    return l < 0.22 ? gold(q, 0) : ashlar(q, atan2(q.x, q.z) * 5, l > 0.86 ? 0 : 1, { w: (5 * TAU) / 8, h: 3, line: 0.16 });
  },
});

/** His shins are the pillars of a nave: fluted, on a base, under a capital, and the sun on his knee. */
const greave = (side) => () => {
  const pillar = worked(loft('pillar', 'y', [[-9.6, 0, 0, 3.7, 3.7, 3.7], [-6, 0, 0, 3.6, 3.6, 3.7], [-2, 0, 0, 4, 4, 4.1], [0.4, 0, 0, 4.2, 4.2, 4.2]]), (x, y, z) => 0.3 * cos(atan2(x, z) * 12) * ramp01(-8, -7, y) * ramp01(-1.2, -2.2, y));
  return ({
    K, box: [-6, 6, -10.2, 6.4, -6, 8.2], blend: 0.8, core: MAIL[0], skin: 1.3,
    shapes: [
      ...shin('mail', 1.6),
      { ...pillar, hard: true, d: (x, y, z) => max(pillar.d(x, y, z), -9.4 - y, y + 0.6) },
      loft('gold', 'y', [[-9.4, 0, 0, 4.9, 5, 4.9], [-8.2, 0, 0, 4.7, 4.8, 4.7]], { hard: true }), loft('gold', 'y', [[-1.7, 0, 0, 4.5, 4.6, 4.6], [-0.6, 0, 0, 5, 5.1, 5]], { hard: true }),
      solid('wall', ell('wall', [0, 0.9, 0.9], [4.7, 4.1, 4.6]), 0.4, (x, y, z) => max(-0.4 - z, -2 - y)),
      ell('sun', [0, 1.2, 5.2], [2.2, 2.2, 1.1], { hard: true }),
      ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return horn('ray', [sin(a) * 1.8, 1.2 + cos(a) * 1.8, 5], [sin(a), cos(a), -0.28], i % 2 ? 1.5 : 2.3, 0.62); }),
      ell('gold', [side * 4.6, 0.9, 0.2], [0.8, 2.2, 2.2], { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'mail') return mail(MAIL, q);
      if (q.tag === 'gold' || q.tag === 'ray') return gold(q, 0.08);
      if (q.tag === 'sun') return hypot(x, y - 1.2) < 1 ? light(hypot(x, y - 1.2) * 0.8) : gold(q, 0.1);
      if (q.tag === 'pillar') return marble(q, y > -7.6 && y < -1.8 ? 0.16 * cos(atan2(x, z) * 12) - 0.04 : -0.05);
      return edged(q, marble, gold, 0.6);
    },
  });
};

const foot = (side) => () => ({
  K, box: [-5.6, 5.6, -2.8, 3.4, -6, 10.6], blend: 0.7, core: MAIL[0], skin: 2.6,
  shapes: [
    lapped(loft('wall', 'z', [[-5, 0, -0.9, 3.2, 2.4, 1.9], [-3, 0, -0.5, 4.2, 3, 2.2], [1, side * 0.1, -0.7, 4.5, 2.7, 2], [5, side * 0.2, -1, 4.6, 2.1, 1.7], [8, side * 0.2, -1.3, 4, 1.5, 1.4], [9.4, side * 0.2, -1.7, 2.6, 0.8, 1]], { hard: true }), 2.5, 0.36, { axis: 'z', from: 9.4, dip: 0.12 }),
    loft('cuff', 'y', [[-1.4, 0, 0, 4, 4, 4], [1.4, 0, 0, 3.8, 3.8, 3.9], [2.6, 0, 0, 4.2, 4.2, 4.2]], { hard: true }),
    slab('sole', [side * 0.12, -2.4, 2], [4.5, 0.4, 6.6], 0.3),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sole') return gold(q, -0.16);
    if (q.tag === 'cuff') return q.y > 1.8 ? gold(q, -0.04) : marble(q);
    if (q.z > 7) return gold(q, 0.08 + q.crease * 0.3);
    const l = q.shape.lame(q.x, q.y, q.z);
    return l > 0.8 ? gold(q, -0.06) : marble(q, l < 0.16 ? -0.3 : 0.02);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** How far a point of his face is outside the cross he looks out of. */
const visor = (x, y) => min(max(abs(y - 5.2) - 0.5, abs(x) - 3.5), max(abs(x) - 0.5, abs(y - 4.4) - 4.2));
const CROWN = 9.4;
const helm = () => {
  const skull = loft('wall', 'y', [[-2.4, 0, 0.2, 3.9, 4.3, 4], [1, 0, 0.1, 4.5, 5, 4.6], [5, 0, 0, 4.7, 5.1, 4.8], [9, 0, -0.1, 4.5, 4.8, 4.6], [11.4, 0, -0.2, 3.6, 3.9, 3.8], [12.8, 0, -0.2, 1.4, 1.7, 1.8]]);
  const faced = worked(skull, (x, y, z) => (z > 0 ? 0.85 * max(0, 1 - abs(x) / 3.4) : 0));
  const ring = (x, z) => [atan2(x, z), hypot(x, (z + 0.1) * 0.94)];
  return ({
    K: FINE, box: [-7.4, 7.4, -3.6, 18, -7.6, 8], blend: 0.7, core: MAIL[0], skin: 2.2,
    shapes: [
      { ...faced, hard: true, d: (x, y, z) => max(faced.d(x, y, z), -2.6 - y + max(0, z) * 0.1) },
      ell('dark', [0, 4.6, 0], [3.6, 6, 4]),
      // The cross of gold round the cross he looks out of, and a rib from it to the crown at each temple.
      { tag: 'bars', hard: true, d: (x, y, z) => max(abs(faced.d(x, y, z) - 0.3) - 0.5, visor(x, y) - 0.85, 0.42 - visor(x, y), -z) },
      { tag: 'rib', hard: true, d: (x, y, z) => { const a = atan2(x, z); const k = round((a - PI) / (PI / 3)); return max(abs(skull.d(x, y, z) - 0.3) - 0.5, abs(a - PI - (k * PI) / 3) * 4.6 - 0.45, z > 2.6 ? 9 : -9, -2.6 - y); } },
      { tag: 'hem', hard: true, d: (x, y, z) => max(abs(faced.d(x, y, z) - 0.3) - 0.5, abs(y + 1.9) - 0.7) },
      // The crown: a wall of gold with a tower at each quarter.
      { tag: 'crown', hard: true, d: (x, y, z) => { const [a, r] = ring(x, z); return max(abs(r - 5.2 - 0.08 * (y - CROWN)) - 0.6, CROWN - 1.4 - y, y - (merlon(a, 16) < 0 ? CROWN + 3 : CROWN + 1.6)); } },
      ...[0, 1, 2, 3].map((i) => { const a = (i * PI) / 2; return slab('keep', [sin(a) * 5.4, CROWN + 1.4, cos(a) * 5.6 - 0.1], [i % 2 ? 0.95 : 1.5, 3.1, i % 2 ? 1.5 : 0.95], 0.2); }),
      ...[0, 1, 2, 3].flatMap((i) => { const a = (i * PI) / 2; return [-1, 0, 1].map((k) => horn('point', [sin(a) * 5.5 + cos(a) * k * 1.05, CROWN + 4.2, cos(a) * 5.7 - sin(a) * k * 1.05], [0, 1, 0], k ? 1.6 : i ? 2.6 : 3.8, 0.6)); }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const o = visor(x, y);
      // Light stands behind it, whitest where his eyes would be.
      const within = z > 1.4 && o < 0.1 ? light(clamp01(abs(y - 5.2) < 0.62 && abs(x) > 0.7 ? abs(abs(x) - 1.9) * 0.3 : 0.5 + 0.5 * clamp01(abs(y - 4.8) / 4))) : 0x04060c;
      if (q.tag === 'dark') return within;
      if (q.tag === 'point') return gilt(q, 0.16);
      if (q.tag === 'bars' || q.tag === 'rib' || q.tag === 'hem') return gilt(q, 0.04);
      if (q.tag === 'crown') return gilt(q, y < CROWN - 0.8 || y > (merlon(ring(x, z)[0], 16) < 0 ? CROWN + 2.4 : CROWN + 1) ? 0.04 : -0.24);
      if (q.tag === 'keep') { const u = abs(z) > abs(x) ? x : z; const w = windowed(q, u, y - CROWN + 0.2, 0.42, 1.7, 0.01); return w !== undefined && lancet(u, y - CROWN + 0.2, 0.42, 1.7) < 0 ? w : gilt(q, -0.06); }
      if (z > 0.6) {
        if (o < 0.42) return d > -1 ? 0 : within;
        // Slits under the arms of the cross, to breathe through.
        const u = (abs(x) - 1.7) / 0.98;
        if (abs(x) > 1.3 && abs(x) < 4 && y < 3.2 && y > -0.7 + (abs(x) - 1.3) * 0.4 && abs(u - round(u)) * 0.98 < 0.2) return d > -0.7 ? 0 : 0x06080e;
      }
      if (d < -1) return MAIL[0];
      return marble(q, 0.04);
    },
  });
};

/** The sun that stands behind his head, from its middle: a rose window with light in its rim and twenty beams, straight and curled by turns. */
const RING = 8.2;
const beams = (x, y) => {
  const r = hypot(x, y);
  const n = 20;
  const at = (atan2(x, y) / TAU) * n;
  const k = round(at);
  const odd = k & 1;
  const long = odd ? 13 : 16.8;
  const u = clamp01((r - RING) / (long - RING));
  const off = ((at - k) * TAU * r) / n - (odd ? 0.6 * sin(u * 5.4) : 0);
  return max(abs(off) - 1.2 * (1 - u) ** 0.8 - 0.12, RING - r, r - long) * 0.9;
};
const halo = () => ({
  K: 2, box: [-17.2, 17.2, -17.2, 17.2, -1.6, 1.6], blend: 0.1, core: 0x8a5a12, skin: 1,
  shapes: [
    { tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - RING) - 1.3, abs(z) - 1.05) },
    { tag: 'beam', hard: true, d: (x, y, z) => max(beams(x, y), abs(z) - 0.6) },
    { tag: 'pane', hard: true, d: (x, y, z) => max(abs(z) - 0.62, hypot(x, y) - RING) },
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    const r = hypot(x, y);
    if (q.tag === 'ring') return abs(r - RING) < 0.62 && abs(z) > 0.4 ? sunny(abs(r - RING) * 0.9) : gilt(q, 0);
    if (q.tag === 'beam') return gilt(q, r > 13.4 ? 0.26 : -0.02 + 0.02 * (r - RING));
    return rose(q, x, y, RING - 1.2, { deep: 0.2, n: 10, rim: 9 });
  },
});

/* ------------------------------------------------------------ the banners ------------------------------------------------------------ */

/** A banner from the rod it hangs on, cut to two points at its foot. */
const hung = ({ long, wide, notch, field, badge, bend = 0 }) => () => {
  const half = (y) => wide + 1 * ramp01(0, -long, y);
  const fold = (x, y) => cos(x * 1.02 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.2 + 0.8 * ramp01(-4, -long, y)) * (badge ? 0.2 + 0.8 * ramp01(6, 9, hypot(x, y - badge)) : 1);
  const back = (x, y) => -0.5 - 2.2 * ramp01(-2, -long, y) + bend * (x / half(y)) ** 2 + 0.6 * fold(x, y);
  const hem = (x) => -long + max(0, notch - abs(x) * 1.3);
  return ({
    K: 1.9, box: [-wide - 1.6, wide + 1.6, -long - 0.6, 1.8, -4.6, 3.4], blend: 0.2, core: AZURE[1],
    shapes: [
      { tag: 'cloth', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.55, abs(x) - half(y), y - 0.6, (hem(x) - y) * 0.62) },
      // Loops over the rod.
      ...[-0.72, 0, 0.72].map((k) => slab('loop', [k * wide, 0.4, 0], [0.8, 1.2, 1], 0.3)),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'loop') return gold(q, 0);
      return field(q, fold(x, y), min(half(y) - abs(x), (y - hem(x)) * 0.62), z > back(x, y));
    },
  });
};
const SUNNED = -13;
const banner = hung({
  long: 32.4, wide: 6.4, notch: 6.4, bend: 1.2, badge: SUNNED,
  field(q, fold, rim, inner) {
    if (rim < 0.8) return gold(q, inner ? -0.2 : -0.04);
    if (inner) return cloth(PALE, q, fold * -0.14 - 0.08);
    if (rim < 1.6) return cloth(PALE, q, fold * -0.12 + 0.1);
    return sunAt(q, q.x, q.y - SUNNED, { core: 2.3, ring: 0.9, long: 7, short: 0.72, n: 16, wide: 0.8, deep: -9, heart: () => 0xfff0b8, more: 0.06 })
      ?? (cross(q.x, q.y + 25.4, 2.2) < 0 ? gold(q, 0.02) : azure(q, -fold));
  },
});
const side = hung({
  long: 26, wide: 3.5, notch: 3.6, bend: 0.4,
  field(q, fold, rim, inner) {
    if (rim < 0.75) return gold(q, inner ? -0.2 : -0.04);
    if (inner) return azure(q, fold);
    if (rim < 1.35) return azure(q, -fold);
    const c = [-6.4, -15.4].map((y) => cross(q.x, q.y - y, 2.2)).reduce((a, b) => min(a, b));
    return c < 0 ? cloth(AZURE, q, 0.12) : cloth(PALE, q, fold * -0.14 + 0.12);
  },
});

/* ------------------------------------------------------------ Dawnbreaker ------------------------------------------------------------ */

/** The middle of the maul's head, over the fist nearer to it. */
export const HEAD = 26;
const [HX, HY, HZ] = [4.7, 4.9, 8.4];
const maul = () => ({
  K: 2.2, box: [-6.6, 6.6, -20.6, HEAD + 9.4, -11.6, 11.6], blend: 0.4, core: MARBLE[1], skin: 1.1,
  shapes: [
    slab('wall', [0, HEAD, 0], [HX, HY, HZ], 0.3),
    // Buttresses at either side of its window and at its ends, and a face to strike with beyond them.
    ...[-1, 1].flatMap((s) => [
      slab('buttress', [0, HEAD, s * 4.5], [HX + 0.75, HY + 0.7, 0.85], 0.3), slab('band', [0, HEAD, s * 8.6], [HX + 0.8, HY + 0.8, 0.9], 0.3), slab('face', [0, HEAD, s * 10], [HX - 0.1, HY - 0.1, 0.9], 0.4),
      ...[-1, 1].flatMap((w) => [horn('pin', [w * HX, HEAD + HY + 0.4, s * 4.5], [w * 0.1, 1, 0], 2, 0.8), horn('pin', [w * HX, HEAD + HY + 0.4, s * 8.6], [w * 0.1, 1, s * 0.05], 2, 0.8)]),
    ]),
    // Battlements along the top of it.
    { tag: 'parapet', hard: true, d: (x, y, z) => { const c = z / 1.9 + 0.5; return max(abs(abs(x) - HX + 0.2) - 0.7, abs(z) - HZ, HEAD + HY - 0.6 - y, y - HEAD - HY - (abs(c - round(c)) < 0.29 ? 1.7 : 0.6)); } },
    loft('gold', 'y', [[15.6, 0, 0, 1.6, 1.6, 1.6], [16.6, 0, 0, 2.3, 2.3, 2.3], [17.6, 0, 0, 1.7, 1.7, 1.7], [21.4, 0, 0, 3.6, 3.8, 3.8]], { hard: true }),
    ...[-1, 1].flatMap((s) => [path('gold', [[0, 17, s * 1.2], [0, 18.6, s * 4], [0, 21.4, s * 5.4]], 1, 0.6, { hard: true }), path('gold', [[s * 1.2, 17, 0], [s * 3.4, 18.8, 0], [s * 4, 21.4, 0]], 1, 0.6, { hard: true })]),
    path('haft', [[0, -16, 0], [0, 16, 0]], 1.3, 1.3, { hard: true }),
    ...[-4.6, 11.6, -14.6].map((y) => loft('gold', 'y', [[y - 0.7, 0, 0, 1.75, 1.75, 1.75], [y + 0.7, 0, 0, 1.75, 1.75, 1.75]], { hard: true })),
    ell('pommel', [0, -17, 0], [2.2, 2.2, 2.2], { hard: true }), ...Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * TAU; return horn('gold', [0, -17 + cos(a) * 1.7, sin(a) * 1.7], [0, cos(a), sin(a)], 1.7, 0.7); }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    const v = y - HEAD;
    if (q.tag === 'gold' || q.tag === 'pin') return gilt(q, 0.06);
    if (q.tag === 'pommel') return hypot(y + 17, z) < 1 && abs(x) > 1.2 ? light(hypot(y + 17, z) * 0.7) : gilt(q, 0.04);
    if (q.tag === 'haft') {
      if (y > -3.8 && y < 10.8) return hide(HIDE, q, floor(y * 0.95 + atan2(x, z) / PI + 60) % 2 ? 0.16 : -0.12);
      return ((y * 0.24 + atan2(x, z) / TAU + 40) % 1) < 0.3 ? gold(q, 0.04) : marble(q);
    }
    if (q.tag === 'parapet') return v > HY + 0.9 ? gilt(q, 0.12) : marble(q, 0.02);
    if (q.tag === 'band') return gilt(q, 0.02);
    if (q.tag === 'buttress') return abs(abs(z) - 4.5) > 0.55 ? gilt(q, 0) : marble(q, 0.1);
    if (q.tag === 'face') return sunAt(q, x, v, { core: 1, ring: 0.7, long: 4, short: 0.72, n: 16, wide: 0.5, more: 0.12 }) ?? (max(abs(x) - HX, abs(v) - HY) > -0.95 ? gilt(q, 0.02) : steel(AZURE, q, 0.02));
    // The rose window in either side of it, and a lancet beyond each buttress.
    if (abs(x) > HX - 0.9) {
      const w = abs(z) < 3.9 ? rose(q, z, v, 3) : windowed(q, abs(z) - 6.6, v + 3, 0.62, 3.6, 0.6);
      if (w !== undefined) return w;
    }
    return ashlar(q, abs(x) > HX - 0.5 ? z : x + 1, v + HY, { w: 3.6, h: 2.45, more: 0.02 });
  },
});

/** Where the pieces that are his own hang. */
export const JUG_AT = { pauldron: JUG_BONES.shoulder, tasset: [6.4, -1, 1], turret: [14.8, 12.4, -10], halo: [0, 24.6, -9.8], banner: [0, 12.8, -9.6], side: [8.6, 12.8, -9.4] };
export const JUG_PIECES = { chest, hips, skirts, head: helm, halo, turret, banner, side, maul, pauldron, tasset, arm: upper, fore: lower, hand, thigh: cuisse, shin: greave, foot };

let form = null;
export function juggernautForm() {
  return (form ||= joinKnight(JUG_PIECES, ['chest', 'hips', 'skirts', 'head', 'halo', 'turret', 'banner', 'side', 'maul']));
}
