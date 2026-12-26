import { carveForm, clamp01, ell, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, boot, cloth, cut, eyeC, fist, hide, lit, MAN_U, metal, neck, rucked, sheet, skinC, skull, stud, trunk, upperArm } from './manForm.js';
import { seaGear } from './seaGear.js';

/**
 * First Mate Ironjaw, carved in pieces over the kit's man (src/entities/manForm.js) and a good deal broader than one: a sea-blue
 * greatcoat with silver lace, open on a breastplate of boiled hide, and a white sash. Half his face went when a gun burst beside
 * him: the jaw he has now was hammered out of its breech, hinged at the ears and strapped to his skull. He has spiked iron on the
 * shoulder of his sword arm, iron over the knuckles of the other hand, the ship's keys at his hip and a cutlass to match his size.
 */
const { abs, atan2, floor, hypot, max, sin, sqrt } = Math;
const K = 1.8;
const FINE = 2.4;

const COAT = [0x050d18, 0x0a1c30, 0x11304c, 0x1b476c, 0x2d6891, 0x5a95ba];
const LINING = [0x070d15, 0x0d1826, 0x162638, 0x22384e, 0x355069];
const LACE = [0x1a1e24, 0x343a43, 0x565e69, 0x7a838d, 0xa0a9b2, 0xd2dae0];
const SILVER = [0x23272d, 0x434a53, 0x6d7681, 0x9aa4ae, 0xc8d0d7, 0xf4f8fb];
/** The iron on his shoulder, blacker than the rest. */
const GUN = [0x07080a, 0x101215, 0x1b1f23, 0x2b3036, 0x434a51, 0x6b747d];
const IRON = [0x0b0c0e, 0x17191c, 0x282c31, 0x40464d, 0x646c75, 0x9aa3ac];
const WHITE = [0x6e6a60, 0x979285, 0xbdb8aa, 0xdcd8cb, 0xf4f1e6];
const LEATHER = [0x140b07, 0x28160d, 0x412615, 0x5e3a20, 0x7e5230, 0xa3734a];
const SKIN = [0x47211a, 0x6f3a2b, 0x985a43, 0xb87759, 0xd09676, 0xe4b496];
const BURN = [0x4a1a1c, 0x74302d, 0x9c4a42, 0xbb685a, 0xd48c7a];
const HAIR = [0x161617, 0x2a2a2c, 0x454547, 0x68686b, 0x929295];
const BREECH = [0x08090c, 0x10131a, 0x1b1f28, 0x282e39, 0x3a4250];
const BOOT = [0x0e0705, 0x1e110b, 0x332013, 0x4c311e, 0x6a482e, 0x8d6644];
const FELT = [0x06080d, 0x0c1019, 0x151b27, 0x212937, 0x323d4e];
const EMBER = [0x3a1408, 0x6e2a0e];

/** How much bigger round he is than other men. */
const STOUT = 1.24;
const { lace, sash, skirts, sleeve, forearm, leg, calf } = seaGear({ COAT, LINING, GOLD: LACE, SHIRT: WHITE, RED: WHITE, BREECH, BOOT, FELT, STEEL: IRON, PLUME: WHITE, stout: STOUT, gap: (y) => 4.9 - y * 0.3 });
const iron = (q, more = 0) => metal(IRON, q, more + (vnoise(q.x * 1.2, q.y * 1.2, q.z * 1.2, 41) > 0.72 ? -0.14 : 0));

/** How far to each side his coat hangs open over the breastplate. */
const open = (y) => 4.1 + max(0, y - 2) * 0.06 - max(0, y - 9.5) * 0.42;
/** The strap that holds the iron on his shoulder: under his other arm and up over. */
const strap = (x, y) => (y - 5.6 - x * 0.86) * 0.758;

