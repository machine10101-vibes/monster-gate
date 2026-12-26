import {
  BARREL, BONE, BRASS, FACE, FINE, IRON, JAW, K, LEATHER, SKIN, WOOD, belt, bootC, bootOf, brass, dwarfEye, faceC, gloveOf, hairC, iron, jawOf, joinDwarf, leather, lights, mawAt, neck, pelt, plait, plaitC, shaggy, shinOf, skullOf, thighOf,
  way,
} from './dwarfForm.js';
import { clamp01, ell, hoop, horn, lathe, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, fist, foreArm, lit, rucked, skinC, upperArm } from './manForm.js';
import { solid } from './plateForm.js';

/**
 * The Dark Dwarf Hunter, carved in pieces over the dwarf of src/entities/dwarfForm.js: he wears the bear he killed, its jaws
 * for a hood, its paws tied on his chest and its hide down his back; under it green wool and leather, a jaw trap and a knife
 * at his belt, a quiver behind his shoulder. One eye looks through a glass. His crossbow is a stag's antlers on a stock of oak,
 * its string and its bolt pieces of their own, for he has to draw it again after every shot.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const JADE = lights([0x0d5a24, 0x1f9a3c, 0x4be262, 0xa2ffa0, 0xecffe2]);
const PINE = [0x08140f, 0x10241b, 0x1a382a, 0x29523c, 0x3f7253, 0x639773];
const BEAR = [0x120c09, 0x22170f, 0x38271b, 0x543c29, 0x77583d, 0x9c7a56];
const RAVEN = [0x09090d, 0x121318, 0x1e2027, 0x2e3039, 0x454853, 0x686c78];
const HOSE = [0x15100d, 0x261c16, 0x3b2d24, 0x534135, 0x6f5949, 0x8f7761];
const CORD = [0x3a342a, 0x5d5444, 0x847960, 0xa89b7c, 0xc9bd9c, 0xe6dcc0];

const furC = (q, more = 0) => pelt(BEAR, q, more);
const bone = (q, more = 0) => toneAt(BONE, lit(q, more));
/** Stitches along a seam, `u` along it and `v` off it. */
const stitch = (u, v) => abs(v) < 0.3 && abs(((u * 0.9 + 40) % 1) - 0.5) < 0.26;

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const front = (x, y, out = 0) => { let z = 9; while (z > 0 && BARREL.d(x, y, z) > out) z -= 0.15; return z; };
/** His quiver, from the bottom of it up behind his right shoulder. */
const QUIVER = [[2.2, 0.4, -9], [6.2, 10.6, -9.4]];
const shaft = (i) => { const a = i * 2.39996; const r = 0.62 * Math.sqrt(i); const [x, y, z] = QUIVER[1]; return [x + cos(a) * r * 0.9, y, z + sin(a) * r, 3.4 + (i * 7 % 5) * 0.34]; };
const chest = () => ({
  K, box: [-10.6, 10.8, -3, 17.4, -12.6, 10.4], blend: 1, core: LEATHER[0], skin: 1.6,
  shapes: [
    { ...BARREL, tag: 'wool' }, neck(),
    // A jerkin of hide, laced down the front, the wool showing at his sides.
    solid('jerkin', BARREL, 0.55, (x, y, z) => max(abs(x) - 6.4 - (z < 0 ? 1.6 : 0), y - 10.6, z > 0 ? 0.5 + max(0, y - 5) * 0.1 - abs(x) : -9)),
    // The mantle: the bear's shoulders over his, and its two paws tied down on his chest.
    shaggy(loft('fur', 'y', [[7.4, 0, -1.6, 10, 2.4, 5.8], [9.4, 0, -1.2, 9.8, 4.4, 6.4], [11.4, 0, -0.9, 8.4, 5, 6], [13.2, 0, -0.6, 6, 4.2, 5], [14.6, 0, -0.6, 4.2, 3, 3.6]], { hard: true }), 1.1),
    pair(shaggy(path('fur', [[6.6, 10.8, 2.2], [6.1, 8, 5.6], [5.2, 4.6, 6.9], [4.9, 2.6, 7.1]], 1.9, 1.35, { hard: true }), 0.6)), pair(ell('paw', [4.8, 1.8, 7.3], [1.75, 1.4, 1.15], { hard: true })),
    ...[-1.1, -0.36, 0.36, 1.1].map((o) => pair(horn('claw', [4.8 + o, 0.9, 7.9], [o * 0.12, -1, 0.3], 1.7, 0.36))),
    // Teeth on a cord round his neck.
    ...[-3.1, -1.9, -0.7, 0.7, 1.9, 3.1].map((x) => horn('tooth', [x, 7.2 + x * x * 0.14, front(x, 7.2, 0.9)], [0, -1, 0.1], 1.9, 0.5)), path('cord', [-3.8, -2, 0, 2, 3.8].map((x) => [x, 7.3 + x * x * 0.14, front(x, 7.4, 0.8)]), 0.36, 0.36, { hard: true }),
    // The quiver, and six bolts in it.
    less(path('quiver', QUIVER, 1.75, 2.05, { hard: true }), path('hole', [[5.6, 9, -9.3], [6.6, 11.8, -9.45]], 1.5, 1.5)), ...[0.06, 0.94].map((t) => { const at = QUIVER[0].map((v, i) => v + (QUIVER[1][i] - v) * t); const s = path('ring', QUIVER, 2, 2.3, { hard: true }); return { tag: 'ring', hard: true, d: (x, y, z) => max(s.d(x, y, z), abs((x - at[0]) * 0.36 + (y - at[1]) * 0.93) - 0.5) }; }),
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => { const [x, y, z, l] = shaft(i); return [path('shaft', [[x - 0.4, y - 1.5, z], [x + l * 0.36, y + l * 0.93, z]], 0.34, 0.34, { hard: true }), { tag: 'fletch', hard: true, i, d: (X, Y, Z) => { const [u, v] = [(X - x) * 0.36 + (Y - y) * 0.93, (X - x) * 0.93 - (Y - y) * 0.36]; return max(min(max(abs(v) - 0.95, abs(Z - z) - 0.2), max(abs(Z - z) - 0.95, abs(v) - 0.2)), abs(u - l + 0.5) - 1.25); } }]; }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'skin': return skinC(SKIN, q, -0.12);
      case 'fur': return furC(q, 0.02 - 0.14 * clamp01((8.4 - y) / 3) * (abs(x) > 7 ? 1 : 0));
      case 'paw': return y < 1.4 && abs(((x * 1.35 + 40.5) % 1) - 0.5) < 0.12 ? BEAR[0] : furC(q, -0.14);
      case 'claw': case 'tooth': return bone(q, 0.1 - 0.3 * (1 - q.shape.along(x, y, z)));
      case 'cord': return CORD[1];
      case 'jerkin': {
        const e = q.shape.edge(x, y, z);
        // Lacing across the gap in front, and a seam where the hides meet.
        if (z > 0 && e < 1.1 && abs(x) < 2.2) return stitch(y * 1.3, e - 0.7) ? CORD[3] : leather(q, 0.16);
        if (e < 0.45) return leather(q, -0.32);
        return stitch(y, abs(x) - 4.2) ? CORD[2] : leather(q, 0.02 + (abs(x) > 4.2 ? -0.16 : 0));
      }
      case 'quiver': { const u = (x - 2.2) * 0.36 + (y - 0.4) * 0.93; return abs(((u * 0.42 + 40) % 1) - 0.5) < 0.08 ? CORD[2] : leather(q, 0.06); }
      case 'ring': return brass(q, 0);
      case 'shaft': return bone(q, -0.36);
      case 'fletch': return toneAt(q.shape.i % 3 ? PINE : JADE.map((c) => c & 0xffffff), clamp01(0.62 + 0.2 * sin(y * 5)));
      default: return abs(x) < 1.4 && z > 0 && y < 10 ? cloth(PINE, q, abs(((y * 0.62 + abs(x) * 0.5 + 40) % 1) - 0.5) < 0.13 ? 0.34 : 0) : cloth(PINE, q, 0.04);
    }
  },
});

