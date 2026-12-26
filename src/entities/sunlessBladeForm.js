import { GAZE, LACQUER, LIGHT, MIDNIGHT, SILK, SILVER, WHITE, joinCourt, laced, lacedC, lacquer, night, sabre, silk, silver, sunC } from './courtForm.js';
import { EAR, FACE, FINE, JAW, K, LEAN, SKIN, ear, elfBoot, elfEye, faceC, hairC, handOf, jaw, neck, skullOf } from './elfForm.js';
import { clamp01, ell, hoop, horn, loft, pair, path, ramp01, slab, vnoise } from './giantForm.js';
import { around, fist, foreArm, rucked, shin, skinC, thigh, upperArm, worked } from './manForm.js';
import { edged, keeled, plate, solid } from './plateForm.js';

/**
 * The Sunless Blade, a duelist of the Court's guard, carved over the elf of src/entities/elfForm.js in what the Court wears
 * (src/entities/courtForm.js): a coat of midnight silk in four long tails over a cuirass of laced lacquer, crescents of plate on
 * the sword shoulder and half a cape from the other, a silver crescent standing on the brow, white hair bound behind to the
 * knees, and a long pale sabre with its scabbard.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const chest = () => {
  const stand = loft('collar', 'y', [[12.4, 0, -0.2, 3.9, 3.3, 3.5], [14.4, 0, -0.3, 3.5, 3, 3.4], [17, 0, -0.7, 3.9, 3.2, 3.7]]);
  /** The collar is open before his throat, and comes to a point either side of it. */
  const top = (a) => 16.6 - 1.2 * abs(sin(a)) - (abs(a) < 0.95 ? (0.95 - abs(a)) * 4.6 : 0);
  return {
    K, box: [-7.6, 7.6, -3.4, 17.4, -6.4, 7], blend: 1.1, core: MIDNIGHT[0], skin: 1.3,
    shapes: [
      LEAN, neck(),
      // The cuirass: laced lacquer to the breast, and a plate over it with the black sun standing out of the middle.
      laced(LEAN, 0.62, (x, y) => max(y - 8.4 - abs(x) * 0.14, -2.6 - y), { from: -2.6 }),
      solid('breast', keeled(LEAN, 0.5, 2.6), 0.95, (x, y, z) => max(y - 11.4 + max(0, 3.2 - abs(x)) * 0.42, 5.4 + abs(x) * 0.5 * (z > 0 ? 1 : 0.5) - y, abs(x) - 5.2)),
      { tag: 'sun', hard: true, d: (x, y, z) => max(hypot(x, y - 8.7) - 2.35, abs(z - 5.5) - 0.5) },
      // The straps that hold it, and the collar of his coat.
      pair(plate('strap', LEAN, 1, 0.34, (x, y) => max(abs(x - 3.9) - 0.75, y - 13.2, 9 - y))),
      { tag: 'collar', hard: true, d: (x, y, z) => max(abs(stand.d(x, y, z)) - 0.4, y - top(atan2(x, z)), 12.6 - y) },
      worked(loft('scarf', 'y', [[11.4, 0, -0.1, 4.6, 3.7, 3.8], [12.8, 0, 0, 4.2, 3.7, 3.7], [14, 0, 0, 2.9, 3, 3]], { hard: true }), (x, y, z) => 0.2 * sin(y * 3.1 + atan2(x, z) * 1.4)),
      // A crescent that pins the cape at his left, with a chain across to the plate.
      { tag: 'pin', hard: true, d: (x, y, z) => max(abs(hypot(x + 4.1, y - 11.4) - 1.25) - 0.42 + max(0, y - 11.4) * 0.28, abs(z - 4) - 0.5) },
      path('chain', [[-3, 11.2, 4.4], [-0.8, 10.6, 5], [1.6, 10.9, 4.7], [3.4, 12, 3.8]], 0.24, 0.24, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'skin': return skinC(SKIN, q, -0.1);
        case 'laced': return lacedC(q);
        case 'breast': {
          if (z < 0 && y > 6.4) { const c = sunC(x, y - 8.6, 2.6); if (c) return c; }
          return edged(q, lacquer, silver, 0.44);
        }
        case 'sun': { const r = hypot(x, y - 8.7); return r < 1.2 ? LACQUER[0] : r < 1.7 ? LIGHT[2] : silver(q, 0.1); }
        case 'strap': return abs(x) - 3.9 > 0.42 || abs(x) - 3.9 < -0.42 ? silver(q, -0.1) : lacquer(q, 0.06);
        case 'collar': {
          const v = top(atan2(x, z)) - y;
          if (v < 0.5) return silver(q, 0.04);
          return stand.d(x, y, z) < 0 ? silk(q, 0) : night(q, 0.1);
        }
        case 'scarf': return silk(q, 0.06 + 0.12 * sin(y * 3.1 + atan2(x, z) * 1.4 + 2));
        case 'pin': case 'chain': return silver(q, 0.1);
        default: return night(q, 0);
      }
    },
  };
};