const chest = () => carveForm({
  K, box: [-11.6, 11.6, -3, 17.4, -7.4, 9], shell: 1.4, blend: 1.8, core: COAT[1],
  shapes: [
    ...trunk('coat', 1.27, 1.2, 1.1), neck(2.85),
    // The great muscles from his neck to his shoulders.
    ell('coat', [4.1, 13.1, -0.7], [3.4, 1.9, 2.7]), ell('coat', [-4.1, 13.1, -0.7], [3.4, 1.9, 2.7]),
    // His pipe, on a chain: he gives his orders with it now.
    path('chain', [[3.1, 11.6, 4.6], [2.2, 9.6, 6], [0.9, 8.5, 6.4], [-0.3, 8.1, 6.3]], 0.24, 0.24, { hard: true }),
    path('pipe', [[-0.2, 8.1, 6.35], [-0.9, 6.7, 6.6], [-1.25, 5.6, 6.7]], 0.42, 0.34, { hard: true }), ell('pipe', [-1.35, 5.2, 6.75], [0.66, 0.66, 0.6], { hard: true }),
    // Two buckles down his left side, where the breastplate is laced shut.
    slab('buckle', [-2.9, 8, 5.7], [0.95, 0.72, 0.5], 0.2, { rot: [0, -0.35, 0] }), slab('buckle', [-2.8, 3.7, 6.1], [0.95, 0.72, 0.5], 0.2, { rot: [0, -0.35, 0] }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    const u = abs(x);
    if (q.tag === 'chain') return d > 0.02 ? 0 : floor((x - y) * 1.9 + 40) % 2 ? SILVER[4] : SILVER[1];
    if (q.tag === 'pipe') return d > 0.02 ? 0 : lace(q, 0.14);
    if (q.tag === 'buckle') return d > 0.02 ? 0 : hypot(x + 2.85, ((y - 3.7) % 4.3)) < 0.42 ? LEATHER[0] : iron(q, 0.14);
    const front = z > 0.4;
    const gap = open(y);
    const s = abs(strap(x, y));
    if (y < 13.6 && y > -1.6 && s < 1.25 && u < 8.4) {
      if (d > 1.2) return 0;
      if (d > 0.55) return s > 0.85 ? hide(LEATHER, q, -0.24) : stud(x * 1.32, strap(x, y), 1.9, 0.42) < 1 ? iron(q, 0.22) : hide(LEATHER, q, 0.02);
    }
    if (q.tag === 'skin' && d < 0.4 && y > 13.8) return d > 0 ? 0 : skinC(x < 0 ? BURN : SKIN, q, -0.1);
    if (front && u < gap + 0.4 && y < 2.4) return 0;
    if (front && u < gap && y > -1) {
      if (y > 11.9 - u * 0.2) return d > 0 ? 0 : cloth(WHITE, q, sin(x * 3) * 0.1);
      // Boiled hide in lapping bands, each riveted along its lower edge.
      const band = ((y + 0.6) % 2.9 + 2.9) % 2.9;
      const out = 0.5 + band * -0.12 + 0.35;
      if (d > out) return 0;
      if (band < 0.3) return LEATHER[0];
      if (band < 1.05 && stud(x + 0.6, band - 0.7, 1.5, 0.3) < 1) return iron(q, 0.26);
      return hide(LEATHER, q, band > 2.5 ? 0.2 : 0.04);
    }
    // The coat, its facings turned back and buttoned.
    const turn = 2.1 - max(0, y - 9.5) * 0.14;
    const flap = front && y > -0.4 && u < gap + turn;
    if (d > (flap ? 0.95 : 0.55)) return 0;
    if (front && u < gap + 0.62) return lace(q, -0.1);
    if (flap) return u > gap + turn - 0.4 ? cloth(COAT, q, -0.26) : stud(y, u - gap - 1.3, 2.1, 0.46) < 1 ? lace(q, 0.24) : cloth(COAT, q, 0.26);
    const seam = !front && (u < 0.24 || abs(u - 3.6 - (y - 5) * 0.16) < 0.24);
    return cloth(COAT, q, seam ? -0.24 : 0.03);
  },
});

/** The collar, standing up round the back of his neck. Joined to his chest. */
const collar = () => carveForm({
  K, box: [-6.8, 6.8, 11.6, 19.2, -6.6, 5.6], blend: 0.3, core: COAT[1],
  shapes: [cut(sheet(loft('coat', 'y', [[11.8, 0, -0.5, 5.6, 4.4, 4.5], [14.2, 0, -0.6, 4.7, 3.7, 4], [16.4, 0, -0.9, 5, 3.9, 4.3], [18.6, 0, -1.2, 5.7, 4.2, 4.9]]), 0.45), (x, y, z) => max(z - 1.2 + (y - 13.6) * 0.6, y - 18 - abs(x) * 0.08, 12 - y))],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (y > 17.3 + abs(x) * 0.08 || z > 0.4 - (y - 13.6) * 0.6) return lace(q, 0);
    return hypot(x * 0.86, z + 0.8) < 3.9 + (y - 14) * 0.2 && y > 12.8 ? cloth(LINING, q, -0.16) : cloth(COAT, q, 0.06);
  },
});

