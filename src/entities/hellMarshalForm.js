import { DEMON_PIECES, FIRE, fire, HIDE, IRON, iron, MAIL, spike } from './demonKnightForm.js';
import { clamp01, ell, horn, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { blood, bloody, BONE, bone, brand, CHAR, dyed, FINE, flame, HELL_BONES, horny, K, rimmed, torn } from './hellForm.js';
import { foreArm, hide, lit, shin, trunk } from './manForm.js';
import { crackAt, joinKnight, keeled, lapped, mail, plate, solid, steel } from './plateForm.js';

/**
 * Malgrath, the Hell Marshal, carved in pieces over the kit's man: a ram where his Throneguard are bulls (src/entities/hellguardForm.js).
 * He was a man once: under the ram's horns, and a crown of iron with hellfire standing in it, he wears the face he had then, beaten out
 * of pale iron with its beard in curls, and split from the brow to the jaw; and what is left of the man is behind it. A black ram's fleece lies
 * on his shoulders, a demon's skull bites into either of them, its horns sawn off, and his breastplate has split and been stapled together over the fire.
 * He has a waved sword with fire down the middle of it, and Malgrath's Fang, the horn of the last demon that would not
 * kneel, which he wears at his belt and draws with his left hand, its blade down.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt, PI } = Math;

const PALE = [0x131113, 0x2a2728, 0x4b4644, 0x746c65, 0xa1978a, 0xd2c6b0];
const WOOL = [0x0c0808, 0x1a1210, 0x2d211c, 0x46362d, 0x685446, 0x93806b];
const pale = (q, more = 0) => PALE[max(0, min(5, floor(lit(q, more, { base: 0.56, top: 0.3, front: 0.2, fold: 0.5, mottle: 0.12, size: 1.3, seed: 6 }) * 6)))];

/** Where fire shows in a plate: [how wide a crack is there (below 1 inside it), what to paint], or null beyond it. */
const split = (q, k, deep = 0.4) => (k < 1 ? (q.d > -deep ? 0 : fire(k * 0.9)) : k < 1.4 ? (q.d > -0.12 ? 0 : IRON[0]) : k < 2.4 ? iron(q, -0.14) : null);

/** Lumps of wool: how far (x, y, z) is from the middle of the nearest curl, over the size of one. */
const curl = (x, y, z, step) => {
  const [a, b, c] = [x / step, y / step, z / step];
  const [i, j, k] = [floor(a), floor(b), floor(c)];
  let best = 9;
  for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (let w = k - 1; w <= k + 1; w++) {
    const h = (n) => 0.2 + 0.6 * vnoise(u * 7.31 + n, v * 5.17 + n * 2, w * 6.43, 40 + n);
    best = min(best, hypot(a - u - h(1), b - v - h(2), c - w - h(3)));
  }
  return best;
};
const fleecy = (s, step = 2.1, high = 0.9) => ({ ...s, hard: true, d: (x, y, z) => { const d = s.d(x, y, z); return d > high + 0.4 ? d : d - high * max(0, 1 - (curl(x, y, z, step) / 0.72) ** 2); } });
const woolly = (q, step = 2.1) => {
  const k = curl(q.x, q.y, q.z, step);
  return WOOL[max(0, min(5, floor((lit(q, 0, { base: 0.42, top: 0.36, front: 0.1, mottle: 0.05 }) + 0.2 - 0.62 * clamp01(k - 0.15)) * 6)))];
};

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const ROWS = [[1.6, 0, 0, 6, 4.8, 4.5], [5, 0, 0, 7.4, 6.3, 5.1], [8.6, 0, 0, 8.8, 7.4, 5.8], [11.4, 0, -0.1, 8.7, 6.6, 5.8], [13.6, 0, -0.3, 6.6, 4.8, 4.9], [15.2, 0, -0.4, 4.4, 3.4, 3.8]];
const BREAST = loft('iron', 'y', ROWS);
const front = (x, y) => {
  let i = 0;
  while (i < ROWS.length - 2 && y > ROWS[i + 1][0]) i++;
  const [a, b] = [ROWS[i], ROWS[i + 1]];
  const k = clamp01((y - a[0]) / (b[0] - a[0]));
  return (a[4] + (b[4] - a[4]) * k) * sqrt(max(0, 1 - (x / (a[3] + (b[3] - a[3]) * k)) ** 2));
};
/** It has split from his left shoulder to his right hip. */
const RENT = [
  { pts: [[-6.6, 12.4], [-5.2, 10.9], [-4.4, 9.9], [-2.9, 9.5], [-1.7, 7.9], [-0.3, 7.3], [0.7, 5.8], [2.3, 5.2], [3.3, 3.9], [5, 3.2]], w0: 0.72, w1: 0.55 },
  { pts: [[-2.9, 9.5], [-1.7, 7.9], [-0.3, 7.3], [0.7, 5.8]], w0: 0.95, w1: 0.9 },
  { pts: [[-1.7, 7.9], [-3, 6.7], [-4.8, 6.2]], w0: 0.6, w1: 0.2 },
  { pts: [[-0.3, 7.3], [1.4, 8.3], [3, 8.4], [4.6, 9.8]], w0: 0.6, w1: 0.2 },
];
const STAPLES = [[-3.8, 9.7, 1.25], [0.9, 5.5, 1.25]];
/** The fleece about his neck: high behind, and coming together on his breast. */
const MANTLE = (() => {
  const at = (x, z) => atan2(x, z + 0.8);
  return { d: (x, y, z) => {
    const a = abs(at(x, z));
    const back = ramp01(0.5, 2.6, a);
    const r = (1.7 + 1.5 * ramp01(0.12, 0.9, a) + 0.7 * back);
    const R = 1 / hypot(sin(a) / (6.9 - 0.4 * back), cos(a) / (a < PI / 2 ? 6.2 : 5.6));
    const high = 11.2 + 3.1 * ramp01(0.1, 1.2, a) + 1.6 * back;
    return hypot((hypot(x, z + 0.8) - R) / 1.25, y - high) * 1.05 - r;
  } };
})();
const chest = () => ({
  K: 2.15, box: [-11, 11, -3.4, 20.6, -11.4, 11], blend: 1.2, core: IRON[0], skin: 2,
  shapes: [
    ...trunk('mail', 1.08, 1.04),
    lapped(loft('lame', 'y', [[-3, 0, 0, 5.7, 4.1, 3.9], [0, 0, 0, 5.5, 4.3, 3.9], [3, 0, 0, 6.1, 5, 4.4]]), 2, 0.5, { from: -3, dip: 0.3 }),
    solid('iron', keeled(BREAST, 0.7, 2.2), 0.62, (x, y, z) => max((z > 0 ? 1.4 + abs(x) * 0.42 : 3.4 + abs(x) * 0.14) - y, (abs(x) - 8.1) * 0.9, y - 14 + abs(x) * 0.08)),
    { ...fleecy({ tag: 'wool', ...MANTLE }), tag: 'wool' },
    // What holds the fleece: a ring in either end of it, and a bar through them.
    ...[-1, 1].map((s) => ell('boss', [s * 2.5, 11.1, 7.1], [1.35, 1.35, 1.1], { hard: true })),
    path('bar', [[-3.8, 11.1, 7.9], [3.8, 11.1, 7.9]], 0.5, 0.5, { hard: true }),
    // The staples hammered in across the split.
    ...STAPLES.map(([x, y, w]) => { const z = front(x, y) + 0.95; return path('staple', [[x - w * 0.9, y - w * 1.25, z - 0.9], [x - w * 0.72, y - w, z], [x + w * 0.72, y + w, z], [x + w * 0.9, y + w * 1.25, z - 0.9]], 0.42, 0.42, { hard: true }); }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'mail') return d < -0.7 ? IRON[0] : mail(MAIL, q);
    if (q.tag === 'wool') return woolly(q);
    if (q.tag === 'boss') return hypot(abs(x) - 2.5, y - 11.1) < 0.6 ? FIRE[3] : blood(q, 0.08);
    if (q.tag === 'bar') return steel(IRON, q, 0.32);
    if (q.tag === 'staple') return steel(IRON, q, 0.3);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, z);
      return d < -0.9 ? IRON[0] : iron(q, l < 0.2 ? 0.24 : l > 0.8 ? -0.24 : 0);
    }
    if (z > 1) { const c = split(q, crackAt(RENT, x, y)); if (c != null) return c; }
    if (d < -0.8) return IRON[0];
    return rimmed(q, 0.6);
  },
});

