import { carveEven, carveForm, clamp01, ell, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, cut, eyeC, fist, hide, lit, MAN_U, metal, neck, palm, sheet, skinC, skull, stud, trunk } from './manForm.js';
import { seaGear } from './seaGear.js';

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
const { lace, sash, skirts, tricorne, knot, sleeve, forearm, leg, calf, foot, cutlass } = seaGear({ COAT, LINING, GOLD, SHIRT, RED, BREECH, BOOT, FELT, STEEL, PLUME });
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

const skinned = (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? skinC(SKIN, q, 0.02) : skinC(SKIN, q, -0.06));
const handR = () => carveForm({ K: FINE, box: [-2.2, 2.2, -2.4, 2.6, -2.2, 2.4], blend: 0.5, core: SKIN[1], shapes: fist(1, 1.12), paint: skinned });
const handL = () => carveForm({ K: FINE, box: [-2.4, 2.4, -4.6, 2, -2.2, 2.8], blend: 0.5, core: SKIN[1], shapes: palm(-1, 1.1), paint: (q) => (q.tag === 'finger' && q.d <= 0 && abs(q.y + 2.5) < 0.24 && q.z > 0.4 && q.z < 1.6 ? GOLD[4] : skinned(q)) });

/** Where the pieces that are the pirate's own hang. */
export const PIRATE = { jaw: [0, 2.05, 0.1], hat: [0, 6.7, -0.3], knot: [1.4, 5.8, -4.2], sash: [-4.6, 0.2, 3.5] };

let form = null;
export function pirateForm() {
  return (form ||= joinForms([], MAN_U, [
    ['chest', chest], ['chest', collar], ['hips', hips], ['sash', sash], ['skirts', skirts], ['head', face], ['jaw', jaw], ['hat', tricorne()], ['knot', knot],
    ['armR', sleeve(1)], ['armL', sleeve(-1)], ['foreR', forearm], ['foreL', forearm], ['handR', handR], ['handL', handL],
    ['thighR', leg(1)], ['thighL', leg(-1)], ['shinR', calf], ['shinL', calf], ['footR', foot(1)], ['footL', foot(-1)], ['cutlass', cutlass()],
  ]));
}