/** Dark breeches, a white sash wound three times round, and a belt as broad as a hand with an iron plate on it. */
const hips = () => carveForm({
  K, box: [-9.6, 9.6, -4.6, 5.2, -7.2, 9], shell: 0.9, blend: 1.4, core: BREECH[1],
  shapes: [
    loft('breech', 'y', [[-4.2, 0, 0, 5.8, 3.8, 4.2], [-2, 0, 0, 6.2, 4.2, 4.3], [0.5, 0, 0, 6.2, 5.2, 4.2], [4.8, 0, 0.1, 5.8, 5.7, 4]]),
    ell('sash', [-4.7, 1.6, 4.3], [1.8, 1.5, 1.35], { hard: true, rot: [0, -0.6, 0.3] }),
    // The plate: a skull hammered out of iron.
    ell('plate', [0, -0.5, 5.35], [1.75, 1.6, 0.8], { hard: true }), slab('plate', [0, -1.85, 5.2], [1.05, 0.7, 0.62], 0.25),
    slab('pouch', [4.5, -1.6, 3.6], [1.3, 1.5, 0.95], 0.4, { rot: [0, 0.55, 0] }), slab('flap', [4.6, -0.8, 3.8], [1.45, 0.85, 0.95], 0.3, { rot: [0, 0.55, 0] }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'plate') {
      if (d > 0) return 0;
      if (z > 5.3 && hypot((abs(x) - 0.72) * 1.1, y + 0.45) < 0.42) return IRON[0];
      if (z > 5.3 && abs(x) < 0.22 && y < -0.85 && y > -1.3) return IRON[0];
      return z > 5.3 && y < -1.6 && floor(x * 2.2 + 20) % 2 ? IRON[1] : iron(q, 0.2);
    }
    if (q.tag === 'pouch' || q.tag === 'flap') return d > 0 ? 0 : hide(LEATHER, q, q.tag === 'flap' ? 0.14 : 0);
    if (q.tag === 'breech' && z > 0.6 && abs(x) < 6.2 && abs(y + 0.6) < 1.1) return d > 0.8 ? 0 : abs(y + 0.6) > 0.82 ? hide(BOOT, q, -0.18) : stud(around(q) * 5.6, y + 0.6, 1.7, 0.4) < 1 ? iron(q, 0.24) : hide(BOOT, q, 0.06);
    if (y > -2.2 && y < 4.7) {
      const w = sin(y * 3 + around(q) * 1.5);
      const under = z < 0.8 || abs(x) > 4.8;
      return d > (under ? -0.1 : 0.55 + 0.16 * w) ? 0 : cloth(under ? COAT : WHITE, q, w * 0.16 - 0.04);
    }
    return d > 0 ? 0 : cloth(BREECH, q);
  },
});

