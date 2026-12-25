import { GLOW } from './piratePaint.js';
import { boneC, boneFist, bonePalm, hollow, jawBone, pelvis, ribs, shaft, skullBone, SOCKET, spine, teethC, twinned } from './boneForm.js';
import { carveForm, clamp01, ell, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, cut, hide, lit, MAN_U, metal, sheet, stud, trunk, upperArm, worked } from './manForm.js';
import { seaGear } from './seaGear.js';

/**
 * The Cursed Pirate, carved over his own bones (src/entities/boneForm.js) in what the sea and the grave have left of a
 * captain's clothes (src/entities/seaGear.js): the coat hangs open on his ribs, one leg is a ship's timber, weed and
 * barnacles have grown on him, and the curse burns green behind his breastbone and in his eyes.
 */
const { abs, atan2, floor, hypot, max, sin } = Math;
const K = 1.85;
const FINE = 2.4;

const COAT = [0x070b15, 0x0d1626, 0x162337, 0x20324a, 0x31475f, 0x506a7e];
const LINING = [0x1c080c, 0x300c12, 0x46141a, 0x5e2024, 0x783434];
const GOLD = [0x2a260e, 0x4a4416, 0x716622, 0x9c8c34, 0xc8b456, 0xeadc90];
const SHIRT = [0x4a4836, 0x6e6a50, 0x928c6c, 0xb4ae8a, 0xd2ccaa];
const RED = [0x32090c, 0x561012, 0x7e1a1a, 0xa22c26, 0xc04a3a];
const BREECH = [0x15120f, 0x241f18, 0x373024, 0x4a4232, 0x605642];
const BOOT = [0x130f0b, 0x221a12, 0x35281b, 0x4b3927, 0x634d36, 0x7e664a];
const FELT = [0x0c0b0a, 0x171411, 0x241f1a, 0x352d25, 0x483e33];
const STEEL = [0x3a2a24, 0x5e4a40, 0x82766e, 0xa4a29c, 0xc8ccc8, 0xeef4ee];
const TIMBER = [0x1a120c, 0x2e2117, 0x473425, 0x624a34, 0x7e6348];
const BONE = [0x3e3626, 0x726448, 0xa89a78, 0xd2c8a8, 0xeee6cc, 0xfffaea];
const WEED = [0x0c2412, 0x16401c, 0x246028, 0x3c8436, 0x62a84a];
const SHELL = [0x4a5450, 0x78847c, 0xa8b2a6, 0xd4dcd0, 0xf2f6ea];
const CURSE = [0x04802c, 0x0cc848, 0x30f468, 0xb4ffc8].map((c) => c | GLOW);
const BLOOD = [0x3a0608, 0x68090c, 0x941012, 0xc02420];

/** Cloth that has rotted through: small holes anywhere, and long tears up from the hem. */
const holes = (q, much = 0.7, size = 0.55, seed = 91) => vnoise(q.x * size, q.y * size * 0.8, q.z * size, seed) > much;
const worn = (q, what, at) => {
  if (what === 'brim') {
    // Three bites out of the edge of it, and one hole.
    const a = atan2(q.x, q.z);
    return [[0.75, 0.5, 0.2], [-1.9, 0.62, 0.16], [2.6, 0.55, 0.22]].some(([b, from, wide]) => at > from && abs(a - b) < wide * (at - from) * 2.6) || hypot(a + 0.7, (at - 0.55) * 1.4) < 0.16;
  }
  if (what === 'skirts') {
    const a = around(q) * 3.4;
    return q.y < -11.4 + 5.6 * vnoise(a * 1.4, 0, 0, 94) ** 1.4 + abs(sin(a * 3.2)) * 0.9 || holes(q, 0.71, 0.5);
  }
  return q.y < -3 && holes(q, 0.62, 0.9);
};
const { lace, sash, skirts, tricorne, knot, calf, foot, cutlass } = seaGear({ COAT, LINING, GOLD, SHIRT, RED, BREECH, BOOT, FELT, STEEL, PLUME: RED, worn });

