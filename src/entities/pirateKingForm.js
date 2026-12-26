import { GLOW } from './piratePaint.js';
import { carveForm, clamp01, ell, joinForms, less, loft, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { boot, cloth, cut, eyeC, fist, hide, lit, MAN_U, metal, neck, sheet, skinC, skull, stud, trunk } from './manForm.js';
import { seaGear } from './seaGear.js';
import { crust, crustC, holes, strand, weedC } from './seaGrowth.js';

/**
 * Captain Blacktide, the Pirate King, carved in pieces over the kit's man (src/entities/manForm.js): a crimson greatcoat faced
 * with black and hung with gold, epaulettes a foot across, a crown beaten round the crown of his tricorne and a tall red plume
 * behind it. His beard is in two braids ringed with gold, and slow match smoulders in his hair. Three grenadoes on a strap
 * across him, a blunderbuss with a mouth like a trumpet in his left hand and a cutlass as long as a hunter in his right.
 *
 * He went down with his ship and came up again, and the sea has not let go of him: coral on one shoulder, barnacles on his boots
 * and on the hem of his cape, the tide running cold in the blade and behind his eyes.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
const K = 1.8;
const FINE = 2.4;

const COAT = [0x1c0306, 0x35060b, 0x540c12, 0x77141a, 0x9c2325, 0xc4453b];
const BLACK = [0x070505, 0x0f0b0a, 0x1a1412, 0x271f1c, 0x3a2f2a, 0x574840];
const LINING = [0x180306, 0x300709, 0x4c0d10, 0x6a1618, 0x8a2624];
const GOLD = [0x3a2006, 0x6b4210, 0x9a681a, 0xc8922b, 0xe8bd4e, 0xffe79c];
const SHIRT = [0x5e5a4e, 0x868072, 0xaea894, 0xd0cab6, 0xece7d6];
/** His waistcoat: white brocade, gone yellow. */
const CREAM = [0x4a3e2c, 0x75664a, 0xa29270, 0xc6b792, 0xe0d4b2];
const SASH = [0x04161a, 0x0a2a30, 0x12424a, 0x1d5e66, 0x338088];
const BREECH = [0x0a0706, 0x140f0d, 0x201916, 0x302622, 0x453832];
const BOOT = [0x0a0504, 0x180d08, 0x2a180e, 0x40271a, 0x5b3a27, 0x7c553b];
const FELT = [0x060505, 0x0e0b0a, 0x181412, 0x26201d, 0x3a312c];
const STEEL = [0x1c2126, 0x39424a, 0x5e6972, 0x8b979f, 0xbcc6cc, 0xf0f5f7];
const IRON = [0x08090a, 0x121416, 0x1f2326, 0x33393e, 0x525a60, 0x7e878d];
const SKIN = [0x33201c, 0x573830, 0x7b5546, 0x9b715d, 0xb78f78, 0xd0ad96];
const HAIR = [0x050404, 0x0c0a09, 0x171312, 0x26201d, 0x3e3530];
const PLUME = [0x3c0406, 0x6a090c, 0x9c1414, 0xc82a1e, 0xe85236, 0xff8a5c];
const WOOD = [0x120805, 0x26120a, 0x3e2012, 0x5a321c, 0x79492b];
const BRASS = [0x2c1806, 0x583510, 0x85571a, 0xb27e2a, 0xd8a948, 0xf8dc8e];
const SHELL = [0x4a463e, 0x726c60, 0x9a9282, 0xc0b7a4, 0xded7c6];
const WEED = [0x0a1a0e, 0x142c16, 0x214420, 0x36602e];
const CORAL = [0x4c1810, 0x7c2c1a, 0xae4a2a, 0xd8744a];
const TIDE = [0x0f6f78 | GLOW, 0x1fa8a8 | GLOW, 0x5fe0d0 | GLOW, 0xc8fff2 | GLOW];
const EMBER = [0xff8a24 | GLOW, 0xffd070 | GLOW];

/** How much bigger round he is than other men. */
const STOUT = 1.2;
const { lace, sash, skirts, tricorne, sleeve, forearm, leg, calf } = seaGear({ COAT, LINING: BLACK, GOLD, SHIRT, RED: SASH, BREECH, BOOT, FELT, STEEL, PLUME, stout: STOUT, gap: (y) => 4.2 - y * 0.3 });
const iron = (q, more = 0) => metal(IRON, q, more);

/** How far to each side his coat hangs open over the waistcoat. */
const open = (y) => 3.5 + max(0, y - 2) * 0.05 - max(0, y - 9.5) * 0.4;
/** The strap the grenadoes hang on: from his left shoulder down to his right hip. */
const strap = (x, y) => (y - 5.8 + x * 0.8) * 0.78;
const BOMBS = [[-4.1, 9, 5.5], [0.2, 5.6, 6.3], [4, 2.6, 5.7]];

const chest = () => carveForm({
  K, box: [-11.4, 11.4, -3, 17.2, -7, 8.8], shell: 1.4, blend: 1.8, core: COAT[1],
  shapes: [
    ...trunk('coat', 1.25, 1.16, 0.6), neck(2.75),
    ell('coat', [4, 13, -0.7], [3.4, 1.8, 2.6]), ell('coat', [-4, 13, -0.7], [3.4, 1.8, 2.6]),
    ...BOMBS.flatMap(([x, y, z]) => [
      ell('bomb', [x, y, z], [1.36, 1.36, 1.36], { hard: true }), path('cap', [[x, y + 1.2, z], [x, y + 1.75, z + 0.05]], 0.52, 0.46, { hard: true }), path('match', [[x, y + 1.7, z], [x + 0.3, y + 2.3, z + 0.25], [x + 0.1, y + 2.7, z + 0.5]], 0.2, 0.2, { hard: true }),
    ]),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    const u = abs(x);
    if (q.tag === 'bomb') return d > 0.02 ? 0 : iron(q, 0.04);
    if (q.tag === 'cap') return d > 0.02 ? 0 : metal(BRASS, q, 0.06);
    if (q.tag === 'match') return d > 0.02 ? 0 : SHIRT[1];
    const front = z > 0.4;
    const gap = open(y);
    const s = abs(strap(x, y));
    if (y < 13.6 && y > -1.6 && s < 1.2 && u < 8.4) {
      if (d > 1.2) return 0;
      if (d > 0.5) return s > 0.84 ? lace(q, -0.16) : hide(BOOT, q, 0.02);
    }
    if (q.tag === 'skin' && d < 0.4 && y > 13.8) return d > 0 ? 0 : skinC(SKIN, q, -0.1);
    if (front && u < gap + 0.4 && y < 1.8) return 0;
    if (front && u < gap && y > -1) {
      // Lace at his throat, and a waistcoat with two rows of gold buttons.
      if (y > 11.6 - u * 0.5) return d > 0.5 + 0.3 * sin(y * 4 + u) ? 0 : cloth(SHIRT, q, sin(y * 4 + x * 1.4) * 0.16);
      if (d > 0.5) return 0;
      if (stud(y + 0.4, u - 1.7, 1.7, 0.44) < 1) return lace(q, 0.24);
      if (d > 0.2) return 0;
      if (u < 0.2) return CREAM[0];
      return toneAt(CREAM, lit(q, -0.06 + (sin(x * 2.6 + y * 1.3) * sin(y * 2.6 - x * 1.3) > 0.55 ? -0.2 : 0)));
    }
    // The coat, faced in black with gold buttons down it.
    const turn = 2.7 - max(0, y - 9.5) * 0.12;
    const flap = front && y > -0.4 && u < gap + turn;
    if (d > (flap ? 1 : 0.55)) return 0;
    if (front && u < gap + 0.6) return lace(q, -0.04);
    if (flap) {
      if (u > gap + turn - 0.42) return lace(q, -0.14);
      return stud(y, u - gap - 1.5, 2.1, 0.5) < 1 ? lace(q, 0.24) : cloth(BLACK, q, 0.08);
    }
    const seam = !front && (u < 0.24 || abs(u - 3.6 - (y - 5) * 0.16) < 0.24);
    return cloth(COAT, q, seam ? -0.24 : 0.05);
  },
});

/** The collar, standing as high as his ears behind. Joined to his chest. */
const collar = () => carveForm({
  K, box: [-7.6, 7.6, 11.6, 21, -7.2, 5.6], blend: 0.3, core: COAT[1],
  shapes: [cut(sheet(loft('coat', 'y', [[11.8, 0, -0.5, 5.5, 4.3, 4.4], [14.2, 0, -0.6, 4.7, 3.7, 4], [16.6, 0, -1, 5.3, 4, 4.6], [20, 0, -1.5, 6.7, 4.6, 5.7]]), 0.45), (x, y, z) => max(z - 1 + (y - 13.6) * 0.62, y - 19 - abs(x) * 0.12, 12 - y))],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (y > 18.2 + abs(x) * 0.12 || z > 0.2 - (y - 13.6) * 0.62) return lace(q, 0);
    return hypot(x * 0.84, z + 0.9) < 3.9 + (y - 14) * 0.27 && y > 12.8 ? cloth(BLACK, q, 0.02) : cloth(COAT, q, 0.06);
  },
});