const face = () => carveForm({
  K: FINE, box: [-5.4, 5.4, -3.4, 10, -5.6, 6], shell: 0.5, blend: 0.8, core: SKIN[1],
  shapes: [
    ...skull({ nose: 1.12, brow: 1.45, ears: false, wide: 1.1 }),
    ell('ear', [3.7, 4, -0.3], [0.55, 1.2, 0.85], { rot: [0.15, 0.35, 0] }),
    // What is left of the other one.
    ell('burn', [-3.6, 3.8, -0.3], [0.4, 0.7, 0.6]),
    // Bristling eyebrows and the whiskers he still has, on the right.
    path('hair', [[0.6, 5.35, 3.75], [1.7, 5.75, 3.4], [2.9, 5.2, 2.3]], 0.42, 0.26, { hard: true }), path('hair', [[-0.8, 5.35, 3.7], [-1.5, 5.6, 3.45]], 0.34, 0.24, { hard: true }),
    path('hair', [[3.35, 6, 0.7], [3.65, 4, 1], [3.5, 2.4, 1.6]], 0.62, 0.78, { hard: true }),
    ...[-2.4, -1.2, 0, 1.2, 2.4].map((x) => path('hair', [[x, 6.4, -2.9 - (2.8 - abs(x)) * 0.34], [x * 1.1, 4.4, -3.5 - (2.8 - abs(x)) * 0.24], [x * 1.05, 2.4, -3.3]], 0.86, 0.4, { hard: true })),
    // The iron that holds his jaw on: a strap over each cheekbone to the hinge, bolted down, and one under his nose.
    ...[-1, 1].flatMap((s) => [
      path('iron', [[s * 2.2, 5.9, 2.9], [s * 3.1, 4.2, 2.3], [s * 3.65, 2.6, 0.9], [s * 3.6, 1.7, 0.1]], 0.62, 0.74, { hard: true, flat: 0.62 }),
      path('iron', [[s * 3.6, 2.4, 0.8], [s * 2.2, 2.55, 3.3], [0, 2.55, 4.1]], 0.42, 0.4, { hard: true }),
      ...[[2.4, 5.6, 3.25], [3.2, 3.9, 2.65], [1.1, 2.55, 4.35]].map(([x, y, z]) => ell('bolt', [s * x, y, z], [0.4, 0.4, 0.4], { hard: true })),
    ]),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0.02) return 0;
    if (q.tag === 'iron') return iron(q, 0.1);
    if (q.tag === 'bolt') return metal(SILVER, q, 0.06);
    if (q.tag === 'hair') return toneAt(HAIR, lit(q, sin((x + z + y * 0.2) * 5) * 0.14));
    if (d > 0) return 0;
    if (z > 1.4) {
      const e = eyeC(x, y, x > 0 ? { at: [1.6, 4.4], iris: 0x5a8aa8, white: 0xe8e2d2, high: 0.46, wide: 0.8, lid: SKIN[0] } : { at: [1.6, 4.36], iris: 0xd8dcd8, white: 0xc2c6c0, high: 0.42, wide: 0.8, lid: BURN[0] });
      if (e) return e;
    }
    // Burnt from the brow to the neck on the side the gun was.
    const edge = -0.4 + 0.7 * sin(y * 1.7) + 0.4 * sin(y * 4.1 + 1) - (y > 5 ? (y - 5) * 0.5 : 0);
    if (q.tag === 'burn' || (x < edge && q.tag !== 'nose')) return toneAt(BURN, lit(q, sin(x * 3.1 + y * 2.3) * sin(z * 2.7 + y) * 0.3 + 0.04));
    return skinC(SKIN, q, q.tag === 'nose' ? 0.04 : 0);
  },
});

