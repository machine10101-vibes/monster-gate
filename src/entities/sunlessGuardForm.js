import { GAZE, LIGHT, MIDNIGHT, SILK, joinCourt, laced, lacedC, lacquer, night, sabre, silk, sunC } from './courtForm.js';
import { EAR, ELF_BONES, FINE, K, SKIN, ear, elfBoot, elfEye, hairC, neck } from './elfForm.js';
import { clamp01, ell, horn, loft, pair, path, ramp01, vnoise } from './giantForm.js';
import { around, foreArm, metal, rucked, shin, skinC, thigh, upperArm, worked } from './manForm.js';
import { edged, gauntlet, keeled, lapped, plate, solid } from './plateForm.js';

/**
 * Vael, the Shadowguard, captain of the Prince's guard, carved over the elf of src/entities/elfForm.js in what the Court wears
 * (src/entities/courtForm.js), broader in the shoulder than the rest of them and drawn half as large again: black plate edged in
 * dull silver from the helm to the toes, a mask with no face to it but the light behind its eyes, a plume of violet from brow to
 * waist, three spikes on the sword shoulder, a cape as long as Vael is, and a black sabre made for two hands.
 */
const { abs, atan2, cos, hypot, max, min, sin, PI } = Math;

export const GUARD_BONES = { ...ELF_BONES, shoulder: [7.4, 12, -0.2], leg: [3.05, 0, 0] };
const DULL = [0x1b1e27, 0x333844, 0x535967, 0x7c8290, 0xa6abb8, 0xd4d8e0];
const PLUME = [0x1a0630, 0x2e0f50, 0x46197a, 0x6024a0, 0x7e3cc4, 0xa264de];
/** Blacker lacquer than the others wear. */
const JET = [0x08080a, 0x111013, 0x1b1a1f, 0x292830, 0x403f4a, 0x757386];
/** Steel with the night in it: the edge alone is bright. */
const NIGHTSTEEL = [0x0a0912, 0x13111e, 0x1e1b2e, 0x2f2b46, 0x8d92a8, 0xf0f3fa];
const dull = (q, more = 0) => metal(DULL, q, more);
const jet = (q, more = 0) => lacquer(q, more, JET);

const TRUNK = loft('body', 'y', [
  [-2.6, 0, 0, 4.9, 3.4, 3.3], [0, 0, 0.1, 4.7, 3.4, 3.1], [3, 0, 0.1, 5.2, 3.8, 3.4], [6.5, 0, 0, 6.3, 4.4, 3.9], [9.5, 0, -0.1, 7, 4.5, 4.2], [11.6, 0, -0.3, 6.7, 3.8, 4], [13.1, 0, -0.4, 4.7, 2.8, 3.2], [14.4, 0, -0.3, 2.6, 2.2, 2.4],
]);