/** Black breeches, a sash the green of deep water under a belt as broad as a hand, and a buckle to match. */
const hips = () => carveForm({
  K, box: [-9.4, 9.4, -4.6, 5.2, -7, 8.2], shell: 0.9, blend: 1.4, core: BREECH[1],
  shapes: [
    loft('breech', 'y', [[-4.2, 0, 0, 5.6, 3.7, 4.1], [-2, 0, 0, 6, 4, 4.2], [0.5, 0, 0, 6, 4.6, 4.1], [4.8, 0, 0.1, 5.7, 4.9, 3.9]]),
    ell('sash', [-4.6, 1.7, 3.9], [1.7, 1.4, 1.3], { hard: true, rot: [0, -0.6, 0.3] }),
    less(slab('buckle', [0, -0.4, 5], [2.5, 1.9, 0.6], 0.4), slab('buckle', [0, -0.4, 5.4], [1.5, 0.95, 1.2], 0.2)), path('buckle', [[0, 0.8, 5.3], [0, -1.6, 5.3]], 0.34, 0.34, { hard: true }),
    // A long glass through the belt on his right.
    path('glass', [[5.6, 4.6, 3.6], [4.9, -2.6, 4.6]], 0.82, 0.62, { hard: true }), path('ring', [[5.64, 5, 3.55], [5.58, 4.3, 3.65]], 1.02, 1.02, { hard: true }), path('ring', [[5.2, 0.5, 4.15], [5.15, 0, 4.22]], 0.92, 0.92, { hard: true }), path('ring', [[4.95, -2.2, 4.55], [4.88, -2.9, 4.65]], 0.84, 0.84, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'buckle') return d > 0 ? 0 : lace(q, 0.1);
    if (q.tag === 'ring') return d > 0 ? 0 : metal(BRASS, q, 0.1);
    if (q.tag === 'glass') return d > 0 ? 0 : hide(BOOT, q, 0.06);
    if (q.tag === 'breech' && (z > 0.4 || abs(x) > 5) && abs(y + 0.4) < 1.35) return d > 0.85 ? 0 : abs(y + 0.4) > 1.06 ? lace(q, -0.16) : hide(BOOT, q, -0.1);
    if (y > -2.4 && y < 4.7) {
      const w = sin(y * 3 + atan2(x, z) * 1.5);
      const under = z < 0.6 || abs(x) > 4.7;
      return d > (under ? -0.1 : 0.5 + 0.16 * w) ? 0 : cloth(under ? COAT : SASH, q, w * 0.16);
    }
    return d > 0 ? 0 : cloth(BREECH, q);
  },
});