/** The jaw: a trough of gun iron with teeth filed along its lip, two of them tusks, and slots cut in the front to breathe by. */
const TEETH = [[-2.75, 1.7, 2.2], [-1.9, 1.15, 3.7], [-0.95, 1.1, 4.45], [0, 1, 4.65], [0.95, 1.1, 4.45], [1.9, 1.15, 3.7], [2.75, 1.7, 2.2]];
const jaw = () => carveForm({
  K: 2.6, box: [-4.6, 4.6, -4.4, 3, -1.8, 6.2], blend: 0.35, core: IRON[1],
  shapes: [
    loft('iron', 'y', [[-3.5, 0, 2.6, 1.7, 1.9, 2], [-2.6, 0, 1.9, 2.8, 2.9, 2.8], [-1, 0, 1.3, 3.5, 3.6, 2.7], [0.5, 0, 1.1, 3.7, 3.75, 2.4]], { hard: true }),
    // A heavy lip rolled over all round, and the arms of it back to the hinges.
    path('iron', [[-3.7, 0.3, 0.2], [-3.3, 0.2, 2.6], [-1.9, 0.1, 4.3], [0, 0.05, 4.9], [1.9, 0.1, 4.3], [3.3, 0.2, 2.6], [3.7, 0.3, 0.2]], 0.52, 0.52, { hard: true }),
    ...TEETH.map(([x, h, z]) => path('tooth', [[x, 0.2, z], [x * 1.02, 0.4 + h, z + 0.1]], abs(x) > 2.5 ? 0.62 : 0.52, 0.1, { hard: true })),
    ...[-1, 1].flatMap((s) => [ell('bolt', [s * 3.95, 0, 0], [0.62, 1.05, 1.05], { hard: true }), ell('rivet', [s * 3.3, -1.5, 2.4], [0.4, 0.4, 0.4], { hard: true }), ell('rivet', [s * 2.6, -2.7, 2.9], [0.4, 0.4, 0.4], { hard: true })]),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'tooth') return metal(SILVER, q, 0.05);
    if (q.tag === 'bolt') return abs(z * 0.9 + y * 0.5) < 0.2 ? IRON[0] : metal(SILVER, q, -0.02);
    if (q.tag === 'rivet') return metal(SILVER, q, 0.04);
    // The slots he breathes through, a dull heat deep in them.
    if (z > 2.6 && y < -0.8 && y > -2.7 && abs(x) < 2.1 && abs((((x + 0.35) % 0.98) + 0.98) % 0.98 - 0.35) < 0.24) return d > -0.7 ? 0 : EMBER[y < -1.7 ? 1 : 0];
    if (y > 0.2 && hypot(x * 0.95, z - 1.1) < 3.1) return 0x1c0a0a;
    // A band of hammer marks, and the seam it was welded shut by.
    if (abs(x) < 0.16 && z > 0 && y < -2.6) return IRON[0];
    return iron(q, 0.06 + (vnoise(x * 1.7, y * 1.7, z * 1.7, 5) - 0.5) * 0.24);
  },
});