const chest = () => {
  const stand = loft('collar', 'y', [[12, 0, -0.3, 4.9, 3.9, 4.1], [14.4, 0, -0.4, 4.2, 3.6, 4], [18, 0, -1, 5, 4, 5]]);
  /** The gorget stands highest behind the neck. */
  const top = (a) => 13.9 + 1.8 * (1 - cos(a));
  const front = keeled(TRUNK, 0.8, 3);
  return {
    K: 2.3, box: [-9, 9, -3.6, 18.4, -7.4, 8], blend: 1, core: JET[0], skin: 1.3,
    shapes: [
      TRUNK, neck(),
      laced(TRUNK, 0.55, (x, y) => max(y - 5 - abs(x) * 0.3, -2.6 - y), { from: -2.6 }),
      // Two lames under the breastplate, each cut to a point at the keel, and the breastplate with the black sun standing out of it.
      solid('lame', front, 0.85, (x, y) => max(y - 3.4 - abs(x) * 0.5, 0.6 + abs(x) * 0.42 - y)),
      solid('lame', front, 1.05, (x, y) => max(y - 5.8 - abs(x) * 0.5, 2.8 + abs(x) * 0.46 - y)),
      solid('breast', front, 1.3, (x, y, z) => max(y - 12.4 + max(0, 3.4 - abs(x)) * 0.42, 5 + abs(x) * 0.5 * (z > 0 ? 1 : 0.4) - y, abs(x) - 6.7)),
      { tag: 'sun', hard: true, d: (x, y, z) => max(hypot(x, y - 9) - 2.2, abs(z - 6.4) - 0.7) },
      { tag: 'collar', hard: true, d: (x, y, z) => max(abs(stand.d(x, y, z)) - 0.45, y - top(atan2(x, z)), 12.3 - y) },
      // The cape is held by a crescent at either collarbone, with a chain from one to the other.
      pair({ tag: 'pin', hard: true, d: (x, y, z) => max(abs(hypot(x - 4.9, y - 11.8) - 1.4) - 0.46 + max(0, y - 11.8) * 0.26, abs(z - 4.9) - 0.6) }),
      pair(path('chain', [[4.4, 10.7, 5.3], [3, 9.6, 6.1], [2, 9.2, 6.5]], 0.28, 0.28, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'skin': return skinC(SKIN, q, -0.1);
        case 'laced': return lacedC(q);
        case 'lame': return edged(q, jet, dull, 0.42);
        case 'breast': return (z > 0 && sunC(x, y - 9, 4.7, DULL[4], JET[0], 16)) || edged(q, jet, dull, 0.5);
        case 'sun': { const r = hypot(x, y - 9); return r < 1.25 ? JET[0] : r < 1.7 ? LIGHT[2] : dull(q, 0.2); }
        case 'collar': {
          const v = top(atan2(x, z)) - y;
          if (v < 0.55) return dull(q, 0.1);
          return stand.d(x, y, z) < 0 ? silk(q, -0.1) : abs(v - 1.5) < 0.24 ? dull(q, -0.1) : jet(q, 0.06);
        }
        case 'pin': case 'chain': return dull(q, 0.2);
        default: return night(q, -0.1);
      }
    },
  };
};

const hips = () => ({
  K, box: [-8.2, 8.2, -4.8, 3.8, -7, 7.6], blend: 1.1, core: JET[0], skin: 1.2,
  shapes: [
    loft('hose', 'y', [[-4.4, 0, 0, 5.4, 3.1, 3.6], [-2, 0, 0, 5.6, 3.4, 3.7], [0.4, 0, 0, 5.3, 3.5, 3.5], [3.4, 0, 0.1, 4.8, 3.4, 3.1]]),
    solid('belt', loft('belt', 'y', [[-0.9, 0, 0, 6.2, 4.7, 4.6], [1.2, 0, 0, 6.1, 4.8, 4.6], [3.3, 0, 0, 5.6, 4.4, 4.2]]), 0, (x, y) => max(-0.7 - y, y - 3)),
    // A crescent lies along it with the sun between its horns.
    { tag: 'moon', hard: true, d: (x, y, z) => max(hypot(x, y - 1.6) - 2.9, 2.5 - hypot(x, y - 2.7), abs(z - 4.7) - 0.7) },
    { tag: 'sun', hard: true, d: (x, y, z) => max(hypot(x, y - 2) - 1.25, abs(z - 4.7) - 0.9) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'moon') return dull(q, 0.2);
    if (q.tag === 'sun') { const r = hypot(q.x, q.y - 2); return r < 0.7 ? JET[0] : LIGHT[2]; }
    if (q.tag === 'belt') return q.shape.edge(q.x, q.y, q.z) < 0.5 ? dull(q, 0) : abs((((around(q) * 7) % 1) + 1) % 1 - 0.5) < 0.1 ? JET[0] : jet(q, 0.08);
    return night(q, -0.1);
  },
});

/** From the belt down: six long plates of lapped lames, two over each hip and one behind either thigh, over a skirt of midnight silk slit before each leg, and a panel between them with the sun on it. */
const PLATES = [[0.74, 0.32, -11.4], [1.43, 0.35, -13.4], [2.2, 0.38, -11.8]];
const skirts = () => {
  const bell = loft('skirt', 'y', [[-20, 0, -1.2, 9.2, 6.8, 8.8], [-12, 0, -0.7, 8.2, 6.2, 7], [-6, 0, -0.2, 7.1, 5.4, 5.6], [-1.5, 0, 0, 6, 4.7, 4.6], [1, 0, 0, 5.6, 4.4, 4.3]]);
  const hung = worked(bell, (x, y, z) => 0.32 * sin(atan2(x, z) * 11) * clamp01(-y / 9));
  const lames = lapped(worked(bell, () => 1.05), 2.5, 0.42, { from: 0.4 });
  /** Which plate a point is on: how far across it (-1 to 1), and how far above its end, which is cut to a point. */
  const on = (x, y, z) => {
    const a = abs(atan2(x, z));
    let best = [9, 0];
    for (const [at, wide, low] of PLATES) { const u = (a - at) / wide; if (abs(u) < abs(best[0])) best = [u, y - low - u * u * 2.6]; }
    return best;
  };
  const cloth = (x, y, z) => {
    const a = abs(atan2(x, z));
    const r = max(1, hypot(x, z));
    const slit = 0.42 + 0.2 * clamp01(-y / 14);
    if (a < 0.36) return [(0.33 - a) * r, y + 14.8 - (a / 0.33) ** 2 * 2.4, 1];
    return [(a - slit) * r, y + 16 + 0.8 * vnoise(x, 5, z, 3) - (a > 2.4 ? 0 : 1.4 * (1 - clamp01((a - slit) / 0.5))), 0];
  };
  return {
    K, box: [-10.8, 10.8, -17.4, 1, -10.6, 8.6], blend: 0.2, core: MIDNIGHT[1],
    shapes: [
      { tag: 'cloth', hard: true, d: (x, y, z) => { const [w, v] = cloth(x, y, z); return max(abs(hung.d(x, y, z)) - 0.42, y - 0.6, -w * 0.9, -v * 0.8); } },
      { tag: 'plate', hard: true, d: (x, y, z) => { const [u, v] = on(x, y, z); return max(abs(lames.d(x, y, z)) - 0.4, y + 0.1, (abs(u) - 1) * 2.4, -v * 0.8); } },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'plate') {
        const [u, v] = on(x, y, z);
        if (lames.d(x, y, z) < -0.12) return JET[0];
        if (abs(u) > 0.8 || v < 0.7) return dull(q, 0.04);
        const row = lames.lame(x, y, z);
        if (row > 0.84) return JET[0];
        return jet(q, row < 0.2 ? 0.26 : 0.04);
      }
      const [w, v, mid] = cloth(x, y, z);
      if (hung.d(x, y, z) < -0.14) return silk(q, -0.04);
      if (w < 0.45 || v < 0.55) return dull(q, 0.04);
      if (v > 1.2 && v < 1.75) return LIGHT[1];
      if (mid) { const c = sunC(x, y + 10, 2, DULL[4], JET[0]); if (c) return c; }
      return night(q, 0.1 * sin(atan2(x, z) * 11) + 0.1);
    },
  };
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** How far round the head from the brow, over the top and down behind, a point is (0 before, 1 at the nape), and how far out. */
const over = (y, z) => [atan2(z + 0.5, y - 5.6), hypot(y - 5.6, z + 0.5)];
const head = () => {
  const bowl = worked(ell('helm', [0, 5.9, -0.5], [3.75, 4.5, 4.4]), (x) => 0.45 * max(0, 1 - abs(x) / 1.2));
  const face = keeled(loft('mask', 'y', [[-2.4, 0, 1.2, 1, 2.2, 2], [-0.6, 0, 0.5, 2.5, 3.3, 3], [2, 0, 0, 3.2, 3.9, 3.4], [4.6, 0, -0.2, 3.6, 4.2, 3.6], [7.4, 0, -0.3, 3.5, 4, 3.6]]), 0.75, 1.9);
  const nape = lapped(loft('nape', 'y', [[-2, 0, -1.2, 5.6, 4.6, 5.8], [1, 0, -0.9, 4.6, 4.2, 5], [4, 0, -0.6, 4, 4, 4.4]]), 1.7, 0.4, { from: -1.9 });
  /** The slits he sees by: they slant, and are cut in under the brow. */
  const slit = (x, y) => max(abs(abs(x) - 1.7) - 1.15, abs(y - 4.5 - (abs(x) - 1.7) * 0.42) - 0.36);
  const breath = (x, y) => max(abs(((abs(x) + 0.35) % 0.75) - 0.375) - 0.14, abs(y - 0.9 - abs(x) * 0.3) - 1.1 + abs(x) * 0.25, abs(x) - 1.9, 0.3 - abs(x));
  return {
    K: 2.7, box: [-7.4, 7.4, -3, 15.2, -8.6, 6.4], shell: 0.4, blend: 0.4, core: JET[0], skin: 1.6,
    shapes: [
      { ...solid('mask', worked(face, (x, y, z) => (z > 0 ? -0.62 * clamp01(0.5 - slit(x, y) * 3) : 0)), 0, (x, y, z) => max(0.2 - z - abs(x) * 0.2, y - 6.8, -2.2 + abs(x) * 0.95 - y)), slit },
      solid('helm', bowl, 0, (x, y, z) => (z > 0 ? 5.9 + abs(x) * 0.42 : 2.4) - y),
      // The brow stands out over the eyes in a sharp fold.
      pair(path('brow', [[0, 5.4, 4.9], [1.7, 6.1, 4.1], [3.3, 7.3, 2.3], [4, 8, 0.2]], 0.5, 0.34, { hard: true })),
      { tag: 'nape', hard: true, lame: nape.lame, d: (x, y, z) => max(abs(nape.d(x, y, z)) - 0.32, (1.2 - abs(atan2(x, z + 0.8))) * 4, y - 4, -1.9 - y) },
      // Two long blades of silver laid back from the brow, and a lesser pair under them.
      pair(path('wing', [[2.4, 7.2, 3.3], [4.1, 8.2, 1.2], [5.2, 10, -1.8], [5.8, 13, -4.6]], 1.05, 0.34, { hard: true, flat: 0.42 })), pair(path('wing', [[3.2, 6.6, 1.8], [4.5, 7.2, -0.6], [5.3, 8.4, -3.8]], 0.8, 0.32, { hard: true, flat: 0.42 })),
      { tag: 'sun', hard: true, d: (x, y, z) => max(hypot(x, y - 7.4) - 1.35, abs(z - 4.1) - 0.8) },
      // The comb, and the plume that stands in it.
      { tag: 'comb', hard: true, d: (x, y, z) => { const [a, r] = over(y, z); return max(abs(x) - 0.62, r - 5.2, abs(a + 0.35) - 1.25); } },
      { tag: 'plume', hard: true, d: (x, y, z) => { const [a, r] = over(y, z); const u = (0.72 - a) / 2.3; return max(abs(x) - 0.42 - 0.62 * ramp01(5, 7, r), r - 5.8 - 3.3 * sin(PI * clamp01(u * 0.72 + 0.12)) - 0.8 * vnoise(a * 7, 0, x, 6), 4.6 - r, (a - 0.72) * 5, (-1.58 - a) * 5); } },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'plume': { const [a, r] = over(y, z); return hairC(PLUME, q, a * 26 + x * 3, -0.04 - 0.3 * ramp01(6.4, 4.8, r)); }
        case 'sun': { const r = hypot(x, y - 7.4); return r < 0.72 ? JET[0] : r < 1.02 ? LIGHT[2] : dull(q, 0.2); }
        case 'wing': return dull(q, 0.26);
        case 'brow': case 'comb': return dull(q, 0.1);
        case 'nape': return nape.d(x, y, z) < -0.1 ? JET[0] : q.shape.lame(x, y, z) < 0.24 ? dull(q, 0) : jet(q, 0.02);
        case 'mask': {
          if (z > 1 && slit(x, y) < 0.05) { const u = abs(abs(x) - 1.7); return GAZE[u < 0.45 ? 4 : u < 0.8 ? 3 : 2]; }
          if (z > 1 && slit(x, y) < 0.42) return JET[0];
          if (z > 1 && breath(x, y) < 0) return JET[0];
          return q.shape.edge(x, y, z) < 0.42 ? dull(q, 0.04) : abs(x) < 0.26 ? dull(q, 0.14) : jet(q, 0.12);
        }
        default: return q.shape.edge?.(x, y, z) < 0.5 ? dull(q, 0) : jet(q, 0.04);
      }
    },
  };
};

