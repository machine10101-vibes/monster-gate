import { carveForm, clamp01, ell, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, cut, eyeC, fist, foreArm, hide, lit, MAN_U, metal, neck, palm, rucked, sheet, skinC, skull, stud, trunk, upperArm } from './manForm.js';
import { seaGear } from './seaGear.js';

/**
 * The Blacktide Corsair, carved in pieces over the kit's man (src/entities/manForm.js): lean and hard, with a band of pitch
 * across his eyes and the black tide pricked round his sword arm. A scarf tied down over his skull, black locks bound in brass, a
 * black coat with one sleeve torn off and a lacquered pauldron over the other, knives across his chest, and a scimitar.
 */
const { abs, atan2, floor, hypot, max, sin } = Math;
const K = 1.8;
const FINE = 2.4;

const COAT = [0x070607, 0x100e10, 0x1c1a1d, 0x2c292d, 0x403b40, 0x5c565b];
const LINING = [0x26060a, 0x460a10, 0x6c1016, 0x90181d, 0xb22a29];
const BRASS = [0x2a1a08, 0x523610, 0x80591b, 0xad822e, 0xd4aa4e, 0xf6dd98];
const BONE = [0x5e5444, 0x887c62, 0xb0a384, 0xd2c6a6, 0xeee4c8];
const SKIN = [0x3a1d13, 0x603824, 0x865337, 0xa86d4c, 0xc28a64, 0xd8a880];
const HAIR = [0x050506, 0x0c0b0d, 0x161417, 0x232025, 0x373239];
const RED = [0x3c0508, 0x660a0f, 0x961016, 0xc01c1f, 0xde3e34];
const BREECH = [0x1a0509, 0x300a10, 0x4a1118, 0x661a20, 0x82292c];
const BOOT = [0x070607, 0x110d0e, 0x1d1718, 0x2d2526, 0x443a3a, 0x635656];
const STEEL = [0x1e242c, 0x3a434e, 0x606c78, 0x8e9aa6, 0xbec9d2, 0xf2f8fc];
const PITCH = [0x07070a, 0x0f0f15, 0x191922, 0x262632];

/** His hem hangs in tatters. */
const tail = (q) => abs((((atan2(q.x, q.z) * 2.6 + 20 + sin(q.x * 0.9) * 0.2) % 1) - 0.5) * 2);
const worn = (q, what) => (what === 'skirts' ? q.y < -11.9 + 3.4 * max(0, tail(q) - 0.35) * (1 + 0.5 * sin(atan2(q.x, q.z) * 3 + 1)) : what === 'sash' && q.y < -6.6 && sin(q.x * 5) > 0.5);
const { lace, sash, skirts, knot, leg, calf, foot } = seaGear({ COAT, LINING, GOLD: BRASS, SHIRT: BONE, RED, BREECH, BOOT, FELT: HAIR, STEEL, PLUME: RED, worn, gap: (y) => 4.4 - y * 0.3 });

/** The gap down the front of his coat, that hangs open to his sash. */
const open = (y) => (y < 4 ? 2.2 + y * 0.1 : y < 11 ? 2.6 + (y - 4) * 0.22 : 4.1 - (y - 11) * 0.55);
/** How far from the middle of the strap over his right shoulder, across his chest to his left hip. */
const strap = (x, y) => (y - 6.5 - x * 0.98) * 0.714;
/** The knives in it: where each crosses the strap. */
const KNIVES = [-1.7, 1.7];