/** Slow match, twisted into his hair: where the ends of it burn. */
export const MATCHES = [[4.9, 1.5, 2.6], [-4.7, 0.7, 2.3], [-4.3, 6, 3.6]];
const face = () => carveForm({
  K: FINE, box: [-5.8, 5.8, -4.6, 10, -5.8, 5.6], shell: 0.5, blend: 0.8, core: SKIN[1],
  shapes: [
    ...skull({ nose: 1.2, brow: 1.5, ears: false, wide: 1.08 }),
    // Eyebrows like two crows, and a moustache with its ends turned up.
    ...[-1, 1].flatMap((s) => [
      path('hair', [[s * 0.55, 5.25, 3.8], [s * 1.7, 5.85, 3.45], [s * 2.9, 5.55, 2.4]], 0.5, 0.24, { hard: true }),
      path('hair', [[s * 0.25, 2.6, 4.15], [s * 1.6, 2.25, 3.95], [s * 3, 1.6, 3.1], [s * 4, 2.5, 2.5]], 0.78, 0.24, { hard: true }),
      ell('hair', [s * 3.15, 2.3, 0.9], [0.85, 2.4, 1.5]),
      path('gold', [[s * 3.75, 2.9, 0.4], [s * 4.2, 2.1, 0.5], [s * 3.8, 1.5, 0.5]], 0.26, 0.26, { hard: true }),
    ]),
    ...[-3.3, -2.6, -1.6, -0.5, 0.5, 1.6, 2.6, 3.3].map((x, i) => path('hair', [[x, 6, -2.2 - (3.3 - abs(x)) * 0.42], [x * 1.16, 2.4, -2.8 - (3.3 - abs(x)) * 0.42], [x * 1.26, -2.6 - (i % 3) * 0.7, -2.8 - (3.3 - abs(x)) * 0.36]], 1, 0.44, { hard: true })),
    path('match', [[3.6, 3.4, 0.6], [4.6, 2.6, 1.6], MATCHES[0]], 0.26, 0.24, { hard: true }), path('match', [[-3.6, 2.6, 0.6], [-4.4, 1.8, 1.4], MATCHES[1]], 0.26, 0.24, { hard: true }), path('match', [[-3.2, 6.2, 1.8], [-3.9, 6.4, 2.8], MATCHES[2]], 0.26, 0.24, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0.02) return 0;
    if (q.tag === 'hair') return toneAt(HAIR, lit(q, sin((x + y * 0.2 + z * 0.4) * 5) * 0.14 + 0.02));
    if (q.tag === 'gold') return lace(q, 0.16);
    if (q.tag === 'match') return MATCHES.some(([a, b, c]) => hypot(x - a, y - b, z - c) < 0.5) ? EMBER[z > 2.8 ? 1 : 0] : SHIRT[floor((y + z) * 3 + 40) % 2 ? 0 : 1];
    if (d > 0) return 0;
    if (z > 1.4) {
      // The tide looks out of his eyes.
      const e = eyeC(x, y, { at: [1.55, 4.4], iris: TIDE[2], white: 0x9fb4b0, high: 0.44, wide: 0.86, lid: SKIN[0] });
      if (e) return e;
    }
    // A cut from the brow down across his left eye.
    if (z > 1 && abs(x + 1.7 + (y - 4.4) * 0.22) < 0.24 && y > 2.5 && y < 7) return 0xc79a88;
    if (z > 1.2 && y < 4.05 && y > 3.6 && abs(abs(x) - 1.6) < 0.9) return SKIN[1];
    return skinC(SKIN, q, q.tag === 'nose' ? 0.06 : 0);
  },
});

