import { DEMON_PIECES, FIRE, HIDE, IRON, iron, MAIL, spike } from './demonKnightForm.js';
import { clamp01, ell, hoop, horn, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { blood, bloody, BONE, bone, brand, CHAR, dyed, FINE, furnace, horny, K, rimmed, shaggy, torn } from './hellForm.js';
import { cloth, foreArm, hide, lit, shin, trunk } from './manForm.js';
import { joinKnight, keeled, lapped, mail, plate, solid, steel, teeth } from './plateForm.js';

/**
 * The Throneguard of Hellspire, carved in pieces over the kit's man: a bull in black iron. His helm is a bull's head with
 * horns as broad as his shoulders, a ring through its nose and fire in its eyes and nostrils; the furnace that keeps the suit
 * walking burns behind the ribs of his breastplate; he goes on iron hooves. On his back is a cape the colour of blood with
 * the mark of the Shadow Throne burnt into it, on his arm a door of a shield with a bull's skull bolted to it, and in his fist
 * a cleaver, sawn along the back, whose edge never cools.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt } = Math;

const ROWS = [[1.6, 0, 0, 6.3, 5.1, 4.6], [5, 0, 0, 7.6, 6.5, 5.2], [8.6, 0, 0, 8.8, 7.3, 5.8], [11.4, 0, -0.1, 8.6, 6.4, 5.8], [13.6, 0, -0.3, 6.6, 4.7, 4.9], [15.2, 0, -0.4, 4.4, 3.4, 3.8]];
const BREAST = loft('iron', 'y', ROWS);
/** How far forward the breastplate is at (x, y). */
const front = (x, y) => {
  let i = 0;
  while (i < ROWS.length - 2 && y > ROWS[i + 1][0]) i++;
  const [a, b] = [ROWS[i], ROWS[i + 1]];
  const k = clamp01((y - a[0]) / (b[0] - a[0]));
  return (a[4] + (b[4] - a[4]) * k) * sqrt(max(0, 1 - (x / (a[3] + (b[3] - a[3]) * k)) ** 2));
};
/** The hole in it that the furnace is seen through: below zero inside. */
const mouth = (x, y) => (hypot(x / 5.3, (y - 7.9) / (y > 7.9 ? 3.9 : 4.7)) - 1) * 4.4;
const chest = () => {
  const ribs = [[10.5, 1.3], [8, 1.9], [5.5, 1.5]].map(([y, drop]) => pair(path('rib', [[0.4, y, front(0, y) + 0.2], [2.4, y + 0.25, front(2.4, y) + 0.15], [4.4, y - drop * 0.5, front(4.4, y) - 0.05], [5.9, y - drop, front(5.9, y) - 0.4]], 0.56, 0.5, { hard: true })));
  return {
    K: 2.2, box: [-10, 10, -3.4, 19, -8.6, 9], blend: 1.2, core: IRON[0], skin: 1.8,
    shapes: [
      ...trunk('mail', 1.08, 1.04),
      lapped(loft('lame', 'y', [[-3, 0, 0, 5.7, 4.1, 3.9], [0, 0, 0, 5.5, 4.3, 3.9], [3, 0, 0, 6.1, 5, 4.4]]), 2, 0.5, { from: -3, dip: 0.3 }),
      less(solid('iron', BREAST, 0.62, (x, y, z) => max((z > 0 ? 1.8 + abs(x) * 0.5 : 3.4 + abs(x) * 0.14) - y, (abs(x) - 8.1) * 0.9, y - 14 + abs(x) * 0.08)), { d: (x, y, z) => max(mouth(x, y), -1.7 - BREAST.d(x, y, z), 1 - z) }),
      ...ribs, path('rib', [[0, 12.4, front(0, 12.4) + 0.1], [0, 8, front(0, 8) + 0.5], [0, 2.6, front(0, 2.6) + 0.5]], 0.85, 0.6, { hard: true }),
      // A gorget in points, highest at the sides; and the bosses that hold his cape.
      plate('collar', loft('iron', 'y', [[12.2, 0, -0.4, 6.2, 5, 5], [15, 0, -0.5, 5.9, 5.2, 5.6], [18.4, 0, -1, 7.2, 6, 7]]), 0, 0.42, (x, y, z) => { const a = abs(atan2(x, z)); return max(12.4 - y, (y - (14 + 3.4 * ramp01(0.5, 1.7, a) + 1.3 * teeth(a * 5 + 0.5, 2.35) * ramp01(0.4, 1.1, a))) * 0.8); }),
      pair(ell('boss', [5.7, 12.3, 4.7], [1.6, 1.6, 1.2], { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'mail') return d < -0.7 ? IRON[0] : mail(MAIL, q);
      if (q.tag === 'collar') return q.shape.edge(x, y, z) < 0.5 ? blood(q) : iron(q, -0.04);
      if (q.tag === 'rib') return iron(q, 0.1 + 0.2 * max(0, q.nz));
      if (q.tag === 'boss') return hypot(abs(x) - 5.7, y - 12.3) < 0.7 ? FIRE[3] : blood(q, 0.06);
      if (q.tag === 'lame') {
        const l = q.shape.lame(x, y, z);
        return d < -0.9 ? IRON[0] : iron(q, l < 0.2 ? 0.24 : l > 0.8 ? -0.24 : 0);
      }
      const m = z > 0.6 ? mouth(x, y) : 9;
      if (m < 0.1 && BREAST.d(x, y, z) < -1) return d < -0.9 ? IRON[0] : furnace(x, y, clamp01((y - 3.4) / 8.4));
      if (d < -0.8) return IRON[0];
      if (m < 0.75) return blood(q, 0.08);
      if (m < 1.2) return iron(q, -0.24);
      return rimmed(q, 0.6);
    },
  };
};

/** A plate with its rim worn bright. */
const worn = (q, w = 0.5) => { const e = q.shape.edge(q.x, q.y, q.z); return q.shape.deep?.(q.x, q.y, q.z) > 0.8 ? iron(q, -0.5) : iron(q, e < w ? 0.26 : e < w + 0.45 ? -0.2 : 0); };

/** The cap of his left shoulder: three plates lapped down over his arm, a guard standing beside his neck, and two tusks. */
const pauldron = () => {
  const at = (y, r, x, tag = 'iron') => ell(tag, [x, y, 0], r);
  const under = (s, top, low, tag = 'iron') => solid(tag, s, 0.5, (x, y, z) => max(low - y + abs(z) * 0.3 - max(0, x - 3) * 0.16, y - top, (-0.6 - x) * 0.9));
  return {
    K, box: [-5.4, 13.4, -10, 11.6, -7.8, 7.8], blend: 0.4, core: IRON[0], skin: 1.2,
    shapes: [
      solid('iron', keeled(at(0, [5.4, 4.6, 5.5], 1.3), 0.5, 1.4, true), 0.6, (x, y, z) => max(-1.2 - y + abs(z) * 0.26 - max(0, x - 3) * 0.2, (-3.2 - x) * 0.9)),
      under(at(-2, [5.2, 4.6, 5.3], 1.9), -0.6, -4.6, 'lame'), under(at(-4.6, [4.8, 4.6, 4.9], 2.3), -3.6, -7.6),
      { tag: 'guard', hard: true, ...((f) => ({ d: (x, y, z) => max(abs(hypot(x + 9.1, z * 0.86) - 8.7 - max(0, y - 4) * 0.12) - 0.45, f(x, y, z)), edge: (x, y, z) => -f(x, y, z) }))((x, y, z) => max(1.5 - y, abs(z + 0.6) - 5.6, y - 7.4 + 0.09 * (z + 1.4) ** 2 - 1.1 * teeth(z + 0.4, 2.3))) },
      ...[[3.4, 0.9, 1], [-3.2, 1.6, -0.9]].map(([z, up, o]) => path('tusk', [[3.2, 1.4 + up, z * 0.8], [7.2, 2 + up, z + o * 0.6], [10.4, 4.1 + up, z + o * 1.2], [11.4, 8.4 + up, z + o * 0.8]], 1.5, 0.28, { hard: true, pow: 1.3 })),
      ell('stud', [6.8, 1.6, 0.1], [1.3, 1.3, 1.3], { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'tusk') return horny(q, q.shape.along(q.x, q.y, q.z), 9);
      if (q.tag === 'stud') return blood(q, 0.1);
      if (q.tag === 'lame') return worn(q);
      return rimmed(q, 0.6);
    },
  };
};

const lower = (side) => () => ({
  K, box: [-7.4, 7.4, -9.8, 5, -8.4, 5], blend: 0.9, core: IRON[0],
  shapes: [
    ...foreArm('mail', 1.12),
    solid('iron', keeled(loft('iron', 'y', [[-8.4, 0, 0, 2.3, 2.4, 2.4], [-5.4, 0, 0, 3, 3, 3.1], [-2.4, 0, 0, 3.8, 3.6, 3.9], [0.6, 0, 0, 4.2, 3.9, 4.2]]), 0.35, 1.3, true), 0.42, (x, y, z) => max(-8 - y, y + 0.7 - max(0, -z) * 0.4)),
    solid('iron', ell('iron', [0, 0.6, -0.9], [3.6, 3, 3]), 0.5, (x, y, z) => z - 0.2),
    horn('spike', [0, 1, -3.4], [0, 0.4, -1], 4.2, 1.25, [0, 1, 0]),
    // The saw down the outside of his arm: one blade, three teeth, raked back to the elbow.
    { tag: 'saw', hard: true, d: (x, y, z) => { const u = x * side - 2.4; const v = (y + 8) / 2.9; return max(abs(z + 0.5) - 0.62 + u * 0.09, u - 1.1 - 2.9 * (v - floor(v)) * ramp01(-9, -3, y), -8 - y, y - 0.7, -u - 1); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'spike') return spike(q);
    if (q.tag === 'saw') { const v = (q.y + 8) / 2.9; const out = q.x * side - 2.4 - 2.9 * (v - floor(v)) * ramp01(-9, -3, q.y); return out > 0.3 ? IRON[7] : iron(q, out > -0.5 ? 0.24 : 0); }
    return q.tag === 'mail' ? mail(MAIL, q) : rimmed(q, 0.5);
  },
});

const hips = () => ({
  K, box: [-8.2, 8.2, -5.8, 3.8, -6.6, 8.2], blend: 1.1, core: IRON[0], skin: 1.2,
  shapes: [
    loft('mail', 'y', [[-5.4, 0, 0, 5.6, 3.4, 3.8], [-2, 0, 0, 6.1, 3.9, 4.1], [1, 0, 0, 5.7, 3.9, 3.8], [3.6, 0, 0, 5.3, 3.8, 3.5]]),
    lapped(loft('lame', 'y', [[-3.8, 0, 0, 7.5, 5.1, 5.3], [-1, 0, 0, 6.8, 4.7, 4.7], [1.2, 0, 0, 6.2, 4.5, 4.3]], { hard: true }), 1.8, 0.5, { from: -3.8, dip: 0.12 }),
    loft('belt', 'y', [[0.1, 0, 0, 6.7, 5, 4.7], [2.4, 0, 0, 6.6, 4.9, 4.6]], { hard: true }),
    // A man's skull for a buckle.
    ...[ell('skull', [0, 1.6, 5.1], [2.25, 2.1, 1.7]), slab('skull', [0, -0.6, 5.6], [1.25, 1, 0.9], 0.5), pair(ell('skull', [1.25, 0.5, 5.9], [0.8, 0.6, 0.7]))].map((s) => ({ ...s, hard: true })),
    // A chain slung from it to either hip.
    ...[-1, 1].flatMap((s) => [[1.9, 0.2], [3.1, -0.6], [4.3, -1], [5.4, -0.7], [6.3, 0.2]].map(([x, y], i) => ell('chain', [s * x, y, 5.6 - (x - 1.5) ** 2 * 0.12], i % 2 ? [0.85, 0.62, 0.4] : [0.85, 0.4, 0.62], { hard: true }))),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'chain') return iron(q, 0.26);
    if (q.tag === 'skull') {
      const a = abs(x);
      if (z > 5.6 && hypot((a - 0.98) / 0.66, (y - 1.35 + (a - 0.98) * 0.3) / 0.62) < 1) return d > -0.45 ? 0 : FIRE[3];
      if (z > 5.8 && a < 0.36 && y < 0.72 && y > 0.05) return IRON[0];
      return y < -0.42 && floor(a * 2.2 + 0.5) % 2 ? BONE[0] : bone(q, 0.02);
    }
    if (q.tag === 'belt') return y > 1.9 || y < 0.55 ? blood(q, -0.04) : hide(HIDE, q);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, z);
      return y < -3.7 ? 0 : iron(q, l < 0.22 ? 0.24 : l > 0.8 ? -0.2 : 0);
    }
    return mail(MAIL, q);
  },
});

/** The plates over his left thigh: three, each cut to a point over the next. */
const tasset = () => {
  const on = keeled(loft('iron', 'y', [[-12, 0.7, -0.4, 3.9, 4.6, 4.6], [-5, 0.3, -0.3, 4, 4.6, 4.6], [0, 0, 0, 4, 4.3, 4.5], [1.6, 0, 0, 3.8, 4, 4.2]]), 0.4, 1.4);
  const row = (top, low, out) => plate('iron', on, out, 0.45, (x, y, z) => max((low + hypot(x - 1.6, z - 1.4) * 0.66 - y) * 0.84, y - top, (-2.2 - x) * 0.9, -3.2 - z));
  return {
    K, box: [-5, 7.6, -13, 2, -5.6, 7], blend: 0.3, core: IRON[0], skin: 1.2,
    shapes: [row(-5.6, -12.4, 0), row(-2.2, -8.6, 0.62), row(1.4, -4.8, 1.24), horn('spike', [4.2, -1.2, 2.8], [0.95, 0.3, 0.6], 2.8, 0.95, [0, 0.8, 0])],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? spike(q) : q.y > -4 || q.y < -9 + hypot(q.x - 1.6, q.z - 1.4) * 0.2 ? rimmed(q, 0.55) : worn(q)),
  };
};

/** A strip of red before him with the mark on it, and a broad one behind. */
const skirts = () => {
  const front2 = { tag: 'front', hard: true, d: (x, y, z) => max(abs(z - 5 + y * 0.055 - 0.3 * cos(x * 1.35)) - 0.38, abs(x) - 3 + y * 0.04, y - 1, -18.4 + torn(x, 2, 0.8) - y) };
  const back = { tag: 'back', hard: true, d: (x, y, z) => max(abs(z + 4.8 - y * 0.07 - 0.35 * cos(x * 1.25)) - 0.38, abs(x) - 4.6 + y * 0.03, y - 1, -17 + torn(x, 5) - y) };
  return {
    K, box: [-6.2, 6.2, -19, 1, -7.6, 7.6], blend: 0.2, core: CHAR[1], shapes: [front2, back],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const fore = q.tag === 'front';
      const up = y + (fore ? 18.4 - torn(x, 2, 0.8) : 17 - torn(x, 5));
      const wide = fore ? 3 - y * 0.04 : 4.6 - y * 0.03;
      if (wide - abs(x) < 0.55 && up > 0.5) return iron(q, 0.16);
      if (fore && q.nz > 0 && brand(x * 1.9, (y + 9.4) * 1.9) < 0) return CHAR[1];
      return bloody(q, cos(x * (fore ? 1.35 : 1.25)) * (fore ? 1 : -1), up);
    },
  };
};

