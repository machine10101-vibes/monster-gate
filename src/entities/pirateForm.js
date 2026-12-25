import { carveEven, carveForm, clamp01, ell, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, boot, cloth, cut, eyeC, fist, foreArm, hide, lit, MAN_U, metal, neck, palm, rucked, sheet, shin, skinC, skull, stud, thigh, trunk, upperArm, worked } from './manForm.js';

/**
 * The Pirate, carved in pieces over the kit's man (src/entities/manForm.js): a weather-beaten sea dog in a captain's coat he
 * did not pay for. Tricorne and plume, a patch over one eye, a beard in plaits, a sash with a pistol stuck through it, and
 * a broad cutlass with a brass shell over the hand.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
const K = 1.8;
const FINE = 2.4;

const COAT = [0x0a1026, 0x111b3e, 0x1a2a5c, 0x243b7c, 0x304f9a, 0x4568b6];
const LINING = [0x2c0c12, 0x4a1218, 0x6e1a20, 0x92262a, 0xb23a38];
const GOLD = [0x3a2208, 0x6a4210, 0x9c6a1a, 0xcc9630, 0xefc458, 0xffe9a0];
const SHIRT = [0x6a6050, 0x94886e, 0xbaae90, 0xd8ceb2, 0xf0e8d0];
const VEST = [0x1c0f0a, 0x311a10, 0x4a2918, 0x643a22, 0x80502f];
const SKIN = [0x4a2416, 0x6e3a24, 0x925236, 0xb06c48, 0xc8875e, 0xdba47a];
const HAIR = [0x0e0a0a, 0x1a1210, 0x2a1c16, 0x3e2a1e, 0x54392a];
const RED = [0x3a0a0e, 0x5e1014, 0x86181c, 0xaa2624, 0xc84034];
const BREECH = [0x17110f, 0x261c17, 0x382a21, 0x4c3a2c, 0x62503c];
const BOOT = [0x140c09, 0x24150e, 0x382114, 0x50301c, 0x6c442a, 0x8a5e3c];
const FELT = [0x0d0908, 0x18100d, 0x261a14, 0x36261c, 0x4a3628];
const STEEL = [0x2c323c, 0x4a5460, 0x6e7a88, 0x98a4b0, 0xc4ced6, 0xf0f6fa];
const WOOD = [0x1c0f08, 0x34200f, 0x523418, 0x744c24, 0x966a36];
const PLUME = [0x5a0c14, 0x8c1a1e, 0xbc322c, 0xdc5a42, 0xf08a64];

const lace = (q, more = 0) => metal(GOLD, q, more);
/** The gap down the front of his coat. */
const open = (y) => (y < 5 ? 1.7 + y * 0.06 : y < 11 ? 2 + (y - 5) * 0.2 : 3.2 - (y - 11) * 0.5);