/** The hat: a bicorne worn athwart, its two leaves standing up before and behind, laced with silver and hung with tassels. */
const WIDE = 8.7;
const hat = () => {
  const deep = (x) => 4.35 * sqrt(max(0, 1 - (x / WIDE) ** 2)) ** 0.8 + 0.35;
  const floorY = (x) => -0.75 - 0.028 * x * x;
  const topY = (x, back) => floorY(x) + 0.9 + (back ? 5.7 : 4.8) * max(0, 1 - (abs(x) / WIDE) ** 1.9);
  const leaves = {
    tag: 'felt', hard: true,
    d(x, y, z) {
      const [f, t, w] = [floorY(x), topY(x, z < 0), deep(x)];
      const whole = max(abs(z) - w, f - y, y - t, abs(x) - WIDE);
      // Open between the leaves above the crown.
      return max(whole, -max(abs(z) - w + 0.85, f + 1.8 - y)) * 0.78;
    },
  };
  return carveForm({
    K: 2.2, box: [-9.8, 9.8, -4.6, 7, -6, 6.2], blend: 0.3, core: FELT[1],
    shapes: [
      leaves, loft('crown', 'y', [[-0.8, 0, 0, 3.9, 4, 4.1], [1.4, 0, 0, 3.8, 3.9, 4], [3.6, 0, 0, 3, 3.1, 3.2]]),
      // A cockade over his good eye, held by a loop of silver.
      ell('cockade', [2.9, 2.4, 4.35], [1.45, 1.45, 0.6], { hard: true }), ell('stud', [2.9, 2.4, 4.85], [0.5, 0.5, 0.45], { hard: true }), path('stud', [[2.9, 2.3, 4.6], [2.6, -0.3, 4.75]], 0.34, 0.34, { hard: true }),
      ...[-1, 1].flatMap((s) => [ell('stud', [s * 8.7, -2.7, 0], [0.7, 0.7, 0.7], { hard: true }), path('tassel', [[s * 8.8, -2.9, 0], [s * 8.95, -4.4, 0]], 0.5, 0.72, { hard: true })]),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'cockade') return hypot(x - 2.9, y - 2.4) < 0.95 ? cloth(COAT, q, 0.3) : cloth(WHITE, q, sin(atan2(x - 2.9, y - 2.4) * 10) * 0.16);
      if (q.tag === 'stud') return lace(q, 0.16);
      if (q.tag === 'tassel') return toneAt(SILVER, lit(q, sin(x * 9) * 0.14));
      if (q.tag === 'felt' && topY(x, z < 0) - y < 0.62) return lace(q, 0.02);
      if (y < floorY(x) + 0.5 && abs(z) > deep(x) - 0.7) return cloth(FELT, q, 0.2);
      return toneAt(FELT, lit(q, (vnoise(x, y, z, 3) - 0.5) * 0.2 + 0.03));
    },
  });
};

/** His sword arm: three lapping plates of ship's iron over the shoulder of his coat, and a spike on each. */
const PLATES = [[1.9, 4.3, 0], [-0.7, 4.35, 0.2], [-3.2, 4.1, 0.3]];
const SPIKES = [[[0.9, 3, 0], [2.9, 9.4, 0]], [[3.3, 1.8, 1.5], [7.9, 6, 3.1]], [[3.3, 1.8, -1.5], [7.9, 6, -3.1]], [[4.2, -1, 0], [9, 0.8, 0]]];
const armR = () => {
  const arm = upperArm('coat', 1, 1.02 * STOUT).map((s) => rucked(s, -8, 3.4, 0.24));
  return carveForm({
    K: 2, box: [-5.4, 9.4, -10, 9.8, -5.8, 5.8], blend: 0.5, core: COAT[1],
    shapes: [
      ...arm,
      ...PLATES.map(([y, r, out], i) => ({ ...cut(sheet(ell('plate', [0.6 + out, y - 1.9, 0], [r, 4.1, r + 0.35], { hard: true }), 0.42), (x, py) => max(y - 2.3 - py - abs(x - 0.6) * 0.06, i ? py - y + 0.9 : -9)), i })),
      ...SPIKES.map(([a, b]) => path('spike', [a, b], 1.15, 0.14, { hard: true })), ...SPIKES.map(([a]) => ell('ring', a.map((v) => v * 1.06), [1.4, 1, 1.4], { hard: true })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'spike') return metal(LACE, q, 0.02);
      if (q.tag === 'ring') return metal(GUN, q, 0.3);
      if (q.tag === 'plate') {
        const [y] = PLATES[q.shape.i];
        const edge = q.y - (y - 2.3 - abs(q.x - 0.6) * 0.06);
        if (edge < 0.62) return metal(LACE, q, -0.1);
        if (stud(atan2(q.x, q.z) * 4.4, edge - 1.05, 1.9, 0.36) < 1) return metal(SILVER, q, 0.08);
        return metal(GUN, q, 0.1 + (vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 12) > 0.7 ? 0.12 : 0));
      }
      return cloth(COAT, q, 0.04);
    },
  });
};