/** The plume behind, loose, in three lengths that follow each other. */
export const LOCK = 5.8;
const tail = (i) => () => {
  const [r0, r1] = [[1.1, 1.9], [1.9, 1.6], [1.6, 0.4]][i];
  const strand = (k) => {
    const a = (k / 5) * 2 * PI + i * 0.7;
    const [x, z] = [cos(a) * 0.62, sin(a) * 0.46];
    const drop = LOCK * (i === 2 ? 0.9 + 0.12 * ((k * 3) % 5) : 1) + 0.5;
    return path('plume', [[x * r0, 0.5, z * r0], [x * (r0 + r1) * 0.55, -LOCK * 0.5, z * (r0 + r1) * 0.55], [x * r1, -drop, z * r1]], r0 * 0.5, r1 * 0.5, { hard: true });
  };
  return {
    K: 2.1, box: [-3.2, 3.2, -LOCK - 4, 1.4, -2.8, 2.8], blend: 0.3, core: PLUME[1],
    shapes: [0, 1, 2, 3, 4].map(strand),
    paint: (q) => (q.d > 0 ? 0 : hairC(PLUME, q, atan2(q.x, q.z) * 6 + q.y * 0.3, -0.06 + (i === 2 ? 0.12 * clamp01(-q.y / LOCK) : 0))),
  };
};

