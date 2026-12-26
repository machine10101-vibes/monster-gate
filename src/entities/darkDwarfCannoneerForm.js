import {
  BARREL, BONE, EMBER, FACE, FINE, IRON, JAW, K, LEATHER, SKIN, WOOD, belt, bootC, bootOf, brass, dwarfEye, faceC, gloveOf, hairC, iron, jawOf, joinDwarf, leather, mawAt, neck, plait, plaitC, riveted, shinOf, skullOf, thighOf,
  way,
} from './dwarfForm.js';
import { clamp01, ell, hoop, horn, lathe, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, fist, foreArm, lit, skinC, upperArm } from './manForm.js';
import { edged, solid } from './plateForm.js';

/**
 * The Dark Dwarf Cannoneer, carved in pieces over the dwarf of src/entities/dwarfForm.js: a gunner black with soot, in a quilted
 * jack and a leather apron, his arms bare, a keg of powder on his back and charges on a belt across him. A miner's lamp burns
 * on his horned helm, his eyes are behind goggles, and two lengths of slow-match smoulder in his red beard. He carries a bronze
 * mouth of a cannon on a pole.
 */
const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;

const RUST = [0x3a1408, 0x66260e, 0x973c14, 0xc7581f, 0xea8238, 0xffb872];
const QUILT = [0x121319, 0x20222b, 0x343742, 0x4c505c, 0x6a6e79, 0x8f929a];
const TEAL = [0x07191b, 0x0e2c2f, 0x18464a, 0x286569, 0x43898a, 0x74b4ae];
const CORD = [0x3a342a, 0x5d5444, 0x847960, 0xa89b7c, 0xc9bd9c, 0xe6dcc0];

