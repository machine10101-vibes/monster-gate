import { carveForm, clamp01, ell, hoop, horn, joinForms, lathe, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, fist, foreArm, lit, shin, skull, thigh, trunk, upperArm, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';
import { keeled, lapped, mail, plate, solid, steel } from './plateForm.js';

/**
 * A Court Thrall of Castle Hollowmere, carved in pieces over the kit's man. The Duke sold the morning, so his guard are what lights his
 * halls: a tallow candle stands on the crown of each one's helm and has run down over it for as long as they have stood there. Under it
 * he is a man-at-arms in fluted black plate, the brass of its edges and the rings at every joint gone green, the Duke's red sash across it
 * without a crease out of place, and behind the bars of his visor a face that is more candle than man. He carries a halberd with the
 * Duke's black sun cut through its blade. One unit is THRALL_U metres; +z is the way he faces, the halberd is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const THRALL_U = 0.0325;
export const THRALL_BONES = { hip: 25, waist: 1.5, neck: [0, 15.2, 0.3], shoulder: [8.7, 12.2, -0.1], arm: 8.8, grip: 9.8, wrist: 8.2, leg: [3.9, 0, 0], thigh: 11.6, shin: 10.6, sole: 2.8 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const BLACK = [0x0c0b11, 0x18171f, 0x272630, 0x3a3947, 0x555465, 0x7a798c, 0xa9a8b8];
const RUST = [0x26110b, 0x43200f, 0x673318, 0x8c4c25, 0xb0703c];
const BRASS = [0x3a240c, 0x62401a, 0x8e6428, 0xbc8c3c, 0xe4bc68];
const GREEN = [0x12302a, 0x20503f, 0x36785e, 0x5aa484, 0x92ccae];
const RINGS = [0x0d1513, 0x1a2a26, 0x2b453d, 0x416858, 0x64937c];
const RED = [0x2e0610, 0x520a1a, 0x820f26, 0xb41c34, 0xda3a4a, 0xf2787a];
const WAX = [0x7c6844, 0xa89162, 0xd0ba88, 0xeedcb0, 0xfff4d6];
const EDGE = [0x4c4a56, 0x78768a, 0xa8a6b8, 0xd6d4e0, 0xf6f4fa];
const HAFT = [0x120c0b, 0x22171a, 0x35252a, 0x4c383c, 0x685054];
/** The flame, from its heart out; and what looks out between the bars. */
const FLAME = [0xffffff, 0xfff3b0, 0xffc850, 0xff8a1e].map((c) => c | GLOW);
const EYE = [0xffc0a0, 0xff3420, 0xc01016].map((c) => c | GLOW);
const flame = (k) => FLAME[max(0, min(3, floor(k * 4)))];

/** Black plate, and rust where the wet has got under it: it runs down. */
const iron = (q, more = 0) => {
  const r = vnoise(q.x * 0.62, q.y * 0.2, q.z * 0.62, 811) + q.crease * 0.14 - max(0, q.ny) * 0.06;
  return r > 0.7 ? steel(RUST, q, more + (r > 0.76 ? 0.1 : -0.08)) : steel(BLACK, q, more);
};
/** Brass, green wherever a cloth would not have reached it. */
const brass = (q, more = 0) => {
  const g = vnoise(q.x * 0.9, q.y * 0.6, q.z * 0.9, 823) + q.crease * 0.3 - q.ny * 0.1;
  return g > 0.52 ? toneAt(GREEN, lit(q, more, { base: 0.5, top: 0.26, fold: 0.3, mottle: 0.2, size: 1.2 })) : steel(BRASS, q, more);
};
/** Rings, a row over the gaps of the last; black once, and green now wherever he has stood in the wet. */
const rings = (q) => {
  const row = floor(q.y * 0.92 + 60);
  const f = ((atan2(q.x, q.z) * 6.6 + (row % 2) * 0.5 + 60) % 1);
  const v = (q.y * 0.92 + 60) % 1;
  const old = vnoise(q.x * 0.34, q.y * 0.3, q.z * 0.34, 853) + clamp01(-(q.y + 7) / 6) * 0.3;
  return toneAt(old > 0.56 ? RINGS : BLACK, f < 0.34 ? 0.08 : lit(q, v > 0.5 ? 0.16 : -0.04, { base: 0.4, top: 0.24, mottle: 0.06 }));
};
const waxC = (q, more = 0) => toneAt(WAX, lit(q, more, { base: 0.6, top: 0.2, front: 0.08, fold: 0.36, mottle: 0.08, size: 1.7 }));
/** A plate with a roll of brass along its rim and a dark line inside it. */
const edge = (q, w = 0.55, more = 0) => {
  if (q.shape.deep?.(q.x, q.y, q.z) > 0.9) return BLACK[0];
  const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9;
  if (e < w) return brass(q, 0.06);
  return iron(q, more - (e < w + 0.4 ? 0.2 : 0));
};
/** Flutes: ridges `step` apart round a point below, so they spread as they go up. */
const flute = (u, step) => { const k = abs(((u / step) % 1 + 1) % 1 - 0.5) * 2; return k > 0.78 ? -0.24 : k < 0.3 ? 0.14 : 0; };
/** The Duke's sun: how dark it is at (u, v) from its middle, `r` to the ends of its rays. 1 inside it, 0 outside. */
export const thrallSun = (u, v, r) => {
  const d = hypot(u, v) / r;
  if (d < 0.5) return 1;
  const a = ((atan2(u, v) / (2 * PI)) * 10 + 20) % 1;
  return d < 1 && abs(a - 0.5) < 0.42 * (1 - d) + 0.04 ? 1 : 0;
};
const K = 1.8;
const FINE = 2.3;

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const BREAST = loft('iron', 'y', [[1, 0, 0, 5.3, 4.4, 3.9], [4, 0, 0.1, 6, 5.6, 4.4], [7.4, 0, 0.1, 7.2, 6.2, 5], [10.6, 0, -0.1, 7.3, 5.6, 5], [13.2, 0, -0.3, 5.8, 4.2, 4.3], [15.2, 0, -0.4, 4, 3, 3.4]]);
/** Keeled, and drawn down to a point over his belly as they wore it when the Duke was young. */
const breast = worked(keeled(BREAST, 0.7, 2.2), (x, y, z) => (z > 0 ? 0.5 * max(0, 1 - hypot(x * 0.4, (y - 4) * 0.4)) : 0));
/** How far across the sash a point is: it goes from his right shoulder to his left hip, before and behind. */
const across = (x, y) => (x - 6) * -0.736 + (y - 13.4) * 0.677;
const along = (x, y) => (x - 6) * 0.677 + (y - 13.4) * 0.736;
/** The badge that holds it, over his heart as near as the sash goes to it. */
const BADGE = [0.35, 7.5];
const chest = () => ({
  K, box: [-9, 9, -3.4, 18.8, -8, 9.4], blend: 1.1, core: BLACK[0], skin: 1.5,
  shapes: [
    ...trunk('mail', 1, 1.02),
    lapped(loft('lame', 'y', [[-3, 0, 0, 5.5, 4, 3.8], [0, 0, 0, 5, 4, 3.6], [3, 0, 0, 5.5, 4.5, 4], [4.6, 0, 0, 6, 4.8, 4.2]]), 1.8, 0.45, { from: -3, dip: 0.3 }),
    solid('iron', breast, 0.6, (x, y, z) => max((z > 0 ? 1.2 + abs(x) * 0.5 : 2.6 + abs(x) * 0.12) - y, (abs(x) - 7.1 + max(0, y - 9) * 0.12) * 0.9, y - 13.9 + abs(x) * 0.05)),
    { tag: 'sash', hard: true, d: (x, y, z) => { const a = across(x, y); return max(abs(breast.d(x, y, z) - 1.05) - 0.62, abs(a) - 2.1, -0.4 - y, y - 14.6); } },
    { tag: 'badge', hard: true, d: (x, y, z) => max(hypot(x - BADGE[0], y - BADGE[1]) - 2.3, abs(z - 7.9) - 0.7) },
    // The collar he looks over: two lames, standing up all round.
    plate('collar', loft('iron', 'y', [[12, 0, -0.4, 5.5, 4.6, 4.8], [14.6, 0, -0.5, 5, 4.6, 5], [18, 0, -0.7, 5.6, 5.4, 5.9]]), 0, 0.45, (x, y, z) => max(12.2 - y, y - 16.2 - 1.2 * clamp01((abs(atan2(x, z)) - 0.5) / 1.6))),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'mail') return d < -0.7 ? BLACK[0] : mail(RINGS, q);
    if (q.tag === 'collar') return q.shape.edge(x, y, z) < 0.55 ? brass(q, 0.06) : iron(q);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, z);
      return d < -0.9 ? BLACK[0] : l < 0.2 ? brass(q, -0.02) : iron(q, l > 0.8 ? -0.3 : 0);
    }
    if (q.tag === 'badge') {
      const r = hypot(x - BADGE[0], y - BADGE[1]);
      return r > 1.95 || z < 7.9 ? brass(q, 0.1) : thrallSun(x - BADGE[0], y - BADGE[1], 1.85) ? BLACK[0] : steel(BRASS, q, 0.12);
    }
    if (q.tag === 'sash') {
      const a = across(x, y);
      // Pressed: three pleats, and an edge of gold thread.
      if (abs(a) > 1.65) return toneAt(BRASS, lit(q, 0.08));
      return cloth(RED, q, (((a + 6) % 1.1) / 1.1 < 0.3 ? -0.22 : 0.06) + 0.05 * sin(along(x, y) * 0.5));
    }
    if (d < -0.95) return BLACK[0];
    if (z > 1 && y > 1.5) return edge(q, 0.7, abs(x) < 0.45 ? 0.2 : flute(atan2(x, y + 7) * 13, 1.9));
    return edge(q, 0.7, flute(atan2(x, y + 9) * 12, 2.2) * 0.7);
  },
});

