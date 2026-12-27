import { DEMON_PIECES, FIRE, HIDE, IRON, iron, MAIL, spike } from './demonKnightForm.js';
import { clamp01, ell, hoop, horn, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { blood, bloody, BONE, bone, brand, CHAR, dyed, FINE, flame, HELL_BONES, horny, K, rimmed, torn } from './hellForm.js';
import { hoof } from './hellguardForm.js';
import { cloth, foreArm, hide, lit, palm, rucked, shin, thigh, trunk, upperArm, worked } from './manForm.js';
import { joinKnight, keeled, lapped, mail, solid } from './plateForm.js';

/**
 * The Hellcaster of Hellspire, carved in pieces over the kit's man: the priest who keeps the furnaces of the hall and marks the men
 * who walk out of them. The face in his cowl is the skull of a goat with fire in it; two thin horns have grown up through
 * the cloth, and a flame stands on an iron cup between them. His robes are rags the colour of blood, burning along their hems, with
 * branding irons and a chained book at his belt and tallow candles on his shoulders. The sleeve of his left arm has burnt away to the elbow, and
 * the iron of that hand is red hot, for a coal of hellfire turns over it. In the other is the Hellbrand: a horned skull on a
 * twist of black iron, with fire standing in its open crown.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;

export const CASTER_BONES = { ...HELL_BONES, shoulder: [7.9, 12, -0.1], neck: [0, 15.2, 2.5], leg: [3.4, 0, 0] };
const SOOT = [0x070506, 0x100c0d, 0x1b1516, 0x292021, 0x3a2e2d];
const TALLOW = [0x4a3a22, 0x8a7248, 0xbfa46e, 0xe2cc98, 0xf6e8c0];
/** Embers in a burnt edge: they glow here and there along it. */
const ember = (q) => { const n = vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 9); return n > 0.62 ? FIRE[n > 0.74 ? 3 : 2] : n > 0.52 ? FIRE[1] : CHAR[0]; };
const sooty = (q, fold, up) => (up < 0.5 ? ember(q) : up < 1.4 ? CHAR[0] : cloth(SOOT, q, 0.1 + fold * 0.18));
const ragged = (q, fold, up) => (up < 0.5 ? ember(q) : bloody(q, fold, up));

/* ------------------------------------------------------------ his robes ------------------------------------------------------------ */

const wave = (x, y, z) => sin(y * 1.6 + abs(atan2(x, z)) * 1.7 + 0.6);
const chest = () => {
  // A shoulder cape of sooty rag over a red robe, and the iron mark of his office on a chain.
  const cape = worked(loft('mantle', 'y', [[2, 0, -0.2, 9.6, 7, 7.6], [6, 0, -0.1, 9, 6.7, 6.9], [9.6, 0, -0.2, 8.4, 5.8, 6], [12.6, 0, -0.3, 6.2, 4.7, 5], [15.6, 0, -0.2, 4.4, 4, 4.4]]), (x, y, z) => 0.34 * wave(x, y, z));
  const hem = (x, z) => { const a = atan2(x, z); return (z > 0 ? 8.2 - 1.4 * ramp01(2, 6, abs(x)) : 4.6) - 1.6 * vnoise(a * 2.4, 1, 0, 12) - 1.8 * max(0, sin(a * 7.3 + 1)) ** 3; };
  const disc = (x, y) => hypot(x, y - 5.4);
  return {
    K, box: [-10.6, 10.6, -3.4, 16.4, -9, 9.4], blend: 1, core: MAIL[0], skin: 1.4,
    shapes: [
      ...trunk('robe', 1, 1.02).map((s) => worked(s, (x, y) => 0.2 * sin(x * 2.1 + y * 0.35))),
      { ...cape, hard: true, d: (x, y, z) => max(cape.d(x, y, z), hem(x, z) - y, y - 15.4) },
      { tag: 'disc', hard: true, d: (x, y, z) => max(disc(x, y) - 3.7, abs(z - 6.7) - 0.6) },
      pair(path('chain', [[2.4, 8, 6.7], [4.2, 10.4, 6.1], [5.4, 13, 3.6]], 0.44, 0.44, { hard: true })),
      ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * PI * 2; return horn('spike', [sin(a) * 3.5, 5.4 + cos(a) * 3.5, 6.7], [sin(a), cos(a), 0], 1.7, 0.7); }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'chain') return iron(q, floor(y * 1.5) % 2 ? 0.34 : 0.06);
      if (q.tag === 'spike') return spike(q);
      if (q.tag === 'disc') {
        const r = disc(x, y);
        if (r > 3) return blood(q, 0.1);
        return z > 6.5 && brand(x * 2.15, (y - 5) * 2.15) < 0.12 ? FIRE[3] : iron(q, -0.18);
      }
      if (q.tag === 'mantle') return cape.d(x, y, z) < -1 ? CHAR[0] : sooty(q, wave(x, y, z), y - hem(x, z));
      return ragged(q, sin(x * 2.1 + y * 0.35), 9);
    },
  };
};