const SMALL = 0.86;
/** A shape made smaller, turned `yaw` about the upright and tipped down, and set at `at`; `to` takes a point into its own space. */
const turned = (at, yaw, tip) => {
  const [c, s, ct, st] = [cos(yaw), sin(yaw), cos(tip), sin(tip)];
  const to = (x, y, z) => { const [px, py, pz] = [(x - at[0]) / SMALL, (y - at[1]) / SMALL, (z - at[2]) / SMALL]; const u = px * c - pz * s; const w = px * s + pz * c; return [u, py * ct + w * st, w * ct - py * st]; };
  return { to, set: (o) => ({ ...o, d: (x, y, z) => o.d(...to(x, y, z)) * SMALL, ...(o.along && { along: (x, y, z) => o.along(...to(x, y, z)) }) }) };
};
/** The skull of a demon, its upper jaw sunk into the plate of his shoulder; it looks forward and out. */
const BITE = turned([5.8, 2.5, 1.1], 0.7, 0.24);
const socket = pair(ell('hole', [1.75, 1.1, 4.1], [1.25, 1.05, 1.9], { rot: [0, 0, 0.4] }));
/** A plate with its rim worn bright. */
const worn = (q, w = 0.5) => { const e = q.shape.edge(q.x, q.y, q.z); return q.shape.deep?.(q.x, q.y, q.z) > 0.8 ? iron(q, -0.5) : iron(q, e < w ? 0.26 : e < w + 0.45 ? -0.2 : 0); };
const pauldron = () => {
  const at = (y, r, x, tag = 'iron') => ell(tag, [x, y, 0], r);
  const under = (s, top, low, tag = 'lame') => solid(tag, s, 0.5, (x, y, z) => max(low - y + abs(z) * 0.3 - max(0, x - 3) * 0.16, y - top, (-0.6 - x) * 0.9));
  const teeth = [];
  for (const [x, len, r] of [[0.8, 1.9, 0.5], [2, 3.6, 0.75], [3.1, 2.2, 0.55]]) teeth.push(pair(path('fang', [[x, -2.2, 4.6 - x * 0.35], [x * 1.04, -2.9 - len * 0.5, 5 - x * 0.35], [x * 0.98, -2.6 - len, 4.7 - x * 0.4]], r, 0.16, { hard: true })));
  return {
    K: 2.15, box: [-5.6, 14, -8.6, 10.4, -8, 9.8], blend: 0.5, core: IRON[0], skin: 1.6,
    shapes: [
      solid('iron', at(0, [5.4, 4.6, 5.5], 1.3), 0.6, (x, y, z) => max(-1.2 - y + abs(z) * 0.26 - max(0, x - 3) * 0.2, (-3.2 - x) * 0.9)),
      under(at(-2.2, [5.2, 4.6, 5.3], 1.9), -0.8, -4.8), under(at(-4.8, [4.8, 4.6, 4.9], 2.3), -3.8, -7.9, 'iron'),
      ...[
        less(ell('skull', [0, 1.7, -0.3], [3.9, 3.5, 4.4]), socket),
        less(loft('skull', 'y', [[-3.2, 0, 2.6, 2.4, 2, 2], [-1.6, 0, 2.7, 2.9, 2.3, 2.4], [0.4, 0, 2.2, 3.5, 2.2, 2.6], [2, 0, 1.4, 3.6, 2, 2.6]]), socket, ell('hole', [0, -0.7, 5], [0.62, 0.95, 1.2])),
        pair(path('skull', [[0.2, 1.7, 4.4], [1.7, 2.6, 4.1], [3.6, 3, 2.4], [4.3, 2.4, 0.2]], 0.95, 0.7)),
        pair(path('skull', [[3.4, 0.2, 3], [4.1, -0.2, 1], [3.7, 0.4, -1.2]], 0.7, 0.55)),
        ...teeth,
        // What is left of its horns: sawn through.
        pair(path('stump', [[2.7, 3.4, 0], [4.2, 4.6, -0.6], [5.2, 6, -1.4]], 1.7, 1.4, { hard: true })),
      ].map((s) => BITE.set({ ...s, hard: s.hard || s.tag === 'skull' })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const [u, v, w] = BITE.to(q.x, q.y, q.z);
      if (q.tag === 'stump') {
        const a = hypot(abs(u) - 5.2, w + 1.4) / 1.4;
        if (v > 6) return a < 0.35 ? BONE[1] : floor(a * 5) % 2 ? BONE[3] : BONE[4];
        return v > 7 ? 0 : horny(q, 0.16 + 0.2 * q.shape.along(q.x, q.y, q.z), 14);
      }
      if (q.tag === 'fang') return bone(q, 0.2 * q.shape.along(q.x, q.y, q.z));
      if (q.tag === 'skull') {
        if (socket.d(u, v, w) < 0.35 && w > 1.6) return w < 3.4 ? FIRE[hypot(abs(u) - 1.75, v - 1.1) < 0.7 ? 4 : 2] : BONE[0];
        if (abs(u) < 0.7 && abs(v + 0.7) < 1 && w > 3.6) return CHAR[1];
        if (v < -1.9 && w > 3 && (abs(u) * 1.15) % 1 < 0.24) return BONE[0];
        // It was split with an axe, once.
        if (v > 2 && abs(u - 0.9 - 0.4 * sin(v * 2.1)) < 0.26 && w > -1) return BONE[0];
        return bone(q, -0.06 + 0.04 * v);
      }
      return q.tag === 'lame' ? worn(q) : rimmed(q, 0.6);
    },
  };
};

const FORE_RENT = [{ pts: [[-0.6, -1.2], [0.5, -2.6], [-0.4, -3.9], [0.7, -5.2], [0.1, -7]], w0: 0.62, w1: 0.26 }, { pts: [[0.5, -2.6], [1.9, -3.1]], w0: 0.4, w1: 0.2 }];
const lower = (side) => () => ({
  K, box: [-6.6, 6.6, -9.8, 6.4, -8.6, 5], blend: 0.9, core: IRON[0],
  shapes: [
    ...foreArm('mail', 1.12),
    solid('iron', loft('iron', 'y', [[-8.6, 0, 0, 3.1, 3.2, 3.2], [-7.4, 0, 0, 2.6, 2.7, 2.7], [-5, 0, 0, 3.1, 3.1, 3.2], [-2.2, 0, 0, 3.8, 3.7, 3.9], [0.6, 0, 0, 4.2, 3.9, 4.2]]), 0.42, (x, y, z) => max(-8.4 - y, y + 0.7 - max(0, -z) * 0.4)),
    solid('iron', ell('iron', [0, 0.6, -0.9], [3.7, 3.1, 3.1]), 0.5, (x, y, z) => z - 0.2),
    // A ram's horn at the elbow, curling up and out.
    path('horn', [[0, 0.6, -3], [side * 0.4, 0.4, -5.6], [side * 1.4, 2, -7.2], [side * 2.7, 4, -6.6], [side * 3.6, 5, -4.9]], 1.35, 0.24, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'horn') return horny(q, q.shape.along(q.x, q.y, q.z), 9);
    if (q.tag === 'mail') return mail(MAIL, q);
    // (Seen from outside and before him.)
    if (q.x * side > 0.8 && q.y < -1) { const c = split(q, crackAt(FORE_RENT, q.z - 0.4, q.y), 0.3); if (c != null) return c; }
    return rimmed(q, 0.5);
  },
});

const hips = () => ({
  K, box: [-9.4, 9.4, -6.4, 3.8, -6.6, 8.6], blend: 1.1, core: IRON[0], skin: 1.2,
  shapes: [
    loft('mail', 'y', [[-5.4, 0, 0, 5.6, 3.4, 3.8], [-2, 0, 0, 6.1, 3.9, 4.1], [1, 0, 0, 5.7, 3.9, 3.8], [3.6, 0, 0, 5.3, 3.8, 3.5]]),
    lapped(loft('lame', 'y', [[-3.8, 0, 0, 7.5, 5.1, 5.3], [-1, 0, 0, 6.8, 4.7, 4.7], [1.2, 0, 0, 6.2, 4.5, 4.3]], { hard: true }), 1.8, 0.5, { from: -3.8, dip: 0.12 }),
    loft('belt', 'y', [[0.1, 0, 0, 6.7, 5, 4.7], [2.7, 0, 0, 6.6, 4.9, 4.6]], { hard: true }),
    // A ram's head for a buckle.
    ...[loft('ram', 'y', [[-2.6, 0, 6.2, 0.9, 0.9, 1.4], [-1, 0, 6, 1.1, 1.2, 1.6], [1, 0, 5.4, 1.8, 1.6, 1.4], [2.6, 0, 5.2, 1.5, 1, 1.2]]),
      pair(path('curl', [[0.9, 2.3, 5.5], [2.5, 3.1, 5.3], [3.9, 2, 5.4], [3.9, 0.2, 5.7], [2.5, -0.5, 6.2], [1.9, 0.6, 6.6]], 0.85, 0.24))].map((s) => ({ ...s, hard: true })),
    // The ring at his right hip that the horns hang from.
    ell('ring', [7.2, 0.4, 2], [0.8, 1.2, 1.2], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'ram') return z > 5.4 && hypot((abs(x) - 1.05) / 0.5, (y - 0.7 + (abs(x) - 1) * 0.4) / 0.4) < 1 ? FIRE[4] : y < -1.6 && abs(x) > 0.3 && abs(x) < 0.7 && z > 6.6 ? IRON[0] : bone(q, 0.02);
    if (q.tag === 'curl') return iron(q, 0.34 - ((q.shape.along(x, y, z) * 9) % 1 < 0.3 ? 0.24 : 0));
    if (q.tag === 'ring') return iron(q, 0.28);
    if (q.tag === 'belt') return y > 2.2 || y < 0.6 ? blood(q, -0.04) : hide(HIDE, q, (abs(x) * 1.1 + 0.2) % 2 < 0.5 ? 0.4 : 0);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, z);
      return y < -3.7 ? 0 : iron(q, l < 0.22 ? 0.24 : l > 0.8 ? -0.2 : 0);
    }
    return mail(MAIL, q);
  },
});