const hips = () => ({
  K, box: [-8, 8, -5.8, 3.8, -6.8, 7], blend: 1.1, core: BLACK[0], skin: 1.2,
  shapes: [
    loft('mail', 'y', [[-5.6, 0, 0, 5.4, 3.4, 3.8], [-2, 0, 0, 5.8, 3.8, 4], [1, 0, 0, 5.4, 3.9, 3.8], [3.6, 0, 0, 5, 3.8, 3.5]]),
    lapped(loft('lame', 'y', [[-3.4, 0, 0, 7, 4.9, 5.1], [-1, 0, 0, 6.4, 4.6, 4.6], [1.6, 0, 0, 5.9, 4.4, 4.2]], { hard: true }), 1.7, 0.45, { from: -3.4, dip: 0.12 }),
    loft('belt', 'y', [[0.4, 0, 0, 6.3, 4.8, 4.6], [2.3, 0, 0, 6.1, 4.8, 4.5]], { hard: true }),
    // Where the sash is tied, on his left hip.
    ell('knot', [-5.8, 0.6, 2.4], [1.7, 1.7, 1.9], { hard: true }),
    slab('buckle', [0, 1.3, 4.9], [1.7, 1.35, 0.6], 0.3),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'knot') return cloth(RED, q, sin((x + y) * 3.4) * 0.12);
    if (q.tag === 'buckle') return abs(x) < 1 && abs(y - 1.3) < 0.6 ? BLACK[1] : brass(q, 0.1);
    if (q.tag === 'belt') return y > 1.9 || y < 0.8 ? brass(q, -0.1) : toneAt(HAFT, lit(q, abs(((atan2(x, z) * 5 + 60) % 1.6) - 0.8) < 0.3 ? 0.3 : 0));
    if (q.tag === 'lame') { const l = q.shape.lame(x, y, z); return y < -3.3 ? 0 : l < 0.2 ? brass(q, -0.02) : iron(q, l > 0.8 ? -0.26 : 0); }
    return mail(RINGS, q);
  },
});

