import {
  BARREL, BONE, EMBER, FACE, FINE, IRON, JAW, K, LEATHER, PELT, WOOD, belt, bootC, bootOf, brass, dwarfEye, faceC, gloveOf, hairC, iron, jawOf, joinDwarf, leather, mailC, mawAt, neck, pelt, plait, plaitC, riveted,
  shaggy, shinOf, skullOf, thighOf, way,
} from './dwarfForm.js';
import { clamp01, ell, hoop, horn, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, fist, foreArm, lit, metal, skinC, upperArm } from './manForm.js';
import { edged, keeled, lapped, solid } from './plateForm.js';

/**
 * The Dark Dwarf Warrior, carved in pieces over the dwarf of src/entities/dwarfForm.js: black iron riveted with brass and
 * enamelled red, a black pelt round his neck, a horned helm with a red crest down to his
 * nape, a silver beard in three plaits, and a hammer as long as he is with fire in its runes.
 */
const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;

const RED = [0x26060a, 0x4d0d10, 0x7d1b18, 0xaa3022, 0xd4563a, 0xf09070];
const SILVER = [0x3c3f49, 0x5d616d, 0x858a95, 0xadb2ba, 0xd2d6da, 0xf6f7f6];
const enamel = (q, more = 0) => metal(RED, q, more);
/** A plate of black iron with a brass rim, rivets inside it. */
const edge = (q, w = 0.55, u = q.y) => edged(q, (p, m) => (riveted(q, u, { step: 2.6 }) ? brass(q, 0.1) : iron(p, m)), brass, w);
/** The same in red enamel. */
const red = (q, w = 0.5, u = q.y) => edged(q, (p, m) => (riveted(q, u) ? brass(q, 0.1) : enamel(p, m)), brass, w);

/** The rune he fights under, on its side of a face `r` across: an anvil's mark, two strokes and a hammer over them. True on its lines. */
const rune = (u, v, r = 1, w = 0.2) => {
  const [a, b] = [abs(u) / r, v / r];
  return (a < w && b > -0.95 && b < 0.95) || (abs(b - 0.55 + a * 0.62) < w * 1.1 && a < 0.78) || (abs(b + 0.42 - a * 0.5) < w && a < 0.62);
};

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const breast = keeled(BARREL, 0.7, 2.4);
const lames = lapped(BARREL, 2.1, 0.55, { from: -2.6, dip: 0.12 });
const chest = () => ({
  K, box: [-11.4, 11.4, -3, 15.4, -9.4, 9.2], blend: 1.1, core: IRON[0], skin: 1.6,
  shapes: [
    BARREL, neck(),
    solid('lame', lames, 0.75, (x, y) => max(y - 5, -2.8 - y)),
    solid('breast', breast, 1.35, (x, y, z) => max(4.1 - y + (z > 0 ? 0.9 * (1 - min(1, abs(x) / 5)) * -1 : 0), y - 11.8 + abs(x) * 0.05, abs(x) - 8.6)),
    { ...shaggy(loft('fur', 'y', [[9.2, 0, -0.6, 8.6, 3.6, 7.4], [10.8, 0, -0.4, 8.4, 5, 7.2], [12.4, 0, -0.1, 6.8, 5.4, 6], [14, 0, 0.3, 4.6, 4.4, 4.4]]), 1.1), hard: true },
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'skin': return skinC([0x231a28, 0x3c2d3d, 0x594453, 0x795f68], q, -0.2);
      case 'fur': return pelt(PELT, q, y > 13 ? -0.16 : 0.04);
      case 'breast': {
        // Red enamel in a chevron either side of the fold, over the iron.
        const v = y - 4.9 - abs(x) * 0.42;
        const e = q.shape.edge(x, y, z);
        if (z > 0 && e > 1.7 && v > 0) return v < 0.55 ? brass(q, -0.06) : enamel(q, 0);
        return edge(q, 0.55, abs(x) > 6 ? y : x);
      }
      case 'lame': return q.shape.deep(x, y, z) > 0.9 ? IRON[0] : iron(q, lames.lame(x, y, z) < 0.2 ? 0.24 : 0.02);
      default: return mailC(q);
    }
  },
});