const hips = () => ({
  K, box: [-11, 10.6, -13.4, 3.8, -6, 8.4], blend: 0.9, core: MAIL[0], skin: 1.2,
  shapes: [
    loft('robe', 'y', [[-4.4, 0, 0, 5.4, 3.4, 3.8], [-1, 0, 0, 5.8, 3.9, 4], [3.6, 0, 0, 5.2, 3.9, 3.6]]),
    lapped(loft('belt', 'y', [[-1.4, 0, 0, 6.9, 5.3, 5.1], [1, 0, 0, 6.6, 5.1, 4.8], [3.2, 0, 0, 6, 4.7, 4.4]], { hard: true }), 1.55, 0.35, { from: -1.4, dip: 0.1 }),
    hoop('buckle', [0, 0.9, 5.9], 1.7, 0.5, 'z', { hard: true }),
    // A book in hide, chained shut, its leaves smouldering.
    slab('book', [-8.8, -6.2, 1], [1.4, 3.7, 3], 0.25), slab('page', [-8.8, -6.2, 1.3], [0.9, 3.4, 3.05], 0.1), path('strap', [[-6.6, 0.4, 0.8], [-8, -1.2, 0.9], [-8.8, -2.6, 1]], 0.45, 0.45, { hard: true }),
    // Three branding irons on a ring, the last mark still in them.
    hoop('ring', [7.7, -0.8, 1.4], 1.3, 0.36, 'x', { hard: true }),
    ...[[2.7, -11.4, 0], [1.2, -12.6, 1], [-0.4, -11, 2]].flatMap(([z, y, i]) => [path('iron', [[7.7, -1.6, 1.5], [8.3 + i * 0.25, -5, z], [8.7 + i * 0.3, y + 1, z]], 0.42, 0.42, { hard: true }), { ...slab('mark', [8.8 + i * 0.3, y, z], [0.4, 0.85, 0.95], 0.1), hard: true }]),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'belt': return hide(HIDE, q, q.shape.lame(x, y, z) > 0.78 ? -0.3 : 0.05);
      case 'buckle': case 'ring': return iron(q, 0.24);
      case 'iron': return iron(q, 0.12);
      case 'mark': return FIRE[y < -12 ? 3 : 2];
      case 'strap': return iron(q, floor(y * 1.6) % 2 ? 0.3 : 0);
      case 'page': return FIRE[vnoise(x * 2, y * 1.2, z * 1.2, 21) > 0.5 ? 2 : 1];
      case 'book': {
        const [v, w] = [abs(y + 6.2), abs(z - 1)];
        if (v < 0.5 || w < 0.45) return iron(q, 0.26);
        if (v > 2.8 && w > 2) return iron(q, 0.2);
        return hide(HIDE, q, 0.08);
      }
      default: return ragged(q, 0, 9);
    }
  },
});