/** His chin, his teeth (some of them gold), and the root of his beard. */
const jaw = () => carveForm({
  K: FINE, box: [-4, 4, -6, 1.2, -2, 5.2], blend: 0.8, core: HAIR[1],
  shapes: [
    ell('hair', [0, -1.2, 1], [3, 2.1, 2.6]), ell('hair', [0, -2.6, 2.1], [2.7, 2.3, 1.8]),
    ...[-2.2, -1.2, 0, 1.2, 2.2].map((x, i) => path('hair', [[x, -1.6, 3 - abs(x) * 0.3], [x * 1.1, -4, 3.3 - abs(x) * 0.3], [x * 0.9, -5.4 + (i % 2) * 0.7, 3.1]], 0.9, 0.3, { hard: true })),
    slab('lip', [0, -0.2, 3.15], [1.1, 0.26, 0.42], 0.2), slab('teeth', [0, 0.24, 2.85], [1.1, 0.24, 0.34], 0.1),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'teeth') { const n = floor(x * 2.4 + 20); return n % 2 === 0 ? 0x6e6048 : n % 3 ? 0xd2c49c : GOLD[4]; }
    if (q.tag === 'lip') return SKIN[1];
    if (y > 0.05 && z < 3 && abs(x) < 2) return 0x240a0c;
    return toneAt(HAIR, lit(q, sin((x + y * 0.3) * 5) * 0.14 + 0.02));
  },
});

/** One braid of the beard, from its root down, three strands over and under, with rings of gold on it. */
export const BRAID = 9.4;
const braid = (side) => () => {
  const at = (y, i) => { const a = (-y / BRAID) * PI * 5 + (i * PI * 2) / 3; return [sin(a) * 0.62 + side * -y * 0.03, sin(a * 2) * 0.4]; };
  return carveForm({
    K: FINE, box: [-2.6, 2.6, -BRAID - 1.8, 1, -2, 2], blend: 0.12, core: HAIR[1],
    shapes: [
      ...[0, 1, 2].map((i) => ({ ...path('hair', Array.from({ length: 13 }, (_, n) => { const y = 0.6 - (n / 12) * (BRAID + 0.4); const [x, z] = at(min(0, y), i); return [x, y, z]; }), 0.86, 0.56, { hard: true }), i })),
      ...[-3.4, -7.9].map((y) => path('gold', [[side * -y * 0.03, y + 0.3, 0], [side * -y * 0.03, y - 0.3, 0]], 1.18, 1.18, { hard: true })),
      path('hair', [[side * 0.32, -BRAID, 0], [side * 0.36, -BRAID - 1.5, 0]], 0.8, 0.34, { hard: true }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? lace(q, 0.08) : toneAt(HAIR, lit(q, (sin(q.y * 6 + (q.shape.i || 0) * 2) > 0.2 ? 0.16 : -0.04)))),
  });
};

/** The hat, with a crown on it: a band of gold round the felt and seven points standing up from it. */
const CROWN = 3.95;
const TINES = 7;
const crown = {
  tag: 'crown', hard: true,
  d(x, y, z) {
    const a = atan2(x, z);
    const r = hypot(x, z * 0.97);
    const u = abs((((a / PI) * TINES * 0.5) % 1 + 1) % 1 - 0.5) * 2;
    const top = 4.7 + 3.4 * max(0, 1 - u * 1.15);
    // It leans out a little as it goes up.
    return max(abs(r - CROWN - (y - 3) * 0.14) - 0.42, 2.2 - y, y - top) * 0.8;
  },
};
const POINTS = Array.from({ length: TINES }, (_, i) => { const a = ((i + 0.5) / TINES) * 2 * PI; return [sin(a), cos(a)]; });
const hat = tricorne({
  plume: false,
  more: [crown, ...POINTS.map(([s, c]) => ell('pearl', [s * (CROWN + 0.7), 8, c * (CROWN + 0.7)], [0.5, 0.5, 0.5], { hard: true })), ...POINTS.map(([s, c], i) => ({ ...ell('jewel', [s * (CROWN + 0.55), 4.4, c * (CROWN + 0.55)], [0.62, 0.8, 0.62], { hard: true }), i }))],
  paint(q) {
    if (q.tag === 'crown') return abs(q.y - 3.2) < 0.24 ? lace(q, -0.26) : lace(q, 0.1);
    if (q.tag === 'pearl') return lace(q, 0.24);
    if (q.tag === 'jewel') return q.shape.i % 2 ? toneAt(PLUME, lit(q, 0.04)) : TIDE[q.ny > 0.2 ? 2 : 1];
    return null;
  },
});

/** The plume behind it: as tall as his arm is long, curling over at the top. */
const plume = () => {
  const spine = path('quill', [[0, 0, 0], [-0.9, 4.5, -0.4], [-1.4, 9, -1.8], [-1, 12.4, -4.6], [-0.2, 13.2, -8], [0.2, 11.6, -10.4]], 0.9, 1.7, { hard: true, flat: 0.42 });
  const vane = path('quill', [[0, 0.6, 0], [-0.9, 4.5, -0.4], [-1.4, 9, -1.8], [-1, 12.4, -4.6], [-0.2, 13.2, -8], [0.2, 11.6, -10.4]], 0.7, 2.5, { hard: true });
  return carveForm({
    K: 2.2, box: [-4.6, 3.4, -1.4, 16, -13.6, 2.6], blend: 0.3, core: PLUME[1],
    shapes: [{ ...vane, d: (x, y, z) => { const mid = -0.9 - sin(clamp01(y / 13) * PI) * 0.5 + clamp01((-z - 3) / 7) * 1.1; return max(vane.d(x, y, z), abs(x - (y < 3 ? -0.3 * y : mid)) - 0.55); } }, spine, ell('stud', [0, 0, 0.1], [1.1, 1.1, 1.1], { hard: true })],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'stud') return lace(q, 0.16);
      const t = vane.along(x, y, z);
      // Barbs, split along both edges.
      if (sin((y * 0.8 - z) * 3.1) > 0.5 && vane.d(x, y, z) > -0.75) return 0;
      return toneAt(PLUME, clamp01(0.2 + t * 0.5 + sin((y - z * 0.6) * 3.6) * 0.12 + (spine.d(x, y, z) < -0.25 ? 0.1 : 0)));
    },
  });
};