export const greave = (side) => () => ({
  K, box: [-6, 6, -11.4, 5.6, -5.6, 8.4], blend: 0.8, core: IRON[0],
  shapes: [
    ...shin('mail', 1.14),
    solid('iron', keeled(loft('iron', 'y', [[-10.6, 0, 0, 2.9, 3, 2.9], [-9, 0, 0, 2.4, 2.6, 2.5], [-6.6, 0, 0, 2.7, 2.7, 3.1], [-3.6, 0, -0.1, 3.4, 3.3, 3.9], [-1, 0, 0, 3.5, 3.6, 3.4], [1, 0, 0, 3.5, 3.8, 3.2]]), 0.8, 1.4), 0.45, (x, y, z) => max(-10.4 - y + abs(x) * 0.2, y - (z > 0 ? 0.3 - abs(x) * 0.7 : -1.6))),
    // The cap of his knee, and a horn that stands up outside it.
    solid('iron', keeled(ell('iron', [0, 0.7, 1], [3.3, 3.1, 3.2]), 0.45, 1.3), 0.5, (x, y, z) => -0.2 - z),
    path('tusk', [[side * 2, 1.4, 3], [side * 4, 1.8, 3.4], [side * 4.9, 3.8, 3.9], [side * 4.5, 6, 4.2]], 1.05, 0.24, { hard: true }),
    ...[[-3.8, 2.8], [-6.6, 2.2]].map(([y, len]) => horn('spike', [side * 2.9, y, -0.7], [side, 0.8, -0.5], len, 0.8, [0, 0.9, 0])),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? spike(q) : q.tag === 'tusk' ? horny(q, q.shape.along(q.x, q.y, q.z), 6) : q.tag === 'mail' ? mail(MAIL, q) : rimmed(q, 0.5)),
});