/** Two robes in rags: that beneath is black; that above is red, and hangs open before him over a strip with three marks burnt in it. */
const HEM = -23.4;
const skirts = () => {
  const bell = loft('under', 'y', [[HEM, 0, -0.4, 7.2, 6.1, 7], [-15, 0, -0.2, 6.8, 5.8, 6.4], [-7, 0, 0, 6.3, 5.3, 5.3], [-1.5, 0, 0, 5.8, 4.7, 4.6], [0.8, 0, 0, 5.6, 4.4, 4.3]]);
  const under = worked(bell, (x, y, z) => 0.2 * sin(atan2(x, z) * 9) * clamp01(-y / 10));
  const wide = loft('over', 'y', [[HEM, 0, -1.2, 9.7, 7.6, 10], [-15, 0, -0.7, 8.6, 6.9, 8.2], [-7, 0, -0.1, 7.3, 6.1, 6.4], [-1.5, 0, 0, 6.4, 5.3, 5.2], [1, 0, 0, 6, 4.9, 4.7]]);
  const folds = (x, y, z) => sin(atan2(x, z) * 8 + 0.5 * sin(y * 0.2)) * clamp01(-y / 9);
  const over = worked(wide, (x, y, z) => 0.5 * folds(x, y, z));
  /** How far in from its torn edges a point of the upper robe is: across from the front, and up from the hem. */
  const cut = (x, y, z) => {
    const a = atan2(x, z);
    const b = abs(a);
    return [(b - 0.2 - 0.5 * clamp01(-y / 20) ** 0.8 - 0.1 * vnoise(y * 0.6, x > 0 ? 2 : 7, 0, 13)) * max(1, hypot(x, z)), y - (HEM + 1.4 + max(0, 1.5 - b) * 2.4 + 2 * vnoise(a * 3, 4, 0, 14) + 3.6 * max(0, sin(a * 5.2 + 0.8)) ** 4)];
  };
  const low = (x, z) => { const a = atan2(x, z); return HEM + 0.6 + 1.8 * vnoise(a * 3.4, 8, 0, 15) + 1.6 * max(0, sin(a * 6.4)) ** 3; };
  const strip = { tag: 'strip', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.9) - 0.4, abs(x) - 2.7 + y * 0.03, y - 0.4, -20 + torn(x, 1, 0.7) - y, 0.5 - z) };
  return {
    K, box: [-11, 11, HEM - 0.2, 1.2, -12, 8.6], blend: 0.2, core: CHAR[1],
    shapes: [
      { tag: 'under', hard: true, d: (x, y, z) => max(abs(under.d(x, y, z)) - 0.42, y - 0.6, low(x, z) - y) },
      { tag: 'over', hard: true, d: (x, y, z) => { const [w, v] = cut(x, y, z); return max(abs(over.d(x, y, z)) - 0.46, y - 0.8, -w * 0.9, -v * 0.8); } },
      strip,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'strip') {
        const up = y + 20 - torn(x, 1, 0.7);
        if (2.7 - y * 0.03 - abs(x) < 0.5 && up > 0.5) return iron(q, 0.12);
        for (const [i, h] of [-5, -10.2, -15.2].entries()) if (q.nz > 0 && rune(i, x, y - h)) return FIRE[3];
        return sooty(q, 0.6 * sin(x * 2), up);
      }
      if (q.tag === 'over') {
        const [w, v] = cut(x, y, z);
        return over.d(x, y, z) < -0.16 ? cloth(SOOT, q, 0) : ragged(q, folds(x, y, z), min(w + 0.35, v));
      }
      return sooty(q, sin(atan2(x, z) * 9), y - low(x, z));
    },
  };
};
/** The marks of his trade: a horned ring, a forked cross, a claw. */
function rune(i, x, y) {
  const w = 0.32;
  const a = abs(x);
  if (i === 0) return abs(hypot(a, y + 0.5) - 1.15) < w || (abs(a - 1.05 - 0.3 * (y - 0.6)) < w && y > 0.4 && y < 2);
  if (i === 1) return (a < w && abs(y) < 2) || (abs(y - 0.3) < w && a < 1.5) || (abs(a - (y - 0.8)) < w && y > 0.8 && y < 2.2);
  return (abs(a - 1.3 + 0.12 * y * y) < w && y < 1.6 && y > -1.6) || (a < w && y < 1.8 && y > -2.2);
}

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const cap = ell('hood', [0, 5.6, -1], [5, 6, 5.7]);
/** Below zero where the hood is open before his face. */
const gape = (x, y) => hypot(x / 4, (y - 4.2) / (y > 4.2 ? 5.1 : 8)) - 1;
const HORNS = [[2.6, 8.4, 1.6], [4.6, 11.6, 1.8], [6.7, 15.4, 0.6], [7.2, 19.2, -1.6], [6.2, 22.6, -3.4]];
/** Where the flame between his horns stands. */
export const WICK = [0, 13, 0.6];
const head = () => {
  const goat = loft('skull', 'y', [[-3.4, 0, 5, 1.5, 1.7, 1.5], [-1.6, 0, 4.7, 2, 2.3, 1.8], [1.4, 0, 3.5, 1.9, 2.5, 2.2], [4, 0, 2, 2.7, 2.9, 3], [6, 0, 0.9, 3.7, 3.3, 3.4], [8.2, 0, 0.3, 3.3, 3, 3], [10, 0, 0, 1.6, 1.6, 1.8]]);
  const inside = (x, y, z) => hypot(x / 4.1, (y - 5) / 5.4, (z - 0.8) / 5);
  const hollow = (s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), min(-gape(x, y) * 3.4 - 0.5 * vnoise(y * 0.9, x > 0 ? 1 : 6, 0, 16), z - 0.2), max(1 - inside(x, y, z), 0) * 3.6 - 0.02) });
  return {
    K: FINE, box: [-9.4, 9.4, -6.8, 24, -10.6, 9.4], blend: 0.8, core: IRON[0], skin: 1.8,
    shapes: [
      less(goat, pair(ell('hole', [2.75, 4.9, 4], [1.35, 1.05, 2.2], { rot: [0, 0, 0.5] })), pair(path('hole', [[0.62, 0.9, 6.6], [0.75, -1.6, 7.3]], 0.36, 0.56))),
      pair(path('skull', [[0.5, 5.5, 4.9], [2, 6.5, 4.6], [3.8, 7.2, 3], [4.3, 5.2, 1.9]], 0.85, 0.6)), pair(ell('skull', [2.7, 3.2, 3], [0.9, 0.7, 1.3])),
      // Its lower jaw hangs a little open on the fire behind it.
      { ...loft('jaw', 'z', [[1.6, 0, -2.4, 2.2, 0.8, 0.9], [4, 0, -4.2, 1.8, 0.75, 0.8], [6, 0, -4.9, 1.3, 0.7, 0.7], [6.9, 0, -5, 0.8, 0.4, 0.5]]), hard: true }, ell('maw', [0, -2.8, 3.4], [1.2, 1.5, 1.9], { hard: true }),
      ...[cap, path('hood', [[0, 9.8, -1], [0, 11, 2.8], [0, 10.4, 5.6]], 2.7, 1.1), path('hood', [[0, 9.4, -3], [0, 8.4, -6.8], [0, 4, -8.6], [0.4, -1, -9]], 2.8, 0.5), loft('hood', 'y', [[-5, 0, -0.8, 5.6, 5.4, 5.4], [-2, 0, -0.9, 5.1, 5, 5.2], [1, 0, -1, 5, 5, 5.4], [4.4, 0, -1, 5, 5.4, 5.6]])].map(hollow),
      pair(path('horn', HORNS, 1.4, 0.2, { hard: true, pow: 1.25 })), pair(path('band', [[2.8, 8.9, 1.62], [3.5, 10, 1.7]], 1.75, 1.6, { hard: true })),
      // The cup, on a strap of iron over the crown.
      less(loft('cup', 'y', [[10.6, 0, 0.6, 1.1, 1.1, 1.1], [11.8, 0, 0.6, 1, 1, 1], [13, 0, 0.6, 1.9, 1.9, 1.9], [13.7, 0, 0.6, 2.1, 2.1, 2.1]], { hard: true }), ell('hole', [0, 14, 0.6], [1.6, 1.3, 1.6])),
      { tag: 'strap', hard: true, d: (x, y, z) => max(abs(cap.d(x, y, z)) - 0.8, abs(x) - 0.75, 6 - y, -z - 6) },
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'horn') return horny(q, q.shape.along(x, y, z), 14);
      if (q.tag === 'band' || q.tag === 'strap') return iron(q, 0.12);
      if (q.tag === 'cup') return y > 13.2 ? blood(q, 0.1) : iron(q, 0.08);
      if (q.tag === 'maw') return FIRE[y < -3 ? 4 : 3];
      if (q.tag === 'jaw') return q.ny > 0.3 && floor(z * 1.7) % 2 ? bone(q, 0.2) : bone(q, -0.18);
      if (q.tag === 'hood') {
        const g = gape(x, y);
        if (inside(x, y, z) < 1.09) return CHAR[z > 0.6 ? 1 : 0];
        const e = g * 4 - 0.5 * vnoise(y * 0.9, x > 0 ? 1 : 6, 0, 16);
        return ragged(q, 0.6 * sin(y * 1.1 + abs(x) * 1.2), z > 0 && y > -4 ? max(0.5, e + 0.4) : min(9, (y + 5) * 1.4 + 1.2 * vnoise(x, z, 0, 17)));
      }
      if (z < 0.8) return IRON[0];
      const [u, v] = [abs(x) - 2.75, y - 4.9];
      const e = hypot((u * 0.88 + v * 0.48) / 1.55, (v * 0.88 - u * 0.48) / 1.15);
      if (e < 1.1 && z > 0.9) return e < 0.6 ? FIRE[e < 0.3 ? 5 : 3] : IRON[0];
      if (abs(abs(x) - 0.72) < 0.44 - 0.1 * abs(y + 0.4) && y < 1.6 && y > -2.2 && z > 5) return IRON[0];
      // The seam of the nose, a crack from it over one brow, and the teeth.
      if (abs(x) < 0.2 && y > 1.8 && y < 8 && q.nz > 0.3) return BONE[1];
      if (y > 5.6 && abs(x + 0.9 + 0.5 * sin(y * 2.2)) < 0.22) return BONE[0];
      if (y < -2.5) return floor(abs(x) * 1.9 + 0.5) % 2 ? BONE[1] : bone(q, 0.1);
      return bone(q, y < 0 ? -0.04 : 0.04);
    },
  };
};