/** A quilted jack: diamonds sewn into it, `u` round him and `v` up. */
const quilt = (q, more = 0) => {
  const [u, v] = [way(q) / 2.5, q.y / 2.5];
  const [a, b] = [abs(((u + v + 40) % 1) - 0.5), abs(((u - v + 40) % 1) - 0.5)];
  const seam = max(a, b) > 0.42;
  return cloth(QUILT, q, more + (seam ? -0.3 : 0.2 * (0.5 - max(a, b))));
};
/** Leather that has been near too much powder: scorched toward `y`, and in patches. */
const scorched = (q, more = 0, y = -99) => leather(q, more - 0.34 * clamp01((y - q.y) / 5) - 0.3 * clamp01((vnoise(q.x * 0.35, q.y * 0.35, q.z * 0.35, 23) - 0.62) * 6));

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const front = (x, y, out = 0) => { let z = 9; while (z > 0 && BARREL.d(x, y, z) > out) z -= 0.15; return z; };
/** The belt of charges across his chest: how far up it is at `x`. */
const bandY = (x) => 5.4 + x * 0.52;
const CHARGES = [-5.4, -3.2, 3.2, 5.4].map((x) => [x, bandY(x), front(x, bandY(x), 1.2)]);
const KEG = [0, 5.6, -10.4];
const keg = lathe('keg', [KEG[0], KEG[1] + 5, KEG[2]], [[0, 3.7], [1.2, 4.1], [5, 4.6], [8.8, 4.1], [10, 3.7]]);
const chest = () => ({
  K, box: [-10.8, 10.8, -3, 15.4, -15.6, 10], blend: 1.1, core: QUILT[0], skin: 1.6,
  shapes: [
    { ...BARREL, tag: 'quilt' }, neck(),
    // A rolled neckcloth, its knot at his throat.
    hoop('scarf', [0, 12.3, 0.2], 4.7, 1.55, 'y'), hoop('scarf', [0, 11.2, 0.5], 5.4, 1.2, 'y'),
    solid('apron', BARREL, 0.5, (x, y, z) => max(1.2 - z, abs(x) - 6 + max(0, y - 4) * 0.34, y - 9.4)),
    pair(path('strap', [[4, 8.8, front(4, 8.8, 0.7)], [4.9, 11.6, 3], [5, 12.2, -1], [4.6, 9.6, -6.4]], 0.8, 0.8, { hard: true })), pair(ell('buckle', [4.1, 8.6, front(4, 8.6, 1)], [0.95, 0.95, 0.5], { hard: true })),
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(BARREL.d(x, y, z) - 0.95) - 0.42, abs(y - bandY(x)) * 0.88 - 1, -1.5 - z) },
    ...CHARGES.flatMap(([x, y, z]) => [path('charge', [[x, y + 1.3, z], [x, y - 1.9, z + 0.2]], 0.86, 0.86, { hard: true }), ell('stopper', [x, y + 2, z], [0.7, 0.8, 0.7], { hard: true })]),
    // The keg on his back, in its cradle.
    keg, ...[1.6, 8.4].map((v) => hoop('hoop', [KEG[0], KEG[1] + 5 - v, KEG[2]], v < 5 ? 4.2 : 4.2, 0.5, 'y')), hoop('hoop', [KEG[0], KEG[1], KEG[2]], 4.55, 0.5, 'y'), path('tap', [[0, 1.6, -14.4], [0, 1.4, -15]], 0.7, 0.5, { hard: true }), ell('tap', [0, KEG[1] + 5.2, KEG[2]], [1.2, 0.8, 1.2], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'skin': return skinC(SKIN, q, -0.1);
      case 'scarf': return cloth(TEAL, q, 0.16 * sin(atan2(x, z) * 9 + y * 2.2));
      case 'apron': { const e = q.shape.edge(x, y, z); return e < 0.4 ? leather(q, -0.3) : e < 1 && abs(((x + y) * 0.7 + 40) % 1 - 0.5) < 0.24 ? CORD[2] : scorched(q, 0.1); }
      case 'strap': return leather(q, -0.12);
      case 'buckle': case 'tap': case 'hoop': return q.tag === 'hoop' ? iron(q, 0.08) : brass(q, 0.08);
      case 'band': return abs(y - bandY(x)) > 0.72 ? leather(q, -0.3) : leather(q, 0.02);
      case 'charge': return y > bandY(x) + 0.6 || y < bandY(x) - 1.7 ? brass(q, 0.12) : brass(q, -0.1);
      case 'stopper': return cloth([0x2a0a08, 0x541410, 0x86241a, 0xb83c2a, 0xde6444, 0xf49a78], q, 0.06);
      case 'keg': {
        const a = atan2(x - KEG[0], z - KEG[2]) * 3.4;
        const plank = abs(((a + 40) % 1) - 0.5) > 0.43;
        // A flame burnt into the staves behind.
        const [u, v] = [abs(x), y - 5.4];
        if (z < KEG[2] - 2 && abs(v) < 2.4 && u < 1.5 - abs(v + 0.7) * 0.5 + (v < 0 ? 0.3 : 0) && !(v < -0.6 && u < 0.5)) return WOOD[0];
        return toneAt(WOOD, lit(q, (plank ? -0.42 : 0.02) + (vnoise(a * 3, y * 0.3, 1, 5) - 0.5) * 0.4));
      }
      default: return quilt(q);
    }
  },
});

/** A net of shot at his hip: three iron balls in it. */
const SHOT = [[-7.2, -3.2, 3.4], [-8, -3.6, 0.6], [-7.5, -5.2, 2]];
const hips = () => ({
  K, box: [-10, 9.8, -7.6, 3, -7.4, 8.6], blend: 1.1, core: QUILT[0], skin: 1.4,
  shapes: [
    loft('quilt', 'y', [[-5, 0, 0.1, 6.4, 4.6, 4.8], [-2, 0, 0.2, 7.1, 5.6, 5], [2.4, 0, 0.3, 7.1, 6, 5]]), belt(0.1, 1.35, 0.7),
    hoop('ring', [0, 0.1, 7.5], 1.7, 0.6, 'z'), path('ring', [[0, 1.2, 7.6], [0, -1.2, 7.6]], 0.42, 0.42, { hard: true }),
    ...SHOT.map((c) => ell('shot', c, [1.65, 1.65, 1.65], { hard: true })), path('cord', [[-7, 0.4, 2.4], [-7.6, -2, 2.2]], 0.4, 0.3, { hard: true }),
    // A powder horn, and a rammer's hook.
    path('horn', [[7.4, -0.8, -3], [8.2, -3, -1.6], [8.2, -4.4, 1.2]], 1.4, 0.5, { hard: true }), path('hook', [[7.2, 0.4, 3], [7.9, -2.4, 3.4], [7.9, -4.6, 3.6], [7.4, -5.4, 4.2]], 0.42, 0.36, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'belt': return abs(y - 0.1) > 1 ? leather(q, -0.26) : abs(((way(q) / 2.6 + 40) % 1) - 0.5) < 0.14 && abs(y - 0.1) < 0.45 ? brass(q, 0.1) : leather(q, 0.02);
      case 'ring': return brass(q, 0.1);
      case 'shot': return min(abs((((x + y) * 0.55 + 40) % 1) - 0.5), abs((((z - y) * 0.55 + 40) % 1) - 0.5)) < 0.09 ? CORD[2] : iron(q, -0.06);
      case 'cord': return CORD[2];
      case 'horn': { const t = q.shape.along(x, y, z); return t < 0.16 || t > 0.84 ? brass(q, 0) : toneAt(BONE, lit(q, -0.4 * t)); }
      case 'hook': return iron(q, 0.16);
      default: return quilt(q, -0.06);
    }
  },
});