/* ------------------------------------------------------------ shoulders, arms and legs ------------------------------------------------------------ */

const CAP = [7.6, 12.5, -0.2];
/** Lames lapped down the arm, each cut in a bow, lowest over the middle of it. `spikes` stand on the uppermost of the sword arm. */
const LAMES = [[-0.9, 4.6, 4.1], [-3.3, 4.2, 3.6], [-5.6, 3.7, 3.3], [-7.7, 3.15, 3]];
const cap = (spikes) => () => {
  const low = (y0, z) => y0 + z * z * 0.075;
  return {
    K, box: [-4.2, spikes ? 10.4 : 6.4, -9.4, spikes ? 13 : 5.6, -6.4, 6.4], blend: 0.35, core: JET[0], skin: 1.3,
    shapes: [
      ...(spikes ? LAMES : LAMES.slice(0, 3)).map(([y0, r, h], i) => {
        const s = ell('plate', [0.9, i ? y0 + 1 : 0.2, 0], [r, h + (i ? 0.6 : 0), r + 0.4]);
        return { ...solid('plate', i ? s : keeled(s, 0.5, 1.3, true), 0.4, (x, y, z) => max(low(y0, z) - y, i ? y - y0 - 3 - z * z * 0.075 : -9, (-1.8 - x) * 0.9)), y0, first: !i };
      }),
      ...(spikes ? [horn('spike', [0.6, 3.6, 0], [0.28, 1, -0.1], 7.6, 1.45), horn('spike', [3.2, 2.9, 0], [0.62, 0.86, -0.08], 6.2, 1.3), horn('spike', [4.8, 1, 0], [0.92, 0.5, -0.05], 4.6, 1.1)]
        : [{ tag: 'moon', hard: true, d: (x, y, z) => max(hypot(z, y - 1.6) - 2.5, 2.1 - hypot(z, y - 2.7), abs(x - 4.8) - 1.2, 1 - x) }]),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'moon') return dull(q, 0.24);
      if (q.tag === 'spike') return hypot(x, y - 1, z) > 7 ? dull(q, 0.24) : hypot(x, y - 1, z) > 6.4 ? JET[0] : jet(q, 0.12);
      if (q.shape.deep(x, y, z) > 0.8) return JET[0];
      const v = y - low(q.shape.y0, z);
      if (v < 0.62) return dull(q, 0.08);
      return jet(q, v < 1.1 ? -0.16 : 0.04);
    },
  };
};