const chest = () => carveForm({
  K, box: [-9, 9, -3, 16.8, -6, 7.2], shell: 1.3, blend: 1.8, core: COAT[1],
  shapes: [
    ...trunk('coat', 1.02, 1), neck(),
    // The tooth on a cord at his throat.
    path('tooth', [[0.1, 10.4, 4.1], [0, 9.3, 4.75]], 0.42, 0.16, { hard: true }),
    path('cord', [[-2.3, 13.2, 1.3], [-1.2, 11.4, 3.3], [0.1, 10.4, 4.15], [1.3, 11.4, 3.3], [2.3, 13.2, 1.3]], 0.2, 0.2, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    const u = abs(x);
    if (q.tag === 'tooth') return d > 0.02 ? 0 : toneAt(SHIRT, lit(q, 0.3));
    if (q.tag === 'cord') return d > 0.02 ? 0 : HAIR[2];
    const front = z > 0.4;
    // The strap of his cutlass over one shoulder, over everything else.
    const s = x * 0.72 + (y - 6.4) * 0.69 * (z > -1 ? 1 : 1);
    const gap = open(y);
    if (y < 13.4 && abs(s) < 1.02 && u < 6.4) {
      if (d > 1.12) return 0;
      if (d > 0.5) return front && hypot(x + 1.4, y - 7.85) < 1.35 && hypot(x + 1.4, y - 7.85) > 0.62 ? lace(q, 0.25) : abs(s) > 0.72 ? hide(BOOT, q, -0.12) : hide(BOOT, q, 0.12);
    }
    if (front && u < gap && y > -1) {
      // His shirt is open on his chest; over it, a buttoned waistcoat.
      const bare = (y - 9.2) * 0.62;
      if (u < bare) return d > 0 ? 0 : skinC(SKIN, q, (vnoise(x * 2.6, y * 2.6, 0, 5) > 0.62 && y < 12.4 ? -0.24 : -0.04) - (u < 0.24 && y > 9.4 ? 0.2 : 0));
      if (u < (y - 6.2) * 0.62 + 0.2) return d > 0.3 + (u - bare < 0.7 ? 0.3 : 0) ? 0 : cloth(SHIRT, q, -0.02);
      if (stud(y, x - 0.1, 1.7, 0.42) < 1) return d > 0.55 ? 0 : lace(q, 0.2);
      return d > 0.24 ? 0 : cloth(VEST, q, abs(x) < 0.2 ? -0.24 : (floor((x + 20) / 0.85) % 2 ? 0.08 : -0.02));
    }
    if (q.tag === 'skin' && d < 0.4 && y > 14) return d > 0 ? 0 : skinC(SKIN, q, -0.1);
    // The coat, its lapels turned back and edged with gold lace.
    const flap = front && y > 2.4 && u < gap + 2.1 - max(0, y - 10.5) * 0.4;
    if (d > (flap ? 1 : 0.55)) return 0;
    if (front && u < gap + 0.42) return lace(q, -0.05);
    if (flap) return u > gap + 1.72 - max(0, y - 10.5) * 0.4 ? cloth(COAT, q, -0.26) : stud(y + 0.4, u - gap - 1.05, 2.1, 0.4) < 1 ? lace(q, 0.15) : cloth(LINING, q, 0.02);
    // Seams down the back.
    const seam = !front && abs(u - 2.6 - (y - 5) * 0.12) < 0.24;
    return cloth(COAT, q, seam ? -0.24 : 0);
  },
});

/** The high collar, and the kerchief knotted inside it. Joined to his chest. */
const collar = () => carveForm({
  K, box: [-5, 5, 11.4, 17, -5, 4.6], blend: 0.4, core: COAT[1],
  shapes: [
    cut(sheet(loft('coat', 'y', [[11.6, 0, -0.5, 4.2, 3.6, 3.6], [14, 0, -0.4, 3.5, 3.1, 3.2], [16.4, 0, -0.7, 4.1, 3.4, 3.8]]), 0.42), (x, y, z) => max(z - 1.4 + (y - 14) * 0.5, y - 16.3 + abs(x) * 0.1, 11.8 - y)),
    cut(loft('red', 'y', [[12.2, 0, 0, 3.4, 3.3, 3], [13.6, 0, 0.1, 2.9, 3, 2.8], [14.8, 0, 0.1, 2.5, 2.7, 2.6]]), (x, y) => max(y - 14.6, 12.4 + abs(x) * 0.32 - y)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'red') return cloth(RED, q, sin((q.y * 2 + abs(q.x)) * 2.2) * 0.12);
    return q.y > 15.7 - abs(q.x) * 0.1 || q.z > 0.9 - (q.y - 14) * 0.5 ? lace(q) : cloth(COAT, q, q.d < -0.1 && hypot(q.x, q.z) < 3.4 ? -0.2 : 0.04);
  },
});

/** Breeches, the sash wound over them, and the belt over that with a pistol and a purse. */
const hips = () => carveForm({
  K, box: [-9, 9, -4.4, 4, -7, 8.4], shell: 0.7, blend: 1.4, core: BREECH[1],
  shapes: [
    loft('breech', 'y', [[-4, 0, 0, 5, 3, 3.4], [-2, 0, 0, 5.2, 3.4, 3.6], [0.5, 0, 0, 5.1, 3.5, 3.5], [3.6, 0, 0.1, 4.9, 3.6, 3.3]]),
    // The knot of the sash on his left hip.
    ell('sash', [-4.4, 0.6, 2.6], [1.5, 1.2, 1.2], { hard: true, rot: [0, -0.6, 0.3] }),
    slab('buckle', [0.2, 0.55, 3.9], [1.45, 1.2, 0.45], 0.3),
    // Butt up and barrel down, across his belly.
    path('wood', [[2.7, 0.4, 4.4], [4, 2.1, 4.5], [4.9, 3, 4]], 0.72, 0.78, { hard: true }),
    path('steel', [[2.9, 0.7, 4.4], [1.8, -1.4, 4.2]], 0.62, 0.55, { hard: true }),
    ell('brass', [5.15, 3.2, 3.85], [0.75, 0.75, 0.85], { hard: true }),
    path('brass', [[3.4, 1.9, 4.9], [3.3, 2.7, 5], [2.8, 2.9, 4.9]], 0.32, 0.25, { hard: true }),
    // The purse.
    ell('purse', [5, -1.9, -0.6], [1.3, 1.75, 1.5], { hard: true }), ell('purse', [5, -0.2, -0.6], [0.7, 0.5, 0.8], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'buckle') return d > 0 || (abs(x - 0.2) < 0.75 && abs(y - 0.55) < 0.5 && d > -0.5) ? (d > -0.15 ? 0 : BOOT[1]) : lace(q, 0.12);
    if (q.tag === 'wood') return d > 0 ? 0 : toneAt(WOOD, lit(q));
    if (q.tag === 'steel') return d > 0 ? 0 : metal(STEEL, q);
    if (q.tag === 'brass') return d > 0 ? 0 : lace(q);
    if (q.tag === 'purse') return d > 0 ? 0 : abs(y + 0.45) < 0.3 ? lace(q) : hide(WOOD, q);
    if (abs(y - 0.55) < 0.85 && q.tag === 'breech') return d > 0.68 ? 0 : abs(y - 0.55) > 0.6 ? hide(BOOT, q, -0.1) : hide(BOOT, q, 0.06);
    if (y > -1.7 && y < 3.4) return d > 0.42 + 0.14 * sin(y * 3.6 + around(q) * 1.4) ? 0 : cloth(RED, q, sin(y * 3.6 + around(q) * 1.4) * 0.16);
    return d > 0 ? 0 : cloth(BREECH, q);
  },
});

/** The two ends of the sash, that hang from the knot. */
const sash = () => carveForm({
  K, box: [-1.8, 2.2, -8.4, 0.8, -1, 1], blend: 0.2, core: RED[1],
  shapes: [
    slab('sash', [-0.4, -2.9, 0.1], [0.95, 3.1, 0.3], 0.25, { rot: [0, 0, 0.06] }), slab('sash', [0.8, -3.7, -0.2], [0.95, 4, 0.3], 0.25, { rot: [0, 0, -0.08] }),
  ],
  paint: (q) => (q.d > 0 || (q.y < -5.4 && floor(q.x * 2.4 + 40) % 2 && q.y < -7 + (q.x > 0.2 ? 0 : 1.6)) ? 0 : (q.x > 0.2 ? abs(q.y + 6.5) : abs(q.y + 5)) < 0.42 ? lace(q) : cloth(RED, q, sin(q.x * 4) * 0.12)),
});

/** The skirts of his coat, open before him and slit behind. */
const skirts = () => {
  const bell = loft('coat', 'y', [[-12.2, 0, -0.5, 8.4, 6.2, 6.8], [-9, 0, -0.4, 7.6, 5.6, 6], [-5, 0, -0.2, 6.6, 4.9, 5], [-1.5, 0, 0, 5.8, 4.2, 4.2], [1.8, 0, 0, 5.4, 4, 3.9]]);
  const gap = (y) => 2.7 - y * 0.2;
  const hung = worked(bell, (x, y, z) => sin(atan2(x, z) * 9) * 0.3 * clamp01(-y / 8));
  return carveForm({
    K, box: [-9.6, 9.6, -12.2, 1.8, -8.2, 7], blend: 0.3, core: COAT[2],
    shapes: [cut(sheet(hung, 0.4), (x, y, z) => max(-11.6 - y + sin(x * 1.1) * 0.12, y - 1.5, z > 0 ? gap(y) - abs(x) : -y > 5 ? 0.24 + (-y - 5) * 0.05 - abs(x) : -9))],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const u = abs(x);
      const inside = hung.d(x, y, z) < -0.12;
      if (y < -10.8 || (z > 0 && u < gap(y) + 0.75) || (z < 0 && y < -5 && u < 0.95)) return lace(q, inside ? -0.25 : 0);
      if (inside) return cloth(LINING, q, -0.12);
      // Pocket flaps with three buttons.
      const a = abs(around(q));
      if (abs(a - 1.25) < 0.42 && y < -2.6 && y > -5.1 - cos((a - 1.25) * 7.4) * 0.5) return y > -3 || y < -4.8 ? lace(q, -0.1) : stud(a * 6.4, y + 4, 1.6, 0.4) < 1 ? lace(q, 0.2) : cloth(COAT, q, 0.12);
      return cloth(COAT, q, sin(atan2(x, z) * 9) * 0.1 * clamp01(-y / 6));
    },
  });
};