const hips = () => ({
  K, box: [-7.6, 7.6, -4.8, 3.6, -6.8, 6.8], blend: 1.1, core: LACQUER[0], skin: 1.2,
  shapes: [
    loft('hose', 'y', [[-4.4, 0, 0, 4.7, 2.9, 3.4], [-2, 0, 0, 4.9, 3.2, 3.5], [0.4, 0, 0, 4.6, 3.3, 3.3], [3.4, 0, 0.1, 4.2, 3.2, 2.9]]),
    // A broad sash, folded, and a cord of silver round it tied before him.
    worked(loft('sash', 'y', [[-1.2, 0, 0, 5.4, 4.1, 4], [0.8, 0, 0, 5.4, 4.2, 4], [3, 0, 0, 5, 4, 3.8]], { hard: true }), (x, y) => 0.16 * sin(y * 4.4)),
    { tag: 'cord', hard: true, d: (x, y, z) => { const r = hypot(x / 5.7, z / 4.5); return hypot(abs(r - 1) * 4.5, y - 0.9) - 0.42; } },
    ell('knot', [0.3, 0.9, 4.7], [0.95, 0.75, 0.6], { hard: true }), path('cord', [[0.1, 0.6, 5], [-0.5, -1.6, 5.3], [-0.3, -4.2, 5.4]], 0.26, 0.22, { hard: true }), path('cord', [[0.6, 0.6, 5], [1.1, -1.2, 5.3], [1.1, -3.4, 5.4]], 0.26, 0.22, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    switch (q.tag) {
      case 'sash': return silk(q, 0.12 + 0.16 * sin(q.y * 4.4 + 1.2));
      case 'cord': return silver(q, floor((atan2(q.x, q.z) * 6 + q.y * 2.2 + 40) * 1.4) % 2 ? 0.12 : -0.16);
      case 'knot': return silver(q, 0.1);
      default: return lacquer(q);
    }
  },
});

/** The coat from the sash down: two tails before him, cut back from the middle, and two behind to his calves; three laced plates hang over either hip. */
const skirts = () => {
  const bell = loft('coat', 'y', [[-23, 0, -1.6, 8, 5.4, 7.6], [-14, 0, -0.8, 7.2, 5.1, 6.3], [-7, 0, -0.3, 6.3, 4.7, 5.1], [-1.5, 0, 0, 5.4, 4.2, 4.2], [1, 0, 0, 5, 3.9, 3.9]]);
  const hung = worked(bell, (x, y, z) => 0.34 * sin(atan2(x, z) * 9) * clamp01(-y / 9));
  const over = worked(bell, () => 0.95);
  /** How far a point lies inside the edge of the tail it is on, and how far above its hem. */
  const tail = (x, y, z) => {
    const a = abs(atan2(x, z));
    const r = max(1, hypot(x, z));
    const behind = a > 1.72;
    const [from, to, low] = behind ? [1.76, PI - 0.035, -17.6] : [0.36 + 0.5 * clamp01(-y / 18), 1.66, -15.4];
    const u = (a - from) / (to - from);
    // Each is cut to a point: behind at the middle seam, in front at the side.
    const hem = low + (behind ? (1 - u) * 5 : max(0, 1 - u) ** 1.4 * 4.5) + 0.5 * vnoise(x * 1.1, 5, z * 1.1, 3);
    return [min(a - from, to - a) * r, y - hem];
  };
  /** The plates over his hips: each hangs from the sash and is cut to a point. */
  const tasset = (x, y, z) => {
    const a = (abs(atan2(x, z)) - 1.45) / 0.44;
    const i = max(-1, min(1, Math.round(a)));
    const u = abs(a - i);
    return [i, u, y + (i ? 7.6 : 9) - (u ** 2) * 5];
  };
  return {
    K, box: [-9.6, 9.6, -22, 1, -9.8, 7.4], blend: 0.2, core: MIDNIGHT[1],
    shapes: [
      { tag: 'coat', hard: true, d: (x, y, z) => { const [w, v] = tail(x, y, z); return max(abs(hung.d(x, y, z)) - 0.42, y - 0.6, -w * 0.9, -v * 0.8); } },
      { tag: 'tasset', hard: true, d: (x, y, z) => { const [, u, v] = tasset(x, y, z); return max(abs(over.d(x, y, z)) - 0.34, y + 0.2, (u - 0.45) * 2.4, -v * 0.8); } },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'tasset') {
        const [, u, v] = tasset(x, y, z);
        if (over.d(x, y, z) < -0.1) return LACQUER[0];
        if (u > 0.36 || v < 0.6) return silver(q, -0.1);
        const row = ((y / 2.4) % 1 + 1) % 1;
        return row < 0.22 ? LACQUER[0] : lacquer(q, row < 0.5 ? 0.22 : 0.04);
      }
      const [w, v] = tail(x, y, z);
      if (hung.d(x, y, z) < -0.14) return silk(q, -0.04);
      if (w < 0.45 || v < 0.55) return silver(q, 0);
      // A thread of the Court's own light runs above the hem: in its dark halls it is most of what there is to see of them.
      if (v > 1.2 && v < 1.75) return LIGHT[1];
      return night(q, 0.1 * sin(atan2(x, z) * 9) + 0.12);
    },
  };
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** How far above the line of the hair a point of the head is: it is drawn back from a point in the middle of the brow. */
const line = (x, y, z) => (z > 0 ? y - 7.5 + abs(x) * 0.3 + (1 - min(1, abs(x) / 1)) * 0.8 - max(0, abs(x) - 2.1) * 1.1 : y - 1.2 - max(0, z + 1.4) * 2.6);
const head = () => ({
  K: FACE, box: [-5.8, 5.8, -4.4, 16.4, -5.4, 5.6], shell: 0.5, blend: 0.75, core: SKIN[0], skin: 1.6,
  shapes: [
    ...skullOf(),
    // The band, wings of silver laid back over the ears, and the crescent that stands on the brow with a black sun in it.
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.18, (z + 0.35) / 3.85) - 1) * 3.4 - 0.3, abs(y - 7 - z * 0.16) - 0.46 - max(0, 1.4 - abs(x)) * (z > 0 ? 0.4 : 0)) },
    pair(path('wing', [[2.7, 7, 1.9], [3.5, 7.7, 0.2], [3.8, 8.6, -1.8], [3.5, 9.6, -3.4]], 0.7, 0.3, { hard: true, flat: 0.5 })), pair(path('wing', [[2.9, 6.6, 1.3], [3.7, 6.7, -0.6], [4.1, 7.4, -2.8]], 0.5, 0.12, { hard: true, flat: 0.5 })),
    { tag: 'moon', hard: true, d: (x, y, z) => max(hypot(x, y - 11.6) - 4.4, 3.95 - hypot(x, y - 13.1), abs(z - 3.7 + max(0, y - 8.6) * 0.16) - 0.42) },
    { tag: 'sun', hard: true, d: (x, y, z) => max(hypot(x, y - 8.7) - 1.25, abs(z - 3.8) - 0.6) },
    // Two long locks before the ears.
    pair(path('lock', [[2.35, 7, 1.7], [2.95, 5, 1.9], [2.95, 2, 2], [2.8, -1, 2.6], [2.9, -4, 3.2]], 0.52, 0.12, { hard: true, flat: 0.8 })),
    // Where the hair is gathered in behind.
    ell('hair', [0, 5.4, -3.6], [1.5, 1.4, 1.3], { hard: true }), hoop('band', [0, 5, -4.7], 1.05, 0.4, 'z'),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'band' || q.tag === 'wing' || q.tag === 'moon') return d > 0 ? 0 : silver(q, q.tag === 'band' ? 0 : 0.14);
    if (q.tag === 'sun') { const r = hypot(x, y - 8.7); return d > 0 ? 0 : r < 0.72 ? LACQUER[0] : LIGHT[2]; }
    if (q.tag === 'lock') return d > 0 ? 0 : abs(y + 2.6) < 0.36 ? silver(q, 0.1) : hairC(WHITE, q, x * 6 + z * 5, 0.06);
    if (q.tag === 'hair') return d > 0 ? 0 : hairC(WHITE, q, atan2(x, y - 5) * 9);
    const up = line(x, y, z);
    if (up > 0 && (q.tag === 'skin' || q.tag === 'brow')) return d > 0.42 * min(1, up * 1.6) ? 0 : hairC(WHITE, q, atan2(x, 10 - y) * 16, up < 0.4 ? -0.24 : 0);
    if (d > 0) return 0;
    if (y < 1.95 && z > 0.9 && z < 2.75 && abs(x) < 1.2) return 0x1c0a1c;
    if (z > 1.4 && (q.tag === 'skin' || q.tag === 'brow')) {
      const e = elfEye(x, y, GAZE, { at: [1.38, 4.34], high: 0.46, wide: 1.08, slant: 0.34, lid: 0x140c1e });
      if (e) return e;
      // Paint drawn from the corner of each eye to the temple, and a thin line of it down from under.
      const u = abs(x) - 2;
      if (z > 0.6 && u > 0 && abs(y - 4.7 - u * 0.75) < 0.26) return SILK[1];
      if (z > 1 && abs(abs(x) - 1.5) < 0.17 && y < 3.6 && y > 2.2) return SILK[3];
    }
    return q.tag === 'brow' ? WHITE[2] : faceC(q, 0.06);
  },
});