/** A cape as wide as both shoulders, parted from the waist down into two long tails, the black sun across the back of it. */
const CAPE_AT = [0, 12.6, -4.4];
const cape = () => {
  const LOW = -34;
  const half = (y) => 6.4 + 2.6 * ramp01(0, LOW, y);
  const fold = (x, y) => cos(x * 1.15 + 0.7 * vnoise(y * 0.08, 0, 0, 5)) * (0.2 + 0.8 * ramp01(-4, -22, y));
  const mid = (x, y) => -0.9 - 3.4 * ramp01(-1, LOW, y) + max(0, abs(x) - 3.6) ** 2 * 0.09 + 0.5 * fold(x, y);
  const slit = (y) => max(0, (-15 - y) * 0.11);
  const hem = (x) => LOW + abs(abs(x) - 4.6) * 0.9 + 0.5 * abs(sin(x * 1.15));
  return {
    K: 1.9, box: [-9.4, 9.4, LOW - 0.4, 1.4, -6.6, 4.4], blend: 0.2, core: MIDNIGHT[1],
    shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - mid(x, y)) - 0.52, (abs(x) - half(y)) * 0.8, y - 1, hem(x) - y, slit(y) - abs(x)) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (z > mid(x, y) + 0.2) return silk(q, -0.02 - 0.1 * fold(x, y));
      const v = y - hem(x);
      if (min(half(y) - abs(x), v, y < -15 ? abs(x) - slit(y) : 9) < 0.55) return dull(q, 0.06);
      if (v > 1.2 && v < 1.75) return LIGHT[1];
      return sunC(x, y + 9.6, 5.2, DULL[4], JET[0], 16) || night(q, 0.06 - 0.14 * fold(x, y));
    },
  };
};