/** A jaw trap on a ring at his left hip, a skinning knife at his right. */
const TRAP = [-9, -3.9, 0.4];
const hips = () => ({
  K, box: [-11, 10.6, -7.8, 3, -7.2, 9], blend: 1, core: HOSE[0], skin: 1.4,
  shapes: [
    loft('hose', 'y', [[-5, 0, 0.1, 6.4, 4.6, 4.8], [-2, 0, 0.2, 7.1, 5.6, 5], [2.4, 0, 0.3, 7.1, 6, 5]]), belt(0.1, 1.35, 0.7),
    // A clasp cut from the root of an antler, a stone set in it.
    ell('clasp', [0, 0.1, 7.3], [2.1, 1.9, 0.8], { hard: true }), ell('stone', [0, 0.1, 7.95], [0.95, 0.95, 0.55], { hard: true }),
    ...[0, 1].flatMap((i) => [hoop('trap', [TRAP[0] - 0.45 + i * 0.9, TRAP[1], TRAP[2]], 3.5, 0.46, 'x'), ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => { const a = (n + i * 0.5) * PI / 4; return horn('trap', [TRAP[0] - 0.45 + i * 0.9, TRAP[1] + cos(a) * 3.2, TRAP[2] + sin(a) * 3.2], [0, -cos(a), -sin(a)], 1.5, 0.5); })]),
    path('cord', [[-7.6, 0.6, 0.6], [-8.6, 0.2, 0.6]], 0.42, 0.42, { hard: true }), hoop('trap', [-8.7, 0.5, 0.6], 0.7, 0.3, 'x'),
    slab('pouch', [6.2, -2.2, 4.4], [1.7, 1.7, 1.3], 0.6, { rot: [0, 0.75, 0] }), slab('flap', [6.4, -1.4, 4.6], [1.85, 0.95, 1.35], 0.5, { rot: [0, 0.75, 0] }), ell('button', [7.3, -2, 5.6], [0.5, 0.5, 0.5], { hard: true }),
    path('sheath', [[8.4, -0.6, -0.8], [9, -4, -0.2], [9, -6.9, 0.8]], 1.05, 0.42, { hard: true, flat: 0.9 }), path('hilt', [[8.4, -0.4, -0.9], [8.2, 2.4, -1.5]], 0.62, 0.56, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'belt': return abs(y - 0.1) > 1 ? leather(q, -0.26) : abs(((way(q) / 2.2 + 40) % 1) - 0.5) + abs(y - 0.1) * 0.3 < 0.2 ? BONE[3] : leather(q, 0.06);
      case 'clasp': return bone(q, hypot(x, y - 0.1) > 1.35 && floor(atan2(x, y - 0.1) * 5 + 20) % 2 ? -0.42 : -0.12);
      case 'stone': return JADE[hypot(x, y - 0.1) < 0.42 ? 4 : 2];
      case 'trap': return iron(q, 0.12);
      case 'cord': return CORD[2];
      case 'pouch': return leather(q, 0.02);
      case 'flap': return leather(q, 0.2);
      case 'button': return bone(q, 0);
      case 'sheath': return stitch(y, z + 0.2 - (y + 0.6) * -0.2) ? CORD[2] : leather(q, y < -5.8 ? -0.4 : -0.08);
      case 'hilt': return bone(q, floor(y * 2.2 + 20) % 2 ? -0.34 : -0.04);
      default: return cloth(HOSE, q);
    }
  },
});