/** A cloven hoof, shod, under a skirt of plate. */
export const hoof = (side) => () => ({
  K, box: [-4.4, 4.4, -2.8, 3.4, -4.4, 6.6], blend: 0.4, core: IRON[0],
  shapes: [
    ...[-1, 1].map((s) => loft('hoof', 'y', [[-2.8, side * 0.12 + s * 1.72, 1.3, 1.68, 4.4, 3.6], [-1, side * 0.1 + s * 1.5, 1, 1.46, 3.5, 3.1], [0.8, s * 1.3, 0.6, 1.2, 2.4, 2.6]], { hard: true })),
    lapped(loft('iron', 'y', [[-0.9, 0, 0.5, 3.4, 3.8, 3.3], [0.8, 0, 0.2, 2.8, 3, 2.9], [3, 0, 0, 2.7, 2.8, 2.7]], { hard: true }), 1.35, 0.5, { from: -1, dip: 0.24 }),
    pair(horn('spike', [1.2, -0.7, -3], [0.25, -0.35, -1], 1.7, 0.72)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'spike') return iron(q, -0.1);
    if (q.tag === 'hoof') return abs(q.x - side * 0.12) < 0.3 ? IRON[0] : q.y < -2.05 ? steel(IRON, q, 0.3) : horny(q, 0.3 - q.y * 0.06, 9);
    if (q.y < -0.85) return 0;
    const l = q.shape.lame(q.x, q.y, q.z);
    return l < 0.3 ? blood(q, -0.02) : iron(q, l > 0.8 ? -0.22 : 0);
  },
});