const arm = (side) => () => ({
  K, box: [-4.2, 4.2, -10.2, 3.4, -4.2, 4.2], shell: 0.5, blend: 1.2, core: MIDNIGHT[1],
  shapes: upperArm('sleeve', side, 1.04).map((s) => rucked(s, -7.8, 3, 0.22)),
  paint(q) {
    if (q.d > 0.4) return 0;
    if (abs(q.y + 7.2) < 0.34) return dull(q, 0.04);
    return q.d > 0 ? 0 : night(q, 0.02);
  },
});
/** Plate from the wrist to the elbow, a fin swept back from the point of it. */
const fore = (side) => () => ({
  K, box: [-4.4, 4.4, -8.8, 5.2, -6.6, 4.2], blend: 0.8, core: JET[0],
  shapes: [
    ...foreArm('sleeve', 1.02),
    solid('plate', keeled(loft('plate', 'y', [[-7.4, 0, 0, 1.75, 1.85, 1.8], [-5, 0, 0.05, 2.15, 2.2, 2.15], [-2, 0, 0.1, 2.7, 2.65, 2.6], [1.8, 0, 0, 2.9, 2.8, 2.9]]), 0.25, 1.3, true), 0.34, (x, y) => max(-7.3 - y, y - 0.4 - max(0, x * side) * 0.5)),
    path('fin', [[side * 1.2, -2.6, -2.2], [side * 1.5, 0.4, -3.3], [side * 1.7, 4, -5.2]], 1.15, 0.16, { hard: true, flat: 0.36 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sleeve') return night(q, 0);
    if (q.tag === 'fin') return dull(q, 0.16);
    return abs(q.y + 3.4) < 0.26 ? JET[0] : edged(q, jet, dull, 0.44);
  },
});
const hand = (side) => ({
  K: FINE, box: [-3.4, 3.4, -2.6, 4.2, -3.4, 3.4], blend: 0.5, core: JET[1], shapes: gauntlet(side, 1.1),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? (q.y > 3.2 ? dull(q, 0.08) : jet(q, 0.06)) : q.tag === 'finger' ? (q.ny > 0.7 ? dull(q, -0.1) : jet(q, 0.14)) : jet(q, 0.1)),
});

const leg = (side) => () => ({
  K, box: [-4.4, 4.4, -13.2, 2.8, -4.4, 4.6], shell: 0.45, blend: 1, core: JET[0],
  shapes: [...thigh('hose', side, 0.98).map((s) => rucked(s, -10.6, 2.6, 0.2)), plate('plate', keeled(thigh('plate', side, 1.02)[0], 0.4, 1.4), 0.35, 0.36, (x, y, z) => max(-9.4 - y + abs(x) * 0.5, y + 3, 0.2 - z))],
  paint: (q) => (q.d > 0.2 ? 0 : q.tag === 'plate' ? (q.d > 0 ? 0 : edged(q, jet, dull, 0.42)) : q.d > 0 ? 0 : night(q, -0.12)),
});
/** Greaves with a keel down the shin, and a crescent of plate over the knee with its horns up. */
const calf = () => () => ({
  K, box: [-4, 4, -11.8, 6.2, -4.2, 5.6], blend: 0.8, core: JET[0], skin: 1.3,
  shapes: [
    ...shin('boot', 1.06),
    solid('plate', keeled(loft('plate', 'y', [[-10.6, 0, 0, 1.75, 1.9, 1.85], [-7.4, 0, 0, 1.9, 2.05, 2.1], [-3.8, 0, -0.1, 2.3, 2.3, 2.5], [0.6, 0, 0, 2.3, 2.5, 2.2]]), 0.7, 1.4), 0.3, (x, y, z) => max(-10.4 - y, y + 0.9 - abs(x) * 0.6 * (z > 0 ? 1 : 0))),
    solid('cop', keeled(ell('cop', [0, 0.8, 0.9], [2.3, 2.2, 2.1]), 0.5, 1.2), 0.2, (x, y, z) => 0.4 - z),
    { tag: 'moon', hard: true, d: (x, y, z) => max(hypot(x, y - 1.8) - 2.9, 2.5 - hypot(x, y - 3.1), abs(z - 2.9 + x * x * 0.14) - 0.45) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'moon') return dull(q, 0.2);
    if (q.tag === 'plate') return abs(q.y + 9.2) < 0.24 ? JET[0] : edged(q, jet, dull, 0.44);
    return q.tag === 'cop' ? jet(q, 0.1) : night(q, -0.1);
  },
});
/** Sabatons lapped to a long point. */
const foot = (side) => () => ({
  K, box: [-3.2, 3.2, -3, 2.8, -3.4, 7.4], blend: 0.7, core: JET[0], shapes: elfBoot(side, { toe: 6.4, wide: 1.1 }), skin: 1.4,
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sole') return JET[0];
    const row = (((q.z + 0.4) / 1.35) % 1 + 1) % 1;
    return q.z > 5.4 ? dull(q, 0.1) : row < 0.24 && q.z > 0.4 ? dull(q, -0.02) : jet(q, row > 0.84 ? -0.2 : 0.06);
  },
});