const hips = () => ({
  K, box: [-9.4, 9.4, -5.6, 3, -7.4, 9.4], blend: 1.1, core: IRON[0], skin: 1.4,
  shapes: [
    loft('mail', 'y', [[-5, 0, 0.1, 6.6, 4.6, 4.8], [-2, 0, 0.2, 7.2, 5.6, 5], [2.4, 0, 0.3, 7.1, 6, 5]]),
    belt(0.1, 1.5, 0.7),
    // The face of some forefather on the buckle, his eyes alight.
    slab('buckle', [0, 0, 7.7], [2.7, 2.5, 0.7], 0.5), path('face', [[-1.5, 0.95, 8.3], [0, 0.6, 8.7], [1.5, 0.95, 8.3]], 0.42, 0.42, { hard: true }), path('face', [[0, 0.7, 8.5], [0, -0.5, 8.8]], 0.42, 0.55, { hard: true }), pair(path('face', [[0.4, -0.8, 8.5], [1.3, -1.3, 8.3], [1.6, -2.2, 8.1]], 0.42, 0.24, { hard: true })),
    // A purse on one side, a drinking horn on the other.
    ell('purse', [-7.4, -2.6, 2.2], [1.7, 2.1, 1.6], { hard: true }), path('strap', [[-7.2, 0.6, 2.2], [-7.4, -1.6, 2.4]], 0.4, 0.4, { hard: true }),
    path('horn', [[7.6, -0.6, -2.6], [8, -2.8, -1.4], [7.9, -4, 0.9]], 1.15, 0.4, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'belt': return abs(y - 0.1) > 1.1 ? leather(q, -0.24) : abs(((way(q) / 2.4 + 40) % 1) - 0.5) < 0.16 && abs(y - 0.1) < 0.5 ? brass(q, 0.1) : leather(q, 0.06);
      case 'buckle': return max(abs(x) - 2.1, abs(y) - 1.9) > 0 ? brass(q, 0.04) : hypot(abs(x) - 0.95, y - 0.2) < 0.45 && z > 8 ? EMBER[3] : iron(q, -0.12);
      case 'face': return brass(q, 0.1);
      case 'purse': return y > -1.4 ? leather(q, -0.2) : leather(q, 0.14);
      case 'strap': return leather(q, -0.1);
      case 'horn': { const t = q.shape.along(x, y, z); return t < 0.16 || t > 0.86 ? brass(q, 0) : toneAt(BONE, lit(q, 0.02 - 0.4 * t)); }
      default: return mailC(q);
    }
  },
});