/** The skirt of his tunic, and the ragged hides belted on over it. */
const HEM = -6.4;
const skirts = () => {
  const bell = loft('wool', 'y', [[HEM, 0, 0, 8.7, 7.4, 6.9], [-3, 0, 0.1, 8, 6.7, 6], [0.8, 0, 0.2, 7.2, 5.8, 5.2]]);
  const hide = shaggy(bell, 0.7, 9);
  const low = (a) => -4.2 - 1.6 * abs(sin(a * 3.5 + 0.5)) - 1.4 * vnoise(a * 3 + 9, 0, 0, 6);
  return {
    K, box: [-10.2, 10.2, -7.6, 1, -9, 9.4], blend: 0.2, core: PINE[0],
    shapes: [
      { tag: 'wool', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z)) - 0.46, y - 0.8, HEM - y, z < 0 ? 0.35 - abs(x) + max(0, -3 - y) * -0.12 : -9) },
      { tag: 'fur', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(abs(hide.d(x, y, z) - 0.95) - 0.5, low(a) - y, y - 0.5, z > 0 ? 2.5 - y * 0.16 - abs(x) : 0.6 - abs(x)); } },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'fur') return bell.d(x, y, z) < 0.7 ? toneAt(LEATHER, 0.25) : furC(q, -0.05 - 0.04 * (y + 3));
      if (bell.d(x, y, z) < -0.14) return PINE[0];
      const v = y - HEM;
      // A band of bone-white thread above the hem: points, one after another.
      const u = abs(((way(q) / 1.9 + 40) % 1) - 0.5) * 2;
      return v < 0.8 ? leather(q, -0.12) : v < 2.6 && abs(v - 1.1 - u * 1.2) < 0.26 ? CORD[3] : cloth(PINE, q, 0.04);
    },
  };
};