/* ------------------------------------------------------------ the sabre ------------------------------------------------------------ */

const [LONG, RISE] = [36, 1];
export const EDGE = [4, LONG + RISE];
/** A sabre for two hands, black but for its edge, a row of runes alight down the flat of it. */
const blade = () => {
  const s = sabre({ long: LONG, back: 6, wide: 1.5, grip: 9.5, disc: 2.7, steel: NIGHTSTEEL, spine: JET, dark: 0.36, runes: 2.6, keen: 0.72 });
  const [x0, x1, y0, y1, z0, z1] = s.box;
  return { ...s, K: 2.3, box: [x0, x1, y0 + RISE, y1 + RISE, z0, z1], shapes: s.shapes.map((o) => ({ ...o, d: (x, y, z) => o.d(x, y - RISE, z) })), paint: (q) => s.paint({ ...q, y: q.y - RISE }) };
};

/** Where the pieces that are the captain's own hang. */
export const GUARD_AT = { ear: [3.3, EAR[1] + 0.3, -0.9], plume: [0, 6.4, -5.4], cape: CAPE_AT, cap: CAP };
export const GUARD_PIECES = {
  chest, hips, skirts, cape, head, plume0: tail(0), plume1: tail(1), plume2: tail(2), pauldron: cap(true), mantle: cap(false), sabre: blade, ear: ear(), arm, fore, thigh: leg, shin: calf, foot, handR: () => hand(1), handL: () => hand(-1),
};

let form = null;
export function sunlessGuardForm() {
  return (form ||= joinCourt(GUARD_PIECES, ['chest', 'hips', 'skirts', 'cape', 'head', 'plume0', 'plume1', 'plume2', 'pauldron', 'sabre'], ['ear', 'mantle']));
}