/** Mail to above his knees, and red cloth before and behind it with a brass hem. */
const HEM = -6;
const skirts = () => {
  const bell = loft('mail', 'y', [[HEM, 0, 0, 8.6, 7.4, 6.9], [-3, 0, 0.1, 8, 6.7, 6], [0.8, 0, 0.2, 7.2, 5.8, 5.2]]);
  const flap = (side, w, low) => ({ tag: 'cloth', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.75) - 0.42, abs(x) - w + y * 0.03, y - 0.4, low + abs(x) * 0.5 - y, -side * z) });
  return {
    K, box: [-9.6, 9.6, -11.4, 1, -8.6, 8.8], blend: 0.2, core: IRON[0],
    shapes: [{ tag: 'mail', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z)) - 0.42, y - 0.8, HEM + 0.7 * abs(sin(atan2(x, z) * 8)) - y) }, flap(1, 2.7, -9.6), flap(-1, 3.6, -9.4)],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'mail') return bell.d(x, y, z) < -0.12 ? IRON[0] : y < HEM + 1.6 ? brass(q, -0.24) : mailC(q, 0);
      const w = (z > 0 ? 2.7 : 3.6) - y * 0.03 - abs(x);
      const v = y - (z > 0 ? -9.6 : -9.4) - abs(x) * 0.5;
      if (w < 0.6 || v < 0.75) return brass(q, -0.1);
      return z > 0 && rune(x, y + 5.2, 1.7, 0.16) ? brass(q, 0.1) : cloth(RED, q, 0.02 + 0.08 * sin(x * 2.4));
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const DOME = ell('iron', [0, 5.3, -0.5], [4.35, 4.9, 4.65]);
const opening = (x, y, z) => (z > 0 ? max(abs(x) - 2.75 - max(0, y - 3.4) * 0.12, y - 6.1) : 9);
const head = () => ({
  K: FACE, box: [-10.6, 10.6, -3.4, 15.4, -9.6, 6.6], shell: 0.45, blend: 0.7, core: IRON[0], skin: 1.5,
  shapes: [
    ...skullOf(),
    solid('iron', DOME, 0.5, (x, y, z) => max((z > 0 ? 0.4 : -0.6) - y + max(0, abs(x) - 3.4) * -0.4, 0.55 - opening(x, y, z))),
    // Cheek plates that come down over his jaw to a point.
    pair({ tag: 'cheek', hard: true, d: (x, y, z) => max(abs(ell('', [0, 3, 0], [4.5, 6.4, 4.7]).d(x, y, z) - 0.55) - 0.5, y - 4.6, -2.2 + abs(z - 1.2) * 1.25 - y, 2.9 - x, abs(z - 1) - 2.6), edge: (x, y, z) => min(y + 2.2 - abs(z - 1.2) * 1.25, 2.6 - abs(z - 1)) }),
    // The band over his brow, and the bar that comes down over his nose.
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.8) - 0.45, abs(y - 6.5) - 0.75) },
    path('bar', [[0, 9.6, 3.6], [0, 7.4, 4.6], [0, 5.4, 4.9], [0, 4, 5.15]], 0.72, 0.62, { hard: true }),
    { tag: 'ridge', hard: true, d: (x, y, z) => max(abs(x) - 0.8, abs(DOME.d(x, y, z) - 0.9) - 0.6, 6.6 - y - max(0, -z) * 1.2) },
    // The crest: horsehair cut to a brush, longer behind.
    { tag: 'crest', hard: true, d: (x, y, z) => { const r = DOME.d(x, y, z); return max(abs(x) - 0.95 - 0.12 * max(0, r - 1), r - 4.2 - 0.9 * clamp01(-z / 4) - 0.5 * vnoise(x * 2, y * 0.7, z * 0.7, 5), 1 - r, z - 4.4 - max(0, r - 2) * 0.1, 1.6 - y - max(0, -z - 4) * 0.4) * 0.9; } },
    // His horns, out and up.
    pair(path('horn', [[4.2, 6.9, -0.4], [6.6, 7.1, -0.3], [8.5, 8.9, 0.2], [9, 11.6, 0.8], [8.6, 14, 1.6]], 1.5, 0.22, { hard: true })), pair(hoop('ring', [5.1, 6.95, -0.35], 1.45, 0.42, 'x')),
    // His moustache, in two plaits.
    pair(plait('tash', [[0.45, 2.3, 4.2], [2, 2, 4.7], [3.3, 0.7, 4.7], [3.9, -1.6, 5]], 0.95, 0.4, 3)), pair(hoop('ring', [3.9, -1.7, 5], 0.45, 0.32, 'y')), pair(ell('tash', [4, -2.6, 5.1], [0.45, 0.8, 0.45], { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'iron': return edged(q, (p, m) => (y > 7.4 && abs(abs(abs(atan2(x, z + 0.5)) - PI / 2) - 0.75) < 0.11 ? brass(q, -0.06) : iron(p, m)), brass, 0.5);
      case 'cheek': return edged(q, enamel, brass, 0.5);
      case 'band': return abs(((atan2(x, z) * 5 + 40) % 1) - 0.5) < 0.17 && abs(y - 6.5) < 0.32 ? IRON[1] : brass(q, 0);
      case 'bar': case 'ridge': case 'ring': return brass(q, 0.06);
      case 'crest': return cloth(RED, q, 0.16 * sin(atan2(y - 5.3, z + 0.5) * 24) + (DOME.d(x, y, z) < 1.7 ? -0.3 : 0.08));
      case 'horn': { const t = q.shape.along(x, y, z); return toneAt(BONE, lit(q, (floor(t * 16) % 2 ? -0.08 : 0.04) + 0.5 * t - 0.36)); }
      case 'tash': return q.shape.along ? plaitC(SILVER, q, 3) : hairC(SILVER, q, x * 8);
      default: {
        if (mawAt(x, y, z)) return 0x1c090c;
        if (z > 1.6 && q.tag !== 'nose') { const e = dwarfEye(x, y, EMBER); if (e) return e; }
        return faceC(q, SILVER);
      }
    }
  },
});

