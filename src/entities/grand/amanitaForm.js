import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, toneAt, vnoise } from '../giantForm.js';
import { fist, lit, worked } from '../manForm.js';
import { BRASS, FLESH, GILLS, IRON, RED, SHINE, SPOT, brass, capC, capOf, flesh, gillC, iron, nub, shingles, sprout } from './sporePaint.js';

/**
 * Amanita, the Veiled Bride, carved in pieces. She is a toadstool, and was going to be married: a long pale stalk, and the gown is what a toadstool comes up in,
 * the torn white veil of it, in pleats to the floor and ragged where it has been on the floor too long, with the ring of it at her waist for an overskirt. A high
 * collar and long sleeves. Her cap is as wide as a cartwheel; and the gills have grown down from it over her face. A ring hangs on a ribbon at her breast: she was
 * to give it to somebody. One unit is AMANITA_U metres; +z is the way she faces. (How she goes about it: src/entities/grand/amanita.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const AMANITA_U = 0.035;
export const AMANITA_BONES = { hip: 28, waist: 1.2, neck: [0, 16.4, 0.5], shoulder: [3.9, 13, 0], arm: 10, grip: 10.6, wrist: 10.6, leg: [1.9, 0, 0], thigh: 12.9, shin: 12.9, sole: 2.2 };
const H = { hard: true };
const wrap = (v) => v - floor(v);
/** The veil a toadstool comes up in: white, and a little of the evening in the folds of it. */
const WHITE = [0x3a3034, 0x665a5a, 0x928682, 0xb8aea4, 0xd4ccbe, 0xeae4d6];
const SILVER = [0x14181c, 0x2c343a, 0x525e64, 0x84929a, 0xb8c6ca, 0xeaf2f0];
const white = (q, more = 0) => toneAt(WHITE, lit(q, more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 961) - 0.5) * 0.1, { base: 0.56, top: 0.2, front: 0.06, fold: 0.42, mottle: 0.06 }));
const ribbon = (q, more = 0) => toneAt(RED, lit(q, more + 0.06, { base: 0.5, top: 0.3, fold: 0.4, mottle: 0.06 }));
const skin = (q, more = 0) => flesh(q, more, [0x4a4048, 0x766a6c, 0xa09488, 0xc0b6a2, 0xd8d0ba, 0xece6d2]);

/* ------------------------------------------------------------ her head, and her cap ------------------------------------------------------------ */