/** A shirt of rings to the middle of his thighs, cut in points, and what is left of a red coat under it. */
const skirts = () => {
  const on = loft('coat', 'y', [[-17, 0, -0.5, 8.4, 6.6, 7.6], [-11, 0, -0.4, 7.7, 6.1, 6.9], [-5, 0, -0.2, 6.8, 5.3, 5.8], [0, 0, 0, 6, 4.6, 4.8], [2, 0, 0, 5.8, 4.4, 4.6]]);
  const fold = (x, z) => cos(atan2(x, z) * 10);
  const rags = (x, z) => { const a = atan2(x, z) * 7; return 2.6 * vnoise(a, 1, 0, 8) + 2.4 * max(0, sin(a * 1.3)) ** 3; };
  const coat = (x, y, z) => on.d(x, y, z) - 0.4 * fold(x, z) * clamp01(-y / 8);
  const point = (x, z) => -8.6 - 1.7 * abs(((atan2(x, z) * 2.4 + 20) % 1) - 0.5) * 2;
  return ({
    K, box: [-9.4, 9.4, -17.2, 1, -8.6, 7.8], blend: 0.2, core: RED[0],
    shapes: [
      { tag: 'coat', hard: true, d: (x, y, z) => max(abs(coat(x, y, z)) - 0.42, y - 0.4, (rags(x, z) - 16.8 - y) * 0.9, z > 0 ? (1.1 - y * 0.05 - abs(x)) * 0.9 : -9) },
      { tag: 'mail', hard: true, d: (x, y, z) => max(abs(on.d(x, y, z) - 1.05) - 0.5, y - 0.8, (point(x, z) - y) * 0.85) },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'mail') return y - point(x, z) < 1.1 ? brass(q, 0.04) : on.d(x, y, z) < 0.8 ? BLACK[1] : rings(q);
      const hem = y + 16.8 - rags(x, z);
      return cloth(RED, q, fold(x, z) * 0.13 - 0.12 - 0.26 * (1 - clamp01(hem / 4)) - (coat(x, y, z) < 0 ? 0.2 : 0));
    },
  });
};

/** The ends of the sash, from the knot at his hip. */
export const SASH_AT = [-6.4, 0.2, 2.8];
const sash = () => ({
  K: FINE, box: [-3, 3, -14.6, 1.4, -2.2, 2.2], blend: 0.3, core: RED[1],
  shapes: [[-0.8, 0.5, -13.8, 0.1], [0.7, -0.5, -10.6, -0.1]].map(([x, z, low, tilt], i) => ({
    tag: 'end', hard: true, i, low,
    d: (a, y, b) => { const u = a - x + y * tilt * 0.6; return max(abs(b - z - 0.18 * sin(u * 3)) - 0.36, abs(u) - 1.3 + y * 0.03, y - 0.9, (low + 0.9 * abs(((u * 1.2 + 9) % 1) - 0.5) - y)); },
  })),
  paint(q) {
    if (q.d > 0) return 0;
    const v = q.y - q.shape.low;
    if (v < 1.9) return toneAt(BRASS, lit(q, floor(q.x * 3 + 60) % 2 ? 0.16 : -0.16));
    if (v > 2.4 && v < 3) return toneAt(BRASS, lit(q, 0.1));
    return cloth(RED, q, (((q.x - q.shape.i + 9) % 1.1) / 1.1 < 0.3 ? -0.2 : 0.06));
  },
});