/** The horns of those who knelt, on a chain at his right hip. */
export const TROPHIES_AT = [7.9, 0.2, 2.2];
const trophies = () => ({
  K, box: [-3.4, 4.2, -14, 1.2, -4.2, 4.6], blend: 0.2, core: IRON[0],
  shapes: [
    ...[0, 1, 2, 3, 4].map((i) => ell('chain', [0.2 * sin(i * 2), -0.4 - i * 1.15, 0.1], i % 2 ? [0.42, 0.85, 0.7] : [0.7, 0.85, 0.42], { hard: true })),
    path('horn', [[0.1, -2, 0.7], [0.9, -4.4, 1.7], [1.3, -7.2, 1.5], [1, -9.4, 0.1]], 1.15, 0.2, { hard: true }),
    path('horn', [[0, -3.6, -0.7], [0.7, -6.2, -2], [0.9, -9.4, -2.1], [0.4, -12.2, -0.7]], 1.25, 0.2, { hard: true }),
    path('horn', [[0, -5.4, 0.4], [0.5, -7.8, 1.4], [0.5, -10.6, 2.2], [0.2, -13.2, 1.9]], 1.05, 0.18, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'chain') return iron(q, 0.24);
    const t = q.shape.along(q.x, q.y, q.z);
    return t < 0.09 ? blood(q, 0.06) : bone(q, -0.3 + 0.4 * t - ((t * 10) % 1 < 0.28 ? 0.14 : 0));
  },
});