const chest = () => carveForm({
  K, box: [-9, 9, -3, 16.8, -6, 7.2], shell: 1.3, blend: 1.6, core: COAT[1],
  shapes: [
    ...trunk('coat', 0.99, 0.96), neck(1.95),
    // Sharks' teeth on a cord round his neck.
    ...[-1.75, 0, 1.75].map((x) => path('tooth', [[x, 11.15 + abs(x) * 0.62, 3.85 - abs(x) * 0.34], [x * 1.08, 9.9 + abs(x) * 0.6, 4.5 - abs(x) * 0.26]], 0.56, 0.16, { hard: true })),
    path('cord', [[-2.4, 13.4, 1.2], [-1.6, 12, 3], [0, 11.1, 4], [1.6, 12, 3], [2.4, 13.4, 1.2]], 0.24, 0.24, { hard: true }),
    // The knives across his chest: the grips of them up, the points in their sheaths.
    ...KNIVES.flatMap((k) => {
      const [x, y, z] = [k, 6.5 + k * 0.98, 4.55 + 0.1 * k - abs(k) * 0.12];
      return [
        path('sheath', [[x + 0.1, y - 0.1, z + 0.1], [x + 1.35, y - 1.45, z - 0.35]], 0.62, 0.34, { hard: true }),
        path('haft', [[x - 0.3, y + 0.3, z + 0.25], [x - 1.35, y + 1.45, z + 0.3]], 0.4, 0.44, { hard: true }),
        ell('brass', [x - 0.25, y + 0.25, z + 0.25], [0.62, 0.62, 0.5], { hard: true }),
        ell('brass', [x - 1.5, y + 1.6, z + 0.3], [0.52, 0.52, 0.5], { hard: true }),
      ];
    }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    const u = abs(x);
    if (q.tag === 'tooth') return d > 0.02 ? 0 : toneAt(BONE, lit(q, 0.26));
    if (q.tag === 'cord') return d > 0.02 ? 0 : HAIR[1];
    if (q.tag === 'sheath') return d > 0.02 ? 0 : hide(BOOT, q, 0.1);
    if (q.tag === 'haft') return d > 0.02 ? 0 : hide(RED, q, floor((y - x) * 1.6 + 20) % 2 ? -0.2 : 0.02);
    if (q.tag === 'brass') return d > 0.02 ? 0 : lace(q, 0.1);
    const front = z > 0.4;
    const s = abs(strap(x, y));
    const gap = open(y);
    if (y < 13.2 && y > -1 && s < 1.15 && u < 6.6) {
      if (d > 1.05) return 0;
      if (d > 0.45) return hide(BOOT, q, s > 0.72 ? -0.22 : 0.14);
    }
    if (front && u < gap && y > -1) {
      if (d > 0) return 0;
      // Bare to the belt, with an old cut across his ribs.
      if (abs(x * 0.6 - y + 4.6) < 0.22 && x > -3.2 && x < 0.4) return SKIN[5];
      const ab = y < 6.6 && (abs(((y + 0.4) % 2.1) - 1.05) < 0.16 || u < 0.2) ? -0.2 : 0;
      return skinC(SKIN, q, ab - (y > 6.6 && y < 7.3 && u > 0.6 ? 0.2 : 0) - (u < 0.24 && y > 7 && y < 11 ? 0.2 : 0));
    }
    if (q.tag === 'skin' && d < 0.4 && y > 13.4) return d > 0 ? 0 : skinC(SKIN, q, -0.08);
    // The coat, turned back to its lining.
    const flap = front && y > 0.5 && u < gap + 1.9 - max(0, y - 10.5) * 0.3;
    if (d > (flap ? 0.95 : 0.55)) return 0;
    if (front && u < gap + 0.72) return lace(q, -0.1);
    if (flap) return u > gap + 1.5 - max(0, y - 10.5) * 0.3 ? cloth(COAT, q, -0.2) : cloth(LINING, q, 0.04);
    const seam = !front && (u < 0.24 || abs(u - 3 - (y - 5) * 0.14) < 0.24);
    return cloth(COAT, q, seam ? -0.24 : 0.04);
  },
});

/** The collar, standing up behind his head. Joined to his chest. */
const collar = () => carveForm({
  K, box: [-5.4, 5.4, 11.4, 18.6, -5.6, 4.4], blend: 0.3, core: COAT[1],
  shapes: [cut(sheet(loft('coat', 'y', [[11.6, 0, -0.5, 4.3, 3.5, 3.6], [14, 0, -0.6, 3.7, 3, 3.3], [16.2, 0, -0.9, 4.2, 3.2, 3.7], [18.4, 0, -1.2, 4.9, 3.6, 4.2]]), 0.42), (x, y, z) => max(z - 1 + (y - 13.4) * 0.62, y - 17.7 - abs(x) * 0.12, 11.8 - y))],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (y > 17.1 + abs(x) * 0.12 || z > 0.3 - (y - 13.4) * 0.62) return hide(COAT, q, 0.3);
    return hypot(x, z + 0.8) < 3.4 + (y - 14) * 0.22 && y > 12.6 ? cloth(LINING, q, -0.06) : cloth(COAT, q, 0.05);
  },
});