/** The hair behind, bound in silver, in three lengths that follow each other: `i` 0 at the head to 2 at the end. */
export const LOCK = 8.4;
const plait = (i) => () => {
  const [r0, r1] = [[1.35, 1.6], [1.6, 1.35], [1.35, 0.3]][i];
  const strand = (k) => {
    const a = (k / 3) * 2 * PI + i;
    const [x, z] = [cos(a) * 0.62, sin(a) * 0.5];
    return path('hair', [[x * 0.5, 0.3, z * 0.5], [x, -LOCK * 0.35, z], [x * 1.1, -LOCK * 0.7, z], [x * (i === 2 ? 0.2 : 0.7), -LOCK - (i === 2 ? k * 0.7 : 0.4), z * 0.5]], r0 * 0.74, r1 * 0.74, { hard: true });
  };
  return {
    K: 2.2, box: [-2.4, 2.4, -LOCK - 2.6, 0.9, -2.2, 2.2], blend: 0.3, core: WHITE[1],
    shapes: [0, 1, 2].map(strand).concat(i < 2 ? [hoop('band', [0, -LOCK + 0.5, 0], r1 * 0.95, 0.5, 'y'), hoop('band', [0, -LOCK + 1.5, 0], r1 * 0.95, 0.34, 'y')] : [hoop('band', [0, -LOCK * 0.5, 0], 0.95, 0.42, 'y')]),
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? silver(q, 0.08) : hairC(WHITE, q, atan2(q.x, q.z) * 7 + q.y * 0.4, 0.04)),
  };
};