/** An epaulette: a plate of gold with a fringe of bullion as long as a finger. On the left one the sea has set coral. */
const epaulette = (side) => () => {
  const [cx, cy] = [side * 0.9, 2.5];
  const cords = {
    tag: 'fringe', hard: true,
    d(x, y, z) {
      const a = atan2(x - cx, z);
      const r = hypot((x - cx) / 4.2, z / 4);
      const cord = 0.16 * abs(cos(a * 11));
      // Longest over the arm, and splayed.
      return max(abs(r - 0.98 - (cy - y) * 0.05) * 4.1 - 0.62 + cord, y - cy + 0.2, cy - 2.5 - 0.5 * side * sin(a) + 0.24 * sin(a * 22) - y) * 0.8;
    },
  };
  return carveForm({
    K: 2, box: [-7.6, 7.6, -3.4, 8.2, -6, 6], blend: 0.3, core: GOLD[1],
    shapes: [
      loft('plate', 'y', [[1.8, cx, 0, 4.2, 4, 4], [2.5, cx, 0, 4.5, 4.3, 4.3], [3.2, cx, 0, 3.7, 3.6, 3.6], [3.7, cx, 0, 2, 2, 2]], { hard: true }), cords,
      path('roll', Array.from({ length: 13 }, (_, i) => [cx + sin((i * PI) / 6) * 4.3, cy + 0.1, cos((i * PI) / 6) * 4.1]), 0.56, 0.56, { hard: true }),
      ...(side > 0 ? [ell('boss', [cx + 0.2, 3.7, 0], [1.4, 0.8, 1.4], { hard: true })] : [
        ...[[[-1, 3.4, 0.4], [-2, 5.4, 0.6], [-1.4, 7.4, 1.2]], [[-1.9, 4.7, 0.5], [-3.6, 6, -0.2], [-3.8, 7.6, -0.6]], [[-0.8, 3.6, -1], [-0.6, 5.6, -2.2], [-1.4, 7, -2.6]], [[-2.4, 3.2, 1.6], [-3.8, 4.4, 2.6], [-3.8, 5.8, 3.2]]].map((pts) => path('coral', pts, 0.74, 0.42, { hard: true })),
        ...crust([-4, 3, -2.4], 0.95), ...crust([-0.4, 3.7, 2.4], 0.8), strand([[-3.6, 2.8, 2.8], [-4.6, 0.6, 3.6], [-4.4, -2.4, 3.5]]),
      ]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'coral') return toneAt(CORAL, lit(q, vnoise(q.x * 3, q.y * 3, q.z * 3, 6) > 0.6 ? 0.22 : 0.02));
      if (q.tag === 'shell') return crustC(SHELL, q, [-0.4, 0.9, 0.2]);
      if (q.tag === 'weed') return weedC(WEED, q);
      if (q.tag === 'fringe') return metal(GOLD, q, -0.06 + 0.18 * cos(atan2(q.x - cx, q.z) * 22));
      if (q.tag === 'roll') return lace(q, floor((atan2(q.x - cx, q.z) + 4) * 7) % 2 ? 0.12 : -0.18);
      if (q.tag === 'boss') return hypot(q.x - cx - 0.2, q.z) < 0.8 ? toneAt(PLUME, lit(q, 0.1)) : lace(q, -0.1);
      return lace(q, 0.04);
    },
  });
};