/* ------------------------------------------------------------ his arms ------------------------------------------------------------ */

/** The iron cap of his left shoulder, and three tallow candles burnt down on it. */
const CANDLES = [[1.4, 3.4, -1.6, 5.2, 1.15], [4.1, 2.7, 0.9, 3.4, 1.05], [0.6, 3.6, 2, 2.6, 0.95]];
const pauldron = () => {
  const dome = ell('iron', [1.1, 0, 0], [5, 4.3, 5.2]);
  const under = ell('lame', [1.7, -2, 0], [4.8, 4.4, 5]);
  return {
    K, box: [-5, 10.4, -7.4, 11.4, -7, 7], blend: 0.35, core: IRON[0], skin: 1.2,
    shapes: [
      solid('iron', keeled(dome, 0.45, 1.4, true), 0.55, (x, y, z) => max(-1 - y + abs(z) * 0.24 - max(0, x - 3) * 0.2, (-3 - x) * 0.9)),
      solid('lame', under, 0.5, (x, y, z) => max(-4.8 - y + abs(z) * 0.3 - max(0, x - 3) * 0.16, y + 0.4, (-0.6 - x) * 0.9)),
      ...CANDLES.flatMap(([x, y, z, h, r]) => [
        path('wax', [[x, y - 0.6, z], [x, y + h, z]], r, r * 0.92, { hard: true }),
        // It has run down over the plate.
        ...[[1, 0.3], [0.2, 1], [-0.7, 0.6]].map(([u, v], i) => path('wax', [[x + u * r * 0.8, y + h * (0.7 - i * 0.2), z + v * r * 0.8], [x + u * r * 1.3, y - 0.2, z + v * r * 1.3], [x + u * r * 2.3, y - 1.6 - i * 0.5, z + v * r * 2.2]], 0.42, 0.55, { hard: true })),
        horn('wick', [x, y + h + 0.6, z], [0.05, 1, 0.05], 3, 0.72),
      ]),
      horn('spike', [5.6, 0.4, -1.6], [1, 0.35, -0.3], 4.2, 1.2, [0, 1, 0]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'wick') return FIRE[q.shape.along(q.x, q.y, q.z) < 0.3 ? 4 : q.shape.along(q.x, q.y, q.z) < 0.7 ? 3 : 2];
      if (q.tag === 'wax') return TALLOW[max(0, min(4, floor(lit(q, 0, { base: 0.42, top: 0.3, front: 0.1, mottle: 0.1 }) * 5)))];
      if (q.tag === 'spike') return spike(q);
      return rimmed(q, 0.55);
    },
  };
};