/** The cap of his left shoulder (+x here, and turned over for the other): three fluted lames and a guard that stands up by his neck. */
const pauldron = () => {
  const dome = ell('iron', [1.1, 0.3, 0], [5.7, 4.9, 5.7]);
  const fan = (x, y, z) => atan2(z, x + 3.5) * 9;
  const low = (n) => ell('iron', [1.5 + 0.2 * n, 0.3 - 1.7 * n, 0], [5.4 - 0.2 * n, 4.7, 5.4 - 0.25 * n]);
  return ({
    K, box: [-5.2, 8.4, -8.6, 9.4, -7.2, 7.2], blend: 0.3, core: BLACK[0], skin: 1.3,
    shapes: [
      solid('iron', worked(dome, (x, y, z) => 0.24 * cos((fan(x, y, z) / 1.9) * 2 * PI) * clamp01((x + 2) / 3)), 0.55, (x, y, z) => max(-1.2 - y + abs(z) * 0.16, (-3.6 - x) * 0.9)),
      solid('iron', low(1), 0.5, (x, y, z) => max(-3.7 - y + abs(z) * 0.24, y + 0.4, (-0.6 - x) * 0.9)),
      solid('iron', low(2), 0.4, (x, y, z) => max(-6.2 - y + abs(z) * 0.36, y + 2.8, (0 - x) * 0.9)),
      { tag: 'guard', hard: true, d: (x, y, z) => max(abs(hypot(x - 1.5, z * 0.92) - 4.9 + (y - 3) * 0.2) - 0.42, x + 0.4 + abs(z) * 0.18, 2.4 - y, y - 8 + abs(z) * 0.55), edge: (x, y, z) => 8 - y - abs(z) * 0.55 },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'guard') return q.shape.edge(q.x, q.y, q.z) < 0.8 ? brass(q, 0.08) : iron(q);
      return edge(q, 0.6, q.shape.deep(q.x, q.y, q.z) < 1.4 && q.y > -1.2 ? flute(fan(q.x, q.y, q.z), 1.9) : 0);
    },
  });
};

/** The fan beside a joint: a shell of brass-edged plate with flutes, `r` across, facing `side`. */
const shell = (side, c, r) => ({ tag: 'fan', hard: true, c, r, d: (x, y, z) => { const v = hypot(y - c[1], z - c[2]); return max(v - r - 0.35 * cos(atan2(y - c[1], z - c[2]) * 7), abs((x - c[0]) * side + v * 0.22) - 0.45); } });
const fanC = (q) => { const { c, r } = q.shape; const v = hypot(q.y - c[1], q.z - c[2]); return v > r - 0.5 ? brass(q, 0.08) : v < 0.8 ? brass(q, 0.16) : iron(q, cos(atan2(q.y - c[1], q.z - c[2]) * 7) > 0.2 ? 0.12 : -0.2); };