/** His cape: black, lined in blood red and laced with gold, his own colours on it, and its hem gone to ribbons and barnacles. */
const LOW = -34;
const torn = (x) => 2.6 * vnoise(x * 0.42, 3, 0, 8) + 1.8 * abs(sin(x * 1.9 + 0.4)) * vnoise(x * 0.9, 9, 0, 3);
const half = (y) => 7.9 + 4.7 * ramp01(2, LOW, y);
const fold = (x, y) => cos(x * 1.02 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -26, y));
const behind = (x, y) => -0.9 - 2.8 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (5 - 1.6 * ramp01(0, LOW, y)) + 0.75 * fold(x, y);
const hem = (x) => LOW + torn(x) + (x / 13) ** 2 * 1.6;
/** A skull with a crown on it over two crossed blades, at the middle of his back. Below zero inside it. */
const device = (x, y) => {
  const u = abs(x);
  const head = min(hypot(x, (y + 13) * 1.06) - 3.5, max(u - 1.9, abs(y + 16.6) - 1.5));
  const eyes = min(hypot(u - 1.45, y + 13.4) - 0.95, max(u - 0.4, abs(y + 15.1) - 0.5), max(abs(u - 0.75) - 0.2, abs(y + 17.4) - 0.8), max(abs(x) - 0.2, abs(y + 17.4) - 0.8));
  const band = max(u - 3.1, abs(y + 8.6) - 0.7);
  const spikes = max(u - 3.1, -8.4 - y, y + 5.2 + 2.2 * abs((((x + 1.03) / 2.06) % 1 + 1) % 1 - 0.5) * 1.6);
  const blades = [-1, 1].reduce((n, s) => { const [a, b] = [x * 0.76 * s + (y + 18.6) * 0.65, x * -0.65 * s + (y + 18.6) * 0.76]; return min(n, max(abs(b + a * a * 0.012) - 0.62, abs(a) - 7.6)); }, 9);
  return min(max(head, -eyes), band, spikes, max(blades, 0.55 - head));
};
const cape = () => carveForm({
  K: 2, box: [-14.6, 14.6, LOW - 1.4, 2.4, -7.2, 6], blend: 0.2, core: BLACK[1],
  shapes: [
    { tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - behind(x, y)) - 0.54, (abs(x) - half(y)) * 0.8, y - 1.6 + (x / 7) ** 2 * 1.2, hem(x) - y) },
    ...[[-8.6, -29.4], [5.4, -30.6], [10, -28]].flatMap(([x, y]) => crust([x, y, behind(x, y) - 0.7], 0.95)),
    strand([[-10, -26, behind(-10, -26) - 0.8], [-10.4, -29.5, behind(-10, -29) - 0.9], [-10.2, -33, behind(-10, -32) - 0.6]]), strand([[2.6, -29, behind(2.6, -29) - 0.8], [2.2, -32, behind(2.4, -31) - 0.9], [2.5, -34.6, behind(2.4, -33) - 0.6]]),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'shell') return crustC(SHELL, q, [0, 0.1, -1]);
    if (q.tag === 'weed') return weedC(WEED, q);
    const up = y - hem(x);
    if (holes(q, 0.8 - 0.1 * clamp01(-y / 34)) && y < -20 && device(x, y) > 0.6) return 0;
    const f = fold(x, y);
    if (z > behind(x, y)) return cloth(LINING, q, f * 0.16 - 0.04);
    if (half(y) - abs(x) < 0.9 && up > 2) return lace(q, -0.14);
    if (up < 1.1) return cloth(BLACK, q, -0.24);
    if (device(x, y) < 0) return toneAt(GOLD, lit(q, -0.2 - f * 0.18 + (vnoise(x * 1.4, y * 1.4, 0, 4) > 0.62 ? -0.16 : 0)));
    return cloth(BLACK, q, -f * 0.17 + 0.06 - 0.16 * (1 - clamp01(up / 6)));
  },
});

const ringed = (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? (q.shape.i === 1 || q.shape.i === 3) && q.x * q.y < 0 && abs(q.y + 1.15) < 0.34 ? GOLD[4] : skinC(SKIN, q, 0.02) : skinC(SKIN, q, -0.06));
const hand = (side) => () => carveForm({ K: FINE, box: [-2.6, 2.6, -2.7, 2.9, -2.5, 2.7], blend: 0.5, core: SKIN[1], shapes: fist(side, 1.25), paint: ringed });

/** His boots, with the sea's own toecaps. */
const foot = (side) => () => carveForm({
  K, box: [-3.9, 3.9, -3, 2.4, -3.4, 6.2], blend: 0.8, core: BOOT[1],
  shapes: [...boot(side, { toe: 4.7, wide: 1.2 }), slab('gold', [side * 0.15, 0, 1.7], [1.3, 0.95, 0.42], 0.2, { rot: [-0.7, 0, 0] }), ...(side < 0 ? [...crust([-1.2, -0.5, 3.5], 0.7), ...crust([1.5, -0.9, 2.2], 0.6)] : crust([1.9, -0.8, 2.8], 0.66))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? BOOT[0] : q.tag === 'gold' ? (abs(q.x - side * 0.15) < 0.6 && abs(q.y) < 0.4 ? BOOT[0] : lace(q, 0.12)) : q.tag === 'shell' ? crustC(SHELL, q, [0, 0.8, 0.5]) : hide(BOOT, q, 0.02)),
});

/** A captain's compass, on a chain at his left hip. */
const compass = () => carveForm({
  K: FINE, box: [-2.4, 2.4, -7.4, 1, -1.4, 1.6], blend: 0.2, core: BRASS[1],
  shapes: [
    path('chain', [[0, 0.4, 0], [0.1, -1.6, 0], [0, -3, 0]], 0.26, 0.26, { hard: true }), ell('case', [0, -3.3, 0], [0.62, 0.62, 0.4], { hard: true }),
    loft('case', 'z', [[-0.6, 0, -5.1, 1.7, 1.7, 1.7], [0.1, 0, -5.1, 2, 2, 2], [0.75, 0, -5.1, 1.9, 1.9, 1.9]], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'chain') return floor(y * 2.4 + 40) % 2 ? GOLD[4] : GOLD[1];
    const [u, v] = [x, y + 5.1];
    if (z > 0.35 && hypot(u, v) < 1.45) return abs(u * 0.8 - v * 0.6) < 0.24 ? (u * 0.6 + v * 0.8 > 0 ? 0xb02018 : 0x1a1a20) : hypot(u, v) > 1.2 ? 0x8a8068 : 0xe6dcc0;
    return metal(BRASS, q, 0.08);
  },
});