/** What hangs from his jaw: three plaits that lie out over his breastplate, ringed with brass. */
const BEARD_AT = [0, -3.6, 3.4];
const beard = () => {
  const mid = plait('plait', [[0, 2, 0.4], [0, -0.6, 3.4], [0, -3.4, 5.3], [0, -7, 5.6]], 1.75, 1.05, 5);
  const by = (s) => plait('plait', [[s * 1.8, 2, 0], [s * 3, -0.6, 2.8], [s * 3.5, -2.8, 4.3], [s * 3.7, -5, 4.6]], 1.25, 0.75, 4);
  return {
    K: 2.3, box: [-5.4, 5.4, -10.6, 3.6, -2, 8], blend: 0.3, core: SILVER[0], skin: 1.4,
    shapes: [mid, by(-1), by(1), hoop('ring', [0, -7.3, 5.6], 0.8, 0.6, 'y'), ell('tip', [0, -8.7, 5.5], [1.1, 1.5, 0.95], { hard: true }), ...[-1, 1].flatMap((s) => [hoop('ring', [s * 3.7, -5.3, 4.6], 0.55, 0.48, 'y'), ell('tip', [s * 3.7, -6.4, 4.6], [0.8, 1.15, 0.7], { hard: true })])],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? brass(q, 0.08) : q.tag === 'tip' ? hairC(SILVER, q, q.x * 9, 0.04) : plaitC(SILVER, q, q.shape.d(0, -3.4, 5.3) < 0 ? 5 : 4)),
  };
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const CAP = [9.8, 10.8, 0.4];
/** Three lames over his shoulder: the top one enamelled, with a stone alight in it, and a short spike. */
const pauldron = () => {
  const top = ell('red', [0.9, 0.6, 0], [4.9, 4.1, 5]);
  const low = (y, r) => ell('iron', [1.3, y, 0], [r, 4.2, r]);
  return {
    K, box: [-4.6, 7.8, -7.4, 8.6, -6.8, 6.8], blend: 0.4, core: IRON[0], skin: 1.5,
    shapes: [
      solid('red', top, 0.6, (x, y, z) => max(-0.4 - y + abs(z) * 0.2, (-3 - x) * 0.9)),
      solid('iron', low(-1.4, 4.7), 0.45, (x, y, z) => max(-3.4 - y + abs(z) * 0.24, y - 0.2, (-0.8 - x) * 0.9)),
      solid('iron', low(-3.6, 4.3), 0.35, (x, y, z) => max(-6 - y + abs(z) * 0.28, y + 2.8, (-0.2 - x) * 0.9)),
      hoop('ring', [3.4, 2.5, 3.6], 1.15, 0.42, 'z'), ell('stone', [3.4, 2.5, 3.6], [1, 1, 0.8], { hard: true }),
      horn('spike', [3.2, 4, -0.4], [0.55, 1, 0], 3.6, 1.1), hoop('ring', [3.3, 4.2, -0.4], 1.05, 0.36, 'y'),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      switch (q.tag) {
        case 'red': return red(q, 0.6, q.z);
        case 'ring': return brass(q, 0.06);
        case 'stone': return EMBER[hypot(q.x - 3.4, q.y - 2.5) < 0.55 ? 3 : 1];
        case 'spike': return iron(q, 0.2);
        default: return edged(q, iron, brass, 0.34);
      }
    },
  };
};