/* ------------------------------------------------------------ shoulders, arms and legs ------------------------------------------------------------ */

const CAP = [6.2, 12.2, -0.2];
/** Four crescents of lacquer lapped down the sword arm, their horns turned up behind and before, and a thin moon inlaid in the first. */
const LAMES = [[-0.6, 3.7, 3.4], [-2.6, 3.4, 3.1], [-4.5, 3.05, 2.8], [-6.2, 2.65, 2.6]];
const pauldron = () => {
  /** How far above the lower edge of its plate a point is; the edge is a bow, lowest over the middle of the arm. */
  const over = (low, z) => (y) => (y - low - z * z * 0.085) / Math.sqrt(1 + (0.17 * z) ** 2);
  return {
    K, box: [-3.4, 6.8, -8.6, 5, -5.8, 5.8], blend: 0.4, core: LACQUER[0], skin: 1.3,
    shapes: LAMES.map(([low, r, h], i) => {
      const s = ell('plate', [0.8, i ? low + 0.9 : 0.2, 0], [r, h + (i ? 0.6 : 0), r + 0.4]);
      return { ...solid('plate', i ? s : keeled(s, 0.4, 1.2, true), 0.4, (x, y, z) => max(-over(low, z)(y), i ? y - low - 2.5 - z * z * 0.085 : -9, (-1.4 - x) * 0.9)), low, first: !i };
    }),
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.shape.deep(x, y, z) > 0.8) return LACQUER[0];
      const v = y - q.shape.low - z * z * 0.085;
      if (v < 0.62) return silver(q, 0.04);
      if (q.shape.first && x > 0 && hypot(z, y - 1.5) < 1.6 && hypot(z, y - 2.3) > 1.35) return LIGHT[2];
      return lacquer(q, v < 1.1 ? -0.16 : 0.04);
    },
  };
};
/** The top of the cape over the other shoulder (carved for +x, as every piece of the left is turned over). */
const mantle = () => {
  const s = worked(ell('cape', [0.7, -0.4, 0], [4.2, 3.7, 4.4]), (x, y, z) => 0.22 * sin(atan2(z, x) * 9) * clamp01((1 - y) / 4));
  const hem = (x, z) => -5.2 - 1.5 * abs(sin(atan2(z, x) * 2.2 + 0.5));
  return {
    K, box: [-4, 5.8, -7.4, 4.2, -5.4, 5.4], blend: 0.3, core: MIDNIGHT[0], skin: 1.2,
    shapes: [
      { tag: 'cape', hard: true, d: (x, y, z) => max(s.d(x, y > -0.4 ? y : -0.4 + (y + 0.4) * 0.16, z), hem(x, z) - y, (-2.8 - x) * 0.9) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const v = q.y - hem(q.x, q.z);
      if (v < 0.5) return q.ny < -0.8 ? SILK[0] : silver(q, 0);
      return v > 1.1 && v < 1.4 ? SILVER[1] : night(q, 0.12 + 0.1 * sin(atan2(q.z, q.x) * 9));
    },
  };
};
/** Half a cape, from the left shoulder down behind that arm to the knee, longest at its outer corner. */
const CAPE_AT = [-3.4, 12, -3.4];
const cape = () => {
  const LOW = -25;
  const half = (y) => 4.3 + 1.9 * ramp01(0, LOW, y);
  const fold = (x, y) => cos(x * 1.35 + 0.8 * vnoise(y * 0.08, 0, 0, 5)) * (0.16 + 0.84 * ramp01(-2, -20, y));
  const mid = (x, y) => -0.7 - 2 * ramp01(-1, LOW, y) + max(0, -x - 1.2) ** 2 * 0.16 + 0.55 * fold(x, y);
  const hem = (x) => LOW + (x + 5) * 0.75 + 0.5 * abs(sin(x * 1.35));
  return {
    K: 1.9, box: [-6.8, 6.8, LOW - 0.4, 1.6, -5, 4.4], blend: 0.2, core: MIDNIGHT[1],
    shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - mid(x, y)) - 0.4, (abs(x) - half(y)) * 0.8, y - 1, hem(x) - y) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (z > mid(x, y) + 0.02) return silk(q, -0.06 - 0.1 * fold(x, y));
      const w = min(half(y) - abs(x), y - hem(x));
      if (w < 0.5) return silver(q, 0.04);
      if (w > 1.1 && w < 1.5) return LIGHT[1];
      return sunC(x + 0.2, y + 10, 3.7, SILVER[4], MIDNIGHT[0], 14) || night(q, 0.1 - 0.14 * fold(x, y));
    },
  };
};