/**
 * The cutlass: its grip at the origin, its blade up along y with the edge to the front (+z). The guard is a kraken in gold, its
 * arms wound round his knuckles; the tide is etched the length of the flat, and moves.
 */
export const BLADE = 30;
const cutlass = () => {
  const L = BLADE;
  const mid = (y) => 0.5 - ((y / L) ** 2) * 4.4;
  const wide = (y) => { const t = y / L; return t < 0.72 ? 1.4 + 1.35 * t ** 1.4 : max(0, 2.25 * (1 - ((t - 0.72) / 0.28) ** 1.7)); };
  const off = (y) => (y > L * 0.72 ? (2.25 - wide(y)) * 0.5 : 0);
  const at = (y, z) => (z - mid(y) - off(y)) / max(0.05, wide(y));
  const blade = { tag: 'steel', hard: true, d(x, y, z) {
    const u = at(y, z);
    const thick = u < -0.55 ? 0.6 : u < 0.3 ? 0.46 : 0.46 * (1 - (u - 0.3) / 0.7) + 0.05;
    // A hook on the back of it, a third of the way from the point.
    const beak = y > L * 0.62 && y < L * 0.72 ? 1.2 * ((y - L * 0.62) / (L * 0.1)) : 0;
    return max(abs(x) - thick, (z < mid(y) + off(y) ? abs(z - mid(y) - off(y)) - wide(y) - beak : abs(z - mid(y) - off(y)) - wide(y)) * 0.86, 1.8 - y, y - L);
  } };
  const arm = (pts, r = 0.56) => path('gold', pts, r, r * 0.42, { hard: true });
  return carveForm({
    K: 3, box: [-3.6, 3.6, -6, L + 0.4, -7.4, 5.4], blend: 0.3, core: STEEL[1],
    shapes: [
      blade,
      path('grip', [[0, -3, 0], [0, 1.8, 0]], 0.76, 0.82, { hard: true }),
      // Its head is the block of the guard, its eyes on either side.
      ell('gold', [0, 2.3, 0.2], [1.7, 1.5, 2.3], { hard: true }), ...[-1, 1].map((s) => ell('eye', [s * 1.5, 2.7, 1.2], [0.42, 0.5, 0.5], { hard: true })),
      arm([[0, 2.2, 2], [0, 1.4, 4], [0, -1.2, 4.3], [0, -3.4, 2.4], [0, -3.8, 0.6]], 0.7),
      ...[-1, 1].flatMap((s) => [
        arm([[s * 0.8, 2, 1.6], [s * 2.1, 0.8, 3.2], [s * 2.4, -1.4, 3], [s * 1.6, -3, 1.4], [s * 0.6, -3.7, 0.3]]),
        arm([[s * 1, 2.2, 0.2], [s * 2.7, 1.6, 0.6], [s * 3, 3, 1.2], [s * 2.1, 3.9, 1.3], [s * 1.5, 3.2, 1.1]], 0.5),
        arm([[s * 0.4, 2.2, -1.6], [s * 0.7, 1.4, -3.4], [s * 0.6, 2.4, -4.9], [s * 0.4, 3.9, -4.6], [s * 0.3, 3.6, -3.6]], 0.54),
      ]),
      ell('gold', [0, -3.8, 0], [1.2, 1, 1.2], { hard: true }), ell('jewel', [0, -4.8, 0], [0.72, 0.6, 0.72], { hard: true }),
      ...crust([0.5, 6.2, mid(6.2) - wide(6.2) + 0.3], 0.62), ...crust([-0.45, 9.4, mid(9.4) - wide(9.4) + 0.4], 0.5),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'gold') return lace(q, 0.04 + (sin(y * 5 + z * 5) > 0.7 ? -0.18 : 0));
      if (q.tag === 'eye') return TIDE[2];
      if (q.tag === 'jewel') return toneAt(PLUME, lit(q, 0.1));
      if (q.tag === 'shell') return crustC(SHELL, q, [x > 0 ? 0.7 : -0.7, 0.2, -0.6]);
      if (q.tag === 'grip') return floor(y * 1.7 + z * 0.4 + 40) % 2 ? hide(BLACK, q, 0.16) : lace(q, -0.3);
      const u = at(y, z);
      if (u > 0.76 && [8.4, 15.2, 21.7].some((n, i) => abs(y - n) < 0.42 + (i % 2) * 0.12)) return 0;
      if (u > 0.36) return toneAt(STEEL, 0.88 + (vnoise(y, 0, 0, 2) - 0.5) * 0.2);
      // A wave running along the flat in a black groove, the tide in it.
      if (y > 3.8 && y < L * 0.86) {
        const n = abs(u + 0.24 - 0.17 * sin(y * 0.95));
        if (n < 0.1) return TIDE[y > L * 0.6 ? 2 : 1];
        if (n < 0.24) return STEEL[0];
      }
      return toneAt(STEEL, clamp01(0.46 + (x > 0 ? 0.08 : -0.06) - (u < -0.7 ? 0.24 : 0) + (vnoise(y * 0.7, z, x, 4) - 0.5) * 0.36));
    },
  });
};