/** Where the Fang hangs on his left hip, and how it is turned there: its hilt forward. */
export const SHEATH = { at: [-8.4, 2, 2.6], turn: [0.62, 0, -0.1] };
const sheath = () => {
  const on = loft('hide', 'y', [[-16, 0, -0.4, 0.8, 0.9, 1.2], [-12, 0, 0, 1.7, 1.7, 1.9], [-7, 0, 0, 2.1, 2.3, 2.3], [-3, 0, 0, 2.3, 2.7, 2.6]]);
  return {
    K, box: [-3, 3, -17, -2, -4, 4], blend: 0.2, core: HIDE[0],
    shapes: [solid('hide', on, 0.2, (x, y) => y + 3.2), plate('iron', on, 0.3, 0.42, (x, y) => max(abs(y + 4) - 0.9)), solid('iron', on, 0.5, (x, y) => y + 12.6)],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'iron' ? iron(q, 0.16) : hide(HIDE, q, abs(((q.y + 40) % 2.2) - 1.1) > 0.85 ? -0.3 : 0.04)),
  };
};

/** The plates over his left thigh: two, long, the lower one split. */
const TAS_RENT = [{ pts: [[-0.6, -5.6], [0.7, -7], [-0.2, -8.4], [0.9, -9.6], [0.5, -11.4]], w0: 0.42, w1: 0.2 }, { pts: [[0.7, -7], [2.2, -7.6]], w0: 0.3, w1: 0.18 }];
const tasset = () => {
  const on = keeled(loft('iron', 'y', [[-13, 0.9, -0.4, 4.1, 4.9, 4.8], [-5, 0.4, -0.3, 4.1, 4.7, 4.6], [0, 0, 0, 4, 4.3, 4.5], [1.6, 0, 0, 3.8, 4, 4.2]]), 0.45, 1.5);
  const row = (top, low, out) => plate('iron', on, out, 0.46, (x, y, z) => max((low + hypot(x - 1.4, z - 1.6) * 0.6 - y) * 0.86, y - top, (-2.2 - x) * 0.9, -3.4 - z));
  return {
    K, box: [-5, 7.8, -14.2, 2, -5.6, 7.2], blend: 0.3, core: IRON[0], skin: 1.2,
    shapes: [row(-3.6, -13.6, 0), row(1.4, -6.2, 0.9), ell('stud', [2.4, -1.4, 5.2], [0.95, 0.95, 0.8], { hard: true })],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'stud') return blood(q, 0.16);
      if (q.z > 1.5 && q.y < -5) { const c = split(q, crackAt(TAS_RENT, q.x - 0.8, q.y), 0.24); if (c != null) return c; }
      return rimmed(q, 0.6);
    },
  };
};