/** Crimson breeches, a broad sash wound three times round, the belt over it, and a curved knife stuck through both. */
const hips = () => carveForm({
  K, box: [-9, 9, -4.4, 4.4, -7, 8.4], shell: 0.8, blend: 1.4, core: BREECH[1],
  shapes: [
    loft('breech', 'y', [[-4, 0, 0, 5, 3, 3.4], [-2, 0, 0, 5.1, 3.3, 3.5], [0.5, 0, 0, 4.9, 3.4, 3.4], [4, 0, 0.1, 4.6, 3.5, 3.2]]),
    ell('sash', [-4.2, 0.4, 2.7], [1.6, 1.3, 1.2], { hard: true, rot: [0, -0.6, 0.3] }),
    slab('buckle', [0, -0.75, 4.1], [1.5, 1.15, 0.45], 0.3),
    path('sheath', [[1.9, 2.5, 4.6], [3.2, 0.6, 4.4], [4.9, -0.9, 3.2]], 0.74, 0.5, { hard: true, flat: 0.7 }),
    ell('brass', [4.95, -0.95, 3.15], [0.7, 0.7, 0.62], { hard: true }),
    path('haft', [[1.7, 2.7, 4.75], [0.8, 3.9, 5.05], [0.35, 4.2, 5.1]], 0.5, 0.56, { hard: true }),
    ell('brass', [1.75, 2.65, 4.7], [0.85, 0.6, 0.72], { hard: true, rot: [0, 0, 0.9] }),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (q.tag === 'buckle') return d > 0 ? 0 : hypot(x * 0.8, y + 0.75) < 0.62 ? (d > -0.2 ? 0 : PITCH[0]) : lace(q, 0.12);
    if (q.tag === 'sheath') return d > 0 ? 0 : hide(BOOT, q, 0.14);
    if (q.tag === 'brass') return d > 0 ? 0 : lace(q, 0.06);
    if (q.tag === 'haft') return d > 0 ? 0 : toneAt(BONE, lit(q, -0.05));
    if (q.tag === 'breech' && abs(y + 0.75) < 0.95) return d > 0.74 ? 0 : abs(y + 0.75) > 0.68 ? lace(q, -0.22) : stud(around(q) * 4.6, y + 0.75, 1.5, 0.36) < 1 ? lace(q, 0.12) : hide(BOOT, q, 0.04);
    if (y > -2.2 && y < 3.9) {
      const w = sin(y * 3.2 + around(q) * 1.5);
      // Under his coat behind, and black there, so that none of it shows through.
      const under = q.z < 0.6 || abs(x) > 4.2;
      return d > (under ? -0.1 : 0.5 + 0.16 * w) ? 0 : cloth(under ? COAT : RED, q, w * 0.17);
    }
    return d > 0 ? 0 : cloth(BREECH, q);
  },
});