const bone = (q, more) => boneC(BONE, q, more);
/** Barnacles, a cluster of them at each place, and how they are painted. */
const crust = (at, r = 0.85) => [[0, 0, 0, 1], [1, 0.5, 0.3, 0.7], [-0.7, 0.9, 0.2, 0.62], [0.2, -0.9, 0.5, 0.72], [-0.9, -0.5, -0.3, 0.55]].map(([x, y, z, k]) => ({ ...ell('shell', [at[0] + x * r * 1.1, at[1] + y * r * 1.1, at[2] + z * r], [r * k, r * k, r * k], { hard: true }), c: [at[0] + x * r * 1.1, at[1] + y * r * 1.1, at[2] + z * r], k: r * k }));
const crustC = (q, out) => {
  const { c, k } = q.shape;
  // The mouth of it, on the side that faces out.
  const [u, v, w] = [q.x - c[0], q.y - c[1], q.z - c[2]];
  const off = hypot(u - out[0] * k, v - out[1] * k, w - out[2] * k);
  return off < k * 0.62 ? 0x1c2420 : toneAt(SHELL, lit(q, 0.1 + (floor(atan2(v, u) * 2.5 + 20) % 2 ? 0.12 : -0.1)));
};
const strand = (pts, r = 0.42) => path('weed', pts, r, r * 0.6, { hard: true });
const weedC = (q) => toneAt(WEED, lit(q, sin(q.y * 2.4 + q.x) * 0.2));

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const cage = () => carveForm({
  K, box: [-8, 8, -3, 17.4, -6, 5], blend: 0.7, core: BONE[1],
  shapes: [...ribs(0.95, 0.95), ...spine(-2, 16.4, -1.9)],
  paint: (q) => (q.d > 0 ? 0 : bone(q, q.tag === 'spine' ? -0.2 : q.z < -1 ? -0.14 : 0)),
});
/** What burns in him where his heart was. */
const heart = () => carveForm({
  K: 2.2, box: [-2.6, 2.6, -3, 5.4, -2.4, 2.4], blend: 0.8, core: CURSE[3],
  shapes: [
    ell('fire', [0, 0, 0], [1.7, 1.8, 1.6]), path('fire', [[0, 0.8, 0], [0.5, 2.6, 0.1], [-0.1, 4.8, -0.2]], 1.25, 0.2),
    path('fire', [[-1, 0.4, 0.2], [-1.6, 1.9, 0.3], [-1.3, 3.2, 0]], 0.75, 0.16), path('fire', [[1, 0, -0.2], [1.7, 1.3, -0.2], [1.5, 2.5, 0.1]], 0.7, 0.16), path('fire', [[0.2, -1, 0.3], [-0.1, -2.6, 0.1]], 0.8, 0.16),
  ],
  paint: (q) => (q.d > 0 ? 0 : CURSE[max(0, Math.min(3, floor(3.6 - hypot(q.x, q.y * 0.55 - 0.1, q.z) * 1.25)))]),
});
/** How far apart his coat hangs in front. */
const open = (y) => 2.7 + max(0, y - 2) * 0.17 - max(0, y - 11) * 0.9 + sin(y * 2.3) * 0.22;
const coat = () => {
  const [body] = trunk('coat', 1.06, 1.1);
  const hung = worked(body, (x, y, z) => sin(atan2(x, z) * 8 + y * 0.3) * 0.16);
  return carveForm({
    K, box: [-9, 9, -3, 14.8, -7.2, 7.6], blend: 0.4, core: COAT[1],
    shapes: [
      cut(sheet(hung, 0.42), (x, y, z) => max(z > 0 ? open(y) - abs(x) : -9, y - 13.6 + max(0, 3 - abs(x)) * 0.3, -2.4 - y)),
      // The strap of his cutlass over one shoulder, with its great tarnished buckle.
      cut(sheet(worked(body, () => 0.75), 0.42), (x, y, z) => max(abs(x * 0.72 + (y - 6.4) * 0.69) - 1, y - 13.2)),
      ...crust([5.2, 10.2, 3.1], 0.8), ...crust([-4.4, 4.2, -3.9], 0.75),
      strand([[4.6, 12.9, 1.2], [5.4, 10.6, 4.2], [4.9, 7.4, 4.5], [5.3, 5.4, 4.2]], 0.5), strand([[5.4, 12.6, -1.6], [5.6, 10, -4.4], [5, 6.4, -4.6], [5.5, 3.6, -4.1]], 0.46),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'shell') return crustC(q, z > 0 ? [0.4, 0.2, 0.9] : [-0.3, 0.2, -0.9]);
      if (q.tag === 'weed') return weedC(q);
      const s = x * 0.72 + (y - 6.4) * 0.69;
      if (abs(s) < 1.06 && y < 13.3 && hung.d(x, y, z) > 0.34) {
        const r = hypot(x + 0.6, y - 7);
        return z > 0 && r < 1.75 ? (r > 0.85 ? lace(q, 0.1) : BOOT[1]) : hide(BOOT, q, abs(s) > 0.74 ? -0.16 : 0.08);
      }
      const u = abs(x);
      if (holes(q, 0.7) && !(z > 0 && u < open(y) + 1.4)) return 0;
      const inside = body.d(x, y, z) < -0.1;
      if (z > 0 && u < open(y) + 0.65) return lace(q, inside ? -0.3 : vnoise(y, x, 0, 4) > 0.6 ? -0.3 : 0);
      if (inside) return cloth(LINING, q, -0.1);
      if (z > 0 && y > 2.6 && u < open(y) + 2.5) return stud(y + 0.4, u - open(y) - 1.6, 2.1, 0.42) < 1 && vnoise(floor(y / 2.1), x > 0 ? 3 : 9, 1, 5) > 0.35 ? lace(q, 0.2) : cloth(LINING, q, 0.04);
      const salt = vnoise(x * 0.4, y * 0.9, z * 0.4, 95) > 0.68 ? 0.2 : 0;
      return cloth(COAT, q, salt - (y < 1 ? 0.12 : 0) - (z < 0.4 && abs(u - 2.7 - (y - 5) * 0.12) < 0.24 ? 0.24 : 0));
    },
  });
};
/** What is left of his high collar: it stands behind his neck, and has gone in front. */
const collar = () => carveForm({
  K, box: [-5.4, 5.4, 11.2, 17.4, -5.4, 3.4], blend: 0.4, core: COAT[1],
  shapes: [cut(sheet(loft('coat', 'y', [[11.4, 0, -0.5, 4.6, 3.8, 4], [14, 0, -0.5, 3.9, 3.2, 3.6], [16.8, 0, -0.9, 4.6, 3.4, 4.2]]), 0.42), (x, y, z) => max(z - 0.8 + (y - 14) * 0.5, y - 16.6 + sin(x * 2.4) * 0.5 + (x > 1.6 ? 1.6 : 0), 11.8 - y))],
  paint: (q) => (q.d > 0 || holes(q, 0.76, 0.8) ? 0 : q.y > 15.6 + sin(q.x * 2.4) * -0.5 - (q.x > 1.6 ? 1.6 : 0) ? lace(q) : hypot(q.x, q.z + 0.5) < 3.7 ? cloth(LINING, q) : cloth(COAT, q, 0.04)),
});