/** How far a point of his face is from the slit he looks through: it slants down to the muzzle. */
const slit = (x, y) => max(abs(y - 5.15 - (abs(x) - 2.5) * 0.52) / (1.02 - abs(abs(x) - 2.4) * 0.2), abs(abs(x) - 2.5) / 1.35);
const HORNS = [[3, 7, -0.4], [6.6, 7.5, 0], [10.4, 8.7, 1.1], [12.6, 11.8, 2.6], [12.4, 15.8, 3.9], [10.5, 19.2, 5]];
const head = () => {
  const box = loft('iron', 'y', [[-0.9, 0, -0.1, 3.7, 3.6, 4], [1.5, 0, 0, 4.1, 4, 4.4], [4.4, 0, 0, 4.5, 4.4, 4.6], [7, 0, -0.1, 4.6, 4.4, 4.6], [9, 0, -0.3, 3.4, 3.4, 3.6], [10, 0, -0.4, 1.4, 1.5, 1.7]]);
  const muzzle = loft('muzzle', 'z', [[1.6, 0, 1.6, 3.4, 2.3, 3], [4.4, 0, 1.4, 3.05, 2, 2.6], [6.8, 0, 0.7, 2.6, 1.7, 2.1], [8.8, 0, 0.1, 2.75, 1.85, 1.9], [10, 0, -0.1, 2, 1.3, 1.3]], { hard: true });
  /** Above zero over the line of his mouth. */
  const lips = (y, z) => y + 0.5 + (z - 4) * 0.14;
  return {
    K: FINE, box: [-14.4, 14.4, -7.6, 20.2, -9, 12.4], blend: 0.7, core: IRON[0], skin: 1.8,
    shapes: [
      less(keeled(box, 0.4, 1.3), { d: (x, y, z) => hypot(x, y + 2.4, z) - 2.8 }),
      less(keeled(muzzle, 0.45, 1.1), pair(ell('hole', [1.25, 0.55, 10.1], [0.72, 0.62, 1.5]))),
      // The brow comes down over his eyes like a bull's; a bar of iron along his nose.
      pair(path('brow', [[0.3, 5, 5], [1.9, 5.9, 5], [3.7, 7, 3.9], [5, 7.6, 1.4]], 0.95, 0.85, { hard: true })),
      path('nasal', [[0, 9.6, 2.4], [0, 6.6, 4.9], [0, 4, 6], [0, 2.2, 9]], 0.95, 0.6, { hard: true }),
      pair(path('band', [[3.2, 7.05, -0.35], [5.4, 7.3, -0.15]], 2.35, 2.15, { hard: true })),
      pair(path('horn', HORNS, 1.95, 0.22, { hard: true, pow: 1.35 })),
      pair(ell('ear', [5.6, 4.4, -1.2], [2.5, 0.95, 1.3], { hard: true, rot: [0, 0, 0.35] })),
      hoop('ring', [0, -1.6, 10.1], 1.75, 0.42, 'z', { hard: true }),
      // What he has for a forelock, and the mane down the back of his neck.
      ...[[-2, 7.2, 4.5], [-0.8, 6.3, 5.4], [0.7, 6.7, 5.3], [1.9, 7.3, 4.6]].map(([x, y, z]) => path('mane', [[x * 0.6, 9.9, 0.4], [x * 0.9, 9.4, 3], [x, y, z]], 1, 0.3, { hard: true })),
      ...[[-2.4, -3, 0.4], [-0.9, -6.4, 0], [0.8, -5, 0.2], [2.3, -3.6, 0.4], [0, -2, 0.8]].map(([x, y, o]) => path('mane', [[x * 0.5, 9.8, -1.2], [x * 0.95, 7.6, -4.7], [x * 1.1, 3, -5.8 + o], [x * 1.25, y, -7 + o]], 1.35, 0.35, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'horn') return horny(q, q.shape.along(x, y, z), 15);
      if (q.tag === 'band') return abs(abs(x) - 5.3) < 0.5 ? blood(q, 0.1) : iron(q, 0.06);
      if (q.tag === 'ear') return z > -0.7 && q.nz > 0.3 ? blood(q, -0.14) : iron(q);
      if (q.tag === 'ring') return steel([0x3a2a12, 0x6b4d1f, 0xa07832, 0xd0a452, 0xf2d58c], q, 0.16);
      if (q.tag === 'mane') return shaggy(q, x * 2.4 + z * 0.8);
      if (q.tag === 'brow') return iron(q, -0.06);
      if (q.tag === 'nasal') return abs(x) < 0.34 ? blood(q, 0.1) : iron(q, 0.06);
      const near = z > 1.2 && q.tag === 'iron' ? slit(x, y) : 9;
      if (near < 1) return d > -0.7 ? 0 : FIRE[near < 0.45 ? 5 : near < 0.75 ? 4 : 3];
      if (near < 1.4) return IRON[0];
      if (q.tag === 'muzzle') {
        if (z > 8.4 && hypot((abs(x) - 1.25) / 0.95, (y - 0.55) / 0.85) < 1) return hypot((abs(x) - 1.25) / 0.72, (y - 0.55) / 0.62) < 1.05 && d < -0.05 ? FIRE[3] : IRON[0];
        const l = lips(y, z);
        // His mouth is a row of iron teeth with the fire behind them.
        if (z > 3.4 && z < 9.2 && abs(l) < 0.42) return floor(z * 1.35) % 2 ? iron(q, 0.3) : d > -0.4 ? 0 : FIRE[2];
        if (z > 3 && abs(abs(l) - 0.75) < 0.33 && z < 9.6) return iron(q, 0.16);
        if (abs(z - 6.1 + y * 0.2) < 0.62 && l > 0) return blood(q, 0.02);
        return iron(q, l < 0 ? -0.08 : 0.02);
      }
      return d < -0.9 ? IRON[0] : iron(q);
    },
  };
};

/* ------------------------------------------------------------ his cape ------------------------------------------------------------ */

export const CAPE_AT = [0, 12.9, -6.8];
const cape = () => {
  const LOW = -34;
  const half = (y) => 7.8 + 4.8 * ramp01(2, LOW, y);
  // (It hangs smooth where the mark is.)
  const fold = (x, y) => cos(x * 0.98 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -26, y)) * (0.2 + 0.8 * ramp01(8, 12, hypot(x, y + 13)));
  const back = (x, y) => -0.9 - 3 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (5.2 - 1.8 * ramp01(0, LOW, y)) + 0.75 * fold(x, y);
  const hem = (x) => LOW + torn(x, 2, 1.5) + (x / 12) ** 2 * 2;
  return {
    K: 1.9, box: [-13, 13, -34.4, 2.4, -6.2, 6], blend: 0.2, core: CHAR[1],
    shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.56, (abs(x) - half(y) + 0.8 * vnoise(y * 0.7, x > 0 ? 3 : 9, 0, 6)) * 0.8, y - 1.6 + (x / 7) ** 2 * 1.2, (hem(x) - y) * 0.8) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const up = y - hem(x);
      if (z > back(x, y)) return up < 2 ? CHAR[1] : toneAt([0x0c0607, 0x180a0b, 0x271011, 0x371816], lit(q, fold(x, y) * -0.16));
      // The mark was put on with a hot iron: black, and red along its edge yet.
      const b = brand(x * 0.72, (y + 14.4) * 0.72);
      if (b < 0) return b > -0.26 ? FIRE[vnoise(x, y, 0, 14) > 0.5 ? 2 : 1] : CHAR[floor(vnoise(x * 0.8, y * 0.8, 0, 15) * 3)];
      if (b < 0.7) return cloth([0x120405, 0x230607, 0x360a0a], q);
      return bloody(q, -fold(x, y), up);
    },
  };
};

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