/** Where his scarf comes down to, over his brow and round behind. */
const brim = (z) => 5.95 + (z < 0 ? z * 0.28 : 0);
const LOCKS = [[-3.35, -0.9, 5.2], [-3, -2.2, 6.6], [-1.9, -3.2, 7.4], [-0.6, -3.7, 7.8], [0.7, -3.7, 7.2], [1.9, -3.2, 7.8], [3, -2.2, 6.3], [3.35, -0.9, 5.6]];
const face = () => carveForm({
  K: FINE, box: [-5, 5, -4.4, 10.2, -6.4, 5.8], shell: 0.6, blend: 0.8, core: SKIN[1],
  shapes: [
    ...skull({ nose: 1.14, brow: 1.18, wide: 0.95 }),
    // Hollow under the bones of his cheeks.
    ell('skin', [2, 3.9, 2.2], [0.95, 0.55, 0.9]), ell('skin', [-2, 3.9, 2.2], [0.95, 0.55, 0.9]),
    ...[-1, 1].map((s) => path('hair', [[s * 0.2, 2.5, 3.95], [s * 1.25, 2.3, 3.6], [s * 2, 1.2, 3], [s * 2.15, 0.2, 2.7]], 0.42, 0.18, { hard: true })),
    ...LOCKS.map(([x, z, len], i) => ({ ...path('lock', [[x, 5.4, z], [x * 1.16, 5.4 - len * 0.45, z * 1.14 - 0.3], [x * 1.22 + (i % 2 ? 0.2 : -0.2), 5.4 - len, z * 1.02 - 0.2]], 0.62, 0.42, { hard: true }), i })),
    // A ring in each ear.
    ...[-1, 1].map((s) => path('brass', [[s * 3.5, 3, -0.1], [s * 3.9, 2.2, 0], [s * 3.55, 1.45, 0.1], [s * 3.2, 2.2, 0.1], [s * 3.5, 3, -0.1]], 0.24, 0.24, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'brass') return d > 0.02 ? 0 : lace(q, 0.2);
    if (q.tag === 'hair') return d > 0.02 ? 0 : toneAt(HAIR, lit(q, 0.1));
    if (q.tag === 'lock') {
      if (d > 0.02) return 0;
      const end = 5.4 - LOCKS[q.shape.i][2];
      if (abs(y - end - 1.2) < 0.42) return lace(q, 0.15);
      return toneAt(HAIR, lit(q, ((y * 1.25 + 30) % 1) < 0.34 ? -0.22 : 0.12));
    }
    // The scarf, tied down tight.
    if (y > brim(z) && q.tag !== 'nose') {
      const band = y < brim(z) + 0.75;
      if (d > (band ? 0.58 : 0.42)) return 0;
      return band ? cloth(RED, q, -0.22) : cloth(RED, q, sin(y * 3.4 + x * 1.1 + z * 0.8) * 0.15);
    }
    if (d > 0) return 0;
    // Pitch, wiped across his eyes from ear to ear with two fingers.
    const pitch = y > 3.62 + sin(x * 5.3) * 0.1 && y < 5.3 + sin(x * 4.1 + 2) * 0.14 && z > -0.6 && q.tag !== 'ear';
    if (z > 1.4) {
      const e = eyeC(x, y, { at: [1.62, 4.36], iris: 0xc8781c, white: 0xf4eedc, lid: 0x060608, high: 0.46, wide: 0.74 });
      if (e) return e;
    }
    if (pitch) return toneAt(PITCH, lit(q, 0.08));
    if (abs(x - 1.9 + (y - 2.6) * 0.3) < 0.17 && y > 1.2 && y < 3.6 && z > 1) return SKIN[5];
    if (y < 2.4 && z > 0) return toneAt(SKIN, lit(q, -0.2 - (vnoise(x * 3, y * 3, z * 3, 9) > 0.5 ? 0.14 : 0)));
    return skinC(SKIN, q, q.tag === 'nose' ? 0.05 : 0);
  },
});

/** His jaw: set, unshaven, a tooth of brass in it, and the beard on his chin drawn to a point. */
const jaw = () => carveForm({
  K: FINE, box: [-3.2, 3.2, -6.4, 1.2, -2, 5.2], blend: 0.7, core: SKIN[1],
  shapes: [
    loft('skin', 'y', [[-1.75, 0, 1.7, 1.3, 1.4, 1.5], [-0.9, 0, 1.1, 2.2, 2.2, 1.9], [0.5, 0, 0.8, 2.5, 2.35, 1.9]]),
    ell('skin', [0, -1.15, 2.7], [1.15, 0.8, 0.8]),
    path('beard', [[0, -0.75, 3.35], [0, -2, 3.5], [0.05, -3.6, 3.85], [0.1, -5.4, 3.75]], 0.98, 0.26, { hard: true }),
    slab('lip', [0, -0.15, 3.02], [1.1, 0.24, 0.42], 0.2), slab('teeth', [0, 0.3, 2.75], [1.1, 0.26, 0.36], 0.1),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'teeth') return floor(x * 2.4 + 20) % 2 ? (abs(x + 0.6) < 0.3 ? BRASS[4] : 0xd8ccaa) : 0x857556;
    if (q.tag === 'lip') return SKIN[1];
    if (q.tag === 'beard') return abs(y + 3.9) < 0.34 ? lace(q, 0.12) : toneAt(HAIR, lit(q, sin(y * 4 + x * 3) * 0.14 + 0.06));
    if (y > 0.05 && z < 2.8 && abs(x) < 1.9) return 0x2a0c0e;
    return toneAt(SKIN, lit(q, -0.2 - (vnoise(x * 3, y * 3, z * 3, 9) > 0.46 ? 0.16 : 0)));
  },
});