/** The blunderbuss: butt through his fist at the origin, barrel up along y; z is down, away from the sights. */
export const BORE = -2.5;
export const MUZZLE = 18.4;
const gun = () => {
  const c = BORE - 0.4;
  const bell = (y) => 1.12 - 0.02 * y + (y > 10.5 ? 2.15 * ((y - 10.5) / (MUZZLE - 10.5)) ** 1.9 : 0);
  return carveForm({
    K: 2.5, box: [-3.9, 3.9, -5.6, MUZZLE + 0.4, -7, 5.6], blend: 0.35, core: WOOD[1],
    shapes: [
      path('wood', [[0, 3, BORE + 0.5], [0, 1.4, -1.1], [0, -0.8, 0.6], [0, -3, 3]], 0.84, 1.06, { hard: true }),
      path('wood', [[0, 1.6, BORE + 0.4], [0, 11, BORE + 0.7]], 1.08, 0.78, { hard: true }),
      { tag: 'brass', hard: true, d: (x, y, z) => { const r = hypot(x, z - c); const lobe = 0.24 * clamp01((y - 14) / 4) * cos(atan2(x, z - c) * 8); return max((r - bell(y) - lobe) * 0.84, 1.6 - y, y - MUZZLE, y > 11 ? bell(y) - 0.55 - r : -9); } },
      ell('cap', [0, -3.4, 3.4], [1.35, 1.2, 1.35], { hard: true }), ...[6.4, 10.2].map((y) => path('cap', [[0, y - 0.36, BORE], [0, y + 0.36, BORE]], 1.42, 1.42, { hard: true })),
      slab('lock', [-1.15, 3.8, BORE + 0.3], [0.28, 2.2, 0.85], 0.2), slab('lock', [-1.4, 4.9, BORE - 0.6], [0.6, 0.62, 0.36], 0.15),
      path('steel', [[-1.4, 5.6, BORE - 0.8], [-1.4, 5.9, BORE - 2.4]], 0.4, 0.5, { hard: true }), path('steel', [[-1.4, 2.8, BORE + 0.2], [-1.45, 1.8, BORE - 1.4], [-1.45, 2.6, BORE - 2.6]], 0.5, 0.4, { hard: true }), ell('flint', [-1.45, 3.4, BORE - 2.6], [0.36, 0.7, 0.42], { hard: true }),
      path('cap', [[0, 4.8, BORE + 1.4], [0, 4.4, 0.5], [0, 2.8, 1.2], [0, 1, 0.6]], 0.3, 0.3, { hard: true }), path('steel', [[0, 3.1, -1.1], [0, 2.8, 0.2]], 0.28, 0.22, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'cap') return metal(GOLD, q, 0.04);
      if (q.tag === 'flint') return 0x8a8478;
      if (q.tag === 'steel') return metal(STEEL, q, 0.06);
      if (q.tag === 'lock') return metal(BRASS, q, floor(y * 2.2 + z * 2) % 3 ? 0 : -0.16);
      if (q.tag === 'brass') {
        // Black with old powder inside, and fluted outside.
        if (y > 11 && hypot(x, z - c) < bell(y) - 0.3) return y > MUZZLE - 0.5 ? BRASS[1] : 0x060506;
        if (y > MUZZLE - 0.8 || abs(y - 13.2) < 0.3) return metal(GOLD, q, 0.14);
        return metal(BRASS, q, y > 13.6 && cos(atan2(x, z - c) * 8) < -0.6 ? -0.12 : 0.02);
      }
      return toneAt(WOOD, lit(q, 0.06 + sin(x * 7 + z * 4 + y * 0.6) * 0.1));
    },
  });
};

/** Where the pieces that are the King's own hang, and the bones he has that are not other men's. */
export const KING_BODY = {
  bones: { shoulder: [8.6, 12.3, -0.2], neck: [0, 14.9, 0.5], leg: [3.3, 0, 0] },
  jaw: [0, 2, 0.1], hat: [0, 7.1, -0.4], plume: [-5, 2.6, -1.2], braids: [1.95, -3.5, 4], sash: [-5, 0.6, 4.4], compass: [-6.4, -1.4, 1.6], cape: [0, 13.7, -4.7],
};

let form = null;
export function pirateKingForm() {
  return (form ||= joinForms([], MAN_U, [
    ['chest', chest], ['chest', collar], ['hips', hips], ['sash', sash], ['skirts', skirts], ['head', face], ['jaw', jaw], ['braidR', braid(1)], ['braidL', braid(-1)], ['hat', hat], ['plume', plume],
    ['armR', sleeve(1)], ['armL', sleeve(-1)], ['padR', epaulette(1)], ['padL', epaulette(-1)], ['foreR', forearm], ['foreL', forearm], ['handR', hand(1)], ['handL', hand(-1)], ['cape', cape],
    ['thighR', leg(1)], ['thighL', leg(-1)], ['shinR', calf], ['shinL', calf], ['footR', foot(1)], ['footL', foot(-1)], ['compass', compass], ['cutlass', cutlass], ['gun', gun],
  ]));
}