/** The bear's hide, down his back to his calves. */
const CLOAK_AT = [0, 11.4, -5.4];
const cloak = () => {
  const LOW = -23.5;
  const half = (y) => 7.6 + 2.8 * ramp01(1, -12, y) - 2.4 * ramp01(-15, LOW, y);
  const back = (x, y) => -0.9 - 2.4 * ramp01(-1, LOW, y) + (x / half(y)) ** 2 * (4 - ramp01(0, LOW, y)) + 0.5 * cos(x * 0.8) * ramp01(-3, -20, y);
  const hem = (x) => LOW + 2.2 * vnoise(x * 0.9, 3, 0, 8) + abs(sin(x * 1.3)) * 0.9 + (x / 9) ** 2 * 3;
  const thick = (x, y, z) => 0.62 + 0.9 * (vnoise(x * 1.3, y * 0.42, z, 4) - 0.35) * (z < back(x, y) ? 1 : 0);
  return {
    K: 1.8, box: [-11.4, 11.4, LOW - 0.4, 2, -6, 5.6], blend: 0.2, core: BEAR[1],
    shapes: [{ tag: 'fur', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - thick(x, y, z), (abs(x) - half(y) - 0.7 * vnoise(y * 0.9, 0, 0, 3)) * 0.8, y - 1.4, hem(x) - y) }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      // Bare hide on the inside of it; a dark stripe down the bear's back on the outside.
      if (z > back(x, y) + 0.2) return toneAt(LEATHER, lit(q, 0.1 + (vnoise(x * 0.5, y * 0.5, 0, 6) - 0.5) * 0.4));
      return furC(q, 0.06 - 0.3 * clamp01(1.6 - abs(x) * 0.6) - 0.02 * (y + 12) * 0.4);
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const GLASS = [1.75, 4.4, 4];
/** Above and behind this the bear's head covers his: it comes low over his brow and down to his shoulders at the back. */
const brim = (x, y, z) => (z > 0.6 ? 7.7 - abs(x) * 0.24 - y : z > -1.6 ? 6 - (0.6 - z) * 3.4 - y : -1.6 - y);
const head = () => ({
  K: FACE, box: [-6.8, 6.8, -3.4, 15.6, -7.8, 8], shell: 0.45, blend: 0.7, core: BEAR[0], skin: 1.5,
  shapes: [
    ...skullOf(), pair(ell('skin', [3.85, 3.7, -0.3], [0.7, 1.3, 1])),
    // The bear: its skull over his, the hide of its neck, its cheeks at his temples.
    ...[ell('fur', [0, 7.8, -1.5], [5.1, 4.9, 5.2]), ell('fur', [0, 2.8, -2.5], [4.9, 5.8, 4.1])].map((s) => { const f = shaggy(s, 0.7, 7); return { ...f, hard: true, d: (x, y, z) => max(f.d(x, y, z), brim(x, y, z)) }; }),
    pair(shaggy(path('fur', [[4.1, 8, 1.8], [4.8, 4.6, 1], [4.8, 0.8, 0.4], [4.5, -1.8, 0.6]], 1.25, 0.9, { hard: true }), 0.5)),
    // Its muzzle out over his brow, its nose, and its ears.
    loft('muzzle', 'z', [[0.8, 0, 9.6, 3.3, 2.6, 1.7], [2.8, 0, 9.7, 2.6, 1.9, 1.35], [5, 0, 9.7, 1.9, 1.3, 1.1], [6.5, 0, 9.8, 1.5, 1, 1]], { hard: true }), ell('snout', [0, 10.7, 6.7], [1.05, 0.75, 0.7], { hard: true }),
    pair(path('ear', [[3.4, 11.4, -1.2], [4.2, 13.1, -1.4]], 1.7, 1.35, { hard: true, flat: 0.55 })), pair(ell('bead', [2.35, 10.9, 2.4], [0.62, 0.55, 0.62], { hard: true })), pair(path('ridge', [[1.2, 11.6, 2.8], [2.6, 11.7, 2.2], [3.5, 11, 1.3]], 0.7, 0.45, { hard: true })),
    // The teeth of its upper jaw, hanging before his brow.
    pair(horn('fang', [1.3, 8.9, 5.7], [0.06, -1, 0.1], 1.9, 0.55)), ...[0.4].map((x) => pair(horn('fang', [x, 8.9, 6.4], [0, -1, 0], 0.7, 0.34))), ...[4.4, 3.3].map((z, i) => pair(horn('fang', [1.9 + i * 0.45, 8.6 - i * 0.2, z], [0.05, -1, 0], 0.95, 0.42))),
    // The glass over his right eye, and its strap.
    hoop('rim', GLASS, 1.25, 0.42, 'z', { h: 2.2 }), ell('lens', [GLASS[0], GLASS[1], GLASS[2] + 0.35], [1.15, 1.15, 0.5], { hard: true }), hoop('rim', [GLASS[0], GLASS[1], GLASS[2] - 1.1], 1.5, 0.4, 'z'),
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(ell('', [0, 4.6, -0.4], [4.05, 5, 4.35]).d(x, y, z)) - 0.36, abs(y - 4.6 - x * 0.12) - 0.42, 0 - z) },
    pair(path('tash', [[0.4, 2.3, 4.3], [2.1, 1.8, 4.7], [3.4, 0.6, 4.2], [3.9, -1.2, 4]], 1.05, 0.3, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'fur': return z > 0 && q.ny < -0.6 ? BEAR[0] : furC(q, 0.06 - 0.2 * clamp01(1.3 - abs(x)));
      case 'muzzle': return q.ny < -0.5 ? 0x3a1a1c : abs(x) < 0.16 && z > 5 ? BEAR[0] : toneAt(BEAR, lit(q, 0.16 + (vnoise(x * 2, y * 2, z * 0.8, 5) - 0.5) * 0.3));
      case 'snout': return z > 6.9 && abs(abs(x) - 0.45) < 0.24 && y < 10.7 ? 0x08070a : toneAt([0x121016, 0x201d26, 0x322e3a, 0x4b4656], lit(q, 0));
      case 'ear': return z > -0.9 && hypot(abs(x) - 4.1, y - 12.9) < 0.9 ? 0x4a2c26 : furC(q, 0.04);
      case 'ridge': return furC(q, 0.14);
      case 'bead': return y > 11.05 && abs(x) < 2.5 ? 0x8d95a2 : 0x0c0b10;
      case 'fang': return bone(q, 0.12 - 0.4 * (1 - q.shape.along(x, y, z)));
      case 'rim': return brass(q, 0.06);
      case 'lens': { const r = hypot(x - GLASS[0] + 0.25, y - GLASS[1] - 0.25); return JADE[r < 0.4 ? 4 : r < 0.8 ? 3 : 2]; }
      case 'strap': return leather(q, -0.1);
      case 'tash': return hairC(RAVEN, q, hypot(y - 1.9, z - 4.4) * 7, 0.08);
      default:
    }
    if (mawAt(x, y, z)) return 0x1c090c;
    if (z > 1.6 && q.tag !== 'nose' && x < 0) { const e = dwarfEye(x, y, JADE, { wide: 1.15, high: 1.2 }); if (e) return e; }
    return faceC(q, RAVEN, y > 5.4 ? -0.2 : 0);
  },
});

/** One thick club of a beard, bound round three times in green, with a bear's tooth on the end of it. */
const BEARD_AT = [0, -3.6, 3.4];
const beard = () => {
  const tail = [[0, 2.2, 0.3], [0, -0.8, 2.9], [0, -3.6, 4.6], [0, -6.4, 5]];
  const club = plait('plait', tail, 2.7, 1.25, 4);
  return {
    K: 2.3, box: [-3.8, 3.8, -11.6, 3.6, -2.4, 8], blend: 0.3, core: RAVEN[0], skin: 1.4,
    shapes: [
      club, ...[0.42, 0.7, 0.97].map((t) => { const s = path('', tail, 3, 1.6); return { tag: 'bind', hard: true, d: (x, y, z) => max(s.d(x, y, z), abs(s.along(x, y, z) - t) * 11 - 0.55) }; }),
      ell('tuft', [0, -7.8, 5.1], [1.35, 1.7, 1.1], { hard: true }), horn('tooth', [0.9, -7, 6], [0.15, -1, 0.1], 2.6, 0.55), horn('tooth', [-0.9, -7, 6], [-0.15, -1, 0.1], 2.1, 0.5),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      switch (q.tag) {
        case 'bind': return toneAt(PINE, lit(q, floor((x + y * 1.4) * 1.8 + 40) % 2 ? 0.3 : 0));
        case 'tuft': return hairC(RAVEN, q, x * 7, 0.04);
        case 'tooth': return bone(q, 0.1 - 0.3 * (1 - q.shape.along(x, y, z)));
        default: return plaitC(RAVEN, q, 4);
      }
    },
  };
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const CAP = [9.7, 10.6, -0.2];
/** Fur over his shoulder, hanging in points, three ribs of the bear laid along it. */
const pauldron = () => ({
  K, box: [-5.2, 7.6, -7.6, 5.6, -6.6, 6.6], blend: 0.6, core: BEAR[0], skin: 1.5,
  shapes: [
    shaggy(ell('fur', [0.7, 0.1, 0], [4.7, 3.8, 4.9]), 1.1),
    ...[-0.7, -0.1, 0.5, 1.1, 1.7, 2.3, 2.9, 3.5].map((a, i) => path('fur', [[0.9 + sin(a) * 3.8, -0.6, cos(a) * 4], [1.2 + sin(a) * 4.3, -3, cos(a) * 4.4], [1.3 + sin(a + 0.1) * 4.1, -5 - (i % 3) * 0.9, cos(a + 0.1) * 4.2]], 1.35, 0.22)),
    ...[-2, 0, 2].map((z) => path('rib', [[-2.2, 3.6, z * 0.9], [1.6, 4.5, z], [4.8, 2.6, z * 1.1], [5.9, -0.4, z * 1.15]], 0.55, 0.36, { hard: true })), path('cord', [[1.6, 4.4, -2.7], [1.8, 4.7, 0], [1.6, 4.4, 2.7]], 0.4, 0.4, { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rib' ? bone(q, -0.04) : q.tag === 'cord' ? toneAt(PINE, lit(q, 0.24)) : furC(q, 0.02)),
});
const arm = (side) => () => ({
  K, box: [-4.8, 4.8, -9.8, 3.6, -4.8, 4.8], shell: 0.5, blend: 1.2, core: PINE[0],
  shapes: [...upperArm('wool', side, 1.36).map((s) => rucked(s, -7.4, 2.6, 0.26, 1)), ell('wool', [side * 0.2, -4, 1], [2.7, 3, 2.5]), ell('patch', [0, -8.2, -1.6], [2.2, 2, 1.8], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'patch' ? leather(q, hypot(q.x, q.y + 8.2) > 1.35 && floor(atan2(q.x, q.y + 8.2) * 4 + 20) % 2 ? 0.34 : 0.02) : cloth(PINE, q, 0.05)),
});
/** Bracers of hide laced along the outside, fur turned back at the elbow. */
const fore = (side) => () => {
  const wrap = loft('hide', 'y', [[-7.8, 0, 0, 2.3, 2.4, 2.4], [-5, 0, 0, 2.75, 2.75, 2.75], [-2, 0, 0, 3.1, 3.1, 3.1]]);
  return {
    K, box: [-5, 5, -8.8, 3.4, -5, 5], blend: 0.9, core: LEATHER[0], skin: 1.4,
    shapes: [
      ...foreArm('wool', 1.42), ell('wool', [0, 0, -0.2], [2.7, 2.6, 2.7]), solid('hide', wrap, 0.4, (x, y) => max(-7.6 - y, y + 1.8)),
      shaggy(loft('fur', 'y', [[-3.4, 0, 0, 3.2, 3.2, 3.2], [-2, 0, 0, 3.7, 3.7, 3.7], [-0.8, 0, 0, 3.1, 3.1, 3.1]], { hard: true }), 0.8), { tag: 'strap', hard: true, d: (x, y, z) => max(abs(wrap.d(x, y, z) - 0.7) - 0.3, abs(y + 6.7) - 0.5) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'fur') return furC(q, 0);
      if (q.tag === 'strap') return leather(q, -0.24);
      if (q.tag === 'wool') return cloth(PINE, q, 0.04);
      return x * side > 0.6 && abs(z) < 1 ? (abs(abs(z) - ((y * 0.8 + 40) % 1)) < 0.2 ? CORD[3] : leather(q, -0.24)) : leather(q, 0.06);
    },
  };
};
/** Gloves with the fingers cut off. */
const hand = (side) => gloveOf(() => fist(side, 1.3), (q) => leather(q, abs(q.y - 1.5) < 0.3 ? 0.26 : 0), (q) => skinC(SKIN, q, 0.06));

const leg = (side) => () => ({ K, box: [-5, 5, -9.6, 3.4, -5, 5], shell: 0.45, blend: 1.1, core: HOSE[0], shapes: thighOf('hose', side, 0.92), paint: (q) => (q.d > 0 ? 0 : cloth(HOSE, q, 0.04)) });
/** Leggings of fur bound on with crossed thongs. */
const calf = (side) => () => {
  const on = shinOf('fur', 1.06)[0];
  const cross = (x, y, z) => { const a = atan2(x, z) / PI; const v = (y + 6.4) / 5.2; return min(abs(((v - a + 4) % 1) - 0.5), abs(((v + a + 4) % 1) - 0.5)); };
  return {
    K, box: [-5, 5, -8.6, 4, -5, 5], blend: 0.8, core: BEAR[0], skin: 1.4,
    shapes: [
      shaggy(on, 0.6), shaggy(loft('fur', 'y', [[-2.6, 0, 0, 2.9, 2.9, 2.9], [-1, 0, 0, 3.6, 3.5, 3.6], [0.6, 0, 0, 3, 3, 3]], { hard: true }), 0.8), { tag: 'thong', hard: true, d: (x, y, z) => max(abs(on.d(x, y, z) - 0.45) - 0.34, (cross(x, y, z) - 0.09) * 4.4, y + 2, -6.6 - y) },
      ell('knee', [0, 0.4, 2.2], [1.9, 1.8, 1.4], { hard: true }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'thong' ? leather(q, 0.24) : q.tag === 'knee' ? leather(q, hypot(q.x, q.y - 0.4) > 1.3 ? 0.3 : -0.06) : furC(q, -0.04)),
  };
};
const foot = (side) => () => ({ K, box: [-3.8, 3.8, -3.1, 3, -3.8, 6], blend: 0.8, core: LEATHER[0], shapes: bootOf(side, { toe: 4.7 }), skin: 1.4, paint: bootC((q, more) => leather(q, 0.22 + (more || 0))) });

/* ------------------------------------------------------------ his crossbow ------------------------------------------------------------ */

/** Along y from his fist, its back toward -z: how high the string runs, where it is held drawn and where it stops, and the ends of the bow. */
const HIGH = -2.5;
export const NOCK = [2.6, 13.4];
export const TIP = [13.4, 13.6];
const crossbow = () => {
  const limb = path('antler', [[0.6, 17, HIGH + 0.4], [4.6, 18.6, HIGH + 0.3], [8.6, 18, HIGH + 0.2], [11.8, 15.6, HIGH + 0.1], [13.2, 13, HIGH], [14.6, 12.4, HIGH]], 1.5, 0.7, { hard: true });
  return {
    K: FINE, box: [-16, 16, -12.4, 25, -5.4, 5.4], blend: 0.3, core: WOOD[0], skin: 1.6,
    shapes: [
      // The stock: slim where he holds it, deep at the butt and under the bow.
      loft('stock', 'y', [[-11.6, 0, 0.5, 1.15, 2.7, 1.9], [-9, 0, 0.4, 1.3, 2.3, 1.7], [-4, 0, 0.1, 1.05, 1.2, 1.3], [1.6, 0, 0, 1.05, 1.1, 1.3], [4, 0, -0.4, 1.45, 1.5, 1.5], [12, 0, -0.4, 1.5, 1.6, 1.5], [18.4, 0, -0.5, 1.25, 1.2, 1.4]], { hard: true }),
      slab('butt', [0, -11.9, 0.9], [1.4, 0.55, 2.5], 0.3), slab('rail', [0, 10.4, HIGH + 0.75], [0.8, 8.4, 0.4], 0.2), slab('nut', [0, 2.2, HIGH + 0.6], [1, 0.9, 0.7], 0.3),
      ...[5, 13].map((y) => ({ tag: 'band', hard: true, d: (x, yy, z) => max(abs(x) - 1.85, abs(z + 0.4) - 2, abs(yy - y) - 0.55) })),
      path('lever', [[0, 1.2, 1.4], [0, -0.8, 2.9], [0, -4.6, 3.1]], 0.4, 0.34, { hard: true }),
      // The bow of it: two antlers bound to the stock, three tines on each, brass on the ends of them.
      pair(limb), pair(horn('tine', [5.2, 18.8, HIGH + 0.2], [0.25, 1, -0.12], 3.8, 0.85, [0.6, 0, 0])), pair(horn('tine', [9.2, 17.7, HIGH], [0.65, 0.8, -0.05], 3.3, 0.72, [0.3, 0.5, 0])), pair(horn('tine', [2.6, 18, HIGH + 0.2], [-0.1, 1, 0.1], 2.3, 0.6)),
      pair(hoop('ring', [11.9, 15.4, HIGH + 0.1], 0.95, 0.4, 'y')), pair(ell('gem', [13.3, 13.1, HIGH], [0.95, 0.95, 0.95], { hard: true })),
      slab('lash', [0, 17, HIGH + 0.6], [2.5, 1.5, 1.4], 0.4), hoop('stirrup', [0, 21.4, -0.8], 2.1, 0.42, 'z'),
      // Two feathers tied on behind the bow.
      ...[[-1, 0], [-1.6, 1]].map(([s, i]) => path('feather', [[s * 1.4, 14.6, 0.8], [s * 2.4, 11.6 - i, 2.4], [s * 2.6, 7.6 - i * 2, 3]], 0.75, 0.3, { hard: true, flat: 0.45 })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'butt': case 'nut': return iron(q, 0.1);
        case 'rail': case 'stirrup': case 'lever': return iron(q, 0.18);
        case 'band': case 'ring': return brass(q, 0.04);
        case 'gem': return JADE[y > 13.3 ? 3 : 2];
        case 'lash': return abs((((x + y * (floor(x * 0.6 + 20) % 2 ? 1 : -1)) * 0.9 + 40) % 1) - 0.5) < 0.2 ? LEATHER[0] : leather(q, 0.18);
        case 'antler': { const t = q.shape.along(abs(x), y, z); return toneAt(BONE, lit(q, -0.42 + 0.5 * t + (vnoise(x * 1.4, y * 1.4, z * 1.4, 6) - 0.5) * 0.4)); }
        case 'tine': return bone(q, -0.26 + 0.4 * q.shape.along(abs(x), y, z));
        case 'feather': return toneAt(q.shape.along(x, y, z) > 0.75 ? BONE : PINE, lit(q, 0.16));
        default: {
          // A stag scratched into the butt, and where his cheek has worn it.
          if (y < -5 && abs(x) > 0.6 && abs(hypot(y + 8.4, z - 0.4) - 1.2) < 0.24) return BONE[2];
          return toneAt(WOOD, lit(q, (vnoise(x * 2, y * 0.28, z * 2, 3) - 0.5) * 0.5));
        }
      }
    },
  };
};
/** One half of its string, a unit bar up y that the rig stretches from the end of the bow to wherever the string is held. */
export const HALF = 10;
const string = () => ({ K: 2.6, box: [-0.7, 0.7, -0.4, HALF + 0.4, -0.7, 0.7], blend: 0.1, core: CORD[3], shapes: [path('cord', [[0, 0, 0], [0, HALF, 0]], 0.3, 0.3, { hard: true })], paint: (q) => (q.d > 0 ? 0 : CORD[floor(q.y * 2.2 + 20) % 2 ? 5 : 3]) });
/** The bolt that lies on it, its nock at the origin; its head is lit. */
const bolt = () => ({
  K: 2.6, box: [-1.7, 1.7, -0.6, 20.6, -1.7, 1.7], blend: 0.1, core: WOOD[1],
  shapes: [
    path('shaft', [[0, 0, 0], [0, 17, 0]], 0.4, 0.4, { hard: true }), { tag: 'fletch', hard: true, d: (x, y, z) => max(min(max(abs(x) - 1.35 * clamp01((4.6 - y) / 2), abs(z) - 0.2), max(z, -z - 1.35 * clamp01((4.6 - y) / 2), abs(x) - 0.2)), 0.8 - y, y - 4.6) },
    { tag: 'head', hard: true, d: (x, y, z) => max(max(abs(x), abs(z)) - 1.25 * clamp01((20.2 - y) / 3.2), abs(x) + abs(z) - 1.5 * clamp01((20.2 - y) / 3.2), 16.4 - y) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'head') return JADE[q.y > 19 ? 4 : abs(q.x) < 0.35 || abs(q.z) < 0.35 ? 3 : 1];
    return q.tag === 'fletch' ? PINE[floor(q.y * 2.4) % 2 ? 4 : 5] : toneAt(WOOD, lit(q, 0.16));
  },
});

/** Where the pieces that are the hunter's own hang; `mouth`: the head of the bolt as it lies on the bow. */
export const HUNTER_AT = { jaw: JAW, beard: BEARD_AT, cap: CAP, cloak: CLOAK_AT, high: HIGH, mouth: [0, NOCK[0] + 20, HIGH - 0.2] };
export const HUNTER_PIECES = { chest, hips, skirts, cloak, head, jaw: jawOf(RAVEN), beard, pauldron, crossbow, string, bolt, arm, fore, thigh: leg, shin: calf, foot, handR: hand(1), handL: hand(-1) };

let form = null;
export function darkDwarfHunterForm() {
  return (form ||= joinDwarf(HUNTER_PIECES, ['chest', 'hips', 'skirts', 'cloak', 'head', 'jaw', 'beard', 'crossbow', 'string', 'bolt'], ['pauldron']));
}