/** Red before him, in two tails, and a broad one behind. */
const skirts = () => {
  const low = (x) => -17.2 + torn(x, 2, 0.9) + 5.6 * max(0, 1 - abs(x) / 0.9);
  const fore = { tag: 'front', hard: true, d: (x, y, z) => max(abs(z - 5.1 + y * 0.06 - 0.32 * cos(abs(x) * 1.7 - 1)) - 0.38, abs(x) - 3.2 + y * 0.055, y - 1, (low(x) - y) * 0.7, y < -9 ? 0.3 - abs(x) : -9) };
  const back = { tag: 'back', hard: true, d: (x, y, z) => max(abs(z + 4.8 - y * 0.07 - 0.35 * cos(x * 1.25)) - 0.38, abs(x) - 4.8 + y * 0.03, y - 1, -16 + torn(x, 5) - y) };
  return {
    K, box: [-6.4, 6.4, -20, 1, -7.6, 7.8], blend: 0.2, core: CHAR[1], shapes: [fore, back],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const f = q.tag === 'front';
      const up = f ? y - low(x) : y + 16 - torn(x, 5);
      const wide = f ? 3.2 - y * 0.055 : 4.8 - y * 0.03;
      if (wide - abs(x) < 0.55 && up > 0.5) return iron(q, 0.18);
      return bloody(q, cos(f ? abs(x) * 1.7 - 1 : x * 1.25) * (f ? 1 : -1), up);
    },
  };
};