const arm = (side) => () => ({
  K, box: [-3.6, 3.6, -10.2, 3, -3.6, 3.6], shell: 0.5, blend: 1.2, core: MIDNIGHT[1],
  shapes: upperArm('sleeve', side, 0.84).map((s) => rucked(s, -7.6, 3, 0.22)),
  paint(q) {
    const { y, d } = q;
    for (const at of [-4.6, -5.6]) if (abs(y - at) < 0.3) return d > 0.4 ? 0 : silver(q, 0.06);
    return d > 0 ? 0 : night(q, 0.08);
  },
});
/** Lacquer from the wrist to the elbow, where it comes to a point, laced with violet up the inside. */
const fore = (side) => () => ({
  K, box: [-3.8, 3.8, -9, 3.6, -3.8, 3.8], blend: 0.8, core: LACQUER[0],
  shapes: [
    ...foreArm('sleeve', 0.86),
    solid('plate', keeled(loft('plate', 'y', [[-7.6, 0, 0, 1.45, 1.55, 1.5], [-5, 0, 0.05, 1.8, 1.85, 1.8], [-2, 0, 0.1, 2.25, 2.25, 2.2], [1.6, 0, 0, 2.5, 2.5, 2.5]]), 0.2, 1.2, true), 0.32, (x, y) => max(-7.5 - y, y + 0.9 - max(0, x * side) * 1.4)),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'sleeve') return night(q, 0.04);
    if (x * side < -0.5 && abs(z) < 0.95 && y < -1.4) return abs(abs(z) - ((y * 0.8 + 20) % 1)) < 0.2 ? SILK[4] : LACQUER[0];
    return edged(q, lacquer, silver, 0.4);
  },
});
const back = (q) => (q.y > 1 ? silver(q, 0) : skinC(SKIN, q, 0.14));
const handR = handOf(() => fist(1, 0.96), back, (q) => skinC(SKIN, q, 0.16));
const handL = handOf(() => fist(-1, 0.96), back, (q) => skinC(SKIN, q, 0.16));