const face = () => carveForm({
  K: FINE, box: [-4.6, 4.6, -1, 10, -5, 5.6], shell: 0.5, blend: 0.9, core: SKIN[1],
  shapes: [
    ...skull({ nose: 1.12, brow: 1.1 }),
    // Moustaches, waxed and drooping.
    ...[-1, 1].map((s) => path('hair', [[s * 0.25, 2.55, 3.95], [s * 1.5, 2.35, 3.5], [s * 2.5, 1.3, 2.7], [s * 3, 1.5, 2.3]], 0.62, 0.22, { hard: true })),
    ...[-1, 1].map((s) => path('hair', [[s * 0.75, 5.35, 3.45], [s * 1.6, 5.7, 3.1], [s * 2.5, 5.3, 2.4]], 0.44, 0.24, { hard: true })),
    // His hair, from under the scarf to his shoulders.
    ...[-3.1, -2.4, -1.5, -0.5, 0.5, 1.5, 2.4, 3.1].map((x, i) => path('hair', [[x, 6, -2.4 - (3.1 - abs(x)) * 0.42], [x * 1.14, 3, -2.8 - (3.1 - abs(x)) * 0.42], [x * 1.18, -0.4 + (i % 3) * 0.4, -2.6 - (3.1 - abs(x)) * 0.34]], 0.95, 0.42, { hard: true })),
    // The ring in his ear, and the patch.
    path('gold', [[3.75, 2.9, -0.3], [4.1, 2.2, -0.3], [3.75, 1.6, -0.2], [3.45, 2.2, -0.2], [3.75, 2.9, -0.3]], 0.24, 0.24, { hard: true }),
    ell('patch', [-1.5, 4.25, 2.95], [1.15, 1, 0.72], { hard: true, rot: [-0.1, -0.35, 0] }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'gold') return d > 0.02 ? 0 : lace(q, 0.2);
    if (q.tag === 'patch') return d > 0.02 ? 0 : hide(FELT, q, -0.14);
    if (q.tag === 'hair') return d > 0.02 ? 0 : toneAt(HAIR, lit(q, sin((x + y * 0.2) * 5) * 0.14));
    // The scarf round his head, under the hat; the string of the patch over his brow.
    if (y > 6.1 + (z < 0 ? 0 : 0) && q.tag === 'skin') return d > 0.42 ? 0 : cloth(RED, q, sin(y * 4.2 + x * 0.6) * 0.14);
    const string = abs(y - 4.9 - x * 0.33 - (z < 0 ? 0.3 : 0));
    if (string < 0.26 && x < 2.6 && z > -3 && q.tag !== 'ear') return d > 0.26 ? 0 : FELT[0];
    if (d > 0) return 0;
    if (z > 1.6 && x > 0) {
      const e = eyeC(x, y, { iris: 0x2c4a5c, high: 0.4 });
      if (e) return e;
    }
    // A scar from the brow to the cheek beneath the patch, stubble, wind-burnt cheeks and nose.
    if (abs(x + 2.2 + (y - 3) * 0.12) < 0.16 && y > 1.4 && y < 3.3 && z > 1) return SKIN[5];
    if (y < 2.3) return toneAt(SKIN, lit(q, -0.3 - (vnoise(x * 3, y * 3, z * 3, 9) > 0.5 ? 0.12 : 0)));
    const warm = q.tag === 'nose' || (y < 4 && y > 2.6 && abs(x) > 1);
    return warm ? toneAt([SKIN[1], SKIN[2], 0x9e4e38, 0xba6848, 0xd08a66], lit(q, 0.06, { fold: 0.3 })) : skinC(SKIN, q);
  },
});