const greave = (side) => () => ({
  K, box: [-7.4, 7.4, -11.4, 5.8, -5.6, 8.4], blend: 0.8, core: IRON[0],
  shapes: [
    ...shin('mail', 1.14),
    solid('iron', keeled(loft('iron', 'y', [[-10.6, 0, 0, 2.8, 3, 2.8], [-9, 0, 0, 2.4, 2.6, 2.5], [-6.6, 0, 0, 2.7, 2.7, 3.1], [-3.6, 0, -0.1, 3.4, 3.4, 3.9], [-1, 0, 0, 3.6, 3.7, 3.4], [1, 0, 0, 3.6, 3.9, 3.2]]), 0.9, 1.5), 0.45, (x, y, z) => max(-10.4 - y + abs(x) * 0.2, y - (z > 0 ? 0.3 - abs(x) * 0.7 : -1.6))),
    // The cap of his knee is a ram's brow, with a horn curled to either side of it.
    solid('iron', keeled(ell('iron', [0, 0.7, 1], [3.3, 3.2, 3.3]), 0.5, 1.4), 0.5, (x, y, z) => -0.2 - z),
    pair(path('horn', [[1.6, 2.6, 3.4], [3.6, 3.6, 2.9], [5.2, 2.6, 2.7], [5.4, 0.6, 3.2], [4.4, -0.6, 4], [3.4, 0.2, 4.6]], 1.05, 0.26, { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'horn' ? horny(q, q.shape.along(q.x, q.y, q.z), 11) : q.tag === 'mail' ? mail(MAIL, q) : rimmed(q, 0.5)),
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** A ram's horn: out of the temple, back, down and round, and past the cheek again. */
const HORN = [[3.2, 5, 0], [5.3, 7.4, -0.2], [6.7, 9.6, -0.6], ...Array.from({ length: 16 }, (_, i) => {
  const t = i / 15;
  const a = 0.3 + t * 5.7;
  const r = 4.7 - 1.5 * t;
  return [7.3 + 4.9 * t ** 1.1, 6.6 + r * cos(a), 0.6 - r * 1.1 * sin(a)];
})];
const ramHorn = (() => { const s = path('horn', HORN, 2.15, 0.3, { hard: true, pow: 1.4 }); return pair({ ...s, d: (x, y, z) => { const d = s.d(x, y, z); return d > 1 ? d : d + 0.3 * abs(sin(s.along(x, y, z) * PI * 24)); } }); })();
/** Ridge on ridge of it, brown at the root and worn pale by the tip. */
const RAM = [0x15100d, 0x2b211a, 0x47382b, 0x6b5841, 0x937d5c, 0xbfab82, 0xe9dcb6];
const ridged = (q, t) => RAM[max(0, min(6, floor((lit(q, 0, { base: 0.3, top: 0.22, front: 0.14, fold: 0.1, mottle: 0.06 }) + 0.36 * t ** 1.2 - ((t * 24) % 1 < 0.34 ? 0.16 : 0)) * 7)))];
export const CROWN_AT = [0, 8.6, -0.3];
const SPIRES = [[0, 7.6, 1.25], [0.6, 4.4, 0.95], [1.12, 6.2, 1.05], [2.5, 5.6, 1]];
const head = () => {
  const helm = loft('iron', 'y', [[-1.6, 0, -0.6, 3.9, 3.4, 4], [1.5, 0, -0.2, 4.3, 4.1, 4.5], [4.4, 0, 0, 4.5, 4.3, 4.6], [7, 0, -0.1, 4.6, 4.3, 4.6], [8.6, 0, -0.2, 4.4, 4.2, 4.5]]);
  const open = { d: (x, y, z) => max(abs(x) - 3.1 + 0.05 * (y - 4) ** 2 * 0.4, y - 6.4, 0.6 - z) };
  const eyes = pair(ell('hole', [1.3, 4, 4.2], [0.95, 0.85, 1.6]));
  return {
    K: FINE, box: [-13.4, 13.4, -4, 17.4, -9.6, 8.4], blend: 0.7, core: IRON[0], skin: 1.8,
    shapes: [
      less(helm, open, { d: (x, y, z) => hypot(x, y + 2.8, z) - 2.6 }, { d: (x, y, z) => max(hypot(x, z + 0.2) - 3.2, 7.4 - y) }),
      // The coals in the bowl of the crown.
      { tag: 'coals', hard: true, d: (x, y, z) => max(hypot(x, z + 0.2) - 3.5, y - 8 - 0.5 * vnoise(x * 1.4, z * 1.4, 0, 33), 6.8 - y) },
      // What is left of the man.
      ...[less(ell('skull', [0, 4.6, 0], [2.9, 3.1, 3.3]), eyes), less(loft('skull', 'y', [[-0.6, 0, 1.2, 1.3, 1.6, 1.2], [0.8, 0, 1.2, 1.9, 1.9, 1.6], [2.4, 0, 1, 2.5, 2, 1.8], [3.6, 0, 0.8, 2.6, 2, 1.8]]), eyes, ell('hole', [0, 2.6, 3.4], [0.42, 0.65, 0.9]))].map((s) => ({ ...s, hard: true })),
      loft('band', 'y', [[6.7, 0, -0.1, 5, 4.9, 5], [8.7, 0, -0.2, 4.9, 4.7, 4.9]], { hard: true }),
      ...SPIRES.flatMap(([a, len, r]) => (a ? [a, -a] : [a]).map((t) => path('spire', [[sin(t) * 4.5, 7.6, cos(t) * 4.5 - 0.1], [sin(t) * 5.2, 7.6 + len * 0.55, cos(t) * 5.1 - 0.1], [sin(t) * 4.9, 8.2 + len, cos(t) * 4.8 - 0.1]], r, 0.22, { hard: true }))),
      path('spire', [[0, 7.6, -4.6], [0, 11, -5.2], [0, 14.4, -4.9]], 1.15, 0.22, { hard: true }),
      ramHorn, pair(path('cuff', [[5.2, 7.2, -0.2], [5.5, 7.7, -0.3]], 2.4, 2.4, { hard: true })),
      // Mail hung round the back of his neck.
      plate('mail', loft('mail', 'y', [[-3.6, 0, -0.6, 5.2, 4.4, 5.4], [1.4, 0, -0.2, 4.3, 4.1, 4.5]]), 0.1, 0.4, (x, y, z) => max(-3.4 - y + 0.5 * abs(((x + 40) % 1.6) - 0.8), y - 1, z - 2.4)),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'horn') return ridged(q, q.shape.along(x, y, z));
      if (q.tag === 'cuff') return iron(q, 0.24);
      if (q.tag === 'spire') return steel(IRON, q, -0.04 + 0.4 * q.shape.along(x, y, z) ** 1.5);
      if (q.tag === 'coals') return FIRE[max(0, min(5, floor(1 + 4.4 * vnoise(x * 1.5, z * 1.5, 0, 34))))];
      if (q.tag === 'band') return y > 8 || y < 7.3 ? blood(q, 0.02) : abs(((atan2(x, z) * 5 + 40) % 2) - 1) < 0.42 ? FIRE[3] : iron(q, 0.04);
      if (q.tag === 'mail') return mail(MAIL, q);
      if (q.tag === 'skull') {
        const e = hypot((abs(x) - 1.3) / 0.95, (y - 4) / 0.85);
        if (z > 1.4 && e < 1.05) return z < 2.7 ? FIRE[e < 0.6 ? 4 : 3] : BONE[0];
        if (abs(x) < 0.45 && abs(y - 2.6) < 0.7 && z > 2) return BONE[0];
        if (y < 1.5 && z > 1.6) return abs(y - 0.7) < 0.2 || (abs(x) * 1.5) % 1 < 0.24 ? BONE[0] : bone(q, 0.05);
        return bone(q, -0.1);
      }
      if (open.d(x, y, z) < 0.3 || d < -0.9) return IRON[0];
      return iron(q);
    },
  };
};

/** The face he had. How far (x, y) is inside the hole of either eye (below zero); and the split down it. */
const lid = (x, y) => { const u = (abs(x) - 1.7) / 1.3; return max(abs(y - 3.9 - u * 0.24) - 0.6 * sqrt(max(0, 1 - u * u)), abs(u) - 1); };
const SCAR = [{ pts: [[3.1, 6.8], [2.4, 5.9], [2.7, 5]], w0: 0.24, w1: 0.24 }, { pts: [[2.6, 3.3], [2.1, 2.4], [2.9, 1.3], [2.3, 0.3], [2.8, -0.8]], w0: 0.3, w1: 0.3 }, { pts: [[2.1, 2.4], [1.2, 1.9]], w0: 0.24, w1: 0.2 }];
const face = () => {
  const skin = loft('face', 'y', [[-1.4, 0, 0, 2.9, 4.7, 1], [0.6, 0, 0, 3.7, 5, 1], [2.6, 0, 0, 4.2, 4.9, 1], [4.6, 0, 0, 4.2, 4.9, 1], [7, 0, 0, 4.3, 4.9, 1]]);
  // His beard is in ringlets, the middle ones the longest, each with its end curled up; and two bands are about it.
  const locks = [[-3.1, 3.6, 3], [-1.6, 5, 5.6], [0, 5.3, 7.2], [1.6, 5, 5.6], [3.1, 3.6, 3]].map(([x, z, len], i) => {
    const s = path('beard', [[x, 0.6, z - 0.5], [x * 0.98, -0.8, z + 0.5], [x * 0.86, -0.8 - len * 0.55, z + 1.1], [x * 0.74, -0.8 - len, z + 0.8]], 1.12, 0.78, { hard: true });
    return { ...s, d: (u, y, w) => { const d = s.d(u, y, w); return d > 0.8 ? d : d + 0.2 * sin(y * 3 + (u - x * 0.86) * 2.2 + i); } };
  });
  return {
    K: FINE, box: [-5, 5, -9.2, 7.4, 0, 8.6], blend: 0.4, core: PALE[0], skin: 1.4,
    shapes: [
      plate('face', skin, 0, 0.5, (x, y, z) => max(-1 - y, y - 6.9, 1.6 - z, abs(x) - 4.1)),
      // A heavy brow, a long nose, cheekbones; and what he had on his lip.
      ...[pair(path('brow', [[0.35, 4.7, 5.5], [1.7, 5.35, 5.3], [3.3, 5.35, 4]], 0.72, 0.5)), path('nose', [[0, 5.3, 5.1], [0, 3.6, 5.9], [0, 2.1, 6.6]], 0.55, 0.92), pair(ell('face', [2.9, 2.5, 3.8], [1.1, 0.75, 1.1])),
        pair(path('lash', [[0.2, 1.2, 6.1], [1.6, 0.8, 5.6], [3.1, -0.5, 4.5]], 0.72, 0.4))].map((s) => ({ ...s, hard: true })),
      ...locks, ...[[-1, 3.6, 0.5], [-4.3, 2.3, 1.1]].map(([y, w, z]) => loft('tie', 'y', [[y - 0.5, 0, 0, w, 6.1 + z, 1], [y + 0.5, 0, 0, w, 6.1 + z, 1]], { hard: true })).map((s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), 2.6 - z) })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'beard') return iron(q, 0.14 + 0.14 * sin(y * 3 + x * 2.2 + 1.2) - 0.12 * clamp01(-y / 9));
      if (q.tag === 'tie') return blood(q, 0.06);
      if (q.tag === 'lash') return iron(q, 0.2);
      if (z < 2.2) return PALE[1];
      const k = crackAt(SCAR, x, y);
      if (k < 1) return FIRE[2];
      if (q.tag === 'brow') return pale(q, 0.14);
      if (q.tag === 'nose') return abs(x) > 0.5 && y < 2.2 && q.ny < -0.2 ? PALE[0] : pale(q, abs(x) < 0.5 ? 0.16 : -0.1);
      const e = lid(x, y);
      if (e < 0) return d > -0.4 ? 0 : FIRE[4];
      // Round his eyes, and where it ran down out of them, it is black.
      if (e < 0.55) return PALE[0];
      return pale(q, (abs(abs(x) - 1.7) < 0.42 && y < 3.2 && y > 1 ? -0.4 : 0) + (k < 1.9 ? -0.24 : 0) - 0.2 * ramp01(3.2, 4.2, abs(x)));
    },
  };
};

/* ------------------------------------------------------------ his cape ------------------------------------------------------------ */

export const CAPE_AT = [0, 13.4, -7.4];
const cape = () => {
  const LOW = -35;
  const half = (y) => 8 + 5 * ramp01(2, LOW, y);
  const fold = (x, y) => cos(x * 0.94 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -26, y)) * (0.2 + 0.8 * ramp01(8, 12, hypot(x, y + 14)));
  const back = (x, y) => -0.9 - 3 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (5.2 - 1.8 * ramp01(0, LOW, y)) + 0.75 * fold(x, y);
  const hem = (x) => LOW + torn(x, 6, 1.7) + (x / 12) ** 2 * 2;
  return {
    K: 1.9, box: [-13.4, 13.4, -35.4, 2.4, -6.2, 6], blend: 0.2, core: CHAR[1],
    shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.56, (abs(x) - half(y) + 0.8 * vnoise(y * 0.7, x > 0 ? 3 : 9, 0, 6)) * 0.8, y - 1.6 + (x / 7) ** 2 * 1.2, (hem(x) - y) * 0.8) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const up = y - hem(x);
      if (z > back(x, y)) return up < 2 ? CHAR[1] : toneAt([0x1c0305, 0x33070a, 0x500a0d, 0x6c0f10], lit(q, fold(x, y) * -0.16));
      // Black, with the mark on it still alight.
      const b = brand(x * 0.66, (y + 14.6) * 0.66);
      if (b < 0) return b > -0.3 && vnoise(x * 0.8, y * 0.8, 0, 14) > 0.4 ? FIRE[1] : toneAt([0x3a0508, 0x5c0a0c, 0x851210, 0xa81d14], lit(q, 0.1));
      if (b < 0.5) return CHAR[0];
      if (up < 0.6) return FIRE[vnoise(x * 1.3, y * 1.3, 0, 9) > 0.5 ? 2 : 1];
      if (half(y) - abs(x) < 1.1) return blood(q, -0.1);
      return toneAt([0x0c0809, 0x171012, 0x241a1c, 0x34282a, 0x48393a], lit(q, -fold(x, y) * 0.18 - 0.24 * (1 - clamp01((up - 1) / 4)), { base: 0.42, top: 0.2, mottle: 0.14, size: 1.6, seed: 5 }));
    },
  };
};

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