/** The skirts of his jack to above the knee, and his apron before them, burnt along its hem. */
const HEM = -6.2;
const skirts = () => {
  const bell = loft('quilt', 'y', [[HEM, 0, 0, 8.7, 7.4, 6.9], [-3, 0, 0.1, 8, 6.7, 6], [0.8, 0, 0.2, 7.2, 5.8, 5.2]]);
  const low = (x) => -10.4 + abs(x) * 0.16 + 0.9 * vnoise(x * 0.9, 1, 1, 8);
  return {
    K, box: [-9.8, 9.8, -11.6, 1, -8.6, 9], blend: 0.2, core: QUILT[0],
    shapes: [
      { tag: 'quilt', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z)) - 0.46, y - 0.8, HEM - y, z < 0 ? 0.35 - abs(x) + max(0, -3 - y) * -0.12 : -9) },
      { tag: 'apron', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.85) - 0.44, abs(x) - 5.3 + y * 0.03, y - 0.4, low(x) - y, 0.5 - z) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      if (q.tag === 'quilt') return bell.d(x, y, q.z) < -0.14 ? QUILT[0] : y < HEM + 0.9 ? leather(q, -0.14) : quilt(q, 0.02);
      const w = 5.3 - y * 0.03 - abs(x);
      if (y < low(x) + 0.55) return LEATHER[0];
      return w < 0.4 ? leather(q, -0.3) : w < 1 && abs(((y * 0.7 + 40) % 1) - 0.5) < 0.24 ? CORD[2] : abs(x) < 0.3 && y < -4 ? leather(q, -0.24) : scorched(q, 0.1, -7);
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const DOME = ell('iron', [0, 5.3, -0.5], [4.35, 4.6, 4.65]);
const LENS = [1.85, 4.35, 4.15];
const LAMP = [0, 8.5, 4.6];
const head = () => ({
  K: FACE, box: [-9.6, 9.6, -3.4, 13, -6.6, 7], shell: 0.45, blend: 0.7, core: IRON[0], skin: 1.5,
  shapes: [
    ...skullOf(), pair(ell('skin', [3.85, 3.7, -0.3], [0.7, 1.3, 1])),
    solid('iron', DOME, 0.5, (x, y, z) => (z > 0 ? 6 : 4.4) - y),
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.85) - 0.5, abs(y - 6.6 - (z < 0 ? z * 0.22 : 0)) - 0.8) },
    // Four brass ribs up over it to a knob.
    { tag: 'rib', hard: true, d: (x, y, z) => max(min(abs(x), abs(z + 0.5)) - 0.62, abs(DOME.d(x, y, z) - 0.7) - 0.5, 7 - y) }, ell('rib', [0, 10.7, -0.5], [1.1, 0.8, 1.1], { hard: true }),
    // A curtain of leather to his nape.
    { tag: 'flap', hard: true, d: (x, y, z) => max(abs(ell('', [0, 4, -0.6], [4.7, 6.6, 5]).d(x, y, z)) - 0.45, y - 6, -1 - y, z + 0.9 - max(0, 3 - y) * 0.2) },
    pair(path('horn', [[4.1, 6.9, -0.4], [6.5, 6.9, -0.2], [7.9, 8.2, 0.2], [8, 10.6, 0.6]], 1.5, 0.24, { hard: true })), pair(hoop('ring', [5, 6.9, -0.35], 1.45, 0.42, 'x')),
    // The goggles, and the strap they are on.
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(ell('', [0, 4.4, -0.4], [4.1, 5, 4.4]).d(x, y, z)) - 0.42, abs(y - 4.4) - 0.6) },
    pair(hoop('rim', LENS, 1.38, 0.44, 'z')), pair(ell('lens', LENS, [1.35, 1.35, 0.75], { hard: true })), path('rim', [[-0.6, 4.7, 4.5], [0.6, 4.7, 4.5]], 0.36, 0.36, { hard: true }),
    // A miner's lamp at the front of the helm.
    hoop('rim', LAMP, 1.35, 0.5, 'z'), ell('lamp', [0, 8.5, 4.4], [1.3, 1.3, 0.75], { hard: true }), lathe('rim', [0, 8.5, 2.4], [[0, 1], [1.8, 1.5]], 'z'),
    // His moustache, waxed out to the sides and up.
    pair(path('tash', [[0.4, 2.3, 4.3], [2.1, 1.7, 4.9], [4, 1.9, 4.3], [5.2, 3, 3.6], [5.3, 4.2, 3.4]], 1.15, 0.3, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'iron': return edged(q, (p, m) => (y > 7.6 && abs(abs(abs(atan2(x, z + 0.5)) - PI / 2) - PI / 4) < 0.07 ? IRON[1] : iron(p, m)), brass, 0.4);
      case 'band': return abs(((atan2(x, z) * 4 + 40) % 1) - 0.5) < 0.16 && abs(y - 6.6) < 0.34 ? IRON[1] : brass(q, 0);
      case 'rib': case 'ring': case 'rim': return brass(q, 0.06);
      case 'flap': return leather(q, abs(((atan2(x, -z) * 3 + 40) % 1) - 0.5) < 0.1 ? -0.3 : 0);
      case 'strap': return leather(q, -0.2);
      case 'lens': { const r = hypot(abs(x) - LENS[0] + 0.25, y - LENS[1] - 0.25); return EMBER[r < 0.45 ? 4 : r < 0.95 ? 3 : 2]; }
      case 'lamp': { const r = hypot(x, y - LAMP[1]); return EMBER[r < 0.5 ? 4 : r < 0.9 ? 3 : 2]; }
      case 'horn': { const t = q.shape.along(x, y, z); return t > 0.8 ? brass(q, 0.06) : toneAt(BONE, lit(q, (floor(t * 14) % 2 ? -0.08 : 0.04) + 0.45 * t - 0.4)); }
      case 'tash': return hairC(RUST, q, hypot(y - 1.9, z - 4.4) * 7, 0.06);
      default: {
        if (mawAt(x, y, z)) return 0x1c090c;
        if (z > 1.6 && q.tag !== 'nose') { const e = dwarfEye(x, y, EMBER); if (e) return e; }
        // Soot over everything the goggles have not kept clean.
        return faceC(q, RUST, y > 3 ? -0.14 : -0.02);
      }
    }
  },
});