/** His chin, with his teeth and the plaits of his beard. */
const jaw = () => carveForm({
  K: FINE, box: [-3.4, 3.4, -6.6, 1.2, -2, 4.6], blend: 0.8, core: HAIR[1],
  shapes: [
    ell('hair', [0, -1.2, 1.1], [2.65, 1.75, 2.5]),
    ell('hair', [0, -2, 2.1], [2, 1.7, 1.55]),
    ...[[-1.5, 1.6, 2.9], [0, 2.2, 4.4], [1.5, 1.6, 2.9]].map(([x, z, len]) => ({ ...path('plait', [[x, -2.2, z], [x * 1.05, -2.2 - len * 0.5, z + 0.35], [x * 0.9, -2.2 - len, z + 0.15]], 0.8, 0.34, { hard: true }), x })),
    slab('lip', [0, -0.2, 3.02], [1.05, 0.26, 0.42], 0.2),
    slab('teeth', [0, 0.24, 2.75], [1.05, 0.24, 0.34], 0.1),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'teeth') return floor(x * 2.4 + 20) % 2 ? (abs(x - 0.6) < 0.3 ? GOLD[4] : 0xd6c8a0) : 0x8c7a58;
    if (q.tag === 'lip') return SKIN[2];
    if (y > 0.05 && z < 3 && abs(x) < 2) return 0x2a0c0e;
    if (q.tag === 'plait') {
      const v = (q.y + 3.7 + q.shape.x * 0) % 1;
      if (abs(y + (q.shape.x ? 4.35 : 5.75)) < 0.34) return lace(q, 0.12);
      return toneAt(HAIR, lit(q, abs(v) < 0.3 ? -0.2 : 0.08));
    }
    return toneAt(HAIR, lit(q, sin(x * 5 + y * 1.4) * 0.14));
  },
});