const skinned = (q) => (q.d > 0 ? 0 : skinC(SKIN, q, q.tag === 'finger' ? 0.02 : -0.06));
const handR = () => carveForm({ K: FINE, box: [-2.7, 2.7, -2.8, 3, -2.6, 2.8], blend: 0.5, core: SKIN[1], shapes: fist(1, 1.3), paint: skinned });
/** The other fist: a hide glove, and a bar of iron with four studs over the knuckles. */
const handL = () => carveForm({
  K: FINE, box: [-3, 3, -3.4, 3, -2.8, 3], blend: 0.5, core: LEATHER[1],
  shapes: [...fist(-1, 1.3), slab('iron', [0.05, -1.75, 0], [0.85, 0.42, 1.95], 0.25), ...[-1.45, -0.5, 0.48, 1.4].map((z) => path('stud', [[0.05, -2, z], [0.05, -2.95, z]], 0.46, 0.14, { hard: true }))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'iron' ? iron(q, 0.12) : q.tag === 'stud' ? metal(SILVER, q, 0) : hide(LEATHER, q, q.tag === 'finger' ? 0.1 : 0)),
});

/** Boots with an iron cap over the toes. */
const foot = (side) => () => carveForm({
  K, box: [-3.8, 3.8, -3, 2.4, -3.4, 6.2], blend: 0.8, core: BOOT[1],
  shapes: [...boot(side, { toe: 4.8, wide: 1.26 }), ell('iron', [side * 0.24, -1.5, 3.7], [2.35, 1.25, 1.95], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? BOOT[0] : q.tag === 'iron' ? (q.z < 2.5 ? metal(SILVER, q, -0.14) : iron(q, 0.12)) : hide(BOOT, q, 0.04)),
});

/** The ship's keys, on a ring at his left hip. */
const keys = () => carveForm({
  K: FINE, box: [-2.6, 2.6, -8, 1, -1.6, 1.6], blend: 0.2, core: IRON[1],
  shapes: [
    path('ring', Array.from({ length: 9 }, (_, i) => [sin(i * 0.785) * 1.5, -1.3 + Math.cos(i * 0.785) * 1.5, 0]), 0.32, 0.32, { hard: true }),
    ...[[-1.3, -2.1, 5, -0.4, 0.5], [-0.35, -2.7, 4.6, 0.35, 0.1], [0.65, -2.6, 5.1, -0.25, -0.2], [1.4, -2, 4.4, 0.4, -0.55]].flatMap(([x, y, l, z, lean]) => [
      path('key', [[x, y, z], [x - lean * 0.6, y - l, z]], 0.3, 0.3, { hard: true }), ell('key', [x, y - 0.2, z], [0.72, 0.72, 0.3], { hard: true }), slab('key', [x - lean * 0.6 + 0.5, y - l + 0.7, z], [0.6, 0.55, 0.24], 0.1),
    ]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? iron(q, 0.1) : metal(q.z > 0 ? SILVER : [0x2a1a08, 0x523610, 0x80591b, 0xad822e, 0xd4aa4e], q, -0.06)),
});

/**
 * The cutlass: its grip at the origin, long enough for his other hand below, its blade up along y with the edge to the front
 * (+z). Broad as a spade before the clipped point, its back sawn into teeth to go through a ship's cable.
 */
export const BLADE = 27;
const cutlass = () => {
  const L = BLADE;
  const mid = (y) => 0.3 - ((y / L) ** 2) * 2.4;
  const wide = (y) => { const t = y / L; return t < 0.74 ? 1.55 + 1.25 * t ** 1.3 : max(0, 2.4 * (1 - ((t - 0.74) / 0.26) ** 1.5)); };
  // The point is on the edge's side of the middle: the back is clipped down to it.
  const off = (y) => (y > L * 0.74 ? (2.4 - wide(y)) * 0.42 : 0);
  const blade = { tag: 'steel', hard: true, d(x, y, z) {
    const w = wide(y);
    const m = mid(y) + off(y);
    const u = (z - m) / max(0.05, w);
    const thick = u < -0.45 ? 0.56 : u < 0.35 ? 0.48 : 0.48 * (1 - (u - 0.35) / 0.65) + 0.05;
    const saw = u < 0 && y > 4 && y < L * 0.68 ? 0.62 * (((y * 0.62) % 1 + 1) % 1) : 0;
    return max(abs(x) - thick, (abs(z - m) - w + saw) * 0.86, 1.8 - y, y - L);
  } };
  return carveForm({
    K: FINE, box: [-3.2, 3.2, -8.6, L + 0.4, -6.4, 5.4], blend: 0.3, core: IRON[1],
    shapes: [
      blade,
      path('grip', [[0, -7, 0], [0, 1.8, 0]], 0.74, 0.8, { hard: true }),
      // The shell over his knuckles, cut from the same plate.
      cut(sheet(ell('shell', [0, 0, 0.4], [2.9, 3, 3.7]), 0.3), (x, y, z) => max(0.6 - z, -2.6 - y)),
      slab('shell', [0, 2.1, 0.2], [2, 0.42, 2.7], 0.3), ell('stud', [0, 2.1, -2.7], [0.62, 0.62, 0.7], { hard: true }),
      ell('stud', [0, -7.5, 0], [1.15, 0.95, 1.15], { hard: true }), ...[-2.6, -5.9].map((y) => path('stud', [[0, y - 0.22, 0], [0, y + 0.22, 0]], 0.98, 0.98, { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'stud') return lace(q, 0.08);
      if (q.tag === 'shell') return stud(y + 0.2, abs(x) - 1.4, 1.6, 0.36) < 1 && z > 1 ? metal(SILVER, q, 0.16) : iron(q, 0.16);
      if (q.tag === 'grip') return hide(LEATHER, q, floor(y * 1.6 + 40) % 2 ? 0.12 : -0.16);
      const u = (z - mid(y) - off(y)) / max(0.05, wide(y));
      if (u > 0.74 && [7.2, 12.9, 18.4].some((n, i) => abs(y - n) < 0.4 + (i % 2) * 0.12)) return 0;
      if (u > 0.4) return toneAt(SILVER, 0.86 + (vnoise(y, 0, 0, 2) - 0.5) * 0.24);
      if (u > 0.24) return toneAt(IRON, 0.18);
      // Black from the forge, and pitted.
      return iron(q, (x > 0 ? 0.12 : 0) + (vnoise(y * 0.9, z * 1.3, x, 4) - 0.5) * 0.5 + 0.06);
    },
  });
};

/** Where the pieces that are the mate's own hang, and the bones he has that are not other men's. */
export const MATE = {
  bones: { shoulder: [8.7, 12.3, -0.2], neck: [0, 14.9, 0.5], leg: [3.4, 0, 0] },
  jaw: [0, 1.9, 0], hat: [0, 7.15, -0.3], sash: [-5.1, 0.6, 5], keys: [-6.6, -1.6, 1.8],
};

let form = null;
export function firstMateForm() {
  return (form ||= joinForms([], MAN_U, [
    ['chest', chest], ['chest', collar], ['hips', hips], ['sash', sash], ['skirts', skirts], ['head', face], ['jaw', jaw], ['hat', hat],
    ['armR', armR], ['armL', sleeve(-1)], ['foreR', forearm], ['foreL', forearm], ['handR', handR], ['handL', handL],
    ['thighR', leg(1)], ['thighL', leg(-1)], ['shinR', calf], ['shinL', calf], ['footR', foot(1)], ['footL', foot(-1)], ['cutlass', cutlass], ['keys', keys],
  ]));
}