const arm = (side) => () => ({
  K, box: [-4.8, 4.8, -10.4, 3.4, -4.6, 4.6], blend: 1.2, core: BLACK[0],
  shapes: [
    ...upperArm('mail', side, 1.12),
    solid('iron', loft('iron', 'y', [[-8.4, 0, 0, 2.6, 2.7, 2.7], [-5, side * 0.2, 0, 3.1, 3.2, 3.2], [-1, side * 0.3, 0, 3.3, 3.4, 3.4]]), 0.42, (x, y, z) => max(-7.4 - y + abs(z) * 0.24, y + 1.4, (-x * side - 1.6) * 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mail(RINGS, q) : edge(q, 0.5, flute(atan2(q.x, q.z) * 3, 1.5) * 0.6)),
});

const fore = (side) => () => ({
  K, box: [-5.4, 5.4, -9.8, 4.4, -5.6, 4.6], blend: 0.9, core: BLACK[0],
  shapes: [
    ...foreArm('mail', 1.12),
    solid('iron', keeled(loft('iron', 'y', [[-8.4, 0, 0, 2.1, 2.2, 2.2], [-5.4, 0, 0, 2.7, 2.7, 2.8], [-2.4, 0, 0, 3.3, 3.2, 3.4], [0.6, 0, 0, 3.6, 3.4, 3.7]]), 0.3, 1.2, true), 0.42, (x, y, z) => max(-8 - y, y + 1 - max(0, -z) * 0.3)),
    solid('iron', keeled(ell('iron', [0, 0.5, -0.9], [3.4, 2.9, 3]), 0.5, 1.3, true), 0.5, (x, y, z) => z - 0.2),
    shell(side, [side * 3.7, 0.5, -0.8], 3.1),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fan' ? fanC(q) : q.tag === 'mail' ? mail(RINGS, q) : edge(q, 0.5)),
});

/** A gauntlet closed on the haft: a flared cuff cut in a point, and plates down each finger. */
const hand = (side) => () => ({
  K: FINE, box: [-4.2, 4.2, -2.8, 4.8, -4.2, 4.2], blend: 0.5, core: BLACK[0],
  shapes: [
    ...fist(side, 1.3),
    { tag: 'cuff', hard: true, d: (x, y, z) => { const R = 1.9 + max(0, y - 1) * 0.42; return max(abs(hypot(x, z) - R) - 0.42, 0.8 - y, y - 3 - 1.4 * abs(cos(atan2(x, z)))); }, edge: (x, y, z) => 3 + 1.4 * abs(cos(atan2(x, z))) - y },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cuff') return q.shape.edge(q.x, q.y, q.z) < 0.6 ? brass(q, 0.08) : iron(q, flute(atan2(q.x, q.z) * 3, 1.2) * 0.6);
    return q.tag === 'finger' ? iron(q, floor((q.y + q.x * 0.6) * 1.4 + 40) % 2 ? 0.1 : -0.16) : iron(q);
  },
});

/** One of the plates that hang over his thighs, for the left (+x): it comes to a point. */
const tasset = () => {
  const on = loft('iron', 'y', [[-10.4, 0, -0.6, 3.5, 4, 4], [-5, 0, -0.4, 3.9, 4.4, 4.4], [0, 0, 0, 4, 4.3, 4.4], [1.6, 0, 0, 3.8, 4, 4.2]]);
  return ({
    K, box: [-5.2, 6, -11.6, 2, -5.4, 6], blend: 0.3, core: BLACK[0],
    shapes: [
      plate('iron', keeled(on, 0.5, 1.4), 0.1, 0.42, (x, y, z) => max((-10.8 + hypot(x - 1, z - 1.6) * 0.7 - y) * 0.82, y + 4.2, (-2.4 - x) * 0.9, -2.4 - z)),
      plate('iron', keeled(on, 0.5, 1.4), 0.9, 0.45, (x, y, z) => max((-6.4 + hypot(x - 1, z - 1.6) * 0.4 - y) * 0.9, y - 1.3, (-2.7 - x) * 0.9, -2.8 - z)),
    ],
    paint: (q) => (q.d > 0 ? 0 : edge(q, 0.6, flute(atan2(q.x - 1, 12 + q.y) * 14, 1.8) * 0.8)),
  });
};

const cuisse = (side) => () => ({
  K, box: [-4.6, 4.6, -13.4, 3, -4.6, 5.2], blend: 1, core: BLACK[0],
  shapes: [
    ...thigh('mail', side, 1.08),
    solid('iron', keeled(loft('iron', 'y', [[-11.4, 0, 0.1, 2.7, 3, 2.6], [-8, side * 0.05, 0.1, 3, 3.3, 3], [-4, side * 0.15, 0.1, 3.5, 3.7, 3.4], [0, side * 0.1, 0, 3.7, 3.9, 3.8]]), 0.5, 1.3), 0.42, (x, y, z) => max(-10.6 - y, y + 2.4, (-1.2 - z - (x * side > 0 ? 2.4 : 0)) * 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mail(RINGS, q) : edge(q, 0.5, abs(q.y + 7.4) < 0.4 ? -0.3 : 0)),
});

const greave = (side) => () => ({
  K, box: [-5.6, 5.6, -11.4, 5.4, -5.4, 6.2], blend: 0.8, core: BLACK[0],
  shapes: [
    ...shin('mail', 1.12),
    solid('iron', keeled(loft('iron', 'y', [[-10.6, 0, 0, 2.6, 2.8, 2.7], [-9, 0, 0, 2.3, 2.5, 2.5], [-7, 0, 0, 2.5, 2.6, 2.9], [-4, 0, -0.1, 3.1, 3.1, 3.6], [-1, 0, 0, 3.2, 3.4, 3.1], [1, 0, 0, 3.3, 3.6, 3]]), 0.6, 1.4), 0.45, (x, y, z) => max(-10.6 - y, y + 1.6)),
    // The cop of his knee, with a lame above it and one below.
    solid('iron', keeled(ell('iron', [0, 0.6, 0.9], [3.3, 2.7, 3.2]), 0.6, 1.4), 0.55, (x, y, z) => -0.2 - z),
    shell(side, [side * 3.8, 0.6, 0.5], 3),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fan' ? fanC(q) : q.tag === 'mail' ? mail(RINGS, q) : edge(q, 0.55, q.z > 0 && abs(q.x) < 0.4 ? 0.16 : 0)),
});

/** His shoe: lames to a long point. */
const sabaton = (side) => () => ({
  K, box: [-3.4, 3.4, -2.8, 3.2, -4, 9.8], blend: 0.7, core: BLACK[0],
  shapes: [
    lapped(loft('iron', 'z', [[-2.9, 0, -0.8, 1.5, 1.9, 1.8], [-1.4, 0, -0.5, 2.2, 2.6, 2.2], [1, side * 0.1, -0.8, 2.4, 2.2, 1.9], [3.8, side * 0.2, -1.2, 2.2, 1.5, 1.5], [6.2, side * 0.2, -1.5, 1.3, 0.95, 1.2], [8.6, side * 0.1, -1.6, 0.6, 0.6, 0.8]], { hard: true }), 1.7, 0.35, { axis: 'z', from: 9, dip: 0.2 }),
    loft('iron', 'y', [[-1.6, 0, 0, 2.2, 2.3, 2.4], [1.4, 0, 0, 2.1, 2.2, 2.3], [2.6, 0, 0, 2.4, 2.5, 2.5]], { hard: true }),
    slab('sole', [side * 0.1, -2.5, 1], [2.1, 0.3, 4], 0.25),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sole') return BLACK[0];
    if (!q.shape.lame) return q.y > 2 ? brass(q) : iron(q);
    const l = q.shape.lame(q.x, q.y, q.z);
    return l > 0.8 ? brass(q, -0.06) : iron(q, l < 0.16 ? -0.24 : 0);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const ROWS = [[-2, 0, 0.2, 3, 4, 3.6], [1, 0, 0.1, 3.8, 4.8, 4.2], [4, 0, 0, 4.2, 5, 4.7], [6.8, 0, -0.1, 4.1, 4.7, 4.6], [9, 0, -0.2, 3.1, 3.5, 3.6], [10.8, 0, -0.3, 1.3, 1.5, 1.7]];
const HELM = loft('iron', 'y', ROWS);
const HOOD = keeled(HELM, 0.35, 1.2, true);
/** A point `out` from the skin of the helm, `a` round it from the front, at height y. */
const onHelm = (a, y, out = 0) => {
  let i = 0;
  while (i < ROWS.length - 2 && y > ROWS[i + 1][0]) i++;
  const [A, B] = [ROWS[i], ROWS[i + 1]];
  const g = (j) => A[j] + (B[j] - A[j]) * clamp01((y - A[0]) / (B[0] - A[0]));
  const c = cos(a);
  return [(g(3) + out) * sin(a), y, g(2) + (g(c > 0 ? 4 : 5) + out) * c];
};
/** Where he looks out: how far a point is outside it. */
const openAt = (x, y) => max(abs(x) - 3 + max(0, 2 - y) * 0.3, y - 6.5, 0.2 - y);
/** What has run down from the candle: how far round, how low, how thick. One has gone down beside the bars, and one into his collar. */
const RUNS = [[0.36, 7.3, 0.85], [0.98, 1.2, 0.95], [1.7, 5.6, 0.7], [2.5, 2.6, 0.9], [3.3, 5.2, 0.75], [-2.3, 0.4, 1], [-1.45, 3.8, 0.8], [-0.62, 7, 0.75]];
const run = ([a, low, r]) => {
  const pts = [[0.9 * sin(a), 11, -0.3 + 0.9 * cos(a)]];
  for (let y = 10; y > low; y -= 1.4) pts.push(onHelm(a + 0.05 * sin(y * 1.7 + a), y, 0.25));
  pts.push(onHelm(a, low, 0.3));
  return [path('wax', pts, r, r * 0.8), ell('wax', onHelm(a, low, 0.4), [r * 1.15, r * 1.5, r * 1.15])];
};
/** Up from where his head turns: the prick the candle stands on. */
export const CANDLE_AT = [0, 11.6, -0.3];
const head = () => ({
  K: FINE, box: [-6, 6, -3.2, 13, -6.4, 6.6], blend: 0.8, core: BLACK[0], skin: 2.4,
  shapes: [
    { tag: 'helm', hard: true, d: (x, y, z) => max(HOOD.d(x, y, z), z > 0 ? -openAt(x, y) : -9, y < 0 ? 2.8 - hypot(x, z * 0.88) : -9) },
    ell('dark', [0, 4, -1], [3.1, 4.4, 3], { hard: true }),
    // His face: it has run, and set, and run.
    ...skull({ nose: 0.8, brow: 0.8, ears: false, wide: 0.94 }).map((s) => ({ ...s, tag: 'face' })),
    path('face', [[-1.7, 3.2, 3.2], [-2, 1.6, 3.4], [-1.8, 0.4, 3.3]], 0.6, 0.75), path('face', [[1.2, 3, 3.6], [1.3, 1.4, 3.7]], 0.5, 0.62), path('face', [[0.2, 1.6, 3.6], [0.1, 0.4, 3.7]], 0.45, 0.6),
    // The pan of the candle, with points round it.
    lathe('pan', [0, 11.9, -0.3], [[0, 3.1], [0.5, 2.9], [0.9, 1.4], [1.6, 1.1]]),
    ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * 2 * PI + 0.5; return horn('point', [2.7 * sin(a), 11.6, -0.3 + 2.7 * cos(a)], [sin(a) * 0.5, 1, cos(a) * 0.5], 1.6, 0.5); }),
    ...RUNS.flatMap(run),
    ell('wax', [0, 11.9, -0.3], [2.3, 0.9, 2.3]),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'pan' || q.tag === 'point') return brass(q, 0.06);
    if (q.tag === 'wax') return waxC(q, 0.04);
    if (q.tag === 'dark') return BLACK[0];
    if (q.tag === 'face') {
      if (z < 1) return BLACK[0];
      const e = hypot((abs(x) - 1.5) / 1, (y - 4.45 + (abs(x) - 1.5) * 0.25) / 0.72);
      if (e < 0.7) return EYE[e < 0.3 ? 0 : 1];
      if (e < 1.05) return EYE[2];
      if (e < 1.8) return BLACK[1];
      // A mouth, once: it has nearly closed over.
      if (abs(y - 1.75 - 0.12 * sin(x * 4)) < 0.24 && x > -1.3 && x < 0.9) return 0x2a1410;
      return waxC(q, -0.12);
    }
    if (d < -0.95) return BLACK[0];
    const o = z > 1 ? openAt(x, y) : 9;
    if (o < 0.7) return brass(q, -0.04);
    if (y < -1.1) return brass(q);
    return iron(q, flute(atan2(x, z) * 4.6, 2.4) * clamp01((y - 5) / 2) * 0.8);
  },
});
/** The bars, on the joints at his temples: two stop short below his eyes. */
export const VISOR_AT = [0, 4.8, 0.4];
const visor = () => {
  const out = (x, y, z) => HELM.d(x, y, z) - 1.25;
  return ({
    K: FINE, box: [-6.4, 6.4, -1.2, 8.2, -1.6, 7.6], blend: 0.3, core: BLACK[0], pivot: VISOR_AT,
    shapes: [
      { tag: 'bar', hard: true, d: (x, y, z) => { const a = atan2(x, z); const u = a * 4.4; const k = Math.round(u / 1.5); return z < 0 || abs(k) > 2 ? 9 : max(hypot(out(x, y, z), u - k * 1.5) - 0.42, y - (abs(k) === 1 ? 3.2 : 6.9), -0.4 - y); } },
      { tag: 'frame', hard: true, d: (x, y, z) => { const a = abs(atan2(x, z)); return z < 0 ? 9 : max(abs(out(x, y, z) + 0.1) - 0.5, min(abs(y - 6.9), abs(y + 0.3), abs(y - 3.3)) - (abs(y - 3.3) < 1 ? 0.36 : 0.62), a - 0.98); } },
      ...[-1, 1].flatMap((s) => [path('arm', [[s * 3.9, 6.9, 3.4], [s * 4.8, 5.6, 1.6], [s * 4.9, 4.8, 0.4]], 0.6, 0.8, { hard: true }), path('arm', [[s * 3.9, -0.3, 3.6], [s * 4.8, 2.6, 1.8], [s * 4.9, 4.8, 0.4]], 0.6, 0.8, { hard: true }), ell('boss', [s * 5.1, 4.8, 0.4], [0.7, 1.5, 1.5], { hard: true })]),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'boss' || q.tag === 'frame' ? brass(q, q.tag === 'boss' ? 0.14 : 0.02) : iron(q, 0.12)),
  });
};

/** The candle itself, from its foot, and the flame, from the wick. */
export const FLAME_AT = [0, 5.4, 0];
const candle = () => ({
  K: FINE, box: [-2.6, 2.6, -0.6, 6.2, -2.6, 2.6], blend: 0.7, core: WAX[2],
  shapes: [
    loft('wax', 'y', [[-0.4, 0, 0, 1.9, 1.9, 1.9], [1, 0, 0, 1.5, 1.5, 1.5], [4, 0.05, 0, 1.4, 1.4, 1.4], [4.9, 0.05, 0, 1.25, 1.3, 1.3]]),
    ...[[0.4, 1.6, 0.5], [1.9, 2.6, 0.45], [3.2, 0.9, 0.55], [4.7, 2.1, 0.45]].map(([a, low, r]) => path('wax', [[1.1 * sin(a), 4.9, 1.1 * cos(a)], [1.5 * sin(a), 3.8, 1.5 * cos(a)], [1.6 * sin(a), low, 1.6 * cos(a)]], r, r * 1.25)),
    path('wick', [[0, 4.6, 0], [0.1, 5.4, 0], [0.3, 5.9, 0.1]], 0.32, 0.28, { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wick' ? 0x1a100c : waxC(q, 0.08 + clamp01((q.y - 2.6) / 2.4) * 0.16)),
});
const light = () => ({
  K: FINE, box: [-1.8, 1.8, -0.6, 6, -1.8, 1.8], blend: 0.5, core: FLAME[1],
  shapes: [loft('flame', 'y', [[-0.3, 0, 0, 0.5, 0.5, 0.5], [0.9, 0, 0, 1.25, 1.25, 1.25], [2.2, 0, 0, 1.05, 1.05, 1.05], [3.8, 0, 0, 0.55, 0.55, 0.55], [5.4, 0, 0, 0.16, 0.16, 0.16]])],
  paint: (q) => (q.d > 0 ? 0 : flame(clamp01(q.y / 6 + 0.16))),
});

/* ------------------------------------------------------------ the halberd ------------------------------------------------------------ */

/** Along it from his fist: the butt, the middle of the blade, the point. */
export const HALBERD = { butt: -25, eye: [4.7, 24.6], point: 43 };
const [EZ, EY] = HALBERD.eye;
/** The flat of the blade: below zero in the steel, its edge to the front, bitten in like the moon. */
const bladeAt = (z, y) => {
  const v = y - EY;
  return max(hypot(z + 4, v * 0.86) - 15.4, 11.4 - hypot(z - 22.6, v * 1.05), abs(v) - 3.1 - max(0, z - 1) * 0.86, 0.4 - z);
};
export const RIBBON_AT = [0, 15.6, 0];
const halberd = () => ({
  K: 2, box: [-2.4, 2.4, HALBERD.butt - 1.6, HALBERD.point + 0.4, -9.6, 12.4], blend: 0.4, core: BLACK[0], skin: 1.1,
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const b = bladeAt(z, y); return max(b, abs(x) - 0.4 - 0.7 * clamp01(-b / 3.4)); } },
    { tag: 'ring', hard: true, d: (x, y, z) => { const r = hypot(z - EZ, y - EY); return max(abs(r - 2.5) - 0.42, abs(x) - 1.3); } },
    // The beak behind it, to pull a rider down.
    { tag: 'beak', hard: true, d: (x, y, z) => { const v = y - EY + (z < 0 ? z * z * 0.045 : 0); return max(abs(v - 0.2) - 2.6 - z * 0.27, z + 0.4, -9.2 - z, abs(x) - 0.42 - 0.4 * clamp01(1 + z / 9)); } },
    loft('point', 'y', [[27.6, 0, 0, 0.95, 1.5, 1.5], [30, 0, 0, 0.8, 1.9, 1.9], [34, 0, 0, 0.66, 1.3, 1.3], [39, 0, 0, 0.45, 0.7, 0.7], [HALBERD.point, 0, 0, 0.14, 0.16, 0.16]], { hard: true }),
    path('haft', [[0, HALBERD.butt, 0], [0, 28.4, 0]], 0.92, 0.88, { hard: true }),
    // Straps of iron down the wood, so that it cannot be cut through.
    ...[[0, 1], [0, -1]].map(([, s]) => slab('strap', [0, 16.4, s * 0.8], [0.62, 6, 0.4], 0.2)),
    ...[10.6, 19.6, 29].map((y) => ell('collar', [0, y, 0], [1.5, 0.8, 1.5], { hard: true })),
    ...[-22.4, -9.4].map((y) => ell('collar', [0, y, 0], [1.35, 0.6, 1.35], { hard: true })),
    horn('shoe', [0, HALBERD.butt + 1.6, 0], [0, -1, 0], 3, 1.2),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'collar' || q.tag === 'ring') return brass(q, 0.06);
    if (q.tag === 'shoe' || q.tag === 'strap') return iron(q, abs(((y + 60) % 3) - 1.5) < 0.36 && q.tag === 'strap' ? 0.3 : 0.04);
    if (q.tag === 'haft') return y > -8 && y < 9.4 ? toneAt(RED, lit(q, floor(y * 1.1 + atan2(x, z) / PI + 60) % 2 ? -0.16 : -0.34)) : toneAt(HAFT, lit(q, (vnoise(x * 2, y * 0.3, z * 2, 31) - 0.5) * 0.3));
    if (q.tag === 'point' || q.tag === 'beak') return abs(x) < 0.32 ? steel(EDGE, q, 0) : iron(q, 0.16);
    const b = -bladeAt(z, y);
    const r = hypot(z - EZ, y - EY);
    // The sun is cut right through it, black in the middle, and you can see the hall between its rays.
    if (r < 2.4) return thrallSun(z - EZ, y - EY, 2.7) ? BLACK[1] : 0;
    if (z > 5 && b < 1.3) return steel(EDGE, q, 0.24 - 0.12 * b);
    if (z > 5 && b < 1.8) return iron(q, -0.2);
    return iron(q, 0.12 + (abs(((r * 0.9 + 10) % 3) - 1.5) < 0.24 ? -0.16 : 0));
  },
});
/** The Duke's colours, tied under the blade. */
const ribbon = () => ({
  K: FINE, box: [-1.8, 1.8, -8.6, 1, -1.8, 1.8], blend: 0.4, core: RED[1],
  shapes: [hoop('tie', [0, 0, 0], 1.2, 0.5, 'y', { h: 1.4 }), ...[[-0.5, 0.9, -8, 1], [0.4, -0.9, -6, -1]].map(([x, z, low, s]) => ({ tag: 'end', hard: true, low, d: (a, y, b) => max(abs(b - z - 0.3 * sin(y * 0.7) * s) - 0.34, abs(a - x) - 0.95, y - 0.4, low + abs(a - x) * 1.1 - y) }))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tie' ? toneAt(BRASS, lit(q)) : cloth(RED, q, q.y - q.shape.low < 1.6 ? -0.2 : 0.06)),
});

export const THRALL_AT = { pauldron: THRALL_BONES.shoulder, tasset: [4.4, -0.4, 0.2], sash: SASH_AT, visor: VISOR_AT, candle: CANDLE_AT, flame: FLAME_AT, ribbon: RIBBON_AT };
const ONCE = { chest, hips, skirts, head, visor, candle, light, sash, halberd, ribbon };
const SIDES = { arm, fore, hand, thigh: cuisse, shin: greave, foot: sabaton };
let form = null;
export function courtThrallForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries({ pauldron, tasset })) list.push([`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], THRALL_U, list));
}