const leg = (side) => () => ({
  K, box: [-3.9, 3.9, -13.2, 2.8, -3.9, 3.9], shell: 0.45, blend: 1.1, core: LACQUER[0],
  shapes: thigh('hose', side, 0.87).map((s) => rucked(s, -10.4, 3, 0.2)),
  paint: (q) => (q.d > 0 ? 0 : night(q, -0.12 + (q.x * side > 1.6 && abs(q.z) < 0.4 ? 0.4 : 0))),
});
/** Boots to the knee, a keel of lacquer down the shin of each and a crescent over the knee. */
const calf = () => () => ({
  K, box: [-3.6, 3.6, -11.8, 4.4, -3.8, 4.4], blend: 0.8, core: LACQUER[0], skin: 1.3,
  shapes: [
    ...shin('boot', 0.94).map((s) => rucked(s, -9.6, 2.2, 0.16, 0.2)),
    plate('plate', keeled(loft('plate', 'y', [[-10.4, 0, 0, 1.5, 1.7, 1.6], [-7, 0, 0, 1.6, 1.8, 1.7], [-3.6, 0, 0, 1.9, 2.1, 2], [0, 0, 0, 1.9, 2.2, 1.9]]), 0.6, 1.3), 0.5, 0.36, (x, y, z) => max(abs(x) - 1.4 - y * 0.03, -9.6 - y + abs(x) * 1.5, y + 1.2 - abs(x) * 0.6, -z)),
    { tag: 'knee', hard: true, d: (x, y, z) => max(max(hypot(x, y - 0.9) - 2.1, 1.75 - hypot(x, y - 2.4)), abs(z - 2.3 + x * x * 0.2) - 0.42) },
    solid('plate', ell('plate', [0, 0.6, 0.9], [1.8, 1.7, 1.6]), 0.2, (x, y, z) => 0.4 - z),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'plate') return edged(q, lacquer, silver, 0.4);
    if (q.tag === 'knee') return silver(q, 0.12);
    if (q.y > -0.6) return night(q, -0.1);
    return abs(q.y + 1.1) < 0.4 ? silver(q, 0) : lacquer(q, 0.02 + 0.05 * sin(around(q) * 4));
  },
});
const foot = (side) => () => ({
  K, box: [-2.8, 2.8, -3, 2.6, -3.2, 6.8], blend: 0.8, core: LACQUER[0], shapes: elfBoot(side, { toe: 5.8, wide: 0.9 }), skin: 1.4,
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? LACQUER[0] : abs(q.z - 3.9) < 0.34 ? silver(q, -0.1) : lacquer(q, abs(q.y - 0.2 + q.z * 0.3) < 0.32 ? 0.3 : 0.02)),
});