const upper = (side) => () => ({
  K, box: [-4.2, 4.2, -10.8, 3, -4.2, 4.2], blend: 1.2, core: CHAR[1],
  shapes: upperArm('sleeve', side, 1.12).map((s) => rucked(s, -8, 3.4, 0.34)),
  paint: (q) => (q.d > 0 ? 0 : ragged(q, sin(q.y * 2.4 + q.x), 9)),
});

const plated = (q) => (q.tag === 'mail' ? mail(MAIL, q) : rimmed(q, 0.5));
const bracer = () => solid('iron', keeled(loft('iron', 'y', [[-8.6, 0, 0, 2.1, 2.2, 2.2], [-5, 0, 0, 2.6, 2.6, 2.7], [-1.6, 0, 0, 3.1, 3, 3.2]]), 0.3, 1.3, true), 0.36, (x, y, z) => max(-8.2 - y, y + 1.6 - max(0, -z) * 0.3));
/** The sleeve of his right arm hangs open to the knee, in rags; that of his left has burnt away, and the heat has gone up the iron. */
const lower = (side) => () => {
  if (side < 0) {
    const low = (x, z) => -3 + 2.2 * vnoise(atan2(x, z) * 1.8, 2, 0, 18);
    const sleeve = loft('sleeve', 'y', [[-3.4, 0, 0, 3.7, 3.6, 3.9], [0.2, 0, 0, 3.1, 2.9, 3.2], [2.4, 0, 0, 2.5, 2.5, 2.6]]);
    return {
      K, box: [-4.4, 4.4, -9.8, 3, -4.4, 4.4], blend: 0.8, core: IRON[0],
      shapes: [...foreArm('mail', 1.06), bracer(), { tag: 'sleeve', hard: true, d: (x, y, z) => max(abs(sleeve.d(x, y, z)) - 0.5, low(x, z) - y) }],
      paint(q) {
        const { x, y, z, d } = q;
        if (d > 0) return 0;
        if (q.tag === 'sleeve') return ragged(q, 0.4 * sin(atan2(x, z) * 5), y - low(x, z));
        const seam = abs(vnoise(x * 0.55, y * 0.5, z * 0.55, 19) - 0.5);
        const hot = ramp01(-3, -9, y);
        return seam < 0.02 + 0.09 * hot ? FIRE[hot > 0.6 ? 3 : 2] : plated(q);
      },
    };
  }
  const bell = loft('sleeve', 'y', [[-10.6, 0, -1, 3.4, 2.8, 10.2], [-6, 0, -0.3, 3.2, 2.9, 7.6], [-3, 0, 0, 3.1, 2.9, 4.8], [0.2, 0, 0, 3, 2.8, 3.1], [2.2, 0, 0, 2.5, 2.5, 2.6]]);
  const low = (x, z) => -5 - max(0, -z - 1) * 0.44 + 2.6 * max(0, sin(z * 1.35 + (x > 0 ? 0 : 1))) ** 3 + 0.9 * vnoise(z * 0.9, x > 0 ? 3 : 8, 0, 20);
  const fold = (x, y, z) => sin(atan2(x, z) * 6) * clamp01(-y / 6);
  return {
    K, box: [-4.6, 4.6, -11, 3, -12, 4.2], blend: 0.8, core: IRON[0],
    shapes: [...foreArm('mail', 1.04), bracer(), { tag: 'sleeve', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.26 * fold(x, y, z)) - 0.45, low(x, z) - y) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag !== 'sleeve') return plated(q);
      return bell.d(x, y, z) < -0.12 ? cloth(SOOT, q, 0) : ragged(q, fold(x, y, z), y - low(x, z));
    },
  };
};