const arm = (side) => () => ({
  K, box: [-4.6, 4.6, -9.8, 3.6, -4.6, 4.6], shell: 0.5, blend: 1.2, core: IRON[0],
  shapes: [...upperArm('mail', side, 1.38).map((s) => ({ ...s })), hoop('strap', [0, -6, 0], 2.75, 0.42, 'y')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'strap' ? brass(q, -0.1) : mailC(q)),
});
/** A vambrace that flares over his elbow, a plate of red along the outside of it. */
const fore = (side) => () => {
  const bar = loft('iron', 'y', [[-7.8, 0, 0, 2.5, 2.6, 2.6], [-4.6, 0, 0, 3.2, 3.2, 3.2], [-1.4, 0, 0, 3.8, 3.7, 3.8], [1, 0, 0, 4, 3.8, 4]]);
  return {
    K, box: [-5.4, 5.4, -8.6, 3.6, -6.2, 5], blend: 0.8, core: IRON[0], skin: 1.4,
    shapes: [
      ...foreArm('mail', 1.24).map((s) => ({ ...s, d: (x, y, z) => s.d(x, y * 0.98, z) })),
      solid('iron', bar, 0.45, (x, y, z) => max(-7.5 - y, y - 0.7 + max(0, z) * 0.5)),
      solid('red', bar, 1, (x, y, z) => max(-5.8 - y + abs(z) * 0.5, y + 0.3 + abs(z) * 0.4, (1.4 - x * side) * 0.9)),
      ell('cop', [0, 0.1, -0.3], [3.75, 3.3, 3.75], { hard: true }), horn('spike', [0, 0.5, -3.7], [0, 0.35, -1], 2.4, 1),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mailC(q) : q.tag === 'red' ? edged(q, (p, m) => enamel(p, m + 0.2), brass, 0.42) : q.tag === 'cop' ? iron(q, 0.08) : q.tag === 'spike' ? iron(q, 0.2) : edge(q, 0.5, around(q) * 3)),
  };
};
const hand = (side) => gloveOf(() => [...fist(side, 1.32), slab('plate', [side * 1.75, 0.1, 0], [0.42, 1.2, 1.7], 0.3), ...[-1.4, -0.45, 0.5, 1.4].map((z) => ell('knuckle', [side * 1.5, -1.45, z], [0.5, 0.55, 0.42], { hard: true }))], (q) => (q.tag === 'plate' ? iron(q, 0.06) : q.tag === 'knuckle' ? brass(q, 0.06) : leather(q)));

