import { carveForm, clamp01, ell, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, cut, eyeC, fist, foreArm, hide, lit, MAN_U, metal, neck, rucked, sheet, skinC, skull, stud, trunk } from './manForm.js';
import { seaGear } from './seaGear.js';

/**
 * The Blacktide Gunner, carved in pieces over the kit's man (src/entities/manForm.js): a marksman buttoned to the chin in
 * powder grey. A slouch hat pinned up on the side he sights along, a glass strapped over that eye, a black kerchief
 * against the smoke, a row of powder flasks across his chest; a long flintlock in his left fist and the rammer in his right.
 */
const { abs, atan2, cos, floor, hypot, max, sin, PI } = Math;
const K = 1.8;
const FINE = 2.4;

const COAT = [0x15161a, 0x24262b, 0x373a40, 0x4f5359, 0x6c7076, 0x92959a];
const MUSTARD = [0x341f05, 0x583808, 0x85590f, 0xb27e1a, 0xd6a232, 0xefc45c];
const BRASS = [0x2a1a08, 0x523610, 0x80591b, 0xad822e, 0xd4aa4e, 0xf6dd98];
const BONE = [0x5e5444, 0x887c62, 0xb0a384, 0xd2c6a6, 0xeee4c8];
const SKIN = [0x5c3626, 0x86543c, 0xac7354, 0xc99070, 0xdcab8a, 0xebc4a4];
const GREY = [0x1c1c1f, 0x323236, 0x4d4d52, 0x6e6e72, 0x949496];
const BREECH = [0x0c0e12, 0x15181e, 0x21252d, 0x2f343d, 0x414752];
const BOOT = [0x0c0807, 0x190f0c, 0x291a13, 0x3c271c, 0x553a2a, 0x745340];
const FELT = [0x090a0c, 0x121316, 0x1c1e22, 0x292c31, 0x3b3f46];
const STEEL = [0x1c2026, 0x363d47, 0x57616d, 0x808a96, 0xaeb8c2, 0xe6edf2];
const WOOD = [0x1a0d07, 0x311c0d, 0x4e3016, 0x704822, 0x946536];
const GULL = [0x5a5e66, 0x868b93, 0xb0b4b9, 0xd4d6d8, 0xf0f0ee];

const { lace, sash, skirts, sleeve, forearm, leg, calf, foot } = seaGear({ COAT, LINING: MUSTARD, GOLD: BRASS, SHIRT: BONE, RED: MUSTARD, BREECH, BOOT, FELT, STEEL, PLUME: GULL, gap: (y) => 4.4 - y * 0.3 });

/** The strap over his left shoulder, and the flasks of powder that hang along it: one charge in each. */
const strap = (x, y) => (x * 1.04 + y - 6.6) * 0.693;
const FLASKS = [-4.1, -2.15, -0.1, 1.95, 3.9];