/** The hand under the coal: open, clawed, and hotter to its fingertips. */
const open = () => ({
  K: FINE, box: [-3.6, 3.6, -7, 4.4, -3.2, 3.8], blend: 0.5, core: IRON[0],
  shapes: [
    ...palm(-1, 1.3),
    ...[-1.44, -0.48, 0.48, 1.4].map((z, i) => horn('claw', [0.75, (-3.4 + abs(i - 1.6) * 0.3) * 1.3, z], [0.35, -1, 0], 1.9, 0.5, [0.6, 0, 0])), horn('claw', [1, -2.3, 2.3], [0.4, -1, 0], 1.5, 0.5, [0.5, 0, 0]),
    solid('cuff', loft('cuff', 'y', [[1, 0, 0, 1.8, 1.9, 1.9], [2.4, 0, 0, 2.1, 2.2, 2.2], [3.8, 0, 0, 2.6, 2.7, 2.8]]), 0, (x, y) => max(1 - y, y - 3.7)),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'cuff') return rimmed(q, 0.5);
    const hot = clamp01((-0.4 - y) / 5) + (x > 0.3 ? 0.2 : 0) + (vnoise(x, y, z, 22) - 0.5) * 0.2;
    if (q.tag === 'claw' || hot > 0.72) return FIRE[hot > 1 ? 3 : hot > 0.85 ? 2 : 1];
    if (hot > 0.42 && floor((y + x * 0.6) * 1.4 + 40) % 2) return FIRE[hot > 0.56 ? 1 : 0];
    return iron(q, floor((y + x * 0.6) * 1.4 + 40) % 2 ? 0.1 : -0.12);
  },
});

