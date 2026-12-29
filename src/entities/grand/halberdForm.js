import { carveForm, clamp01, ell, hoop, horn, joinForms, loft, pair, path, slab, toneAt, web } from '../giantForm.js';
import { cloth, lit, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { gauntlet, keeled, lapped, mail, solid, steel } from '../plateForm.js';
import { SILVER, garnet, jet, silver, wave } from './housePaint.js';

/**
 * The Castle Halberdier, carved in pieces over the kit's man: fourteen feet of black plate, fluted from the waist out like a shell and turned over
 * in silver at every edge, a tabard of the house's red down the front and the back of it, thorns on its shoulders and a bat's wings of iron on its helm.
 * There is a man in it. One sees his eyes, for he has not shut them in three hundred years; and all of his face, if he puts his visor up.
 *
 * He keeps the doors: the keys to them are at his belt, and his halberd's blade is as big as one and has a keyhole in it. A bat sleeps on the beak of that.
 * One unit is HALB_U metres; +z is the way he faces, the halberd is on +x.
 */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
export const HALB_U = 0.041;
export const HALB_BONES = { hip: 27, waist: 1.6, neck: [0, 15.4, 0.6], shoulder: [9.2, 12.2, -0.2], arm: 9.4, grip: 10.2, wrist: 10.2, leg: [4.2, 0, 0], thigh: 12.6, shin: 11.6, sole: 2.8 };
/** Where the rest of what moves hangs: from his chest, his hips, his head. */
export const HALB_AT = { pauldron: [9.6, 12.6, -0.2], tasset: [4.6, -2, 0.2], keys: [-7.9, 0.2, 3.2], jaw: [0, 2.2, -0.6], visor: [0, 6.2, -0.2], plume: [0, 11, -3.6] };
const K = 1.6;
const FINE = 1.95;
const H = { hard: true };

/* ------------------------------------------------------------ what it is made of ------------------------------------------------------------ */

const IRON = [0x0a0b11, 0x171923, 0x282b39, 0x3d4256, 0x5e657e, 0x99a2bd];
/** The red of the house, as it is after so long: the game's light makes a deep one of a black one, and a pink one of a red one. */
const OX = [0x180206, 0x30050d, 0x4a0913, 0x660d1b, 0x851426, 0xad2636];
const PALE = [0x2a2430, 0x4c434f, 0x766b76, 0xa2969d, 0xcabfc0, 0xe6dcd8];
const HIDE = [0x0f090b, 0x20130f, 0x36201a, 0x523227, 0x77503e, 0x9c725a];
const OAK = [0x120a0a, 0x241414, 0x382020, 0x503030];
const lights = (list) => list.map((c) => c | GLOW);
const EYES = lights([0xfff6dc, 0xffb070, 0xff3020, 0xa80a18]);

const iron = (q, more = 0) => steel(IRON, q, more);
const ox = (q, more = 0) => cloth(OX, q, more, { base: 0.5, top: 0.26, front: 0.06, fold: 0.4, mottle: 0.07 });
/** The flutes of it, `u` across them: a dark line, and a ridge that has the light. */
const fluted = (q, u, step, more = 0) => { const w = wave(u, step); return w < 0.26 ? IRON[1] : iron(q, more + (w > 0.72 ? 0.14 : 0)); };
/** A plate, turned over at the edge in silver, with a dark line inside that. */
const rimmed = (q, face, w = 0.55) => { const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9; return q.shape.deep?.(q.x, q.y, q.z) > 1 ? IRON[0] : e < w ? silver(q, 0.1) : e < w + 0.4 ? IRON[0] : face; };
/** The bat of the house, spread `r` to either side: below zero in it. */
const device = (x, y, r) => {
  const [u, v] = [abs(x) / r, y / (r * 0.8)];
  const top = 0.55 * sin(min(1, u * 1.4) * 2) - max(0, u - 0.55) * 0.7;
  const low = -0.24 - 0.22 * abs(sin(u * 7.5)) + u * 0.24;
  return min(max(u - 1, v - top, low - v), max(u - 0.17, v - 0.7, -0.95 - v));
};

/** And the thorn of it: three, on one stem, out of the same root. */
const thorn = (x, y) => {
  const u = abs(x);
  const t = clamp01((y + 3) / 7);
  return min(max(u - 0.95 * (1 - (y + 4) / 10), -4 - y, y - 6), max(abs(u - 0.7 - 2.9 * t ** 1.6) - 0.85 * (1 - t) - 0.1, -3 - y, y - 4), max(u - 2.3, abs(y + 4) - 0.55));
};

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('mail', 'y', [[-2.8, 0, 0, 6, 4.4, 4.2], [0, 0, 0.1, 5.8, 4.4, 4], [3, 0, 0.2, 6.6, 5.2, 4.4], [6.5, 0, 0.2, 8, 5.9, 5], [9.5, 0, 0, 8.7, 5.7, 5.2], [11.8, 0, -0.2, 8, 4.6, 4.8], [13.4, 0, -0.3, 5.6, 3.4, 3.8], [14.8, 0, -0.2, 3, 2.6, 2.8]]);
/** The flutes of it go out from the waist, like those of a shell. */
const FAN = 0.15;
const fan = (x, y) => atan2(abs(x), y + 11);
const BREAST = keeled(TRUNK, 0.9, 2.4);
/** How far from the middle the tabard goes. */
const bib = (y) => 3.3 + 0.1 * max(0, 12 - y);
const THROAT = loft('collar', 'y', [[11, 0, 0, 7, 5.4, 5.4], [13.4, 0, 0.2, 5.2, 4.9, 4.7], [17, 0, 0.4, 4.9, 5.2, 4.9]]);
const COLLAR = lapped(THROAT, 1.9, 0.3, { from: 12 });
const brim = (x, z) => 15 + 0.9 * (1 - cos(atan2(x, z)));
const chest = () => ({
  K: 1.45, box: [-10.4, 10.4, -3.8, 17.4, -8, 11.2], blend: 0.8, core: IRON[1],
  shapes: [
    TRUNK,
    solid('plack', BREAST, 0.9, (x, y) => max(y - 6.6 + abs(x) * 0.34, -1.6 - y)),
    solid('breast', BREAST, 1.3, (x, y, z) => max(y - 12.6 + max(0, 3.4 - abs(x)) * 0.4, 5 - abs(x) * 0.3 * (z > 0 ? 1 : 0.4) - y, abs(x) - 8.6)),
    { tag: 'tabard', hard: true, d: (x, y, z) => max(abs(BREAST.d(x, y, z) - 1.95 - 0.12 * sin(x * 1.6 + 0.6)) - 0.4, abs(x) - bib(y), y - 13, -3.4 - y, 1.4 - abs(z)) },
    { tag: 'collar', hard: true, lame: COLLAR.lame, d: (x, y, z) => max(abs(COLLAR.d(x, y, z)) - 0.42, y - brim(x, z), 11.4 - y) },
    // His lord's stone, on a chain from one shoulder to the other.
    ...Array.from({ length: 15 }, (_, i) => { const t = (i - 7) / 7; return ell('chain', [7.9 * t, 7.6 + 4.4 * t * t, 9.1 - 4.1 * t * t], i % 2 ? [0.85, 0.5, 0.4] : [0.55, 0.62, 0.62], { hard: true, rot: [0, 0, 0.7 * t] }); }),
    hoop('chain', [0, 6.5, 9], 1.55, 0.5, 'z', H), ell('gem', [0, 6.5, 9.1], [1.3, 1.3, 0.8], H), pair(path('chain', [[1.4, 6.9, 9], [2.6, 7.7, 9], [3, 6.7, 8.8]], 0.45, 0.24, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return garnet(q, -0.14);
    if (tag === 'chain') return silver(q, 0.16);
    if (tag === 'collar') { const e = brim(x, z) - y; return e < 0.6 ? silver(q, 0.12) : THROAT.d(x, y, z) < -0.2 ? IRON[0] : q.shape.lame(x, y, z) < 0.2 ? IRON[0] : iron(q, q.shape.lame(x, y, z) > 0.78 ? 0.18 : 0.02); }
    if (tag === 'tabard') { const e = bib(y) - abs(x); return e < 0.6 ? silver(q, 0.06) : e > 1.1 && e < 1.45 ? SILVER[2] : ox(q, 0.14 * sin(x * 1.6 + 0.6)); }
    if (tag === 'mail') return mail(IRON, q);
    return rimmed(q, fluted(q, fan(x, y), FAN));
  },
});

const FAULD = loft('fauld', 'y', [[-7, 0, -0.2, 8, 6.2, 6], [-3, 0, 0, 7.4, 5.7, 5.5], [2.4, 0, 0, 6.2, 4.8, 4.5]]);
const LAMES = lapped(FAULD, 2.2, 0.5, { from: -0.4 });
const hips = () => ({
  K: 1.5, box: [-9.6, 9.6, -7, 2.8, -8.4, 9.8], blend: 0.6, core: IRON[1],
  shapes: [
    loft('mail', 'y', [[-6.6, 0, 0, 6.6, 3.8, 4], [-3, 0, 0, 6.6, 4.2, 4.4], [2, 0, 0, 5.8, 4.2, 4]]),
    { tag: 'fauld', hard: true, lame: LAMES.lame, d: (x, y, z) => max(LAMES.d(x, y, z) - 0.1, -6.2 + 1.7 * clamp01(1 - abs(x) / 4) - y, y - 2) },
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(FAULD.d(x, y, z) - 1.6) - 0.5, abs(y - 0.6) - 1.15) }, ...[-2.6, -1.9, 1.9, 2.6].map((a) => ell('stud', [8.2 * sin(a), 0.6, 7 * cos(a)], [0.6, 0.6, 0.6], H)),
    { tag: 'bat', hard: true, d: (x, y, z) => max(device(x, y - 0.5, 4.4) * 1.6, abs(z - 7.7 + 0.05 * x * x) - 0.62) }, ell('gem', [0, 0.7, 8.3], [0.7, 0.8, 0.6], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return garnet(q, -0.14);
    if (tag === 'bat' || tag === 'stud') return silver(q, 0.14);
    if (tag === 'belt') return abs(y - 0.6) > 0.75 ? SILVER[2] : jet(q, 0.1);
    if (tag === 'mail') return mail(IRON, q);
    const v = q.shape.lame(x, y, z);
    return y < -4.4 + 1.7 * clamp01(1 - abs(x) / 4) ? silver(q, 0.04) : v < 0.2 ? IRON[0] : iron(q, v > 0.7 ? 0.14 : 0);
  },
});

/** The tabard, from his belt to under his knees: ahead and behind; cut in tongues, and hemmed. */
const SWAY = loft('cloth', 'y', [[-24, 0, -0.2, 11, 8.6, 9], [-12, 0, -0.1, 10, 7.9, 7.8], [-5, 0, 0, 9.2, 7.5, 7.2], [2, 0, 0, 7.6, 6.2, 5.8]]);
const side = (y) => 4.6 + 0.085 * max(0, -y);
const tongue = (x, y) => { const u = abs(((x / side(y)) * 1.5 + 9.5) % 1 - 0.5) * 2; return -22.6 + 3.4 * u ** 1.4; };
const FOLDS = (x, y) => 0.34 * sin(x * 1.35 + 0.5) * clamp01(-y / 8);
/** `s`: 1 the one before him, -1 the one behind. */
const flap = (s) => () => ({
  K, box: [-7.4, 7.4, -23.4, 1.4, s > 0 ? 2 : -10.6, s > 0 ? 10.2 : -2], blend: 0.2, core: OX[0],
  shapes: [{ tag: 'cloth', hard: true, d: (x, y, z) => max(abs(SWAY.d(x, y, z) - FOLDS(x, y)) - 0.42, abs(x) - side(y), tongue(x, y) - y, y - 0.8, 2 - z * s) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const e = min(side(y) - abs(x), (y - tongue(x, y)) * 0.8);
    if (SWAY.d(x, y, z) - FOLDS(x, y) < -0.16 && q.nz * s < 0) return OX[1];
    if (e < 0.75) return silver(q, 0.04);
    if (e > 1.35 && e < 1.7) return SILVER[2];
    if (thorn(x, y + 13) < 0) return silver(q, 0.1);
    return ox(q, 0.18 * sin(x * 1.35 + 0.5) + 0.1 * clamp01(-y / 20) - 0.05);
  },
});

/** Over his thigh, outside and before: four lames, to a point. (Carved for his right.) */
const WRAP = lapped(loft('tasset', 'y', [[-12, 0, 0.1, 4.9, 5, 4.6], [-5, 0, 0, 4.8, 4.9, 4.5], [0.4, 0, 0, 4.2, 4.3, 4]]), 2.7, 0.42, { from: -0.8 });
const wrapAt = (x, z) => atan2(x, z) - 0.8;
const tasset = () => ({
  K, box: [-3, 6.2, -11.8, 1, -4, 6.4], blend: 0.2, core: IRON[0],
  shapes: [{ tag: 'tasset', hard: true, lame: WRAP.lame, d: (x, y, z) => { const a = wrapAt(x, z); return max(abs(WRAP.d(x, y, z)) - 0.42, (abs(a) - 0.98) * 3.4, -11 + 4.4 * a * a - y, y - 0.4); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = wrapAt(x, z);
    if (WRAP.d(x, y, z) < -0.2) return IRON[0];
    const v = q.shape.lame(x, y, z);
    if ((0.98 - abs(a)) * 4.4 < 0.6 || y + 11 - 4.4 * a * a < 0.7) return silver(q, 0.08);
    return v < 0.18 ? IRON[0] : fluted(q, a, 0.42, v > 0.8 ? 0.12 : 0);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const BOWL = worked(ell('helm', [0, 6.5, -0.6], [4.35, 5, 5.1]), (x) => 0.75 * max(0, 1 - abs(x) / 1.2));
const NAPE = lapped(loft('nape', 'y', [[-2.6, 0, -1.5, 6.2, 4.6, 6.6], [1, 0, -1, 5, 4.4, 5.6], [5, 0, -0.6, 4.4, 4.2, 5]]), 1.9, 0.42, { from: -2.4 });
/** The brow of it stands over his face. */
const brow = (x) => 7 - 0.1 * abs(x);
export const EYE = [1.75, 4.8, 2.6];
/** A wing: three fingers of iron with a skin of iron between them. */
const WING = { from: [[4, 8, 0.6], [4.3, 6.6, -0.8], [4.1, 5.2, -2.2]], to: [[8.2, 16.6, -4], [10.4, 12.2, -7.4], [9, 7.6, -9.4]] };
const head = () => {
  const fingers = WING.from.map((a, i) => path('finger', [a, a.map((v, j) => (v + WING.to[i][j]) / 2 + (j === 0 ? 0.9 : j === 1 ? 0.5 : 0)), WING.to[i]], 0.85, 0.32, H));
  return {
    K: 1.8, box: [-11, 11, -4.6, 17.6, -10.2, 5.8], blend: 0.4, core: IRON[0],
    shapes: [
      solid('helm', BOWL, 0, (x, y, z) => (z > 0 ? brow(x) : 2.6) - y),
      { tag: 'nape', hard: true, lame: NAPE.lame, d: (x, y, z) => max(abs(NAPE.d(x, y, z)) - 0.4, (1.25 - abs(atan2(x, z + 0.8))) * 4, y - 4.4, -2.4 - y) },
      // What stands up along the top of it, and holds the plume.
      { tag: 'comb', hard: true, d: (x, y, z) => { const r = hypot(y - 5.8, z + 0.6); return max(abs(x) - 0.5, r - 6.9, 5 - r, 7.6 - y, z - 3.2); } }, hoop('cup', [0, 11.4, -3.7], 1.2, 0.5, 'y', H),
      pair(ell('boss', [4.5, 7, -0.6], [0.9, 2, 2], H)), ...fingers.map(pair),
      ...[0, 1].map((i) => pair(web('skin', WING.from[i], WING.to[i], WING.from[i + 1], WING.to[i + 1], 0.36, { dip: 0.34 }))),
      // There is a face in it, and it is not old, only very tired.
      ell('face', [0, 5, -0.4], [3.1, 3.6, 3.5]), ell('face', [0, 3.4, 0.4], [2.5, 2.4, 2.7]), path('face', [[-2, 5.9, 2.2], [0, 6.1, 3], [2, 5.9, 2.2]], 0.55, 0.55), pair(ell('face', [1.75, 3.6, 2.2], [0.9, 0.6, 0.8])),
      path('nose', [[0, 5.5, 3], [0, 4.4, 3.8], [0, 3.6, 4.1]], 0.42, 0.55), ell('nose', [0, 3.35, 3.7], [0.75, 0.4, 0.5], H),
      pair(ell('eye', EYE, [1, 0.86, 0.75], H)), path('face', [[0, -4.4, -0.6], [0, 2, -0.6]], 2.1, 2), pair(horn('tooth', [0.95, 2.5, 2.75], [0, -1, 0.05], 1.2, 0.3)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      switch (tag) {
        case 'eye': { const r = hypot(abs(x) - EYE[0], (y - EYE[1]) * 1.05); return r < 0.24 ? 0x30020a : EYES[r < 0.55 ? 0 : r < 0.72 ? 1 : 2]; }
        case 'tooth': return PALE[5];
        case 'finger': return silver(q, 0.06);
        case 'skin': { const { edge, s } = q.shape.at(x, y, z); return edge < 0.7 ? silver(q, 0.06) : wave(s, 0.34) < 0.24 ? IRON[1] : iron(q, 0.14); }
        case 'cup': case 'boss': return silver(q, 0.1);
        case 'comb': return hypot(y - 5.8, z + 0.6) > 6.2 ? silver(q, 0.14) : iron(q, 0.08);
        case 'nape': return NAPE.d(x, y, z) < -0.16 ? IRON[0] : y < -1.4 ? silver(q, 0.04) : q.shape.lame(x, y, z) < 0.26 ? IRON[0] : iron(q, 0.06);
        case 'helm': return q.shape.edge(x, y, z) < 0.6 ? silver(q, 0.08) : fluted(q, atan2(x, y - 3), 0.42, 0.02);
        default: {
          if (y < 1.6 && z < 1.6) return mail(IRON, q);
          const e = hypot((abs(x) - EYE[0]) / 1.35, (y - EYE[1] + 0.7) / 1);
          // Three hundred years of it, under his eyes.
          if (tag === 'face' && z > 0.6 && e < 1) return e < 0.72 ? 0x4a2432 : 0x74505a;
          if (z > 1 && y < 2.4 && abs(x) < 1.7) return 0x1c0208;
          return toneAt(PALE, lit(q, tag === 'nose' ? 0.1 : 0.02, { base: 0.6, top: 0.24, front: 0.14, fold: 0.4, mottle: 0.05 }));
        }
      }
    },
  };
};
/** The visor, from the pins it turns on: a beak, and a slit over that. */
const SNOUT = keeled(loft('visor', 'y', [[-5.4, 0, 0.6, 3, 4.8, 3], [-3.4, 0, 0.5, 4.1, 5.3, 3.6], [-1.2, 0, 0.1, 4.75, 5.2, 4.2], [1.8, 0, -0.3, 4.75, 5, 4.4]]), 1.9, 2.8);
/** Where he looks out: below zero in it. */
const slit = (x, y) => max(abs(y + 1.32 - 0.1 * abs(x)) - 0.72, abs(abs(x) - 2.35) - 1.6);
const breaths = (x, y) => max(abs((abs(x) + 0.35) % 1.1 - 0.55) - 0.24, abs(y + 3.5 - 0.3 * abs(x)) - 0.55, abs(x) - 2.5, 0.5 - abs(x));
const visor = () => ({
  K: 2.15, box: [-6, 6, -5.8, 2.6, -1.8, 8.6], blend: 0.2, core: IRON[0],
  shapes: [
    { tag: 'visor', hard: true, d: (x, y, z) => max(abs(SNOUT.d(x, y, z) - 0.3) - 0.42, -0.9 - z - 0.2 * y, y - 1.7 + 0.05 * z * z * 0.5, -5.3 + abs(x) * 0.62 - y, -slit(x, y) * (z > 0 ? 1 : -9), -breaths(x, y) * (z > 0 ? 1 : -9)) },
    pair(path('brow', [[0.3, -0.35, 7], [1.9, 0, 5.9], [3.8, 0.4, 4], [4.9, 0.5, 1.4]], 0.45, 0.38, H)), pair(ell('pin', [5.1, 0, 0], [0.8, 1.35, 1.35], H)), pair(ell('pin', [5.8, 0, 0], [0.5, 0.6, 0.6], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag !== 'visor') return silver(q, tag === 'brow' ? 0.14 : 0.08);
    if (SNOUT.d(x, y, z) < 0.12) return IRON[0];
    if (y + 5.3 - abs(x) * 0.62 < 0.65 || z < -0.4 - 0.2 * y) return silver(q, 0.06);
    if (breaths(x, y) < 0.2) return IRON[0];
    return iron(q, slit(x, y) < 0.5 && z > 0 ? 0.16 : 0.04);
  },
});
/** What covers his chin; and his chin. */
const BEVOR = keeled(loft('bevor', 'y', [[-5, 0, 0.4, 3.7, 3.6, 3], [-2.4, 0, 0.5, 4.5, 4.8, 3.6], [1.6, 0, 0.5, 4.4, 4.9, 3.8]]), 0.8, 2.2);
const jaw = () => ({
  K: FINE, box: [-5.6, 5.6, -5, 1.8, -1.4, 7], blend: 0.3, core: IRON[0],
  shapes: [
    { tag: 'bevor', hard: true, d: (x, y, z) => max(abs(BEVOR.d(x, y, z)) - 0.42, -0.6 - z, y - 0.9 + 0.06 * abs(x), -4.6 - y) }, pair(ell('pin', [4.6, 0, 0.2], [0.6, 0.9, 0.9], H)),
    ell('face', [0, -1.5, 2], [1.9, 1.3, 1.9]), ell('face', [0, -0.7, 1.2], [2.2, 0.9, 1.9]), pair(horn('tooth', [1.2, 0, 2.6], [0, 1, 0.05], 0.8, 0.26)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return PALE[5];
    if (tag === 'pin') return silver(q, 0.1);
    if (tag === 'face') return q.ny > 0.5 && hypot(x / 1.7, (z - 1.6) / 1.9) < 1 ? 0x4a0610 : toneAt(PALE, lit(q, 0, { base: 0.5, top: 0.2, front: 0.12, fold: 0.4 }));
    return BEVOR.d(x, y, z) < -0.16 ? IRON[0] : 0.9 - 0.06 * abs(x) - y < 0.6 ? silver(q, 0.08) : fluted(q, atan2(x, y + 11), 0.17);
  },
});
const plume = () => ({
  K, box: [-4, 4, -14, 5.4, -10.4, 1.8], blend: 0.5, core: OX[0],
  shapes: [[0, 1, 1], [-1.7, 0.86, 0.72], [1.7, 0.86, 0.72], [-0.8, 0.7, 0.5], [0.9, 0.66, 0.46]].map(([x, up, down], i) => path('plume', [[0, -0.6, 0], [x * 0.4, 3 * up, -1], [x * 0.9, 3.4 * up, -3.6], [x * 1.2, 0.6, -6.6 * up], [x * 1.3, -5.6 * down, -8 * up], [x * 1.1, -12.4 * down, -7.4 * up]], i ? 1 : 1.3, i ? 0.8 : 0.6, H)),
  paint: (q) => { if (q.d > 0) return 0; const t = q.shape.along(q.x, q.y, q.z); return ox(q, 0.1 - (wave(t * 13 + abs(q.x) * 0.3, 1) < 0.24 ? 0.24 : 0) + 0.1 * t); },
});

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

/** A dome of lames, and the thorns of the house on it. (Carved for his right.) */
const CAP = ell('cap', [0.9, -0.9, 0], [6, 5.8, 6.4]);
const CAPS = lapped(CAP, 3.1, 0.6, { from: -1.1 });
const pauldron = () => ({
  K: 1.32, box: [-5.6, 11.6, -8.2, 11.6, -7.8, 7.8], blend: 0.2, core: IRON[0],
  shapes: [
    { tag: 'cap', hard: true, lame: CAPS.lame, d: (x, y, z) => max(abs(CAPS.d(x, y, z) - 0.2) - 0.5, -7.4 + 0.5 * max(0, 3 - x) - y, -4.8 - x) },
    path('ridge', [[-3.6, 3.8, 0], [0.6, 5.6, 0], [4.6, 4.4, 0]], 0.7, 0.8, H),
    horn('thorn', [1.6, 5.2, 0], [0.42, 1, 0], 6.2, 1.2, [1.6, -0.4, 0]), horn('thorn', [4.8, 3.6, 0], [1, 0.6, 0], 4.6, 1, [0.6, 1, 0]), ...[-1, 1].map((s) => horn('thorn', [3.6, 3.3, s * 3.2], [0.7, 0.7, s * 0.6], 3.2, 0.85, [0.3, 0.7, 0])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'thorn') { const t = q.shape.along(x, y, z); return t > 0.4 ? silver(q, 0.14) : t > 0.3 ? IRON[0] : iron(q, 0.1); }
    if (tag === 'ridge') return silver(q, 0.08);
    if (CAPS.d(x, y, z) < -0.06) return IRON[0];
    const v = q.shape.lame(x, y, z);
    // One rim of silver, round the lowest of them; the rest have only the light on their edges.
    if (y < -6.4 + 0.5 * max(0, 3 - x) || x < -4.1) return silver(q, 0.06);
    return v < 0.2 ? IRON[0] : iron(q, v > 0.78 ? 0.04 : v < 0.42 ? 0.2 : 0.02);
  },
});
/** Lames about his arm, `n` of the flutes round each. */
const arm = (s) => () => {
  const base = loft('plate', 'y', [[-9.6, 0, 0, 2.7, 2.8, 2.8], [-5, 0, 0, 3.1, 3.2, 3.1], [0, s * 0.2, 0, 3.3, 3.3, 3.3], [2.4, 0, 0, 2.2, 2.3, 2.3]]);
  const lames = lapped(base, 2.3, 0.34, { from: -0.6 });
  return {
    K, box: [-4.2, 4.2, -10, 2.8, -4.2, 4.2], blend: 0.4, core: IRON[0],
    shapes: [{ tag: 'plate', hard: true, lame: lames.lame, d: (x, y, z) => max(lames.d(x, y, z), -8.4 - y) }, loft('mail', 'y', [[-9.8, 0, 0, 2.3, 2.4, 2.4], [-7, 0, 0, 2.5, 2.6, 2.6]])],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mail(IRON, q) : q.shape.lame(q.x, q.y, q.z) < 0.24 ? IRON[0] : iron(q, 0.03)),
  };
};
const fore = (s) => () => {
  const VAM = loft('plate', 'y', [[-9.4, 0, 0, 2.5, 2.6, 2.6], [-7.6, 0, 0, 2.5, 2.6, 2.6], [-4, 0, 0, 3.1, 3.2, 3.2], [-1, 0, 0, 2.9, 3, 3]]);
  return {
    K, box: [-5.4, 5.4, -10, 4.4, -6.8, 4.6], blend: 0.3, core: IRON[0],
    shapes: [
      solid('plate', VAM, 0, (x, y) => max(-9 - y, y + 2)), ell('elbow', [0, 0, 0], [3.1, 3.2, 3.2], H),
      // A fan at the outside of his elbow, and a thorn at the back.
      { tag: 'fan', hard: true, d: (x, y, z) => max(hypot(y / 4, (z + 0.4) / 4.1) - 1 + 0.07 * wave(atan2(y, z), PI / 5), abs(x * s - 3.3 - 0.1 * hypot(y, z)) - 0.42) * 1.6 }, horn('thorn', [0, 0.4, -2.5], [0, 0.16, -1], 3.6, 1),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'thorn') return z < -4 ? silver(q, 0.14) : iron(q, 0.06);
      if (tag === 'fan') { const r = hypot(y / 4, (z + 0.4) / 4.1); return r > 0.8 ? silver(q, 0.08) : wave(atan2(y, z), PI / 5) < 0.3 ? IRON[0] : iron(q, 0.12); }
      if (tag === 'elbow') return abs(y) > 1.9 ? IRON[1] : iron(q, 0.06);
      return rimmed(q, fluted(q, atan2(x, z), PI / 5), 0.6);
    },
  };
};
const hand = (s) => () => ({
  K: FINE, box: [-3.2, 3.2, -3.2, 4.4, -3.4, 3.4], blend: 0.3, core: IRON[0], shapes: [...gauntlet(s, 1.36), ...[-1.4, -0.47, 0.46, 1.36].map((z) => ell('knuckle', [s * 1.7, -0.9, z], [0.5, 0.6, 0.46], H))],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'knuckle') return silver(q, 0.12);
    if (q.tag === 'cuff') return q.y > 3 ? silver(q, 0.08) : iron(q, 0.06);
    return q.tag === 'finger' ? (wave(q.y + abs(q.x) * 0.6, 0.95) < 0.22 ? IRON[1] : iron(q, 0.12)) : iron(q, 0.04);
  },
});
const thigh = (s) => () => {
  const LEG = loft('mail', 'y', [[-13, 0, 0, 2.9, 3, 2.9], [-9, 0, 0.1, 3.2, 3.4, 3.2], [-4, s * 0.1, 0.1, 3.8, 3.9, 3.7], [1.6, 0, 0, 3.4, 3.4, 3.8]]);
  return {
    K, box: [-5, 5, -13.6, 2.2, -4.8, 5.2], blend: 0.4, core: IRON[0],
    shapes: [LEG, solid('plate', LEG, 0.7, (x, y, z) => max(y + 1, -11.6 - y, -1.4 - z))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mail(IRON, q) : rimmed(q, fluted(q, atan2(q.x, q.z), PI / 5.5))),
  };
};
const shin = (s) => () => {
  const LEG = keeled(loft('plate', 'y', [[-11.8, 0, 0, 2.3, 2.4, 2.5], [-9, 0, 0, 2.5, 2.5, 2.8], [-4.6, 0, -0.1, 3.2, 3.1, 3.6], [-0.6, 0, 0, 3, 3.2, 3.1]]), 0.6, 1.3);
  return {
    K, box: [-5.4, 5.4, -12.4, 5, -5, 7.8], blend: 0.3, core: IRON[0],
    shapes: [
      solid('plate', LEG, 0, (x, y) => max(y + 2, -11.6 - y)), ell('knee', [0, 0, 0], [3.2, 3.4, 3.3], H),
      { tag: 'cup', hard: true, d: (x, y, z) => max(ell('', [0, 0.2, 0.9], [4, 4.3, 4.2]).d(x, y, z), 0.6 - z) }, horn('thorn', [0, 0.8, 4.4], [0, 0.34, 1], 3, 1.1),
      { tag: 'fan', hard: true, d: (x, y, z) => max(hypot((y - 0.2) / 3.5, (z - 0.2) / 3.6) - 1 + 0.07 * wave(atan2(y, z), PI / 5), abs(x * s - 3.7) - 0.42) * 1.6 },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'thorn') return z > 5.6 ? silver(q, 0.14) : iron(q, 0.06);
      if (tag === 'fan') return hypot((y - 0.2) / 3.5, (z - 0.2) / 3.6) > 0.78 ? silver(q, 0.08) : iron(q, 0.12);
      if (tag === 'knee') return mail(IRON, q);
      if (tag === 'cup') return z < 1.25 ? silver(q, 0.06) : fluted(q, atan2(x, y + 9), 0.24, 0.06);
      return rimmed(q, abs(x) < 0.4 && z > 0 ? silver(q, 0.02) : fluted(q, atan2(x, z), PI / 5), 0.6);
    },
  };
};
/** His shoes are as long as they were ever worn, and that is not the reason he is slow. */
const foot = (s) => () => {
  const SHOE = loft('shoe', 'z', [[-2.6, 0, -0.9, 1.8, 1.5, 1.5], [-0.6, 0, -0.6, 2.5, 2.1, 1.9], [2.6, s * 0.1, -1, 2.7, 1.7, 1.6], [5.6, s * 0.2, -1.5, 2.2, 1.1, 1.1], [9, s * 0.1, -1.9, 0.5, 0.5, 0.6]]);
  const LAP = lapped(SHOE, 1.5, 0.3, { axis: 'z', from: 9 });
  return {
    K, box: [-3.4, 3.4, -2.9, 2.6, -3.2, 9.8], blend: 0.4, core: IRON[0],
    shapes: [{ ...LAP, tag: 'shoe', d: (x, y, z) => max(z > 1.4 ? LAP.d(x, y, z) : SHOE.d(x, y, z), -2.8 - y) }, path('ankle', [[0, 2.2, 0], [0, 0.2, 0]], 2, 2.2)],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.y < -2.35) return IRON[0];
      if (q.tag === 'ankle') return iron(q, -0.04);
      if (q.z > 7.6) return silver(q, 0.12);
      return q.z > 1.4 && q.shape.lame(q.x, q.y, q.z) < 0.26 ? SILVER[3] : iron(q, 0.08);
    },
  };
};

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

/**
 * The halberd, from the middle of its grip up; its edge is ahead. `butt`, `head` (from where to where its blade is) and `point`: how far along; `edge`: how far out; `perch`: where on the
 * underside of its beak the bat has hold.
 */
export const HALBERD = { butt: -26, head: [17.4, 36.6], mid: 27, edge: 12, point: 46, perch: [0, 26.4, -6.3] };
const curve = (y) => HALBERD.edge - 1.8 * ((y - HALBERD.mid) / 9.6) ** 2;
const cheek = (z) => 4.6 + 5 * clamp01((z - 1) / 10.6) ** 1.7;
/** The hole in the blade: a keyhole. */
const hole = (y, z) => min(hypot(z - 6, y - 28.6) - 1.35, max(abs(z - 6) - 0.45 - 0.11 * (28.6 - y), y - 28.6, 24.6 - y));
const hinge = (y) => min(abs(y - 23.6), abs(y - 32)) - 0.66;
const halberd = () => ({
  K: 1.8, box: [-2.6, 2.6, HALBERD.butt - 0.4, HALBERD.point + 0.4, -10.6, 12.6], blend: 0.15, core: IRON[0],
  shapes: [
    path('haft', [[0, -24, 0], [0, 34, 0]], 0.98, 0.98, H), { tag: 'shoe', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.45 + (y < -24 ? (-24 - y) * 0.34 : 0), HALBERD.butt - y, y + 21.6) },
    // Bound where he has hold of it; and two straps of iron down from the head.
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.12 - 0.1 * wave(y + atan2(x, z) / (2 * PI) * 1.5, 1.5), abs(y - 1) - 6.4) }, pair(slab('strap', [1.05, 15.4, 0], [0.35, 6.4, 0.6], 0.2)), ...[-7.6, 9.4, 13.2].map((y) => hoop('ring', [0, y, 0], 1.05, 0.42, 'y', H)),
    { tag: 'blade', hard: true, d: (x, y, z) => { const e = curve(y) - z; return max(-e, abs(y - HALBERD.mid) - cheek(z), 0.6 - z, -hole(y, z), abs(x) - min(0.72, 0.26 + max(0, e) * 0.16)); } },
    // Hung on two hinges, as the thing it is so like is.
    { tag: 'hinge', hard: true, d: (x, y, z) => max(hinge(y) + 0.05 * max(0, z - 4), abs(x) - 1.02, 0.6 - z, z - 9.4 + abs(y - (y < HALBERD.mid ? 23.6 : 32)) * 1.4) },
    path('beak', [[0, 28.6, -0.6], [0, 28.4, -4], [0, 27.2, -7.4], [0, 24.6, -10]], 1.6, 0.3, { hard: true, flat: 0.62 }), { tag: 'socket', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.75 - (wave(y - 0.4, 6.4) > 0.8 ? 0.35 : 0), abs(y - 27.4) - 7.4) },
    { tag: 'point', hard: true, d: (x, y, z) => { const t = (y - 34) / 12; return max(abs(x) * 1.1 + abs(z) * 0.8 - (t < 0.24 ? 0.9 + t * 3.6 : 1.77 * (1 - (t - 0.24) / 0.76)) - 0.04, 34 - y, y - HALBERD.point); } },
    { tag: 'fringe', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.5 - 0.16 * (19.4 - y) + 0.14 * wave(atan2(x, z), PI / 4), abs(y - 17.8) - 1.7) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'haft': return OAK[wave(y * 0.35 + x, 1) < 0.2 ? 1 : wave(y * 0.21 + z * 0.5, 1) > 0.6 ? 3 : 2];
      case 'grip': return wave(y + (atan2(x, z) / (2 * PI)) * 1.5, 1.5) < 0.3 ? OX[1] : ox(q, 0.06);
      case 'fringe': return y > 18.8 ? silver(q, 0.1) : wave(atan2(x, z), PI / 4) < 0.36 ? OX[1] : ox(q, 0.1);
      case 'strap': return iron(q, 0.08);
      case 'socket': return wave(y - 0.4, 6.4) > 0.74 ? silver(q, 0.1) : iron(q, 0.06);
      case 'hinge': return wave(z - 0.4, 2.2) < 0.36 && hinge(y) < -0.3 ? SILVER[5] : silver(q, 0);
      case 'point': return abs(z) < 0.24 || abs(x) < 0.2 ? SILVER[5] : silver(q, 0.1);
      case 'beak': return q.shape.along(x, y, z) > 0.62 ? silver(q, 0.14) : iron(q, 0.12);
      case 'blade': {
        const e = min(curve(y) - z, 9);
        if (e < 0.9) return SILVER[5];
        if (e < 1.7) return SILVER[4];
        if (e < 2.1) return IRON[0];
        if (cheek(z) - abs(y - HALBERD.mid) < 0.6 || hole(y, z) < 0.5) return silver(q, 0.06);
        // The boards of it.
        return wave(z, 2.3) < 0.14 ? IRON[0] : iron(q, 0.12 + 0.1 * sin(y * 0.8 + Math.floor(z / 2.3) * 2));
      }
      default: return silver(q, 0.08);
    }
  },
});