/** His left shoulder under three lapping plates of black lacquer, rimmed in brass; the right sleeve torn away above the elbow. */
const PLATES = [[1.1, 3.35, 0], [-0.9, 3.5, 0.15], [-2.9, 3.35, 0.2]];
const armL = () => {
  const arm = upperArm('coat', -1, 1).map((s) => rucked(s, -8, 3.4, 0.24));
  return carveForm({
    K: 2, box: [-5.6, 4, -10, 4.2, -4.8, 4.8], blend: 0.5, core: COAT[1],
    shapes: [
      ...arm,
      ...PLATES.map(([y, r, out], i) => ({ ...cut(sheet(ell('plate', [-0.55 - out, y - 1.5, 0], [r, 3.3, r + 0.35], { hard: true }), 0.32), (x, py) => max(y - 1.9 - py - abs(x + 0.5) * 0.08, i ? py - y + 0.7 : -9)), i })),
      ell('stud', [-3.1, 1.6, 0], [0.7, 0.7, 0.7], { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'stud') return lace(q, 0.2);
      if (q.tag === 'plate') {
        const [y] = PLATES[q.shape.i];
        if (q.y < y - 1.35 - abs(q.x + 0.5) * 0.08) return lace(q, 0);
        return metal(COAT, q, 0.16 + (vnoise(q.x * 1.4, q.y * 1.4, q.z * 1.4, 12) > 0.7 ? 0.14 : 0));
      }
      return cloth(COAT, q, 0.04);
    },
  });
};
const armR = () => carveForm({
  K: 2, box: [-4, 4.2, -10, 3.2, -4, 4], shell: 0.5, blend: 1.2, core: SKIN[1],
  shapes: upperArm('skin', 1, 0.98),
  paint(q) {
    const hem = -3.9 - 0.9 * abs((((around(q) * 1.4 + 9) % 1) - 0.5) * 2);
    if (q.y > hem) return q.d > 0.42 + 0.12 * sin(q.y * 2.4 + around(q) * 2) ? 0 : q.y > 0.9 && abs(q.z) < 1.5 ? lace(q, -0.05) : cloth(COAT, q, sin(q.y * 2.4 + around(q) * 2) * 0.1);
    return q.d > 0 ? 0 : abs(q.y + 6.4) < 0.45 ? hide(BOOT, q, 0.05) : skinC(SKIN, q, abs(q.z) < 0.25 && q.x > 0 ? -0.14 : 0);
  },
});

/** Bare, but for the red rag wound round the wrist and the tide on it. */
const foreR = () => carveForm({
  K: 2, box: [-3.2, 3.2, -9, 1.8, -3.2, 3.2], shell: 0.4, blend: 0.8, core: SKIN[1],
  shapes: foreArm('skin', 1.02),
  paint(q) {
    if (q.y < -4.9 && q.y > -7.7) {
      const w = sin(q.y * 4.6 + around(q) * 1.2);
      return q.d > 0.26 + 0.12 * w ? 0 : cloth(RED, q, w * 0.18 - 0.04);
    }
    if (q.d > 0) return 0;
    const v = q.y + 2.4 - 0.4 * sin(around(q) * 5);
    return abs(v) < 0.24 || abs(v - 1.1) < 0.24 ? toneAt(PITCH, lit(q, 0.1)) : skinC(SKIN, q);
  },
});
/** A bracer of black leather, three brass plates down the outside of it. */
const foreL = () => carveForm({
  K: 2, box: [-3.8, 3.8, -9.2, 1.8, -3.8, 3.8], blend: 0.7, core: COAT[1],
  shapes: [
    ...foreArm('coat', 1).map((s) => rucked(s, 0, 3, 0.22)),
    loft('bracer', 'y', [[-7.6, 0, 0, 1.75, 1.85, 1.8], [-5.4, 0, 0, 2, 2.1, 2], [-2.4, 0, 0, 2.5, 2.6, 2.5]], { hard: true }),
    ...[-6.6, -4.9, -3.2].map((y, i) => slab('plate', [-1.85 - i * 0.24, y, 0], [0.36, 0.68, 1.15 + i * 0.14], 0.25)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'plate') return lace(q, abs(q.z) < 0.3 ? 0.16 : -0.04);
    if (q.tag === 'bracer') return q.y > -2.8 || q.y < -7.2 ? lace(q, -0.1) : q.x > 0.6 && abs(q.z) < 0.9 && floor(q.y * 1.4 + 40) % 2 ? RED[2] : hide(BOOT, q, 0.06);
    return cloth(COAT, q, 0.04);
  },
});

const skinned = (q) => (q.d > 0 ? 0 : skinC(SKIN, q, q.tag === 'finger' ? 0.02 : -0.06));
const handR = () => carveForm({ K: FINE, box: [-2.2, 2.2, -2.4, 2.6, -2.2, 2.4], blend: 0.5, core: SKIN[1], shapes: fist(1, 1.1), paint: skinned });
/** A glove with the fingers cut off it. */
const handL = () => carveForm({ K: FINE, box: [-2.4, 2.4, -4.6, 2, -2.2, 2.8], blend: 0.5, core: SKIN[1], shapes: palm(-1, 1.08), paint: (q) => (q.d <= 0 && q.y > -2.5 ? hide(BOOT, q, 0.08) : skinned(q)) });

/** His scabbard, empty, on his left hip: it hangs from its throat. */
const scabbard = () => carveForm({
  K: 2, box: [-1.6, 1.6, -17.6, 1.4, -5.6, 1.6], blend: 0.3, core: BOOT[1],
  shapes: [
    path('hide', [[0, 0.4, 0], [0, -6, 0], [0, -11.5, -1.3], [0, -16.2, -3.9]], 1.05, 0.72, { hard: true, flat: 0.62 }),
    ...[[0.2, 0], [-4.6, 0.02]].map(([y, z]) => slab('brass', [0, y, z], [0.86, 0.72, 1.36], 0.3)),
    path('brass', [[0, -13.4, -2.2], [0, -16.6, -4.2]], 1.05, 0.62, { hard: true, flat: 0.72 }),
    path('brass', [[0, 0.3, 1.2], [0, 1, 1.4], [0, 1, -0.6]], 0.26, 0.26, { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'brass' ? lace(q, abs(q.z) < 0.3 ? 0.12 : 0) : hide(COAT, q, 0.12)),
});

/** The scimitar: its grip at the origin, its blade up along y and swept back, broad before the point; edge to the front (+z). */
const LONG = 24.5;
const scimitar = () => {
  const mid = (y) => 0.35 - 5.4 * max(0, (y - 2) / LONG) ** 1.9;
  const wide = (y) => { const t = y / LONG; return t < 0.7 ? 0.98 + 0.72 * max(0, t - 0.15) : max(0, 1.38 * (1 - ((t - 0.7) / 0.3) ** 1.7)); };
  const blade = { tag: 'steel', hard: true, d(x, y, z) {
    const w = wide(y);
    // The point is on its back: the edge runs round to meet it.
    const m = mid(y) - (y > LONG * 0.7 ? (1.38 - w) * 0.85 : 0);
    const u = (z - m) / max(0.05, w);
    const thick = u < -0.5 ? 0.44 : u < 0.4 ? 0.36 : 0.36 * (1 - (u - 0.4) / 0.6) + 0.04;
    return max(abs(x) - thick, (abs(z - m) - w) * 0.86, 1.6 - y, y - LONG);
  } };
  const at = (y, z) => (z - mid(y) + (y > LONG * 0.7 ? (1.38 - wide(y)) * 0.85 : 0)) / max(0.05, wide(y));
  return carveForm({
    K: FINE, box: [-2.2, 2.2, -8, LONG + 0.4, -8, 4.4], blend: 0.3, core: STEEL[1],
    shapes: [
      blade,
      path('grip', [[0, -2.5, -0.1], [0, 1.4, 0]], 0.6, 0.66, { hard: true }),
      // A cross of brass, the ends of it curled toward the point, and a beak on the pommel.
      path('brass', [[0, 2.7, -3], [0, 1.8, -2.4], [0, 1.6, 0], [0, 1.8, 2.5], [0, 2.8, 3.1]], 0.46, 0.46, { hard: true }),
      ell('brass', [0, 2.8, -3.05], [0.6, 0.6, 0.6], { hard: true }), ell('brass', [0, 2.9, 3.15], [0.6, 0.6, 0.6], { hard: true }),
      slab('brass', [0, 1.9, 0], [0.72, 1.05, 0.95], 0.4),
      path('brass', [[0, -2.5, -0.1], [0, -3.3, 0.35], [0, -3.4, 1.5]], 0.78, 0.4, { hard: true }),
      path('red', [[0, -3.4, -0.1], [0.2, -5, -0.6], [0.1, -7.4, -0.5]], 0.3, 0.66, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'brass') return lace(q, 0.04);
      if (q.tag === 'red') return y < -6.6 && sin(x * 7 + z * 5) > 0.5 ? 0 : abs(y + 4.4) < 0.3 ? lace(q) : cloth(RED, q, sin(x * 6 + z * 4) * 0.16);
      if (q.tag === 'grip') return hide(BOOT, q, floor(y * 1.8 + 20) % 2 ? 0.14 : -0.16);
      const u = at(y, z);
      if (u > 0.78 && (abs(y - 9.4) < 0.32 || abs(y - 15.1) < 0.36)) return 0;
      if (u > 0.42) return toneAt(STEEL, 0.88 + (vnoise(y, 0, 0, 2) - 0.5) * 0.2);
      // The tide etched along the flat of it, black.
      if (y > 3.6 && y < LONG * 0.8 && u > -0.62 && u < 0.05 + 0.3 * sin(y * 1.9)) return toneAt(PITCH, 0.35 + lit(q) * 0.5);
      return toneAt(STEEL, clamp01(0.5 + (x > 0 ? 0.08 : -0.06) - (u < -0.7 ? 0.2 : 0) + (vnoise(y * 0.7, z, x, 4) - 0.5) * 0.36));
    },
  });
};

/** Where the pieces that are the corsair's own hang. */
export const CORSAIR = { jaw: [0, 2.05, 0.1], knot: [-1.5, 5.6, -4.1], sash: [-4.5, -0.2, 3.6], scabbard: [-5.9, -0.6, 0.2], long: LONG };

let form = null;
export function corsairForm() {
  return (form ||= joinForms([], MAN_U, [
    ['chest', chest], ['chest', collar], ['hips', hips], ['sash', sash], ['skirts', skirts], ['head', face], ['jaw', jaw], ['knot', knot],
    ['armR', armR], ['armL', armL], ['foreR', foreR], ['foreL', foreL], ['handR', handR], ['handL', handL],
    ['thighR', leg(1)], ['thighL', leg(-1)], ['shinR', calf], ['shinL', calf], ['footR', foot(1)], ['footL', foot(-1)], ['scimitar', scimitar], ['scabbard', scabbard],
  ]));
}