export const CAP = capOf({ c: [0, 8.8, 0], r: [13.6, 6.6, 13.6], droop: 1.7, up: 1.5, n: 44, thick: 0.8, wob: 0.34, pow: 2.3 });
const SPOTS = [[0.2, 0.3, 1.5], [1.5, 0.42, 1.3], [2.9, 0.34, 1.6], [-1.2, 0.4, 1.4], [0.75, 0.64, 1.35], [-0.45, 0.62, 1.5], [-2.2, 0.62, 1.3], [2.1, 0.66, 1.2], [-1.6, 0.74, 1.1], [0.1, 0.84, 1], [1.25, 0.84, 0.9], [-0.9, 0.86, 1], [2.7, 0.84, 1], [-2.7, 0.86, 0.9], [1.9, 0.9, 0.7], [-1.9, 0.92, 0.7], [0.62, 0.93, 0.7], [-0.4, 0.93, 0.6]];
const EYE = 3.1;
const head = () => ({
  K: 2.2, box: [-15.4, 15, -4.4, 16.6, -15, 15], blend: 0.9, core: WHITE[1],
  shapes: [
    // A stalk, that swells where it is a face: no more nose to it than she needs, and a small mouth turned down.
    loft('skin', 'y', [[-4.4, 0, -0.4, 1.9, 1.9, 1.9], [-1.6, 0, -0.1, 2, 2.1, 2.1], [0.4, 0, 0, 2.9, 3.1, 2.8], [3, 0, 0, 3.7, 3.8, 3.5], [6.2, 0, 0, 3.5, 3.4, 3.4], [9, 0, 0, 2.9, 2.9, 2.9]]),
    path('skin', [[0, 3.8, 3.3], [0, 2.3, 4.1]], 0.45, 0.62), ...both((s) => ell('skin', [s * 2, 1.5, 2.3], [1.2, 1, 1.1])), ell('skin', [0, -0.3, 2.3], [1.1, 0.8, 0.9]),
    ...both((s) => ell('lid', [s * 1.75, EYE + 0.55, 3.15], [1.25, 0.62, 0.75], { hard: true, rot: [0.1, s * 0.4, s * -0.24] })), ...both((s) => ell('eye', [s * 1.75, EYE - 0.05, 3.15], [0.95, 0.5, 0.62], { hard: true, rot: [0, s * 0.4, s * -0.24] })),
    ...CAP.shapes(), ...CAP.spots(SPOTS), CAP.band('ribbon', 8.9, 0.75, 0.5),
    // The bow of it is at the side; and somebody has pinned two small ones there, for luck.
    ...[[-1, 0.35], [1, -0.35]].map(([s, r]) => ell('ribbon', [-13.3, 9.1 + s * 0.3, 4 + s * 2], [0.8, 1.2, 1.9], { hard: true, rot: [r, -0.3, 0] })), nub('ribbon', [-13.7, 9.2, 4], 0.85),
    ...both((s) => path('ribbon', [[-13.8, 8.8, 4 + s * 0.3], [-14.2, 6, 4 + s * 1.1], [-13.7, 3, 4 + s * 1.9]], 0.55, 0.5, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gill') return gillC(q, CAP, { ramp: [WHITE[1], WHITE[2], WHITE[3], WHITE[4], WHITE[4]] });
    if (tag === 'spot') return toneAt(SPOT, lit(q, 0.16, { base: 0.5, top: 0.3, fold: 0.4, mottle: 0.16 }));
    if (tag === 'ribbon') return white(q, 0.1);
    if (tag === 'cap') return CAP.out(x, z) > 0.97 && y < 9 ? RED[1] : capC(q, RED, 0.04);
    if (tag === 'eye') return SHINE[hypot(abs(x) - 1.6, y - EYE + 0.2) < 0.4 ? 4 : 2];
    if (tag === 'lid') return skin(q, -0.26);
    // What has run down from them is still wet; and her mouth.
    if (z > 1.5) {
      if (abs(abs(x) - 1.9 - 0.05 * (EYE - y)) < 0.3 && y < EYE - 0.3 && y > -0.2) return SHINE[1];
      if (abs(y - 0.75 + 0.22 * x * x) < 0.26 && abs(x) < 1) return 0x54202a;
      if (abs(y - EYE) < 1.3 && abs(abs(x) - 1.75) < 1.5) return skin(q, -0.24);
    }
    return skin(q, 0.3);
  },
});
/** What has grown down over her face from under the cap, from VEIL_AT of her head: as gills are, side by side and not quite touching. Shorter before her than behind. */
export const VEIL_AT = [0, 8, 0];
const STRIPS = 26;
const hangs = (x, z) => { const a = atan2(x, z); return -10.4 - 10 * clamp01((abs(a) - 1) / 1.5) ** 1.5 + 1.3 * sin(a * 9 + 1) * sin(a * 4) + 0.8 * abs(wrap((a / (2 * PI)) * STRIPS) - 0.5); };
const veil = () => ({
  K: 2.2, box: [-10.6, 10.6, -21.6, 1, -11, 10.6], blend: 0.2, core: WHITE[1],
  shapes: [{ tag: 'veil', hard: true, d: (x, y, z) => {
    const a = (atan2(x, z) / (2 * PI)) * STRIPS;
    const r = hypot(x, z);
    const w = abs(wrap(a) - 0.5) * 2;
    // (Gathered at the top; further down there is a gap between each and the next, and one can see in.)
    const gap = 1.04 - (abs(a) < 3.4 ? 0.66 : 0.44) * clamp01((-0.6 - y) / 2.4) + 0.08 * sin(floor(a) * 4);
    return max(abs(r - 5.5 - 0.15 * -y - 0.5 * (1 - w)) - 0.42, (w - gap) * r * 0.12, hangs(x, z) - y, y - 0.6);
  } }],
  paint(q) {
    if (q.d > 0) return 0;
    const w = abs(wrap((atan2(q.x, q.z) / (2 * PI)) * STRIPS) - 0.5) * 2;
    if (q.y < hangs(q.x, q.z) + 1) return WHITE[5];
    return hypot(q.x, q.z) < 5.4 - 0.15 * q.y ? WHITE[2] : white(q, 0.16 - 0.22 * w * w + 0.006 * q.y);
  },
});

/* ------------------------------------------------------------ her gown ------------------------------------------------------------ */

const TRUNK = loft('gown', 'y', [[-3.4, 0, 0, 3.9, 3.3, 3.3], [-0.4, 0, 0, 3.1, 2.7, 2.7], [3, 0, 0, 3.4, 2.9, 2.8], [7.4, 0, 0.1, 3.9, 3.2, 3.1], [11, 0, 0, 4, 3, 3.1], [13.4, 0, -0.1, 3, 2.5, 2.6], [15.6, 0, 0, 2.2, 2.2, 2.2]]);
const PLEAT = 26;
const pleated = worked(TRUNK, (x, y, z) => 0.2 * sin(atan2(x, z) * PLEAT));
/** Scales of it lie over her shoulders as they do down a stalk. */
const CAPE = shingles('scale', TRUNK, [[14.6, 3.4, 11], [12.2, 3.4, 12], [9.8, 3.2, 13]], { seed: 4, lift: 1.3, thick: 0.5 });
const chest = () => ({
  K: 2.3, box: [-7, 7, -3.8, 21, -7.4, 6.6], blend: 0.5, core: WHITE[0],
  shapes: [
    pleated, CAPE.shape, ...both((s) => ell('puff', [s * 4.3, 12.6, 0], [1.9, 2.1, 2.1], H)),
    // A collar that stands up behind her head, goffered, and open in front.
    { tag: 'collar', hard: true, d: (x, y, z) => { const a = atan2(x, z); const r = hypot(x, z + 0.2); return max(abs(r - 2.9 - 0.34 * (y - 13.4) - 0.34 * sin(a * 18)) - 0.42, 13.2 - y, y - 15.4 - 4 * clamp01((abs(a) - 0.5) / 1.4) - 0.3 * cos(a * 18)); } },
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.5) - 0.55, abs(y + 0.4 - 0.1 * sin(atan2(x, z) * 9)) - 1.25) },
    // The ribbon that the ring is on.
    { tag: 'ribbon', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.5) - 0.5, abs(abs(x) - 0.5 * (y - RING_Y)) - 0.5, y - 14, RING_Y - 0.4 - y, 0.5 - z) }, nub('ribbon', [0, RING_Y, 4.7], 0.7),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'sash' || tag === 'ribbon') return ribbon(q, 0.08);
    if (tag === 'collar') return y > 15 + 4 * clamp01((abs(atan2(x, z)) - 0.5) / 1.4) - 0.3 ? WHITE[5] : white(q, 0.16 * sin(atan2(x, z) * 18) + 0.02);
    if (tag === 'scale') { const [t, c, , r] = CAPE.at(x, y, z); return t > 0.84 ? WHITE[5] : white(q, 0.1 - 0.26 * (t < 0.2) + 0.1 * (vnoise(c * 1.7, r, 3, 963) - 0.5)); }
    if (tag === 'puff') return white(q, 0.1 * sin(atan2(x - (x > 0 ? 4.3 : -4.3), y - 12.6) * 12) + 0.04);
    return white(q, 0.14 * sin(atan2(x, z) * PLEAT));
  },
});
const RING_Y = 9;
export const RING_AT = [0, RING_Y, 4.7];
/** The ring: for a finger that was never found that it would go on. */
const band = () => ({ K: 3.2, box: [-1.8, 1.8, -3, 0.6, -1, 1], blend: 0.1, core: BRASS[1], shapes: [hoop('gold', [0, -1.5, 0], 1.1, 0.34, 'z', H), ell('stone', [0, -2.6, 0.1], [0.55, 0.46, 0.5], H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'stone' ? SHINE[3] : brass(q, 0.16)) });

const hips = () => ({ K: 1.5, box: [-5.4, 5.4, -6, 2.6, -5, 5], blend: 0.5, core: WHITE[0], shapes: [loft('gown', 'y', [[-6, 0, 0, 4.4, 3.8, 4], [-1, 0, 0, 3.9, 3.3, 3.4], [2.4, 0, 0, 3.1, 2.7, 2.7]])], paint: (q) => (q.d > 0 ? 0 : white(q, -0.1)) });

const HEM = -27.4;
const BELL = loft('gown', 'y', [[HEM - 1, 0, -2, 11.6, 9.6, 12.6], [-23, 0, -1.3, 9.9, 8.4, 10.4], [-16, 0, -0.6, 7.9, 6.9, 8], [-9, 0, -0.1, 6.2, 5.3, 5.8], [-3, 0, 0, 4.5, 3.8, 4], [1.6, 0, 0, 3.3, 2.9, 2.9]]);
const FOLDS = 15;
const foldAt = (x, z) => { const a = atan2(x, z); return 0.7 * sin(a * FOLDS) + 0.3 * sin(a * 6 + 1); };
const HUNG = worked(BELL, (x, y, z) => foldAt(x, z) * clamp01((-y - 1) / 14));
const torn = (x, z) => { const a = atan2(x, z); return HEM + 0.2 + 1.5 * max(0, vnoise(a * 5, 0, 1, 965) - 0.4) + 0.4 * sin(a * 11); };
/** The ring of a toadstool, that is left round the stalk of it when it opens: here it is an overskirt, and gilled beneath. */
const ringAt = (x, z) => { const a = atan2(x, z); return -10.4 - 1.1 * sin(a * 4 + 0.6) - 0.7 * sin(a * 9); };
const OVER = loft('over', 'y', [[-14, 0, -0.3, 10.6, 9.4, 10.6], [-9, 0, -0.1, 8.6, 7.6, 8.4], [-4, 0, 0, 6.2, 5.3, 5.8], [-0.6, 0, 0, 4.1, 3.6, 3.7], [1.8, 0, 0, 3.4, 3, 3]]);
const GOFFER = 30;
const OVERS = worked(OVER, (x, y, z) => 0.34 * sin(atan2(x, z) * GOFFER) * clamp01((-y) / 6));
/** And the cup it came up out of is still round the foot of it, in scales. */
const CUP = shingles('scale', BELL, [[-19.4, 3.6, 15], [-22.6, 4.2, 17]], { seed: 7, lift: 1.7, thick: 0.62, from: HEM });
const LUCK = [[0.62, 2.6, 1.5], [0.8, 1.7, 1], [-0.9, 2.2, 1.3], [2.3, 2.8, 1.6], [2.5, 1.7, 1.1], [-2.2, 2, 1.2]];
const skirts = () => ({
  K: 1.85, box: [-14.4, 14.4, HEM - 0.3, 2, -16, 12.6], blend: 0.2, core: WHITE[0],
  shapes: [
    { tag: 'gown', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.56, y - 1.2, torn(x, z) - y) },
    { tag: 'over', hard: true, d: (x, y, z) => max(abs(OVERS.d(x, y, z)) - 0.5, y - 1.4, ringAt(x, z) - y) },
    CUP.shape,
    // It has stood so long in one place that there are some growing on it.
    ...LUCK.flatMap(([a, h, r]) => { const at = (k) => { let t = 6; for (let i = 0; i < 40 && BELL.d(t * sin(a), k, t * cos(a) - 2) < 0.9; i++) t += 0.25; return [t * sin(a), k, t * cos(a) - 2]; }; return sprout(at(-24.6), [sin(a), 1.5, cos(a)], h, r, 'toad'); }),
    // The tails of her sash.
    ...both((s) => ({ tag: 'sash', hard: true, d: (x, y, z) => max(abs(OVERS.d(x, y, z) - 0.85) - 0.45, z, abs(x - s * (0.8 - 0.14 * y)) - 1, y - 0.5, (s > 0 ? -9.6 : -8) + 0.6 * abs(x - s * (0.8 - 0.14 * y)) - y) })), ...both((s) => ell('sash', [s * 1.9, 0.2, -4.6], [2, 1.35, 0.8], { hard: true, rot: [0, 0, s * 0.4] })), nub('sash', [0, 0, -4.8], [0.85, 0.9, 0.8]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    if (tag === 'sash') return ribbon(q, 0.04);
    if (tag === 'stem') return FLESH[4];
    if (tag === 'toad') return vnoise(x * 1.6, y * 1.6, z * 1.6, 967) > 0.66 ? SPOT[4] : toneAt(RED, lit(q, 0.12));
    if (tag === 'over') {
      if (OVERS.d(x, y, z) < -0.1) return sin(a * GOFFER) > 0 ? WHITE[2] : WHITE[1];
      return y < ringAt(x, z) + 0.85 ? WHITE[5] : white(q, 0.13 * sin(a * GOFFER) + 0.1);
    }
    // The floor has come up it a little way.
    const soiled = clamp01((HEM + 4.6 + 2 * vnoise(a * 4, 1, 1, 969) - y) / 5);
    const mud = soiled > 0.35 && vnoise(x * 1.3, y * 0.7, z * 1.3, 971) < soiled * 0.62;
    if (tag === 'scale') { const [t, c, , r] = CUP.at(x, y, z); return mud && t > 0.5 ? GILLS[1] : t > 0.86 ? WHITE[4] : white(q, 0.12 - 0.16 * (t < 0.16) + 0.1 * (vnoise(c * 1.9, r, 3, 973) - 0.5) - 0.1 * soiled); }
    if (HUNG.d(x, y, z) < -0.14) return WHITE[1];
    return mud ? GILLS[2] : y > ringAt(x, z) - 1.4 && y < -6 ? white(q, -0.2) : white(q, 0.13 * foldAt(x, z) + 0.1 - 0.1 * soiled);
  },
});

/* ------------------------------------------------------------ arms, hands, feet ------------------------------------------------------------ */

const arm = () => ({
  K: 2.3, box: [-2.9, 2.9, -11.2, 2.8, -2.9, 2.9], blend: 0.5, core: WHITE[0],
  shapes: [worked(loft('gown', 'y', [[-10.8, 0, 0, 1.25, 1.3, 1.3], [-6, 0, 0, 1.35, 1.4, 1.4], [-1, 0, 0, 1.75, 1.8, 1.8], [1.6, 0, 0, 1.7, 1.8, 1.8]]), (x, y, z) => 0.14 * sin(atan2(x, z) * 9 + y * 0.3)), hoop('ribbon', [0, -4.4, 0], 1.4, 0.42, 'y', { h: 0.9, hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ribbon' ? ribbon(q, 0.06) : white(q, 0.12 * sin(atan2(q.x, q.z) * 9 + q.y * 0.3))),
});
/** Close to the wrist; and from the elbow another over it, gilled, that hangs open as far as her fingers. */
const CUFF = 14;
const cuffAt = (z) => -7.4 - 3.4 * clamp01((1.5 - z) / 5);
const fore = () => ({
  K: 2.2, box: [-4.2, 4.2, -12.2, 2, -5, 4], blend: 0.5, core: WHITE[0],
  shapes: [
    loft('gown', 'y', [[-10, 0, 0, 0.98, 1.05, 1.05], [-4, 0, 0, 1.15, 1.2, 1.2], [1, 0, 0, 1.25, 1.35, 1.35]]),
    { tag: 'cuff', hard: true, d: (x, y, z) => { const k = clamp01(-y / 9); return max(abs(hypot(x, z + 0.9 * k) - 1.5 - 1.9 * k * k - 0.26 * sin(atan2(x, z + 0.9 * k) * CUFF) * k) - 0.42, y - 0.8, cuffAt(z) - 0.3 * sin(atan2(x, z) * CUFF) - y); } },
    hoop('ribbon', [0, 0.2, 0], 1.45, 0.4, 'y', { h: 0.9, hard: true }), ...[-8.6, -9.4].map((y) => hoop('gown', [0, y, 0], 1.05, 0.3, 'y', H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ribbon') return ribbon(q, 0.06);
    if (q.tag !== 'cuff') return white(q);
    const k = clamp01(-q.y / 9), a = atan2(q.x, q.z + 0.9 * k);
    return hypot(q.x, q.z + 0.9 * k) < 1.4 + 1.9 * k * k ? WHITE[1 + (sin(a * CUFF) > 0)] : q.y < cuffAt(q.z) + 0.8 ? WHITE[5] : white(q, 0.16 * sin(a * CUFF) + 0.04);
  },
});
const hand = (s) => () => ({ K: 2.4, box: [-2.6, 2.6, -5, 2.3, -3, 3], blend: 0.5, core: FLESH[0], shapes: fist(s, 0.95).map((f) => (f.tag === 'finger' ? f : { ...f, tag: 'skin' })), paint: (q) => (q.d > 0 ? 0 : skin(q, q.tag === 'finger' ? 0.14 : 0)) });
const thigh = () => ({ K: 1.2, box: [-2.4, 2.4, -13.6, 2, -2.4, 2.4], blend: 0.5, core: WHITE[0], shapes: [loft('gown', 'y', [[-13, 0, 0, 1.3, 1.35, 1.3], [1, 0, 0, 1.8, 1.8, 1.8]])], paint: (q) => (q.d > 0 ? 0 : WHITE[2]) });
const shin = () => ({ K: 1.4, box: [-2.2, 2.2, -13.4, 2, -2.2, 2.2], blend: 0.5, core: WHITE[0], shapes: [loft('gown', 'y', [[-12.6, 0, 0, 1, 1, 1], [0.8, 0, 0, 1.3, 1.35, 1.3]])], paint: (q) => (q.d > 0 ? 0 : WHITE[3]) });
/** White slippers, each with a red bow. */
const foot = () => ({
  K: 2, box: [-2.2, 2.2, -2.3, 1.8, -2.6, 5.6], blend: 0.6, core: WHITE[0],
  shapes: [path('shoe', [[0, 1.2, 0], [0, -0.7, 0]], 1, 1.1), { ...path('shoe', [[0, -1, -1], [0, -1.1, 1.6], [0, -1.5, 4.8]], 1.3, 0.5), tag: 'shoe' }, ell('bow', [0, -0.1, 2], [1, 0.5, 0.5], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bow' ? RED[4] : q.y < -1.8 ? GILLS[1] : white(q)),
});

/* ------------------------------------------------------------ what she brought for the wedding ------------------------------------------------------------ */

/** A knife for a cake, as long as the cake was to be high: its point, how far its edge is out, and where it is held (along +y, its edge to +z). */
export const KNIFE = { point: 22.4, edge: 1.7, butt: -3.4 };
const knife = () => ({
  K: 2.3, box: [-1.8, 1.8, KNIFE.butt - 0.6, 23, -2.4, 3.4], blend: 0.2, core: SILVER[1],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => {
      const t = clamp01((y - 3) / (KNIFE.point - 3));
      const edge = 1.05 + 0.75 * sin(min(1, t * 1.1) * PI * 0.62) - 2.6 * clamp01((t - 0.9) / 0.1) ** 2 + 0.16 * (wrap(y * 0.8) - 0.5), back = -0.85 - 0.3 * t + 0.5 * clamp01((t - 0.93) / 0.07);
      return max((abs(x) - 0.42 + 0.26 * clamp01((z + 0.2) / 1.6)) * 1.2, z - edge, back - z, y - KNIFE.point, 2.9 - y);
    } },
    path('pearl', [[0, KNIFE.butt + 0.4, -0.3], [0, -1, 0.1], [0, 2.2, 0]], 0.72, 0.62, H), nub('gold', [0, KNIFE.butt, -0.4], 0.85), hoop('gold', [0, 2.6, 0], 0.55, 0.42, 'y', { h: 0.9, hard: true }), hoop('gold', [0, -1.9, 0], 0.62, 0.24, 'y', H),
    // A bow on it, as there has to be.
    ...both((s) => ell('bow', [0, 3.5 + s * 0.1, s * 1.1 - 0.1], [0.62, 0.6, 1.1], { hard: true, rot: [s * 0.4, 0, 0] })), nub('bow', [0, 3.4, 0], [0.78, 0.6, 0.6]), ...both((s) => path('bow', [[0.3 * s, 3, -0.4], [0.9 * s, 1, -1.3], [0.7 * s, -1, -1.9]], 0.36, 0.28, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bow') return ribbon(q, 0.1);
    if (tag === 'gold') return brass(q, 0.1);
    if (tag === 'pearl') return toneAt(WHITE, lit(q, 0.16 + 0.16 * sin(y * 2.2)));
    const t = (y - 3) / (KNIFE.point - 3);
    if (z > 0.6 + 0.7 * sin(min(1, t * 1.1) * PI * 0.62)) return SILVER[5];
    // Chased down the back of it: a sprig, for the two of them.
    if (abs(x) > 0.2 && z < 0.5 && y > 4.6 && y < 17 && abs(z + 0.2 - 0.42 * sin(y * 1.1)) < 0.26) return SILVER[2];
    return toneAt(SILVER, lit(q, 0.08 + 0.1 * sin(y * 0.5 + z), { base: 0.54, top: 0.2, front: 0.06, fold: 0.3, mottle: 0.06 }));
  },
});
/** A toadstool that comes up where she says: `b`: how it bends, `h` how high, `r` how wide. */
const toadOf = (h, r, b, n) => () => {
  const C = capOf({ c: [b, h - r * 0.35, 0], r: [r, r * 0.72, r], droop: 0.5, up: 0.6, n: 20, thick: 0.6, wob: 0.16 });
  return {
    K: 1.8, box: [-r - 2, r + 2 + b, -1, h + r * 0.6 + 1, -r - 1.6, r + 1.6], blend: 0.5, core: WHITE[1],
    shapes: [
      path('stem', [[0, -1, 0], [b * 0.2, h * 0.4, 0], [b, h - r * 0.3, 0]], r * 0.3, r * 0.2), ell('stem', [0, 0.3, 0], [r * 0.46, 1.3, r * 0.46]),
      { tag: 'frill', hard: true, d: (x, y, z) => max(abs(hypot(x - b * 0.6, z) - r * 0.26 - 0.34 * (h * 0.66 - y)) - 0.4, abs(y - h * 0.62) - 0.8) }, ...C.shapes(),
      ...C.spots([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i * 2.4 + n, 0.2 + 0.085 * i, r * (0.19 - 0.008 * i)])),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'cap' ? capC(q, RED, 0.12) : q.tag === 'spot' ? SPOT[4] : q.tag === 'gill' ? gillC(q, C, { ramp: [WHITE[1], WHITE[2], WHITE[3], WHITE[4], WHITE[4]] }) : q.tag === 'frill' ? WHITE[4] : skin(q, 0.04)),
  };
};
/** What a bride has in her hand: white ones and red, tied. It is held by the stalks of it, and they go down from there. */
const posy = (p, r, red) => { const C = capOf({ c: p, r: [r, r * 0.75, r], droop: 0.3, up: 0.3, n: 14, thick: 0.45, wob: 0.1 }); return { C, red, shapes: () => C.shapes().map((s) => ({ ...s, tag: `${s.tag}${red ? 'r' : 'w'}` })), spots: red ? C.spots([0, 1, 2, 3, 4].map((i) => [i * 2.5, 0.25 + 0.14 * i, r * 0.17]), 'spot') : [] }; };
const bunch = (list, more = []) => ({
  K: 2, box: [-5.4, 5.4, -5.6, 9, -5.4, 5.4], blend: 0.2, core: WHITE[1],
  shapes: [
    ...list.flatMap(([p, r, red]) => { const o = posy(p, r, red); return [path('stem', [[0, -1, 0], [p[0], p[1] + 0.2, p[2]]], 0.5, r * 0.28, H), ...o.shapes(), ...o.spots]; }),
    ...[0, 1, 2, 3, 4].map((i) => path('stem', [[0, 0, 0], [sin(i * 1.3) * 1.1, -4.4 - (i % 3) * 0.4, cos(i * 1.3) * 1.1]], 0.45, 0.4, H)),
    hoop('bow', [0, -0.3, 0], 0.9, 0.5, 'y', { h: 1.6, hard: true }), ...both((s) => ell('bow', [s * 1.5, -0.2, 1.2], [1.4, 0.85, 0.6], { hard: true, rot: [0, 0, s * 0.4] })), ...both((s) => path('bow', [[s * 0.4, -0.6, 1.3], [s * 1.2, -3, 1.9], [s * 0.9, -5, 1.6]], 0.42, 0.3, H)), ...more,
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    return tag === 'bow' ? ribbon(q, 0.1) : tag === 'spot' ? SPOT[4] : tag === 'capr' ? toneAt(RED, lit(q, 0.16)) : tag === 'capw' ? white(q, 0.16) : tag[0] === 'g' ? WHITE[q.shape % 2 ? 2 : 1] : tag === 'frill' ? (sin(atan2(q.x, q.z) * 14) > 0 ? WHITE[4] : WHITE[2]) : FLESH[3];
  },
});
const FRILL = { tag: 'frill', hard: true, d: (x, y, z) => max(abs(y - 1.4 - 0.42 * hypot(x, z) - 0.3 * sin(atan2(x, z) * 14)) - 0.4, hypot(x, z) - 4.3) };
const bouquet = () => bunch([[[0, 6.4, 0], 2.1, true], [[2.6, 4.8, 1.2], 1.7, false], [[-2.5, 5, 1], 1.8, false], [[0.4, 4.6, 3], 1.7, true], [[-0.6, 4.8, -2.8], 1.8, false], [[2.2, 5.2, -1.8], 1.4, true], [[-2.5, 4.6, -1.6], 1.4, true]], [FRILL]);
const sprig = () => bunch([[[0, 4.6, 0], 2.2, true], [[1.9, 3.1, 0.9], 1.3, false], [[-1.7, 3.3, 0.7], 1.3, false], [[0.1, 3, -1.9], 1.4, false]]);

/** Where the bouquet is when it is not in her hand: in her sash, at her left side. */
export const BELTED = [-4.6, -1.6, 2.6];
let form = null;
export function amanitaForm() {
  return (form ||= joinForms([], AMANITA_U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['veil', () => carveForm(veil())], ['ring', () => carveForm(band())],
    ['armR', () => carveForm(arm()), { twin: 'armL' }], ['foreR', () => carveForm(fore()), { twin: 'foreL' }], ['handR', () => carveForm(hand(1)())], ['handL', () => carveForm(hand(-1)())],
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
    ['knife', () => carveForm(knife())], ['bouquet', () => carveForm(bouquet())], ['sprig', () => carveForm(sprig())], ['toad0', () => carveForm(toadOf(13, 5.2, 0.8, 0)())], ['toad1', () => carveForm(toadOf(9, 4, 1, 2)())], ['toad2', () => carveForm(toadOf(6, 2.9, -0.5, 4)())],
  ]));
}