const hips = () => carveForm({
  K, box: [-8, 8, -4.6, 4.4, -6, 7], shell: 0.2, blend: 0.9, core: BONE[1],
  shapes: [
    ...pelvis(), ...spine(1, 4, -2.1),
    // The belt that is all that keeps his breeches up, and its plate.
    worked(cut(sheet(loft('belt', 'y', [[-1.4, 0, 0, 5.6, 3.9, 3.9], [2.2, 0, 0, 5.4, 3.9, 3.8]]), 0.45), (x, y) => abs(y - 0.4 - x * 0.08) - 1.05), () => 0),
    slab('buckle', [0.2, 0.4, 4.2], [1.7, 1.5, 0.5], 0.3),
    cut(sheet(loft('breech', 'y', [[-4.6, 0, 0, 5.4, 3.3, 3.6], [-2, 0, 0, 5.3, 3.5, 3.6], [0.4, 0, 0, 5.2, 3.6, 3.6]]), 0.4), (x, y) => max(y - 0.6, -3 - y - sin(x * 2.6) * 0.8)),
    // A pistol that will never fire again, and a purse he will not part with.
    path('wood', [[-3.2, 1.6, 4.4], [-4.5, 2.6, 4.1], [-5.3, 3.4, 3.4]], 0.74, 0.8, { hard: true }), path('iron', [[-3.2, 1.4, 4.5], [-1.9, -1.6, 4.6]], 0.6, 0.56, { hard: true }),
    ell('purse', [5.2, -1.7, 0.6], [1.35, 1.8, 1.5], { hard: true }), ell('purse', [5.2, 0.1, 0.6], [0.72, 0.5, 0.8], { hard: true }),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'buckle') return abs(x - 0.2) < 0.95 && abs(y - 0.4) < 0.75 ? (abs(x - 0.2) < 0.28 ? lace(q, 0.2) : BOOT[0]) : lace(q, 0.1);
    if (q.tag === 'belt') return hide(BOOT, q, abs(y - 0.4 - x * 0.08) > 0.75 ? -0.16 : 0.06);
    if (q.tag === 'wood') return toneAt(TIMBER, lit(q));
    if (q.tag === 'iron') return metal(STEEL, q, -0.24);
    if (q.tag === 'purse') return abs(y + 0.2) < 0.3 ? lace(q) : hide(BOOT, q, 0.2);
    if (q.tag === 'breech') return holes(q, 0.7, 0.8) ? 0 : cloth(BREECH, q);
    return bone(q, -0.05);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const head = () => carveForm({
  K: FINE, box: [-5, 5, -1, 10, -5.4, 4.8], shell: 0.5, blend: 0.8, core: 0x100c08,
  shapes: [
    ...skullBone(), ell('spine', [0, -0.2, -0.6], [1.2, 0.9, 1.1], { hard: true }),
    path('gold', [[3.5, 2.6, -0.6], [3.9, 1.9, -0.6], [3.5, 1.3, -0.5], [3.2, 1.9, -0.5], [3.5, 2.6, -0.6]], 0.26, 0.26, { hard: true }),
    ...[-3, -2.2, -1.1, 1.1, 2.2, 3].map((x, i) => path('hair', [[x, 5.4, -3 - (3 - abs(x)) * 0.4], [x * 1.2, 2.4, -3.3 - (3 - abs(x)) * 0.4], [x * 1.25, -0.8 + (i % 3) * 1.1, -2.9]], 0.5, 0.18, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'gold') return d > 0.02 ? 0 : lace(q, 0.2);
    if (q.tag === 'hair') return d > 0.02 ? 0 : toneAt(SHELL, lit(q, -0.24 + sin(y * 3 + x) * 0.1));
    // The scarf, that has slipped over one brow.
    const hem = 6.45 - (z > 0 ? x * 0.16 : 0);
    if (y > hem && q.tag === 'bone') return d > 0.42 || holes(q, 0.78, 0.9) ? (d > 0 ? 0 : bone(q)) : cloth(RED, q, sin(y * 4.2 + x * 0.6) * 0.14);
    if (d > 0) return 0;
    if (hollow(q) && (q.nz < 0.55 || z < 2.4)) return z < 1.9 ? 0x06180c : 0x1c2414;
    if (y < 1.7 && z > 0.6 && abs(x) < 2.3) return y < 0.72 ? 0 : teethC(BONE, x, [1]);
    return boneC(BONE, q, 0.07 - (y < 2.6 && z > 0.8 ? 0.1 : 0) - (abs(x) > 2.1 && y < 2.8 ? 0.26 : 0) - (hollow({ x: x * 0.9, y: 4.35 + (y - 4.35) * 0.88, z }) ? 0.2 : 0), 0.14);
  },
});
/** The light in his eyes, that licks up over the sockets. */
const eyes = () => carveForm({
  K: 2.6, box: [-3.4, 3.4, 2.8, 7.4, 0.8, 4.6], blend: 0.3, core: CURSE[3],
  shapes: [-1, 1].flatMap((s) => [ell('eye', [s * SOCKET[0], SOCKET[1], 2.5], [0.62, 0.6, 0.66]), path('eye', [[s * (SOCKET[0] + 0.3), SOCKET[1] + 0.3, 2.95], [s * (SOCKET[0] + 0.9), SOCKET[1] + 1.3, 3.05], [s * (SOCKET[0] + 1.35), SOCKET[1] + 2.5, 2.5]], 0.4, 0.1)]),
  paint: (q) => (q.d > 0 ? 0 : CURSE[hypot(abs(q.x) - SOCKET[0], q.y - SOCKET[1]) < 0.45 ? 3 : q.y > 5.4 ? 1 : 2]),
});
const jaw = () => carveForm({
  K: FINE, box: [-3.8, 3.8, -4.6, 2.8, -2.8, 4.2], blend: 0.6, core: BONE[1],
  shapes: [...jawBone(), strand([[1.9, -1.5, 1.9], [2.2, -2.8, 2.2], [1.8, -4.2, 2]], 0.34), strand([[-0.6, -2, 2.6], [-0.9, -3.3, 2.9]], 0.3)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'weed' ? weedC(q) : q.tag === 'teeth' ? teethC(BONE, q.z > 1.9 ? q.x : q.z * 1.2, [-1]) : boneC(BONE, q, 0.02, 0.14)),
});
const hat = tricorne({
  plume: false,
  more: [
    // The stub of its plume, weed over the brim, and what has settled on the crown.
    path('quill', [[-4, 1.8, 0.6], [-5, 4.4, -1.2], [-5.1, 5.4, -2.4]], 0.5, 0.22, { hard: true }),
    strand([[-1.6, 3.4, 3.6], [-4.4, 2.8, 5.2], [-6.2, 1.9, 5.2], [-6.6, -0.6, 5]], 0.42), strand([[0.6, 4.2, -2.4], [2, 3.7, -5.6], [2.2, 1.4, -6.2]], 0.42),
    ...crust([-2.2, 4.1, -1], 0.75),
  ],
  paint: (q) => (q.tag === 'weed' ? weedC(q) : q.tag === 'shell' ? crustC(q, [-0.2, 0.9, 0.3]) : q.tag === 'quill' ? toneAt(SHIRT, lit(q)) : q.tag === 'crown' && q.y > 1.2 && holes(q, 0.74, 0.8) ? FELT[0] : null),
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const sleeve = (side, end) => () => {
  const outer = upperArm('coat', side, 1.08)[1];
  const cap = ell('coat', [side * 0.35, -0.7, 0], [2.9, 3.1, 2.9]);
  const cover = { ...cap, d: (x, y, z) => Math.min(cap.d(x, y, z), outer.d(x, y, z)) };
  return carveForm({
    K, box: [-4.4, 4.4, -9.8, 3.2, -4.2, 4.2], blend: 0.5, core: BONE[1],
    shapes: [
      ...shaft(8, 0.85), { ...cut(sheet(cover, 0.42), (x, y, z) => end + sin(atan2(x, z) * 5) * 1.3 - y), tag: 'coat' },
      ...(side > 0 ? [strand([[1.6, 1.8, 1.4], [3, -0.6, 1.9], [2.9, -3.6, 1.6]], 0.46)] : crust([-2.3, 0.9, 1.2], 0.85)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'weed') return weedC(q);
      if (q.tag === 'shell') return crustC(q, [-0.7, 0.4, 0.5]);
      if (q.tag === 'bone') return bone(q);
      if (holes(q, 0.7, 0.7) && q.y < 0.6) return 0;
      if (cover.d(q.x, q.y, q.z) < -0.12) return cloth(LINING, q, -0.1);
      // The frayed strap of lace on his shoulder.
      if (q.y > 0.7 && abs(q.z) < 1.8) return lace(q, abs(q.z) > 1.2 ? -0.24 : -0.04);
      return cloth(COAT, q, vnoise(q.x, q.y, q.z, 96) > 0.7 ? 0.16 : 0);
    },
  });
};
/** His bare forearm, and what is left of the cuff about it. */
const forearm = (ragged) => () => carveForm({
  K, box: [-4, 4, -9, 1.8, -4, 4], blend: 0.6, core: BONE[1],
  shapes: [...twinned(7.8), { ...cut(sheet(loft('cuff', 'y', [[-7, 0, 0, 2.4, 2.5, 2.4], [-3, 0, 0, 2.9, 3, 2.9]]), 0.44), (x, y, z) => max(-6.7 - y, y + 3.2 + (ragged ? sin(atan2(x, z) * 4) * 0.9 : 0))), tag: 'cuff' }],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'cuff') return bone(q);
    if (holes(q, 0.76, 0.8) || (ragged && q.z < -0.6 && q.x > 0)) return 0;
    return q.y > -4 || q.y < -6.1 ? lace(q, -0.06) : cloth(LINING, q, 0.06);
  },
});
const bony = (q) => (q.d > 0 ? 0 : bone(q, 0.04));
const handR = () => carveForm({ K: FINE, box: [-2.4, 2.4, -2.6, 2.8, -2.2, 2.4], blend: 0.4, core: BONE[2], shapes: boneFist(1, 1.12), paint: bony });
const handL = () => carveForm({ K: FINE, box: [-2.4, 2.4, -5, 2.2, -2.6, 3], blend: 0.4, core: BONE[2], shapes: bonePalm(-1, 1.12), paint: (q) => (q.d <= 0 && abs(q.y + 2) < 0.26 && q.z > 0 && q.z < 1 ? GOLD[4] : bony(q)) });

const thigh = (side, end) => () => {
  const leg = loft('breech', 'y', [[-11, 0, 0, 2.7, 2.8, 2.6], [-6, side * 0.1, 0, 2.6, 2.8, 2.7], [-1, side * 0.1, 0, 2.8, 3, 3], [1.6, 0, 0, 2.4, 2.7, 2.8]]);
  return carveForm({
    K, box: [-3.8, 3.8, -12.4, 2.2, -3.8, 3.8], blend: 0.5, core: BONE[1],
    shapes: [...shaft(11, 0.95), { ...cut(sheet(worked(leg, (x, y, z) => sin(atan2(x, z) * 5) * 0.16), 0.4), (x, y, z) => end + sin(atan2(x, z) * 4) * 1.5 - y), tag: 'breech' }],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'bone' ? bone(q) : holes(q, 0.72, 0.8) ? 0 : cloth(BREECH, q, floor((around(q) * 2.6 + 40) / 0.9) % 2 ? 0.1 : -0.06)),
  });
};
/** His own shin, that stands in what is left of a sea boot. */
const kneeR = () => carveForm({ K, box: [-2.4, 2.4, -6, 1.8, -2.4, 2.4], blend: 0.5, core: BONE[1], shapes: [...twinned(9, 0.66), ell('bone', [0, 0.2, 1.1], [0.95, 1.05, 0.6])], paint: bony });
/** The other is a ship's timber, lashed on below the knee and shod with iron. */
const shinL = () => carveForm({
  K, box: [-3, 3, -12.6, 2.2, -3, 3], blend: 0.5, core: TIMBER[1],
  shapes: [
    loft('cup', 'y', [[-4.4, 0, 0, 1.5, 1.5, 1.5], [-2.6, 0, 0, 2.1, 2.1, 2.1], [0.2, 0, 0, 2.35, 2.35, 2.35], [1, 0, 0, 2.2, 2.2, 2.2]], { hard: true }), path('peg', [[0, -3.6, 0], [0, -12.4, 0]], 1.3, 0.92, { hard: true }),
    ...[-1.1, -2.3].map((y) => ({ ...cut(loft('rope', 'y', [[y - 0.5, 0, 0, 2.5, 2.5, 2.5], [y + 0.5, 0, 0, 2.6, 2.6, 2.6]], { hard: true }), (x, Y) => abs(Y - y) - 0.42), y })), ell('bone', [0, 0.9, 0], [1.5, 1.2, 1.5], { hard: true }),
    ...crust([1, -6.4, 0.9], 0.62),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'shell') return crustC(q, [0.7, 0.2, 0.6]);
    if (q.tag === 'bone') return bone(q);
    if (q.tag === 'rope') return toneAt(SHIRT, lit(q, floor((atan2(x, z) * 2.4 + y * 1.4) * 2 + 40) % 2 ? 0.05 : -0.3));
    if (y < -10.9) return metal(STEEL, q, -0.2);
    return toneAt(TIMBER, lit(q, (floor(atan2(x, z) * 2.6 + 20 + vnoise(x, y * 0.3, z, 6)) % 2 ? 0.12 : -0.12) - (vnoise(x * 2, y * 0.25, z * 2, 8) > 0.66 ? 0.3 : 0)));
  },
});
/** The end of the timber: worn round, with a hoop of iron. */
const footL = () => carveForm({
  K, box: [-2, 2, -3, 1, -2, 2], blend: 0.4, core: STEEL[0], shapes: [loft('iron', 'y', [[-2.8, 0, 0, 1.25, 1.25, 1.25], [-1.6, 0, 0, 1.2, 1.2, 1.2], [0.4, 0, 0, 0.95, 0.95, 0.95]], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : metal(STEEL, q, q.y < -2.2 ? -0.3 : -0.1)),
});

/** Blood dried black in the grooves of it and bright along the edge, that never washes off. */
const blade = cutlass({
  notches: [4.6, 6.1, 8.2, 9.8, 12.6, 14.3, 17.2],
  paint(q) {
    if (q.tag !== 'steel' || q.y < 3) return null;
    const run = vnoise(q.y * 0.42, q.z * 0.9, 0, 97) + clamp01((q.z - 0.1) * 0.35) * 0.35 + (q.y > 14 ? 0.12 : 0);
    if (run > 0.72) return toneAt(BLOOD, clamp01((run - 0.72) * 3.4 + 0.1));
    return vnoise(q.x * 2, q.y * 0.9, q.z * 1.6, 98) > 0.68 ? STEEL[1] : null;
  },
});

/** Where the pieces that are his own hang. */
export const CURSED = { jaw: [0, 1.95, 0.1], hat: [0.2, 7.25, -0.7], knot: [-1.4, 6, -4.3], sash: [-4.8, 0, 3.8], heart: [0, 7.6, -0.2] };

let form = null;
export function cursedPirateForm() {
  return (form ||= joinForms([], MAN_U, [
    ['chest', cage], ['chest', coat], ['chest', collar], ['heart', heart], ['hips', hips], ['sash', sash], ['skirts', skirts], ['head', head], ['eyes', eyes], ['jaw', jaw], ['hat', hat], ['knot', knot],
    ['armR', sleeve(1, -6.2)], ['armL', sleeve(-1, -3)], ['foreR', forearm(false)], ['foreL', forearm(true)], ['handR', handR], ['handL', handL],
    ['thighR', thigh(1, -7.4)], ['thighL', thigh(-1, -8.6)], ['shinR', calf], ['shinR', kneeR], ['shinL', shinL], ['footR', foot(1)], ['footL', footL], ['cutlass', blade],
  ]));
}