const wideAt = (y) => (y > 9.4 ? 9 - (y - 9.4) * 0.3 : y > -3 ? 9 : 9 * max(0, 1 - ((-3 - y) / 13.6) ** 1.9) ** 0.72);
/** How far forward the face of his shield is at (x, y): it is bent round him. */
const bowed = (x, y) => -(x * x) / 32 - (y * y) / 260;
const topAt = (x) => 12.6 - abs(x) * 0.18 - 1.6 * max(0, 1 - abs(x) / 3);
const shield = () => {
  const board = (tag, back, out, inset, hole) => ({ tag, hard: true, d: (x, y, z) => {
    const s = z - bowed(x, y);
    const rim = min(wideAt(y) - abs(x), topAt(x) - y, y + 16.4);
    return max(s - out, back - s, (inset - rim) * 0.8, hole ? (rim - hole) * 0.8 : -9);
  } });
  const on = (x, y, z) => [x, y, z + bowed(x, y)];
  const hollow = pair(ell('hole', on(2.95, 2, 3.4), [1.2, 1.35, 1.9], { rot: [0, 0, 0.3] }));
  const spikes = [[7.4, 3, 0.35], [3, 3.2, 0.12], [-1.6, 3.2, -0.05], [-6, 3, -0.3], [-10, 2.6, -0.6]].map(([y, len, up]) => pair(horn('spike', on(wideAt(y) - 0.4, y, 0), [1, up, 0.1], len, 1, [0, up * 0.5, 0])));
  return {
    K: 2.05, box: [-13.6, 13.6, -19.6, 19.6, -5.4, 6], pivot: [0, 0, -2.2], blend: 0.8, core: IRON[0], skin: 1.6,
    shapes: [
      board('board', -0.5, 0.35, 0.6), board('rim', -0.8, 0.95, 0, 1.3),
      // The skull of a bull, bolted on.
      less(loft('skull', 'y', [[-10.6, 0, 0.2, 1.5, 1.3, 1], [-9.4, 0, 0.3, 2.5, 2, 1], [-6, 0, 0.4, 2, 2.2, 1], [-2.4, 0, 0.5, 2.7, 2.6, 1], [0.8, 0, 0.5, 4, 2.8, 1], [4.2, 0, 0.4, 4.4, 2.8, 1], [6.6, 0, 0.2, 3.7, 2.2, 1], [7.8, 0, 0, 2.2, 1.2, 1]]), hollow, pair(path('hole', [on(0.95, -4.6, 3.4), on(1.05, -8, 3.2)], 0.4, 0.66))),
      pair(path('horn', [on(3.6, 5.5, 1.2), on(7.4, 6, 1.6), on(10.7, 8.2, 2.2), on(11.9, 12.6, 3), on(10.8, 16.8, 4.2)], 1.65, 0.24, { hard: true, pow: 1.3 })),
      pair(path('strap', [on(4.6, 4.3, 0.8), on(8.6, 1.4, 0.5)], 0.7, 0.7, { hard: true })), pair(path('strap', [on(1.9, -5.6, 0.8), on(7.6, -6.6, 0.5)], 0.7, 0.7, { hard: true })),
      ...spikes, horn('spike', on(0, 11, 0), [0, 1, 0], 4.6, 1.3), horn('spike', on(0, -15.4, -0.2), [0, -1, 0], 3.8, 1.2),
      slab('grip', [0, 0, -2.1], [1.1, 0.5, 0.5], 0.3), path('grip', [[-3.2, 0, -0.8], [-1.4, 0, -2.3], [1.4, 0, -2.3], [3.2, 0, -0.8]], 0.4, 0.4, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'spike') return spike(q);
      if (q.tag === 'horn') return horny(q, q.shape.along(x, y, z), 11);
      if (q.tag === 'grip') return hide(HIDE, q);
      if (q.tag === 'strap') return abs(hypot(abs(x) - 8, y - (y > 0 ? 1.9 : -6.5)) - 0) < 0.45 ? IRON[7] : iron(q, 0.12);
      const s = z - bowed(x, y);
      if (q.tag === 'skull') {
        const e = hypot((abs(x) - 2.95) / 1.35, (y - 2) / 1.5);
        if (e < 1 && s > 0) return FIRE[s < 1.7 ? 5 : e < 0.7 ? 4 : 3];
        if (s > 0.8 && y < -4 && y > -8.8 && abs(abs(x) - 1) < 0.6 && q.nz < 0.6) return BONE[0];
        // A crack down the brow of it, and the seam of the nose.
        if (s > 2 && y > 2.4 && abs(x - 0.5 * sin(y * 1.9) - 0.8) < 0.24) return BONE[0];
        return bone(q, y < -8.6 ? -0.1 : 0.03);
      }
      if (q.tag === 'rim') return min(wideAt(y) - abs(x), topAt(x) - y, y + 16.4) < 0.62 ? blood(q, 0.06) : iron(q, abs(((y + (x > 0 ? 0 : 0) + 60) % 3) - 1.5) < 0.42 && s > 0.5 ? 0.34 : 0.05);
      if (s < -0.3) return hide(HIDE, q, floor((x + 40) / 1.9) % 2 ? 0.06 : -0.1);
      // Planks of iron, and the fire in the cracks that run out from under the skull.
      const r = hypot(x, y - 2);
      if (s > 0 && r < 8.4 && abs(sin(atan2(y - 2, x) * 4.5 + vnoise(x * 0.6, y * 0.6, 0, 6) * 2.6)) < 0.13 + 0.14 * clamp01(1 - (r - 4) / 4)) return FIRE[r < 6 ? 3 : r < 7.2 ? 2 : 1];
      return abs(((x + 60.6) % 3) - 1.5) > 1.24 ? IRON[0] : iron(q, 0.02);
    },
  };
};