/** What hangs from his jaw: a fork of two plaits with a length of slow-match wound into each, its end alight. */
const BEARD_AT = [0, -3.6, 3.4];
const beard = () => {
  const by = (s) => plait('plait', [[s * 1.1, 2, 0.4], [s * 2, -0.6, 3.1], [s * 2.8, -3, 4.8], [s * 3.4, -5.4, 5.2]], 1.95, 0.95, 5);
  const tips = [-1, 1].map((s) => [s * 3.75, -9.4, 5.4]);
  return {
    K: 2.3, box: [-5.6, 5.6, -11, 3.6, -2, 8.4], blend: 0.3, core: RUST[0], skin: 1.4,
    shapes: [
      by(-1), by(1), ell('plait', [0, 0.6, 1.6], [2.4, 2, 1.8]),
      ...[-1, 1].flatMap((s, i) => [hoop('ring', [s * 3.45, -5.7, 5.2], 0.75, 0.6, 'y'), ell('tuft', [s * 3.5, -6.9, 5.2], [1, 1.3, 0.85], { hard: true }), path('match', [[s * 3.1, -4.2, 6.3], [s * 3.9, -6.6, 6.3], tips[i]], 0.42, 0.42, { hard: true }), ell('coal', [tips[i][0], tips[i][1] - 0.2, tips[i][2]], [0.62, 0.7, 0.62], { hard: true })]),
    ],
    paint: (q) => {
      if (q.d > 0) return 0;
      switch (q.tag) {
        case 'ring': return brass(q, 0.08);
        case 'tuft': return hairC(RUST, q, q.x * 9, 0.02);
        case 'match': return abs(((q.y * 0.9 + q.x * 0.5 + 40) % 1) - 0.5) < 0.2 ? CORD[1] : CORD[3];
        case 'coal': return EMBER[q.y < tips[0][1] - 0.1 ? 3 : 1];
        default: return q.shape.along ? plaitC(RUST, q, 5) : hairC(RUST, q, q.x * 7, 0);
      }
    },
  };
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const CAP = [9.6, 10.8, 0.4];
/** A cap of boiled leather over his shoulder, ribbed with brass. */
const pauldron = () => {
  const top = ell('hide', [0.4, 0.2, 0], [4.3, 3.7, 4.5]);
  return {
    K, box: [-4.8, 6.8, -5, 6, -6.4, 6.4], blend: 0.4, core: LEATHER[0], skin: 1.5,
    shapes: [
      solid('hide', top, 0.5, (x, y, z) => max(-2.4 - y + abs(z) * 0.3, (-2.8 - x) * 0.9)),
      { tag: 'rib', hard: true, d: (x, y, z) => max(abs(top.d(x, y, z) - 0.8) - 0.5, abs(z) - 0.75, -2 - y, -1.6 - x) }, ell('boss', [3.3, 2.6, 0], [1.3, 1.3, 1.3], { hard: true }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'rib' ? brass(q, 0) : q.tag === 'boss' ? brass(q, 0.14) : edged(q, (p, m) => (riveted(q, q.z, { step: 2.4 }) ? brass(q, 0.1) : scorched(p, m + 0.06)), brass, 0.6)),
  };
};
/** Bare arms as thick as another man's leg, black to the elbow with powder. */
const arm = (side) => () => ({
  K, box: [-4.6, 4.6, -9.8, 3.6, -4.6, 4.6], shell: 0.5, blend: 1.2, core: SKIN[0],
  shapes: [...upperArm('skin', side, 1.36), ell('skin', [side * 0.2, -4, 1], [2.7, 3, 2.5]), solid('sleeve', upperArm('sleeve', side, 1.36)[1], 0.35, (x, y) => -2.6 - y), hoop('strap', [0, -2.9, 0], 3, 0.42, 'y')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sleeve' ? cloth(QUILT, q, 0.05) : q.tag === 'strap' ? leather(q, -0.1) : skinC(SKIN, q, 0.02 - 0.22 * clamp01((-4.5 - q.y) / 5))),
});
const fore = (side) => () => {
  const wrap = loft('hide', 'y', [[-7.8, 0, 0, 2.3, 2.4, 2.4], [-5, 0, 0, 2.75, 2.75, 2.75], [-2, 0, 0, 3.1, 3.1, 3.1]]);
  return {
    K, box: [-4.6, 4.6, -8.8, 3.4, -4.6, 4.6], blend: 0.9, core: SKIN[0], skin: 1.4,
    shapes: [
      ...foreArm('skin', 1.42), ell('skin', [0, 0, -0.2], [2.7, 2.6, 2.7]), solid('hide', wrap, 0.4, (x, y) => max(-7.6 - y, y + 2.4)),
      ...[-3.4, -6.4].map((y) => ({ tag: 'strap', hard: true, d: (x, yy, z) => max(abs(wrap.d(x, yy, z) - 0.75) - 0.3, abs(yy - y) - 0.5) })), ...[-3.4, -6.4].map((y) => ell('buckle', [side * (y > -5 ? 3.6 : 3), y, 0], [0.5, 0.8, 0.8], { hard: true })),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hide' ? scorched(q, 0.04) : q.tag === 'strap' ? leather(q, -0.26) : q.tag === 'buckle' ? brass(q, 0.1) : skinC(SKIN, q, -0.16)),
  };
};
const hand = (side) => gloveOf(() => [...fist(side, 1.3), slab('plate', [side * 1.7, 0.2, 0], [0.4, 1.1, 1.6], 0.3)], (q) => (q.tag === 'plate' ? brass(q, -0.04) : leather(q, -0.06)), (q) => leather(q, -0.02));

const leg = (side) => () => ({ K, box: [-5, 5, -9.6, 3.4, -5, 5], shell: 0.45, blend: 1.1, core: QUILT[0], shapes: thighOf('trews', side, 0.92), paint: (q) => (q.d > 0 ? 0 : cloth(TEAL, q, -0.16 + (abs(((around(q) * 5 + 40) % 1) - 0.5) < 0.16 ? 0.24 : 0))) });
const calf = (side) => () => {
  const on = shinOf('hide', 1.02)[0];
  return {
    K, box: [-4.6, 4.6, -8.4, 4, -4.4, 5], blend: 0.8, core: LEATHER[0], skin: 1.4,
    shapes: [
      on, solid('cop', ell('cop', [0, -0.1, 0.9], [3, 2.3, 3]), 0.35, (x, y, z) => max(0.3 - z, abs(x) - 2.8)), ell('boss', [0, -0.1, 4.2], [0.9, 0.9, 0.6], { hard: true }),
      ...[-3, -5.4].map((y) => ({ tag: 'strap', hard: true, d: (x, yy, z) => max(abs(on.d(x, yy, z) - 0.3) - 0.3, abs(yy - y) - 0.5) })), ...[-3, -5.4].map((y) => ell('boss', [side * 3, y, 0.6], [0.5, 0.75, 0.75], { hard: true })),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'strap' ? leather(q, -0.26) : q.tag === 'boss' ? brass(q, 0.1) : q.tag === 'cop' ? edged(q, iron, brass, 0.4) : scorched(q, 0)),
  };
};
const foot = (side) => () => ({ K, box: [-3.8, 3.8, -3.1, 3, -3.8, 6], blend: 0.8, core: LEATHER[0], shapes: bootOf(side), skin: 1.4, paint: bootC(brass) });

/* ------------------------------------------------------------ his cannon ------------------------------------------------------------ */

/** Its mouth, along y from his fist, and how far above the pole it lies. */
const MOUTH = 29.5;
const UP = -1.2;
/**
 * His cannon, his right fist at the origin and its mouth up along y (-z is the top of it as he carries it): a barrel of iron
 * and bronze on a pole, open at the end like the jaws of a beast, with fire behind the slots in its sides.
 */
const cannon = () => {
  const barrel = lathe('barrel', [0, MOUTH, UP], [[0, 5.6], [1.4, 5.5], [3.4, 4.5], [8, 4.2], [16, 4.9], [20, 4.9], [21.6, 4.2], [22.4, 2.4]]);
  const side = (x, z) => atan2(x, z - UP);
  return {
    K: FINE, box: [-7, 7, -13.6, 32.6, -9.8, 6.6], blend: 0.3, core: IRON[0], skin: 1.6,
    shapes: [
      less(barrel, path('bore', [[0, MOUTH + 3, UP], [0, MOUTH - 13, UP]], 3.1, 2.9)),
      ...[[MOUTH - 1, 5.7, 0.75], [MOUTH - 4.4, 4.6, 0.55], [MOUTH - 11.6, 4.6, 0.7], [MOUTH - 19.6, 5, 0.8]].map(([y, r, t]) => hoop('brass', [0, y, UP], r, t, 'y')),
      // Teeth round its mouth, two eyes and two swept-back ears behind it.
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = ((i + 0.5) * PI) / 4; return horn('tooth', [sin(a) * 4.7, MOUTH - 0.4, UP + Math.cos(a) * 4.7], [-sin(a) * 0.18, 1, -Math.cos(a) * 0.18], 2.7, 0.85); }),
      pair(ell('eye', [3.1, MOUTH - 6.4, UP - 3.4], [1.1, 1.5, 1.1], { hard: true })), pair(path('brass', [[1, MOUTH - 4.8, UP - 5.2], [2.5, MOUTH - 6.4, UP - 5.2], [3.4, MOUTH - 8.6, UP - 4.6]], 0.75, 0.6, { hard: true })), pair(path('brass', [[3.6, MOUTH - 9, UP - 3.4], [5.4, MOUTH - 11.4, UP - 4.8], [6, MOUTH - 14.6, UP - 6]], 1.1, 0.25, { hard: true })),
      path('brass', [[0, MOUTH - 0.6, UP - 5.8], [0, MOUTH - 5, UP - 5.2], [0, MOUTH - 11, UP - 4.8]], 0.75, 0.5, { hard: true }),
      // The pan at the breech, its slow fuse, and the pole.
      lathe('brass', [0, 11.6, UP - 4], [[0, 1.6], [2, 1.9]], 'y'), path('fuse', [[0, 10.4, UP - 5.4], [0.3, 9.4, UP - 7], [0.9, 8.2, UP - 7.6]], 0.36, 0.36, { hard: true }), ell('coal', [1, 7.9, UP - 7.7], [0.6, 0.6, 0.6], { hard: true }),
      { tag: 'pole', hard: true, d: (x, y, z) => max(hypot(x, z) - 1 - 0.12 * sin(y * 0.9), -11 - y, y - 9) }, ...[-10.6, -4, 3.4].map((y) => hoop('brass', [0, y, 0], 0.95, 0.42, 'y')), slab('butt', [0, -11.8, 0.4], [1.4, 1.1, 2.4], 0.5),
      // Straps that hold the one to the other.
      pair(path('strap', [[1.1, 5, 0], [2.6, 6.8, UP], [4.6, 9, UP], [5, 12, UP]], 0.7, 0.6, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'pole': return abs(y) < 6 ? leather(q, abs(((y * 0.45 + atan2(x, z) / (2 * PI) + 20) % 1) - 0.5) < 0.12 ? -0.28 : 0.08) : toneAt(WOOD, lit(q, (vnoise(x * 2, y * 0.3, z * 2, 3) - 0.5) * 0.4));
        case 'brass': case 'butt': return brass(q, 0.02);
        case 'strap': return iron(q, 0.1);
        case 'tooth': return toneAt(BONE, lit(q, 0.1 + 0.2 * clamp01((y - MOUTH) / 3)));
        case 'eye': return EMBER[hypot(abs(x) - 3.3, y - MOUTH + 6.2) < 0.55 ? 0 : 3];
        case 'fuse': return CORD[1];
        case 'coal': return EMBER[3];
        default: {
          const r = hypot(x, z - UP);
          // Down the bore: soot, and a glow at the bottom of it.
          if (r < 3.5 && y > MOUTH - 18) return y < MOUTH - 9 ? EMBER[y < MOUTH - 12.4 ? 2 : 1] : y > MOUTH - 0.7 ? brass(q, -0.2) : 0x100c10;
          const a = ((side(x, z) * 8) / (2 * PI) + 40) % 1;
          const slot = (v, h) => abs(a - 0.5) < 0.17 && abs(y - v) < h;
          for (const [v, h] of [[MOUTH - 8.2, 1.9], [MOUTH - 15.6, 2.3]]) {
            if (slot(v, h)) return EMBER[abs(y - v) < h * 0.55 && abs(a - 0.5) < 0.1 ? 3 : 2];
            if (abs(a - 0.5) < 0.27 && abs(y - v) < h + 0.55) return IRON[0];
          }
          return abs(a - 0.5) > 0.42 ? brass(q, -0.1) : iron(q, y > MOUTH - 4 ? 0.1 : 0);
        }
      }
    },
  };
};

/** Where the pieces that are the cannoneer's own hang; `mouth`: the end of the cannon, `coals`: the lit ends of the match in his beard. */
export const CANNONEER_AT = { jaw: JAW, beard: BEARD_AT, cap: CAP, mouth: [0, MOUTH + 1, UP], coals: [[-3.75, -9.8, 5.4], [3.75, -9.8, 5.4]], fuse: [1, 7.9, UP - 7.7], lamp: LAMP };
export const CANNONEER_PIECES = { chest, hips, skirts, head, jaw: jawOf(RUST), beard, pauldron, cannon, arm, fore, thigh: leg, shin: calf, foot, handR: hand(1), handL: hand(-1) };

let form = null;
export function darkDwarfCannoneerForm() {
  return (form ||= joinDwarf(CANNONEER_PIECES, ['chest', 'hips', 'skirts', 'head', 'jaw', 'beard', 'cannon'], ['pauldron']));
}