/** The Kneeler: its grip at the origin and its waved blade up along y, an edge before (+z) and behind. */
const sword = () => {
  const [Y0, L] = [5, 45];
  const way = (y) => 0.85 * sin((y - Y0) * 0.6) * ramp01(Y0 + 2, Y0 + 9, y) * (1 - 0.55 * ramp01(34, L, y));
  const half = (y) => (3.1 - 0.9 * ramp01(Y0, 38, y)) * (y > 38 ? sqrt(max(0, 1 - ((y - 38) / (L - 38)) ** 1.6)) : 1) + 0.3 * sin((y - Y0) * 0.6 + PI / 2) * ramp01(Y0 + 2, Y0 + 9, y);
  return {
    K, box: [-2.6, 2.6, -8, 46, -8.4, 8.4], blend: 0.3, core: IRON[0], skin: 1.4,
    shapes: [
      { tag: 'blade', hard: true, d: (x, y, z) => { const w = half(y); const u = abs(z - way(y)); return max((u - w) * 0.8, abs(x) - 1 * clamp01((w - u) / 1.5) ** 0.6 - 0.12, Y0 - 1.2 - y, y - L); } },
      path('grip', [[0, -5.4, 0], [0, 3, 0]], 0.95, 0.95, { hard: true }),
      ...[-0.4, -5].map((y) => ell('ring', [0, y, 0], [1.25, 0.5, 1.25], { hard: true })),
      ell('skull', [0, -6.6, 0.1], [1.35, 1.35, 1.5], { hard: true }), slab('skull', [0, -7.6, 0.9], [0.8, 0.4, 0.6], 0.2, { hard: true }),
      // The guard: two horns curled up round the root of the blade.
      ell('boss', [0, 3.7, 0], [1.7, 1.5, 2.3], { hard: true }),
      ...[-1, 1].map((s) => path('horn', [[0, 3.5, s * 1.4], [0, 3, s * 4.4], [0, 4.5, s * 6.8], [0, 7.1, s * 6.9], [0, 8.2, s * 5.2]], 1.2, 0.24, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'horn') return horny(q, q.shape.along(x, y, z), 10);
      if (q.tag === 'grip') return hide(HIDE, q, abs(((y + z * 0.4 + 40) % 1.5) - 0.75) > 0.5 ? -0.26 : 0.08);
      if (q.tag === 'ring') return iron(q, 0.24);
      if (q.tag === 'skull') return z > 0.7 && hypot((abs(x) - 0.62) / 0.42, (y + 6.5) / 0.42) < 1 ? FIRE[4] : bone(q);
      if (q.tag === 'boss') return hypot(y - 3.7, z) < 0.85 ? FIRE[hypot(y - 3.7, z) < 0.5 ? 4 : 2] : blood(q, 0.06);
      const [u, w] = [z - way(y), half(y)];
      const inE = w - abs(u);
      // Fire runs up the middle of it, broad at the root and fine toward the point.
      const run = (0.8 - 0.36 * ramp01(Y0, L - 5, y)) * (0.75 + 0.5 * vnoise(y * 0.5, 3, 0, 8));
      const off = abs(u - 0.3 * sin(y * 1.5));
      if (y < L - 4 && off < run) return abs(x) > 0.62 ? 0 : FIRE[off < run * 0.34 ? 4 : off < run * 0.7 ? 3 : 2];
      if (y < L - 4 && off < run + 0.42) return IRON[0];
      if (inE < 0.5) return IRON[7];
      if (inE < 0.95) return IRON[5];
      return toneAt(IRON, clamp01(0.42 + (x > 0 ? 0.06 : -0.02) + (vnoise(y * 0.8, z * 0.9, x, 4) - 0.5) * 0.36));
    },
  };
};

/** Malgrath's Fang: its grip at the origin and its blade down, a demon's horn ground to an edge along the inside of its curve. */
const fang = () => {
  const on = path('horn', [[0, -2.4, 0], [0, -6, 0.1], [0, -9.6, 0.8], [0, -13, 2.3], [0, -16, 4.6], [0, -18.2, 7.4]], 2.1, 0.2, { hard: true, flat: 0.62, pow: 1.5 });
  return {
    K: 2.3, box: [-2.6, 2.6, -19.4, 6.4, -5, 8.6], blend: 0.3, core: IRON[0], skin: 1.4,
    shapes: [
      on, path('grip', [[0, 2.6, 0], [0, -2, 0]], 0.95, 0.95, { hard: true }), ell('ring', [0, 1.9, 0], [1.3, 0.5, 1.3], { hard: true }), ell('ring', [0, -2.2, 0], [1.6, 0.7, 2.2], { hard: true }),
      ell('skull', [0, 3.9, 0.1], [1.35, 1.45, 1.55], { hard: true }),
      ...[-1, 1].map((s) => path('guard', [[0, -2.2, s * 1.2], [0, -2.4, s * 3], [0, -4.2, s * 4.2]], 0.8, 0.2, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'grip') return hide(HIDE, q, abs(((y + 40) % 1.4) - 0.7) > 0.46 ? -0.26 : 0.08);
      if (q.tag === 'ring') return iron(q, 0.2);
      if (q.tag === 'guard') return spike(q);
      if (q.tag === 'skull') return z > 0.5 && hypot(abs(x) - 0.62, y - 4.1) < 0.46 ? FIRE[3] : bone(q, -0.16);
      const t = on.along(x, y, z);
      // The edge is on the inside of the curve, pale as bone; the back of it is black and ringed, and cracked.
      const inside = q.nz * 0.7 + q.ny * 0.6;
      if (t > 0.12 && inside > 0.52) return BONE[t > 0.75 ? 5 : 4];
      if (t < 0.84 && abs(vnoise(y * 0.42, z * 0.42, 0, 35) - 0.5) < 0.055) return FIRE[3];
      return horny(q, 0.1 + 0.62 * t, 12);
    },
  };
};

export const MARSHAL_AT = { pauldron: [9.1, 12.2, -0.1], tasset: [4.7, -0.4, 0.5], cape: CAPE_AT };
export { HELL_BONES as MARSHAL_BONES };

const D = DEMON_PIECES;
const own = (make) => (side) => () => dyed(make(side));
export const MARSHAL_PIECES = {
  chest, hips, skirts, head, face, pauldron, tasset, arm: own(D.arm), fore: lower, hand: own(D.hand), thigh: own(D.thigh), shin: greave, foot: own(D.foot), sword, fang, sheath, trophies, cape,
  ...Object.fromEntries([0, 1, 2].map((i) => [`fire${i}`, flame(11.5, 3.1, i * 1.7 + 0.6)])),
};

let form = null;
export function hellMarshalForm() {
  return (form ||= joinKnight(MARSHAL_PIECES, ['chest', 'hips', 'skirts', 'head', 'face', 'sword', 'fang', 'sheath', 'trophies', 'cape', 'fire0', 'fire1', 'fire2']));
}