/** What walks under the robes: mail, and never any plate to catch in them. */
const leg = (side) => () => ({ K: 1.5, box: [-4.2, 4.2, -13.2, 2.8, -4.2, 4.2], shell: 0.45, blend: 1.1, core: MAIL[0], shapes: thigh('mail', side, 0.78), paint: (q) => (q.d > 0 ? 0 : mail(MAIL, q)) });
const calf = () => () => ({ K: 1.6, box: [-3.4, 3.4, -11.8, 3, -3.8, 3.8], blend: 0.8, core: MAIL[0], skin: 1.3, shapes: shin('iron', 1), paint: (q) => (q.d > 0 ? 0 : iron(q)) });

/* ------------------------------------------------------------ his cape ------------------------------------------------------------ */

export const TAILS_AT = [0, 11.4, -6.2];
/** Sooty black, in two tails, and holed by sparks. */
const cape = () => {
  const LOW = -32;
  const half = (y) => 6.4 + 3.8 * ramp01(2, LOW, y);
  const fold = (x, y) => cos(x * 1.1 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.3 + 0.7 * ramp01(-3, -24, y));
  const back = (x, y) => -0.9 - 3.4 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (4.4 - 1.6 * ramp01(0, LOW, y)) + 0.8 * fold(x, y);
  const hem = (x) => LOW + torn(x, 5, 1.5) + 14 * max(0, 1 - abs(x) / 2.6) ** 1.4 + max(0, abs(x) - 6) ** 2 * 0.36;
  const burnt = (x, y) => { let h = 9; for (const [u, v, r] of [[-5.6, -14, 0.9], [-4.2, -16, 0.6], [4.4, -20, 1.1], [6, -9, 0.7], [-3.6, -23, 0.8]]) h = min(h, hypot(x - u, y - v) - r * (0.8 + 0.5 * vnoise(x, y, 0, 23))); return h; };
  return {
    K: 1.9, box: [-12, 12, -32.4, 2.4, -7, 6], blend: 0.2, core: CHAR[1],
    shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.56, (abs(x) - half(y) + 0.9 * vnoise(y * 0.7, x > 0 ? 3 : 9, 0, 6)) * 0.8, y - 1.6 + (x / 6) ** 2 * 1.2, (hem(x) - y) * 0.7, -burnt(x, y)) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const up = min((y - hem(x)) * 0.8, burnt(x, y));
      if (z > back(x, y)) return up < 0.5 ? FIRE[1] : toneAt([0x180506, 0x2c090a, 0x430d0d, 0x5a1311], lit(q, fold(x, y) * -0.16));
      return sooty(q, -fold(x, y), up);
    },
  };
};

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

/** The fire in the skull on his staff, over his fist. */
export const BRAND_AT = [0, 28.4, 0.2];
const staff = () => {
  const Y = 25.4;
  const twist = (y) => y * 0.55;
  const strand = (a) => ({ tag: 'haft', hard: true, d: (x, y, z) => max(hypot(x - 0.55 * cos(twist(y) + a), z - 0.55 * sin(twist(y) + a)) - 0.62, 5.4 - y, y - 20.4) * 0.8 });
  return {
    K: FINE, box: [-8.6, 8.6, -25, 36, -4.6, 5], blend: 0.5, core: IRON[0], skin: 1.4,
    shapes: [
      path('haft', [[0, -20.4, 0], [0, 6, 0]], 0.8, 0.8, { hard: true }), strand(0), strand(PI),
      ...[[-18.6, 1.4], [-5.6, 1.4], [5.6, 1.5], [20.4, 1.8]].map(([y, r]) => ell('knob', [0, y, 0], [r, 0.85, r], { hard: true })), horn('spike', [0, -20, 0], [0, -1, 0], 4.6, 1.1),
      // Four claws of iron hold the skull.
      ...[0, 1, 2, 3].map((i) => { const a = (i + 0.5) * (PI / 2); const [s, c] = [sin(a), cos(a)]; return path('claw', [[s * 0.8, 20.6, c * 0.8], [s * 3, 21.6, c * 2.8], [s * 3.7, 24, c * 3.5], [s * 3.3, 26, c * 3.1]], 0.6, 0.26, { hard: true }); }),
      less(ell('skull', [0, Y, -0.1], [3, 3.2, 3.3]), ell('hole', [0, Y + 3.4, 0], [2, 1.8, 2.1]), pair(ell('hole', [1.25, Y - 0.1, 3], [0.88, 0.9, 1.6]))),
      slab('skull', [0, Y - 2.9, 1.2], [1.6, 1.5, 1.6], 0.6), pair(ell('skull', [1.9, Y - 1.5, 2.1], [0.8, 0.6, 0.9])),
      pair(path('horn', [[2.5, Y + 1.4, 0], [5.2, Y + 1.6, 0], [7.2, Y + 3.6, 0.2], [7.4, Y + 6.8, 0.6], [5.9, Y + 9.4, 1]], 1.05, 0.18, { hard: true, pow: 1.3 })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'spike') return spike(q);
      if (q.tag === 'knob') return blood(q, 0.08);
      if (q.tag === 'claw') return iron(q, 0.22);
      if (q.tag === 'horn') return horny(q, q.shape.along(x, y, z), 10);
      if (q.tag === 'haft') return y > -5 && y < 5 ? hide(HIDE, q, floor(y * 1.2 + atan2(x, z) / PI + 60) % 2 ? 0.16 : -0.12) : iron(q, 0.06);
      const e = hypot((abs(x) - 1.25) / 1.05, (y - Y + 0.1) / 1.05);
      if (e < 1 && z > 0.6) return FIRE[e < 0.6 ? 5 : 3];
      if (y > Y + 1.6 && hypot(x, z) < 2.1) return FIRE[4];
      if (z > 2.4 && abs(x) < 0.42 && y < Y - 1 && y > Y - 1.9) return IRON[0];
      if (z > 2 && y < Y - 2.5) return abs(y - Y + 3.1) < 0.24 || floor(abs(x) * 2 + 0.5) % 2 ? BONE[1] : bone(q, 0.1);
      return bone(q);
    },
  };
};