/** The cleaver, its grip at the origin and its blade up along y, the edge to the front (+z) and the saw behind. */
const cleaver = () => {
  const [Y0, L, TIP] = [3.4, 35, 27.4];
  const edgeAt = (y) => (y < TIP ? 2 + 2.3 * ramp01(Y0, TIP, y) : 4.3 - 2.6 * ((y - TIP) / (L - TIP)) ** 2.4);
  const saw = (y) => (y < Y0 + 2.6 || y > TIP - 1 ? 0 : 1.75 * (((y - Y0) / 3.5) % 1) ** 1.5);
  const backAt = (y) => (y < TIP ? -1.7 - saw(y) : -1.7 + 3.4 * ((y - TIP) / (L - TIP)) ** 0.62);
  const blade = { tag: 'steel', hard: true, d(x, y, z) {
    const [a, b] = [edgeAt(y), backAt(y)];
    const thick = 0.92 - 0.72 * clamp01((z - a + 2.4) / 2.4);
    return max(abs(x) - thick, (z - a) * 0.86, (b - z) * 0.74, Y0 - y, y - L);
  } };
  return {
    K: 2.6, box: [-2.6, 2.6, -7.6, 35.4, -6.6, 6.6], blend: 0.4, core: IRON[0], skin: 0.9,
    shapes: [
      blade, path('grip', [[0, -3.8, 0], [0, 1.8, 0]], 0.76, 0.8, { hard: true }),
      // The guard is a bull's horns; the pommel a ring of iron.
      ...[-1, 1].map((s) => path('horn', [[0, 2.6, 0], [0, 2.5, s * 2.8], [0, 3.6, s * 5], [0, 6, s * 5.8]], 1.15, 0.26, { hard: true })),
      ell('boss', [0, 2.7, 0], [1.5, 1.5, 1.9], { hard: true }), hoop('pommel', [0, -5.4, 0], 1.35, 0.55, 'x', { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'grip') return hide(HIDE, q, floor(y * 1.5 + z * 0.5 + 20) % 2 ? 0.16 : -0.14);
      if (q.tag === 'horn') return horny(q, q.shape.along(x, y, z), 7);
      if (q.tag === 'pommel') return iron(q, 0.2);
      if (q.tag === 'boss') return hypot(y - 2.7, z) < 0.9 ? FIRE[hypot(y - 2.7, z) < 0.5 ? 4 : 2] : blood(q, 0.06);
      const [inE, inB] = [edgeAt(y) - z, z - backAt(y)];
      // The heat of the edge soaks into the iron behind it, less so toward the guard.
      const heat = 1.5 * ramp01(Y0 - 1, Y0 + 9, y) * (0.72 + 0.7 * vnoise(y * 0.55, 2, 0, 8));
      if (y > Y0 + 1 && inE < heat) return FIRE[inE < heat * 0.34 ? 5 : inE < heat * 0.62 ? 4 : inE < heat * 0.86 ? 3 : 1];
      if (inE < heat + 0.5) return IRON[0];
      if (inB < 0.42) return IRON[7];
      if (inB < 0.8) return IRON[6];
      // A groove along the back, and the mark of the smith's hammer.
      if (abs(z + 0.5) < 0.42 && y > Y0 + 1.4 && y < TIP - 1) return abs(x) > 0.7 ? 0 : IRON[1];
      return toneAt(IRON, clamp01(0.4 + (x > 0 ? 0.06 : -0.02) + (vnoise(y * 0.8, z * 0.9, x, 4) - 0.5) * 0.4));
    },
  };
};

export const HELLGUARD_AT = { pauldron: [9.1, 12.2, -0.1], tasset: [4.7, -0.4, 0.5], cape: CAPE_AT };

const D = DEMON_PIECES;
const both = (make) => (side) => () => dyed(make(side));
export const HELLGUARD_PIECES = {
  chest, hips, skirts, head, pauldron, tasset, arm: both(D.arm), fore: lower, hand: both(D.hand), thigh: both(D.thigh), shin: greave, foot: hoof, sword: cleaver, shield, cape,
};

let form = null;
export function hellguardForm() {
  return (form ||= joinKnight(HELLGUARD_PIECES, ['chest', 'hips', 'skirts', 'head', 'sword', 'shield', 'cape']));
}