/** A key hanging on the ring: `a` how far round from straight down, `long`, and which side of the ring it is on. */
const KEYS = [[-0.5, 5.6, -0.5, SILVER], [-0.16, 7, 0.4, IRON], [0.2, 6.2, -0.35, SILVER], [0.52, 5, 0.45, IRON]];
export const RING = { at: [0, -2.5, 0], r: 2 };
const keys = () => ({
  K: 2.3, box: [-1.6, 1.6, -11.4, 0.6, -5.2, 5.2], blend: 0.1, core: SILVER[1],
  shapes: [
    hoop('ring', RING.at, RING.r, 0.36, 'x', H), slab('ring', [0, -0.2, 0], [0.5, 0.5, 0.9], 0.2),
    ...KEYS.flatMap(([a, long, x], i) => {
      const on = (r, side = 0) => [x, RING.at[1] - (RING.r + r) * cos(a) + side * sin(a), (RING.r + r) * sin(a) + side * cos(a)];
      const at = (s) => ({ ...s, i });
      return [at(path('key', [on(1.4), on(long)], 0.38, 0.34, H)), at(hoop('key', on(0.5), 0.8, 0.34, 'x', H)), at(path('key', [on(long - 0.3), on(long - 0.3, 1.2)], 0.4, 0.36, H)), at(path('key', [on(long - 1.4), on(long - 1.4, 0.9)], 0.36, 0.34, H))];
    }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? iron(q, 0.16) : q.shape.i === 1 ? toneAt([0x3a2408, 0x6a4410, 0x9a6a1c, 0xc8942e, 0xf0cc6a], lit(q, 0.06, { base: 0.5, top: 0.4 })) : KEYS[q.shape.i][3] === IRON ? iron(q, 0.2) : silver(q, 0.06)),
});

/* ------------------------------------------------------------ somebody who does sleep ------------------------------------------------------------ */

/** The bat, the right way up: from its feet to its ears. What it hangs by is `feet` below its middle. */
export const BAT = { feet: 2.3, wing: [0.9, 0.9, 0], span: 8.4 };
const fur = (q, more = 0) => toneAt(HIDE, lit(q, more, { base: 0.48, top: 0.3, front: 0.08, fold: 0.4, mottle: 0.16, size: 0.8 }));
const bat = () => ({
  K: 2.8, box: [-1.9, 1.9, -2.7, 4.6, -1.5, 2.3], blend: 0.35, core: HIDE[0],
  shapes: [
    ell('fur', [0, 0, 0], [1.15, 1.75, 1.05]), ell('fur', [0, 2.1, 0.35], [1.05, 0.95, 1]), ell('snout', [0, 1.85, 1.3], [0.5, 0.42, 0.5], H), pair(horn('ear', [0.62, 2.7, 0.2], [0.42, 1, 0.1], 1.6, 0.52)),
    pair(ell('eye', [0.45, 2.3, 1.2], [0.24, 0.24, 0.2], H)), pair(path('leg', [[0.5, -1.3, 0], [0.5, -2.4, 0.1]], 0.3, 0.22, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? 0xe01828 : q.tag === 'snout' ? (q.z > 1.6 ? 0x1a0c0c : HIDE[3]) : q.tag === 'ear' ? (q.nz > 0.4 ? 0x8a4a44 : HIDE[2]) : q.tag === 'leg' ? HIDE[1] : fur(q, q.y < 1 && q.z > 0.4 ? 0.12 : 0)),
});
const batwing = () => {
  const [w, t] = [[3.1, 1.9, 0], [[8.4, 1.2, -0.2], [7, -2.8, 0], [3.9, -3.5, 0]]];
  return {
    K: 2.8, box: [-0.6, 8.8, -4, 3.2, -0.8, 0.8], blend: 0.1, core: HIDE[0],
    shapes: [
      path('bone', [[0, 0, 0], w], 0.4, 0.34, H), horn('bone', w, [0, 1, 0.2], 0.9, 0.3), ...t.map((p) => path('bone', [w, p], 0.32, 0.2, H)), web('skin', w, t[0], [2.9, 1.7, 0], t[1], 0.22, { dip: 0.24 }), web('skin', [2.9, 1.7, 0], t[1], [2.7, 1.5, 0], t[2], 0.22, { dip: 0.24 }), web('skin', [2.7, 1.6, 0], t[2], [0, 0, 0], [0, -2.6, 0], 0.22, { dip: 0.2 }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'bone' ? fur(q, 0.1) : wave(q.x * 0.7 + q.y * 0.4, 1) < 0.2 ? 0x2c1014 : 0x4a2020),
  };
};

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts: flap(1), tail: flap(-1), head, visor, jaw, plume, halberd, keys, bat };
const TWINS = { pauldron, tasset, batwing };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function halberdForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(TWINS)) list.push([`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], HALB_U, list));
}