/** The tricorne: a felt brim caught up on three sides, laced with gold, with a plume behind the left cock. */
const HAT = { base: 0, r0: 3.75 };
const hat = () => {
  const brim = {
    tag: 'brim', hard: true, at: 0, over: 0,
    d(x, y, z) {
      const r = hypot(x, z);
      const a = atan2(x, z);
      const c = clamp01((1 + cos(3 * a)) / 2) ** 1.6;
      const [R, H] = [HAT.r0 + 1.35 + 4 * c, 4 - 2.7 * c];
      const [ex, ey] = [R - HAT.r0, H];
      const [px, py] = [r - HAT.r0, y - HAT.base];
      // A little hollow on its way out, so that it curls.
      let t = clamp01((px * ex + py * ey) / (ex * ex + ey * ey));
      const sag = -sin(t * PI) * (0.35 + 0.75 * c);
      brim.at = t;
      brim.over = py - ey * t - sag;
      return (hypot(px - ex * t, py - ey * t - sag) - 0.4) * 0.72;
    },
  };
  return carveForm({
    K: 2.2, box: [-9.6, 9.6, -1, 9.4, -9, 10.2], blend: 0.4, core: FELT[1],
    shapes: [
      brim,
      loft('crown', 'y', [[-0.6, 0, 0, 3.9, 4, 4.1], [1.4, 0, 0, 3.8, 3.9, 4], [3.2, 0, 0, 3.3, 3.4, 3.5], [4.3, 0, 0, 2, 2.1, 2.2]]),
      // Skull and bones on the cock over his good eye.
      ell('bone', [4.35, 3.05, 2.55], [1.05, 1, 1.05], { hard: true }), slab('bone', [4.4, 1.95, 2.6], [0.6, 0.5, 0.6], 0.2, { rot: [0, 1.05, 0] }),
      ...[-1, 1].map((s) => path('bone', [[3.2, 2.5 + s * 1.05, 4.3], [5.2, 2.5 - s * 1.05, 0.9]], 0.34, 0.34, { hard: true })),
      // The plume, curling back.
      path('quill', [[-4, 1.8, 0.6], [-5.2, 5.2, -1.4], [-5.2, 7, -4.4], [-4.5, 6.4, -7.4]], 0.9, 1.5, { hard: true, flat: 0.5 }),
      ell('stud', [-4.3, 2.2, 1], [0.75, 0.75, 0.75], { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'bone') return (hypot(x - 4.35, y - 3.05, z - 2.55) < 1.3 && abs(y - 3.1) < 0.36 && abs(abs((x - 4.35) * 0.5 - (z - 2.55) * 0.87) - 0.48) < 0.26) ? 0x1c1412 : toneAt(SHIRT, lit(q, 0.2));
      if (q.tag === 'quill') {
        const t = q.shape.along(x, y, z);
        // Barbs, split here and there along the edge.
        if (sin((y - z) * 3.4) > 0.72 && d > -0.5) return 0;
        return toneAt(PLUME, clamp01(0.12 + t * 0.62 + q.nx * -0.12 + sin((y - z * 0.6) * 4) * 0.1));
      }
      if (q.tag === 'stud') return lace(q, 0.2);
      if (q.tag === 'brim') {
        brim.d(x, y, z);
        if (brim.at > 0.86) return lace(q);
        return toneAt(FELT, lit(q, (vnoise(x, y, z, 3) - 0.5) * 0.2 + 0.04));
      }
      return y < 0.9 ? cloth(RED, q, -0.1) : toneAt(FELT, lit(q, 0.02));
    },
  });
};
/** The tails of his scarf, that stream out behind him. */
const knot = () => carveForm({
  K: 2, box: [-2, 2, -6.4, 1.2, -1.6, 1], blend: 0.4, core: RED[1],
  shapes: [ell('red', [0, 0, 0], [1, 0.8, 0.8]), path('red', [[-0.3, -0.2, -0.2], [-0.8, -3, -0.5], [-0.7, -5.8, -0.3]], 0.5, 0.95, { hard: true, flat: 1 }), path('red', [[0.4, -0.2, -0.2], [0.9, -2.4, -0.2], [1, -4.4, 0]], 0.5, 0.8, { hard: true })],
  paint: (q) => (q.d > 0 || abs(q.z + 0.3) > 0.62 && q.y < -1 ? 0 : cloth(RED, q, sin(q.x * 5) * 0.14)),
});

const sleeve = (side) => () => carveForm({
  K, box: [-4, 4, -10, 3.2, -4, 4], shell: 0.6, blend: 1.4, core: COAT[1],
  shapes: upperArm('coat', side, 1.02).map((s) => rucked(s, -8, 3.4, 0.24)),
  paint(q) {
    // A strap of gold lace on the shoulder, frayed at its edge.
    const tab = q.y > 0.7 && abs(q.z) < 1.7;
    if (q.d > (tab ? 0.55 : 0.02)) return 0;
    if (tab) return abs(q.z) > 1.2 ? lace(q, -0.12) : lace(q, 0.06);
    if (abs(q.y - 0.4) < 0.24) return cloth(COAT, q, -0.26);
    return cloth(COAT, q);
  },
});
/** The forearm in its sleeve, with a great turned-back cuff and the ruffle of his shirt below it. */
const forearm = () => carveForm({
  K, box: [-4.4, 4.4, -9.2, 1.8, -4.4, 4.4], blend: 0.8, core: COAT[1],
  shapes: [
    ...foreArm('coat', 1.02).map((s) => rucked(s, 0, 3, 0.22)),
    loft('cuff', 'y', [[-6.7, 0, 0, 2.55, 2.65, 2.6], [-5, 0, 0, 2.85, 2.95, 2.9], [-3, 0, 0, 3.05, 3.15, 3.1]], { hard: true }),
    worked(loft('lace', 'y', [[-8.5, 0, 0, 2.3, 2.4, 2.3], [-7.2, 0, 0, 1.75, 1.8, 1.8], [-6.2, 0, 0, 1.6, 1.7, 1.7]], { hard: true }), (x, y, z) => sin(atan2(x, z) * 8) * 0.24 * clamp01((-6.8 - y) / 1.4)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'lace') return q.y < -8.1 && hypot(q.x, q.z) < 1.6 ? SHIRT[0] : cloth(SHIRT, q, sin(around(q) * 8) * 0.12 + 0.05);
    if (q.tag === 'cuff') {
      if (q.y > -3.7 || q.y < -6.2) return q.y > -3.3 && hypot(q.x, q.z) < 2.5 ? COAT[0] : lace(q);
      return stud(q.y + 0.1, max(0, 9 - 9) + min(abs(around(q) - 1.2), abs(around(q) + 1.2)) * 3, 1.25, 0.42) < 1 ? lace(q, 0.25) : cloth(LINING, q, 0.04);
    }
    return cloth(COAT, q);
  },
});
const skinned = (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? skinC(SKIN, q, 0.02) : skinC(SKIN, q, -0.06));
const handR = () => carveForm({ K: FINE, box: [-2.2, 2.2, -2.4, 2.6, -2.2, 2.4], blend: 0.5, core: SKIN[1], shapes: fist(1, 1.12), paint: skinned });
const handL = () => carveForm({ K: FINE, box: [-2.4, 2.4, -4.6, 2, -2.2, 2.8], blend: 0.5, core: SKIN[1], shapes: palm(-1, 1.1), paint: (q) => (q.tag === 'finger' && q.d <= 0 && abs(q.y + 2.5) < 0.24 && q.z > 0.4 && q.z < 1.6 ? GOLD[4] : skinned(q)) });

const leg = (side) => () => carveForm({
  K, box: [-4, 4, -13, 3, -4, 4], blend: 1.2, core: BREECH[1],
  shapes: thigh('breech', side, 1.02).map((s) => rucked(s, -10, 3.4, 0.24)),
  paint: (q) => (q.d > 0 ? 0 : cloth(BREECH, q, (floor((around(q) * 2.6 + 40) / 0.9) % 2 ? 0.1 : -0.06))),
});
/** Sea boots, turned down below the knee. */
const calf = () => carveForm({
  K, box: [-4.2, 4.2, -11.2, 2.2, -4.4, 4.2], shell: 0.3, blend: 0.8, core: BOOT[1],
  shapes: [
    ...shin('boot', 1.12).map((s) => rucked(s, -9.4, 2.4, 0.22, 0.2)),
    loft('top', 'y', [[-5.1, 0, 0, 2.9, 2.9, 3.1], [-3, 0, 0, 2.75, 2.8, 2.9], [-1.2, 0, 0, 2.6, 2.7, 2.6]], { hard: true }),
  ],
  paint(q) {
    if (q.tag === 'top') return q.d > 0 || q.y < -4.6 + sin(around(q) * 5) * 0.2 ? (q.d > 0 ? 0 : BOOT[0]) : hide(BOOT, q, 0.2);
    if (q.y > -1 && q.d <= 0) return cloth(BREECH, q, -0.04);
    // The strap across his instep, with its buckle.
    if (abs(q.y + 8.6 + q.z * 0.3) < 0.55) return q.d > 0.3 ? 0 : q.z > 0 && abs(abs(q.x) - 0.1) < 0.7 ? lace(q, 0.1) : hide(BOOT, q, -0.18);
    return q.d > 0 ? 0 : hide(BOOT, q, 0.02);
  },
});
const foot = (side) => () => carveForm({
  K, box: [-3.2, 3.2, -3, 2.4, -3.2, 5.6], blend: 0.8, core: BOOT[1], shapes: boot(side, { toe: 4.5, wide: 1.04 }),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? BOOT[0] : hide(BOOT, q, q.z > 3 ? 0.14 : 0.04)),
});