/** The coal: a lump of the forge's own, black crust split to the fire in it. */
const coal = () => ({
  K: FINE, box: [-3.2, 3.2, -3.2, 3.2, -3.2, 3.2], blend: 0.1, core: FIRE[4],
  shapes: [{ tag: 'coal', hard: true, d: (x, y, z) => hypot(x, y * 1.06, z) - 2.35 - 0.9 * (vnoise(x * 0.55, y * 0.55, z * 0.55, 24) - 0.5) }],
  paint(q) {
    if (q.d > 0) return 0;
    const seam = abs(vnoise(q.x * 0.62 + 9, q.y * 0.62, q.z * 0.62, 25) - 0.5);
    return seam < 0.035 ? FIRE[4] : seam < 0.075 ? FIRE[3] : seam < 0.11 ? FIRE[2] : seam < 0.14 ? FIRE[0] : CHAR[vnoise(q.x * 1.4, q.y * 1.4, q.z * 1.4, 26) > 0.5 ? 2 : 1];
  },
});
/** The fire that licks round it: five tongues, each out from the coal and up. */
const lick = () => ({
  K: FINE, box: [-4.6, 4.6, -3, 6.4, -4.6, 4.6], blend: 0.1, core: FIRE[3],
  shapes: [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * PI * 2;
    const at = (r, y, o = 0) => [sin(a + o) * r, y, cos(a + o) * r];
    return path('lick', [at(2.6, -1.6), at(3.7, 0.4, 0.35), at(3.2, 2.8, 0.75), at(1.7 + (i % 2) * 0.6, 4.6 + (i % 3) * 0.6, 1.25)], 0.56, 0.22, { hard: true });
  }),
  paint: (q) => (q.d > 0 ? 0 : FIRE[q.y < -0.4 ? 3 : q.y < 2.6 ? 2 : 1]),
});

/** Where the pieces that are his own hang; `palm`: over his open left hand, from its joint. */
export const CASTER_AT = { pauldron: CASTER_BONES.shoulder, cape: TAILS_AT, brand: BRAND_AT, wick: WICK, palm: [5, -3.4, 0.4] };
const D = DEMON_PIECES;
export const CASTER_PIECES = {
  chest, hips, skirts, head, pauldron, arm: upper, fore: lower, hand: (side) => (side > 0 ? () => dyed(D.hand(side)) : open), thigh: leg, shin: calf, foot: hoof,
  staff, coal, lick, cape, ...Object.fromEntries([0, 1, 2].flatMap((i) => [[`brand${i}`, flame(9, 2, i + 1)], [`wick${i}`, flame(5.2, 1.15, i + 4)]])),
};

let form = null;
export function hellcasterForm() {
  return (form ||= joinKnight(CASTER_PIECES, ['chest', 'hips', 'skirts', 'head', 'staff', 'coal', 'lick', 'cape', 'brand0', 'brand1', 'brand2', 'wick0', 'wick1', 'wick2']));
}