const leg = (side) => () => ({ K, box: [-5, 5, -9.6, 3.4, -5, 5], shell: 0.45, blend: 1.1, core: IRON[0], shapes: thighOf('mail', side, 0.92), paint: (q) => (q.d > 0 ? 0 : mailC(q, -0.04)) });
const calf = (side) => () => {
  const on = shinOf('iron', 1.02)[0];
  return {
    K, box: [-4.6, 4.6, -8.4, 4.4, -4.4, 5.6], blend: 0.8, core: IRON[0], skin: 1.4,
    shapes: [
      ...shinOf('hide', 0.95), solid('iron', keeled(on, 0.5, 1.3), 0.5, (x, y, z) => max(-6.4 - y, y + 0.6, (-0.8 - z) * 0.9)),
      solid('red', ell('red', [0, -0.1, 0.9], [3, 2.2, 3]), 0.35, (x, y, z) => max(0.4 - z, abs(x) - 2.8)), horn('spike', [0, 0, 3.8], [0, 0.1, 1], 1.2, 0.65),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hide' ? leather(q, abs(((q.y * 0.55 + q.x * side * 0.12 + 20) % 1) - 0.5) < 0.13 ? -0.24 : 0.02) : q.tag === 'spike' ? iron(q, 0.2) : q.tag === 'red' ? enamel(q, hypot(q.x, q.y + 0.1) > 2.1 ? -0.3 : 0.04) : edge(q, 0.45)),
  };
};
const foot = (side) => () => ({ K, box: [-3.8, 3.8, -3.1, 3, -3.8, 6], blend: 0.8, core: LEATHER[0], shapes: bootOf(side), skin: 1.4, paint: bootC(iron) });

/* ------------------------------------------------------------ his hammer ------------------------------------------------------------ */

const HEAD = 18.6;
/**
 * His hammer, his fist at the origin and its head up along y: a block of iron bound with brass, a rune alight on each side
 * and on both the faces he strikes with.
 */
const hammer = () => ({
  K: FINE, box: [-4.6, 4.6, -16.6, 25, -8.2, 8.2], blend: 0.3, core: IRON[0], skin: 1.6,
  shapes: [
    { tag: 'haft', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.92 - 0.12 * sin(y * 0.8), -14.6 - y, y - 14.4) },
    ...[-13.8, -5.4, 7.6, 12.6].map((y) => hoop('ring', [0, y, 0], 0.95, 0.42, 'y')), ell('ring', [0, -15, 0], [1.35, 1.25, 1.35], { hard: true }),
    // Straps of brass from the haft up over the sides of the head.
    pair(path('ring', [[1.1, 11, 0], [2.4, 13.4, 0], [3.7, 15.4, 0], [3.8, 18.6, 0], [3.5, 22.6, 0], [0, 23.6, 0]], 0.62, 0.62, { hard: true })),
    slab('iron', [0, HEAD, 0], [3.1, 3.5, 4.4], 0.5),
    ...[-1, 1].flatMap((s) => [slab('brass', [0, HEAD, s * 4.4], [3.5, 3.9, 0.55], 0.4), slab('iron', [0, HEAD, s * 6], [3.3, 3.7, 1.4], 0.9), slab('face', [0, HEAD, s * 7.4], [2.6, 3, 0.5], 0.3)]),
    ...[-1, 1].map((s) => ({ tag: 'panel', hard: true, d: (x, y, z) => max(abs(y - HEAD) * 0.8 + abs(z) * 0.95 - 2.9, abs(x - s * 3.25) - 0.5) })),
    horn('ring', [0, 23.2, 0], [0, 1, 0], 1.8, 0.8),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'haft': return abs(y) < 5 ? leather(q, abs(((y * 0.42 + atan2(x, z) / (2 * PI) + 20) % 1) - 0.5) < 0.12 ? -0.28 : 0.1) : toneAt(WOOD, lit(q, (vnoise(x * 2, y * 0.3, z * 2, 3) - 0.5) * 0.4));
      case 'ring': case 'brass': return brass(q, 0.04);
      case 'panel': { const v = abs(y - HEAD) * 0.8 + abs(z) * 0.95; return v > 2.35 ? brass(q, 0.06) : rune(z, y - HEAD, 1.75, 0.18) ? EMBER[v < 1 ? 3 : 2] : IRON[1]; }
      case 'face': return abs(z) > 7.4 && rune(x, y - HEAD, 2, 0.2) ? EMBER[hypot(x, y - HEAD) < 1 ? 3 : 2] : iron(q, max(abs(x) - 2.1, abs(y - HEAD) - 2.5) > 0 ? 0.24 : 0);
      default: return abs(((y - HEAD) / 1.9 + 20) % 1 - 0.5) < 0.1 && abs(z) < 4 ? IRON[0] : iron(q, hypot(abs(x) - 2.3, abs(y - HEAD) - 2.7) < 0.5 && abs(z) > 5 ? 0.3 : 0);
    }
  },
});

/** Where the pieces that are the warrior's own hang; `head`: the middle of his hammer's head. */
export const WARRIOR_AT = { jaw: JAW, beard: BEARD_AT, cap: CAP, head: [0, HEAD, 0] };
export const WARRIOR_PIECES = { chest, hips, skirts, head, jaw: jawOf(SILVER), beard, pauldron, hammer, arm, fore, thigh: leg, shin: calf, foot, handR: hand(1), handL: hand(-1) };

let form = null;
export function darkDwarfWarriorForm() {
  return (form ||= joinDwarf(WARRIOR_PIECES, ['chest', 'hips', 'skirts', 'head', 'jaw', 'beard', 'hammer'], ['pauldron']));
}