/** The cutlass, its grip at the origin and its blade up along y, edge to the front (+z). */
const cutlass = () => {
  const L = 21;
  /** The middle of the blade sweeps back toward its point, and it broadens before it gets there. */
  const mid = (y) => -((y / L) ** 2) * 2.2 + 0.1;
  const wide = (y) => (y < L * 0.72 ? 1.05 + 0.5 * (y / L) : max(0, 1.41 * (1 - ((y - L * 0.72) / (L * 0.28)) ** 1.8)));
  const blade = { tag: 'steel', hard: true, d(x, y, z) {
    const w = wide(y);
    const u = (z - mid(y)) / max(0.05, w);
    // A back, a flat with a groove in it, and an edge.
    const thick = u < -0.4 ? 0.42 : u < 0.45 ? 0.36 : 0.36 * (1 - (u - 0.45) / 0.55) + 0.04;
    return max(abs(x) - thick, (abs(z - mid(y)) - w) * 0.9, 1.6 - y, y - L);
  } };
  return carveForm({
    K: FINE, box: [-2.7, 2.7, -4.2, 21.4, -5, 4.4], blend: 0.3, core: STEEL[1],
    shapes: [
      blade,
      path('grip', [[0, -2.2, 0], [0, 1.4, 0]], 0.62, 0.66, { hard: true }),
      // The shell over his knuckles, down to the pommel.
      cut(sheet(ell('brass', [0, -0.2, 0.3], [2.3, 2.6, 2.9]), 0.26), (x, y, z) => max(0.2 - z + abs(y) * 0.0, 0)),
      slab('brass', [0, 1.75, 0.1], [1.5, 0.34, 2.1], 0.25), ell('brass', [0, 1.75, -2.3], [0.5, 0.5, 0.6], { hard: true }),
      ell('brass', [0, -2.9, 0], [0.95, 0.8, 0.95], { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'brass') return lace(q, abs(q.z - 1.6) < 0.2 ? -0.1 : 0.02);
      if (q.tag === 'grip') return hide(BOOT, q, floor(y * 1.8 + 20) % 2 ? 0.1 : -0.16);
      const u = (z - mid(y)) / max(0.05, wide(y));
      // Notches in the edge, and a groove.
      if (u > 0.78 && [6.1, 9.8, 14.3].some((n) => abs(y - n) < 0.34)) return 0;
      if (u > 0.5) return toneAt(STEEL, 0.86 + (vnoise(y, 0, 0, 2) - 0.5) * 0.2);
      if (abs(u + 0.18) < 0.2 && y > 2.4 && y < L * 0.7) return toneAt(STEEL, 0.16);
      return toneAt(STEEL, clamp01(0.52 + (x > 0 ? 0.08 : -0.06) - (u < -0.7 ? 0.2 : 0) + (vnoise(y * 0.7, z, x, 4) - 0.5) * 0.36));
    },
  });
};

/** Where the pieces that are the pirate's own hang. */
export const PIRATE = { jaw: [0, 2.05, 0.1], hat: [0, 6.7, -0.3], knot: [1.4, 5.8, -4.2], sash: [-4.6, 0.2, 3.5] };

let form = null;
export function pirateForm() {
  return (form ||= joinForms([], MAN_U, [
    ['chest', chest], ['chest', collar], ['hips', hips], ['sash', sash], ['skirts', skirts], ['head', face], ['jaw', jaw], ['hat', hat], ['knot', knot],
    ['armR', sleeve(1)], ['armL', sleeve(-1)], ['foreR', forearm], ['foreL', forearm], ['handR', handR], ['handL', handL],
    ['thighR', leg(1)], ['thighL', leg(-1)], ['shinR', calf], ['shinL', calf], ['footR', foot(1)], ['footL', foot(-1)], ['cutlass', cutlass],
  ]));
}