const chest = () => carveForm({
  K, box: [-9, 9, -3, 16.8, -6, 7.4], shell: 1.2, blend: 1.8, core: COAT[1],
  shapes: [
    ...trunk('coat', 1.02, 1.02, 0.15), neck(),
    ...FLASKS.flatMap((x, i) => {
      const [y, z] = [6.6 - x * 1.04, 4.95 - abs(x) * 0.2 + (i === 1 || i === 2 ? 0.15 : 0)];
      return [
        path('flask', [[x, y - 0.5, z], [x + 0.05, y - 2.7, z + 0.1]], 0.82, 0.74, { hard: true }),
        path('cap', [[x, y + 0.2, z], [x, y - 0.55, z]], 0.56, 0.86, { hard: true }),
        path('cord', [[x, y + 1.05, z - 0.5], [x, y + 0.1, z]], 0.2, 0.2, { hard: true }),
      ];
    }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    const u = abs(x);
    if (q.tag === 'flask') return d > 0.02 ? 0 : toneAt(WOOD, lit(q, 0.1 + sin(x * 9 + z * 5) * 0.08));
    if (q.tag === 'cap') return d > 0.02 ? 0 : lace(q, 0.06);
    if (q.tag === 'cord') return d > 0.02 ? 0 : BONE[1];
    const front = z > 0.4;
    const s = abs(strap(x, y));
    if (y < 13.4 && y > -1.4 && s < 1.1 && u < 6.6) {
      if (d > 0.98) return 0;
      if (d > 0.4) return s > 0.8 ? hide(BOOT, q, -0.16) : hide(BOOT, q, 0.12);
    }
    if (q.tag === 'skin' && d < 0.4 && y > 14) return d > 0 ? 0 : skinC(SKIN, q, -0.1);
    // Buttoned across, the breast of it faced in mustard and edged with brass.
    const wide = 2.9 + max(0, y - 1) * 0.16 - max(0, y - 10) * 0.5;
    const facing = front && y > 0.2 && u < wide;
    if (d > (facing ? 0.62 : 0.3)) return 0;
    if (facing) {
      if (u > wide - 0.42) return cloth(COAT, q, -0.26);
      if (stud(y + 0.3, u - wide + 1.25, 2, 0.5) < 1) return lace(q, 0.22);
      return abs(x - 0.3) < 0.2 ? COAT[1] : cloth(COAT, q, 0.12);
    }
    const seam = !front && (u < 0.24 || abs(u - 2.8 - (y - 5) * 0.13) < 0.24);
    return cloth(COAT, q, seam ? -0.24 : 0);
  },
});

/** A deep collar turned down over his shoulders, faced in mustard. Joined to his chest. */
const collar = () => carveForm({
  K, box: [-7.6, 7.6, 9, 16.8, -6.6, 5.6], blend: 0.3, core: COAT[1],
  shapes: [
    cut(sheet(loft('coat', 'y', [[11.6, 0, -0.5, 4.2, 3.6, 3.6], [14, 0, -0.4, 3.6, 3.2, 3.3], [16.2, 0, -0.7, 4, 3.4, 3.8]]), 0.42), (x, y, z) => max(z - 1.6 + (y - 14) * 0.5, y - 15.9, 11.8 - y)),
    cut(sheet(loft('fall', 'y', [[9.8, 0, -0.5, 7.5, 5.3, 5.4], [11.6, 0, -0.45, 6.9, 4.9, 4.9], [13, 0, -0.4, 5.1, 4, 4.1], [14.6, 0, -0.4, 3.9, 3.5, 3.6]]), 0.36), (x, y, z) => max(y - 14.4, 10.3 + (z > 0 ? 1.1 : 0) + abs(x) * 0.1 - y, z > 0 ? 1.5 + (14 - y) * 0.5 - abs(x) : -9)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fall') return q.y < 11.25 + (q.z > 0 ? 1.1 : 0) + abs(q.x) * 0.1 || (q.z > 0 && abs(q.x) < 2.65 + (14 - q.y) * 0.5) ? cloth(MUSTARD, q, -0.04) : cloth(COAT, q, 0.1);
    return q.y > 15.4 ? cloth(MUSTARD, q, 0) : cloth(COAT, q, hypot(q.x, q.z) < 3.4 ? -0.2 : 0.04);
  },
});

/** Breeches, the mustard sash, the belt over it: a second pistol, a pouch of balls, the pricker and its brush on a chain. */
const hips = () => carveForm({
  K, box: [-9, 9, -4.4, 4, -7, 8.4], shell: 0.7, blend: 1.4, core: BREECH[1],
  shapes: [
    loft('breech', 'y', [[-4, 0, 0, 5, 3, 3.4], [-2, 0, 0, 5.2, 3.4, 3.6], [0.5, 0, 0, 5.1, 3.5, 3.5], [3.6, 0, 0.1, 4.9, 3.6, 3.3]]),
    ell('sash', [-4.4, 0.6, 2.6], [1.5, 1.2, 1.2], { hard: true, rot: [0, -0.6, 0.3] }),
    slab('buckle', [0.2, 0.55, 3.95], [1.3, 1.1, 0.45], 0.25),
    path('wood', [[2.6, 0.4, 4.4], [3.9, 2.1, 4.5], [4.8, 3, 4]], 0.72, 0.8, { hard: true }),
    path('steel', [[2.8, 0.7, 4.4], [1.7, -1.6, 4.2]], 0.62, 0.55, { hard: true }),
    ell('brass', [5.05, 3.2, 3.85], [0.78, 0.78, 0.88], { hard: true }),
    slab('pouch', [-2.5, -1.5, 3.9], [1.45, 1.4, 0.72], 0.4), slab('flap', [-2.5, -0.85, 4.2], [1.6, 0.8, 0.62], 0.3), ell('brass', [-2.5, -1.75, 4.85], [0.42, 0.42, 0.3], { hard: true }),
    path('chain', [[1.1, 0, 4.2], [0.9, -1.2, 4.4], [0.2, -1.9, 4.3], [-0.6, -1.4, 4.3]], 0.2, 0.2, { hard: true }),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (q.tag === 'buckle') return d > 0 ? 0 : abs(x - 0.2) < 0.62 && abs(y - 0.55) < 0.44 ? BOOT[1] : lace(q, 0.12);
    if (q.tag === 'wood') return d > 0 ? 0 : toneAt(WOOD, lit(q));
    if (q.tag === 'steel') return d > 0 ? 0 : metal(STEEL, q);
    if (q.tag === 'brass' || q.tag === 'chain') return d > 0 ? 0 : lace(q, 0.06);
    if (q.tag === 'pouch' || q.tag === 'flap') return d > 0 ? 0 : hide(BOOT, q, q.tag === 'flap' ? 0.2 : 0.06);
    if (abs(y - 0.55) < 0.85 && q.tag === 'breech') return d > 0.68 ? 0 : abs(y - 0.55) > 0.6 ? hide(BOOT, q, -0.1) : hide(BOOT, q, 0.08);
    if (y > -1.7 && y < 3.5) {
      const w = sin(y * 3.6 + around(q) * 1.4);
      // Under his coat behind, and dark there, so that none of it shows through.
      const under = q.z < 0.6 || abs(x) > 4.2;
      return d > (under ? -0.1 : 0.42 + 0.14 * w) ? 0 : cloth(under ? COAT : MUSTARD, q, w * 0.16);
    }
    return d > 0 ? 0 : cloth(BREECH, q);
  },
});

/** The upper edge of the kerchief over his nose. */
const EDGE = (x) => 3.85 - abs(x) * 0.12;
/** The glass over his left eye: where it is, and how far it stands out. */
const LENS = [-1.5, 4.3];
const face = () => carveForm({
  K: FINE, box: [-4.8, 4.8, -5.2, 10, -5.2, 5.8], shell: 0.5, blend: 0.9, core: SKIN[1],
  shapes: [
    ...skull({ nose: 0.95, brow: 1.15 }),
    // Tied behind, and hanging in a point on his chest.
    cut(sheet(loft('scarf', 'y', [[-1.6, 0, 0.6, 2.7, 2.9, 2.7], [0.6, 0, 0.5, 3.1, 3.4, 3.3], [2.4, 0, 0.2, 3.5, 4.1, 3.9], [4.2, 0, 0, 3.55, 4.25, 3.9]]), 0.4), (x, y) => max(y - EDGE(x), -1.4 - y)),
    loft('scarf', 'y', [[-5, 0, 4.1, 0.25, 0.3, 0.3], [-1.6, 0, 3.7, 2, 0.45, 0.45], [1, 0, 3.4, 2.9, 0.6, 0.6]], { hard: true }),
    ell('scarf', [0, 2.2, -4.1], [1.1, 0.8, 0.7], { hard: true }),
    // Grey at the temples and tied back.
    ...[-1, 1].map((s) => path('hair', [[s * 3.1, 6, 0.6], [s * 3.25, 4.4, 0.5], [s * 3.15, 3.4, 0.7]], 0.6, 0.4, { hard: true })),
    ...[-2.6, -1.5, -0.4, 0.7, 1.7, 2.6].map((x) => path('hair', [[x, 6.2, -2.6 - (2.8 - abs(x)) * 0.36], [x * 0.8, 4.6, -3.4 - (2.8 - abs(x)) * 0.2], [x * 0.3, 3.2, -3.9]], 0.82, 0.5, { hard: true })),
    ...[-1, 1].map((s) => path('brow', [[s * 0.7, 5.25, 3.5], [s * 1.6, 5.5, 3.2], [s * 2.5, 5.05, 2.4]], 0.3, 0.2, { hard: true })),
    // The glass in its brass, and the strap of it.
    path('lens', [[LENS[0], LENS[1], 2.4], [LENS[0] - 0.06, LENS[1], 4.55]], 1.02, 0.94, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'lens') {
      if (d > 0.02) return 0;
      const r = hypot(x - LENS[0], y - LENS[1]);
      if (z > 4.5 && r < 0.72) return hypot(x - LENS[0] + 0.26, y - LENS[1] - 0.26) < 0.24 ? 0xf4fbff : r < 0.34 ? 0x0c2228 : 0x2c6470;
      return abs(z - 3.6) < 0.2 ? BRASS[1] : lace(q, 0.12);
    }
    if (q.tag === 'brow' || q.tag === 'hair') return d > 0.02 ? 0 : toneAt(GREY, lit(q, sin((x + y * 0.2) * 5) * 0.14));
    if (q.tag === 'scarf') return d > 0 ? 0 : y > EDGE(x) - 0.62 ? cloth(MUSTARD, q, 0.1) : q.z > 0 && hypot(((around(q) * 3.4 + (floor((y + 9) / 1.7) % 2) * 1.05 + 21) % 2.1) - 1.05, ((y + 9) % 1.7) - 0.85) < 0.34 ? BONE[3] : cloth(FELT, q, 0.22 + sin(y * 2.2 + abs(x) * 1.2) * 0.12);
    const string = abs(y - 4.6 - (x + 1.5) * 0.12);
    if (string < 0.3 && z > -3.6 && q.tag !== 'ear' && q.tag !== 'nose') return d > 0.28 ? 0 : hide(BOOT, q, -0.1);
    if (d > 0) return 0;
    if (z > 1.6 && x > 0) {
      const e = eyeC(x, y, { iris: 0x8aa4ae, white: 0xe6e2d8, high: 0.34 });
      if (e) return e;
    }
    // Weathered, with crow's feet and the grain of old powder under his skin.
    if (x > 2.1 && z > 0.6 && abs(((y * 1.6 + 20) % 1) - 0.5) < 0.12 && abs(y - 4.4) < 0.8) return SKIN[1];
    if (vnoise(x * 3.4, y * 3.4, z * 3.4, 9) > 0.84) return SKIN[1];
    return skinC(SKIN, q);
  },
});

/** The hat: broad in the brim, dented in the crown, and one side of it pinned up out of the way of his aim. */
const R0 = 3.75;
const hat = () => {
  const brim = {
    tag: 'brim', hard: true, at: 0,
    d(x, y, z) {
      const [r, a] = [hypot(x, z), atan2(x, z)];
      const c = clamp01(cos(a + PI / 2)) ** 1.4;
      const [ex, ey] = [4.7 - 4 * c, -0.1 + 4.8 * c + 0.5 * cos(a) ** 2 * (1 - c)];
      const [px, py] = [r - R0, y];
      const t = clamp01((px * ex + py * ey) / (ex * ex + ey * ey));
      const sag = -sin(t * PI) * (0.4 - 0.35 * c);
      brim.at = t;
      return (hypot(px - ex * t, py - ey * t - sag) - 0.4) * 0.72;
    },
  };
  return carveForm({
    K: 2.2, box: [-9.4, 9.4, -2, 10.4, -11, 9.4], blend: 0.4, core: FELT[1],
    shapes: [
      brim,
      loft('crown', 'y', [[-0.6, 0, 0, 3.9, 4, 4.1], [1.6, 0, 0, 3.75, 3.9, 4], [4, 0, -0.1, 3.3, 3.5, 3.6], [5.6, 0, -0.2, 2.7, 3, 3]]),
      slab('buckle', [0.4, 0.95, 4.05], [0.95, 0.85, 0.35], 0.2),
      ell('stud', [-5, 3.7, 0.4], [0.62, 0.85, 0.85], { hard: true }),
      // Two gull's feathers behind the pin, laid back along the crown.
      path('quill', [[-4.7, 3, 0.2], [-5.4, 5.6, -3], [-5.3, 6.9, -6.4], [-4.8, 6.7, -9.4]], 0.72, 1.15, { hard: true, flat: 0.4 }),
      path('quill', [[-4.7, 2.6, -0.2], [-5.7, 3.9, -3.2], [-5.9, 4.4, -6.6]], 0.6, 0.95, { hard: true, flat: 0.4 }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'quill') {
        const t = q.shape.along(x, y, z);
        if (sin((y - z) * 3) > 0.8 && d > -0.4) return 0;
        return t > 0.84 ? FELT[2] : toneAt(GULL, clamp01(0.3 + lit(q) * 0.6 + sin((y - z * 0.6) * 4) * 0.08));
      }
      if (q.tag === 'stud' || q.tag === 'buckle') return q.tag === 'buckle' && hypot(x - 0.4, y - 0.95) < 0.45 ? FELT[0] : lace(q, 0.14);
      if (q.tag === 'brim') {
        brim.d(x, y, z);
        return brim.at > 0.9 ? cloth(FELT, q, 0.22) : toneAt(FELT, lit(q, (vnoise(x, y, z, 3) - 0.5) * 0.2 + 0.04));
      }
      if (y > 4.6 && abs(x) < 0.9 + (y - 4.6) * 0.5 && d > -0.6) return 0;
      return y < 1.9 ? cloth(MUSTARD, q, -0.06) : toneAt(FELT, lit(q, 0.03));
    },
  });
};

/** His hair, clubbed at the nape with a black ribbon. */
const queue = () => carveForm({
  K: FINE, box: [-1.8, 1.8, -8, 1.2, -2, 1.4], blend: 0.3, core: GREY[1],
  shapes: [path('hair', [[0, 0.4, 0], [0, -2.6, -0.5], [0, -5.4, -0.4], [0.1, -7.6, 0]], 0.95, 0.3, { hard: true }), slab('bow', [0, -0.9, -0.2], [1.5, 0.5, 0.5], 0.3), path('bow', [[0.4, -1, -0.5], [0.9, -2.8, -0.8]], 0.34, 0.5, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bow' ? cloth(FELT, q, 0.04) : toneAt(GREY, lit(q, sin(q.x * 6 + q.y * 1.2) * 0.16))),
});

/** A gauntlet of black hide over his left sleeve, burnt pale at the cuff by the pan. */
const foreL = () => carveForm({
  K: 2, box: [-4, 4, -10.4, 1.8, -4, 4], blend: 0.7, core: COAT[1],
  shapes: [
    ...foreArm('coat', 1.02).map((s) => rucked(s, 0, 3, 0.22)),
    loft('glove', 'y', [[-8.8, 0, 0, 1.5, 1.6, 1.6], [-7, 0, 0, 1.8, 1.9, 1.85], [-4.6, 0, 0, 2.7, 2.8, 2.8], [-2.8, 0, 0, 3.15, 3.25, 3.25]], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'glove') return cloth(COAT, q);
    if (q.y > -3.3) return hypot(q.x, q.z) < 2.6 ? BOOT[0] : lace(q, -0.1);
    if (abs(q.y + 7.4) < 0.36) return lace(q, 0);
    return vnoise(q.x * 1.1, q.y * 1.1, q.z * 1.1, 17) > 0.66 && q.z > 0 ? toneAt(GREY, lit(q, 0)) : hide(FELT, q, 0.08);
  },
});
const gloved = (q) => (q.d > 0 ? 0 : hide(FELT, q, q.tag === 'finger' ? 0.14 : 0.04));
const handL = () => carveForm({ K: FINE, box: [-2.4, 2.4, -2.4, 2.6, -2.2, 2.4], blend: 0.5, core: FELT[1], shapes: fist(-1, 1.12), paint: gloved });
const handR = () => carveForm({ K: FINE, box: [-2.2, 2.2, -2.4, 2.6, -2.2, 2.4], blend: 0.5, core: SKIN[1], shapes: fist(1, 1.08), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? skinC(SKIN, q, vnoise(q.x * 3, q.y * 3, q.z * 3, 4) > 0.6 ? -0.24 : 0) : skinC(SKIN, q, -0.06)) });

/** A horn of priming powder, slung on his right hip. */
const horn = () => carveForm({
  K: 2, box: [-2.2, 2.2, -8.6, 1.6, -4.4, 2.6], blend: 0.3, core: BONE[1],
  shapes: [
    path('horn', [[0, -0.4, 0.8], [0.2, -3, 1], [0.1, -5.6, -0.2], [0, -7.4, -2.6]], 0.42, 0.42, { hard: true }),
    loft('horn', 'y', [[-6.4, 0, -0.9, 0.6, 0.6, 0.6], [-4.6, 0, 0.3, 0.95, 0.95, 0.95], [-2.4, 0, 0.9, 1.35, 1.35, 1.35], [-0.4, 0, 0.8, 1.6, 1.6, 1.6]], { hard: true }),
    path('brass', [[0, 0, 0.8], [0, -0.7, 0.8]], 1.72, 1.72, { hard: true }), path('brass', [[0, -7, -2], [0, -7.7, -3.1]], 0.62, 0.46, { hard: true }),
    path('cord', [[0, 0.2, 0.6], [0, 1.4, 0]], 0.24, 0.24, { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'brass' ? lace(q, 0.04) : q.tag === 'cord' ? BOOT[2] : toneAt(BONE, lit(q, -0.34 + (q.y + 7) * 0.07 + sin(q.y * 3) * 0.05))),
});

/** The rammer: an iron rod with a brass button on its end, its grip at the origin and the rod up along y. */
export const ROD = 10.6;
const rammer = () => carveForm({
  K: FINE, box: [-1.2, 1.2, -3.4, ROD + 1, -1.2, 1.2], blend: 0.2, core: STEEL[1],
  shapes: [path('wood', [[0, -2.5, 0], [0, 1.9, 0]], 0.62, 0.55, { hard: true }), path('steel', [[0, 1.6, 0], [0, ROD, 0]], 0.36, 0.34, { hard: true }), path('brass', [[0, ROD - 0.7, 0], [0, ROD + 0.2, 0]], 0.56, 0.56, { hard: true }), ell('brass', [0, -2.7, 0], [0.8, 0.62, 0.8], { hard: true }), ell('brass', [0, 1.9, 0], [0.72, 0.4, 0.72], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'brass' ? lace(q, 0.08) : q.tag === 'wood' ? toneAt(WOOD, lit(q, 0.08)) : metal(STEEL, q, 0.1)),
});

/**
 * The flintlock: its butt goes through his fist at the origin, slantwise, and the barrel runs up along y; z is down, away
 * from the sights. `BORE` is how far the line of the barrel is from the middle of his fist, `MUZZLE` where it ends.
 */
export const BORE = -2.15;
export const MUZZLE = 15.6;
const pistol = () => carveForm({
  K: 2.6, box: [-2, 2, -4.6, MUZZLE + 0.3, -5, 5], blend: 0.35, core: WOOD[1],
  shapes: [
    path('wood', [[0, 2.6, BORE + 0.5], [0, 1.2, -1], [0, -0.6, 0.6], [0, -2.4, 2.7]], 0.72, 0.86, { hard: true }),
    path('wood', [[0, 1.4, BORE + 0.35], [0, 11.6, BORE + 0.55]], 0.86, 0.6, { hard: true }),
    // The barrel, eight-sided at the breech and belled a little at the mouth.
    loft('steel', 'y', [[1.6, 0, BORE - 0.2, 0.86, 0.86, 0.86], [5.6, 0, BORE - 0.2, 0.78, 0.78, 0.78], [6, 0, BORE - 0.2, 0.66, 0.66, 0.66], [MUZZLE - 1.3, 0, BORE - 0.2, 0.62, 0.62, 0.62], [MUZZLE, 0, BORE - 0.2, 0.92, 0.92, 0.92]], { hard: true }),
    ell('brass', [0, -2.75, 3.1], [1.05, 0.95, 1.05], { hard: true }),
    ...[9, 11.6].map((y) => path('brass', [[0, y - 0.3, BORE], [0, y + 0.3, BORE]], 0.98, 0.98, { hard: true })),
    // The lock on the outer side of it: plate, pan, frizzen, and the cock with a flint in its jaws, drawn back.
    slab('lock', [-0.95, 3.4, BORE + 0.3], [0.24, 1.9, 0.72], 0.2), slab('lock', [-1.15, 4.4, BORE - 0.5], [0.5, 0.55, 0.3], 0.15),
    path('steel2', [[-1.15, 5, BORE - 0.7], [-1.15, 5.2, BORE - 2]], 0.34, 0.42, { hard: true }),
    path('steel2', [[-1.15, 2.5, BORE + 0.2], [-1.2, 1.6, BORE - 1.2], [-1.2, 2.3, BORE - 2.2]], 0.42, 0.34, { hard: true }), ell('flint', [-1.2, 2.95, BORE - 2.2], [0.3, 0.6, 0.36], { hard: true }),
    // The guard, and the trigger in it.
    path('brass', [[0, 4.2, BORE + 1.2], [0, 3.9, 0.4], [0, 2.4, 1], [0, 0.9, 0.5]], 0.26, 0.26, { hard: true }), path('steel2', [[0, 2.7, -1], [0, 2.4, 0.1]], 0.24, 0.2, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'brass') return lace(q, 0.04);
    if (q.tag === 'flint') return 0x8a8478;
    if (q.tag === 'steel2') return metal(STEEL, q, 0.12);
    if (q.tag === 'lock') return metal(BRASS, q, floor(y * 2.2 + z * 2) % 3 ? 0 : -0.14);
    if (q.tag === 'steel') {
      if (y > MUZZLE - 0.7 && hypot(x, z - BORE + 0.2) < 0.5) return 0x060607;
      if (y > MUZZLE - 0.6 || abs(y - 6) < 0.3) return lace(q, 0.06);
      // Chased along the breech.
      return metal(STEEL, q, y < 5.6 && sin(y * 5) * sin(atan2(x, z) * 4) > 0.5 ? -0.22 : 0.02);
    }
    return toneAt(WOOD, lit(q, 0.06 + sin(x * 7 + z * 4 + y * 0.6) * 0.1));
  },
});

/** Where the pieces that are the gunner's own hang. */
export const GUNNER = { hat: [0, 7.05, -0.4], queue: [0, 2.6, -4.2], sash: [-4.6, 0.2, 3.5], horn: [5.9, -0.4, -0.6] };

let form = null;
export function gunnerForm() {
  return (form ||= joinForms([], MAN_U, [
    ['chest', chest], ['chest', collar], ['hips', hips], ['sash', sash], ['skirts', skirts], ['head', face], ['hat', hat], ['queue', queue],
    ['armR', sleeve(1)], ['armL', sleeve(-1)], ['foreR', forearm], ['foreL', foreL], ['handR', handR], ['handL', handL],
    ['thighR', leg(1)], ['thighL', leg(-1)], ['shinR', calf], ['shinL', calf], ['footR', foot(1)], ['footL', foot(-1)], ['rammer', rammer], ['pistol', pistol], ['horn', horn],
  ]));
}