/* ------------------------------------------------------------ the sabre ------------------------------------------------------------ */

const LONG = 28.5;
export const EDGE = [3, LONG];
/** The scabbard, hung at the left hip by its mouth: black lacquer, swept as the blade is, with silver at its mouth and tip. */
const scabbard = () => {
  const s = path('sheath', [[0, 0, 0], [0, -7, -0.8], [0, -14.5, -2.6], [0, -21.5, -5.4]], 1.35, 1, { hard: true, flat: 0.62 });
  return {
    K: 2.1, box: [-2, 2, -23, 1.8, -7.4, 2.2], blend: 0.2, core: LACQUER[0],
    shapes: [s, hoop('band', [0, -4, -0.4], 1.35, 0.4, 'y'), hoop('band', [0, -9, -1.3], 1.3, 0.4, 'y'), path('cord', [[0.9, -4, 0], [1.5, -2, 0.7], [1.2, 0.6, 0.8]], 0.26, 0.26, { hard: true })],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'sheath') return q.tag === 'cord' ? silk(q, 0.2) : silver(q, 0);
      const t = q.shape.along(q.x, q.y, q.z);
      if (t < 0.06 || t > 0.86) return silver(q, 0.04);
      // Three small moons inlaid down it.
      const k = abs(((t * 5) % 1) - 0.5);
      return abs(q.x) > 0.4 && k < 0.07 ? SILVER[4] : lacquer(q, 0.16);
    },
  };
};

const chainC = (q) => silver(q, 0.12);
const RINGS = [path('ring', [[2.4, 0.4, -1.2], [2.9, -0.4, -0.9], [2.8, -1.8, -0.8]], 0.2, 0.18, { hard: true }), horn('ring', [2.8, -1.7, -0.8], [0, -1, 0.05], 1.5, 0.34), path('ring', [[3.7, 2, -2.9], [4.3, 1.6, -2.6], [4.4, 2.8, -2.9], [3.8, 3.4, -3.2]], 0.22, 0.22, { hard: true })];

/** Where the pieces that are the duelist's own hang. */
export const BLADE_AT = { jaw: JAW, ear: EAR, tail: [0, 5, -5.3], cape: CAPE_AT, cap: CAP, scabbard: [-6.1, 0.4, 0.6] };
export const BLADE_PIECES = {
  chest, hips, skirts, cape, head, jaw, plait0: plait(0), plait1: plait(1), plait2: plait(2), pauldron, mantle, sabre: () => sabre({ long: LONG }), scabbard, ear: ear(RINGS, chainC), arm, fore, thigh: leg, shin: calf, foot, handR, handL,
};

let form = null;
export function sunlessBladeForm() {
  return (form ||= joinCourt(BLADE_PIECES, ['chest', 'hips', 'skirts', 'cape', 'head', 'jaw', 'plait0', 'plait1', 'plait2', 'pauldron', 'sabre', 'scabbard'], ['ear', 'mantle']));
}
