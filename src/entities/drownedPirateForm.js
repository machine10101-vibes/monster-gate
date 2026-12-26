import { GLOW } from './piratePaint.js';
import { boneC, boneFist, boneFoot, hollow, jawBone, pelvis, ribs, shaft, skullBone, SOCKET, spine, teethC, twinned } from './boneForm.js';
import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, boot, cloth, cut, hide, lit, MAN_U, metal, sheet, trunk, upperArm, worked } from './manForm.js';
import { crust, crustC as shellC, holes, strand, weedC as kelpC } from './seaGrowth.js';

/**
 * The Drowned Deckhand, carved over his bones (src/entities/boneForm.js): a common hand of the Sovereign Tide in what the
 * water has left of a striped jersey, a knitted cap and a pair of wide slops. Kelp hangs from him for hair and beard, coral
 * has grown on one shoulder and barnacles on the other, a torn net has caught about his hips, and the light of deep water is
 * in his eyes and in the lantern at his belt. He carries the ship's kedge: the small anchor, with the end of its chain.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
const K = 1.85;
const FINE = 2.4;

const GREEN = [0x07140f, 0x0e241c, 0x17382c, 0x234f3e, 0x346b54, 0x4e8a6e];
const PALE = [0x2e382e, 0x4c5a49, 0x707f69, 0x95a389, 0xbac4a8];
const SLOPS = [0x080b0c, 0x101618, 0x1a2326, 0x263236, 0x36464a, 0x4a5c5f];
const CAP = [0x150808, 0x261010, 0x3b1a18, 0x542a25, 0x6e4038];
const VERD = [0x0c2e2a, 0x184e44, 0x2c7664, 0x4e9f86, 0x82c8aa, 0xbcecd2];
const RUST = [0x100a08, 0x20120c, 0x341d13, 0x4c2c1c, 0x684028, 0x865c3e];
const IRON = [0x0e1214, 0x1c2224, 0x2e3638, 0x475254, 0x6b7876, 0x96a29c];
const ROPE = [0x1c1a12, 0x343022, 0x514a34, 0x726a4c, 0x969070];
const LEATHER = [0x0c0b09, 0x191611, 0x29231b, 0x3c3428, 0x544a3a];
const BONE = [0x2a3026, 0x545e4a, 0x889278, 0xb6c0a2, 0xdae2c6, 0xf4f8e6];
const KELP = [0x0b0f07, 0x161c0b, 0x252c10, 0x383f17, 0x525722, 0x767638];
const SHELL = [0x3c4844, 0x687670, 0x98a69c, 0xc6d0c4, 0xeaf0e4];
const CORAL = [0x4e1618, 0x7e2624, 0xb04236, 0xd66c54, 0xf0a288];
const DEEP = [0x0460a4, 0x0ca0d8, 0x40d4f8, 0xc4f6ff].map((c) => c | GLOW);

const bone = (q, more) => boneC(BONE, q, more);
const bony = (q) => (q.d > 0 ? 0 : bone(q, 0.04));
const crustC = (q, out) => shellC(SHELL, q, out);
const verd = (q, more = 0) => metal(VERD, q, more + (vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 17) > 0.62 ? -0.2 : 0.04));
/** A blade of kelp along `pts`: broad across x (`flat` over 1) or across z (under 1). */
const blade = (pts, r, flat) => path('kelp', pts, r, r * 0.5, { hard: true, flat });
/** The rib down the middle of it is pale, and its edges are dark. */
const kelp = (q, more = 0) => kelpC(KELP, q, more);
/** Laid rope: `u` round it and `v` along it. */
const laid = (q, u, v) => toneAt(ROPE, lit(q, floor((u * 1.2 + v) * 1.1 + 60) % 2 ? 0.08 : -0.24));
/** His jersey: broad stripes that ran together long ago. */
const jersey = (q, more = 0) => cloth(floor((q.y + sin(around(q) * 2) * 0.25) / 1.5 + 40) % 2 ? GREEN : PALE, q, more - (vnoise(q.x * 0.35, q.y * 0.35, q.z * 0.35, 92) > 0.62 ? 0.16 : 0));

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const cage = () => carveForm({
  K, box: [-8, 8, -3, 17.4, -6, 5], blend: 0.7, core: BONE[1],
  shapes: [...ribs(0.93, 0.92), ...spine(-2, 16.4, -1.9)],
  paint: (q) => (q.d > 0 ? 0 : bone(q, q.tag === 'spine' ? -0.2 : q.z < -1 ? -0.14 : 0)),
});
/** Where his jersey is torn away: from the neck down over the ribs on his left. */
const torn = (x, y, z) => (z > -1.4 - x * 0.1 ? 0.4 + sin(y * 1.7) * 0.7 - (y - 7) * 0.12 - x : -9);
const chest = () => {
  const [body] = trunk('cloth', 1.02, 1.06);
  const hung = worked(body, (x, y, z) => sin(atan2(x, z) * 7 + y * 0.5) * 0.14);
  /** How far off the middle of the rope that is wound on him from his left shoulder. */
  const wound = (x, y) => x * -0.66 + (y - 6) * 0.75;
  const rope = worked(body, () => 0.75);
  return carveForm({
    K, box: [-10.4, 9.4, -3.4, 20, -7.4, 7], blend: 0.4, core: GREEN[1],
    shapes: [
      cut(sheet(hung, 0.42), (x, y, z) => max(torn(x, y, z), y - 13.2 + max(0, 3.4 - abs(x)) * 0.35, -1.4 - y - sin(atan2(x, z) * 6) * 1.1)),
      { ...cut(sheet(rope, 0.62), (x, y) => max(abs(wound(x, y)) - 0.72, y - 13.6)), tag: 'rope' },
      // Coral has hold of his left shoulder, and goes up past his ear.
      ...[
        [[[-4.6, 11.4, -0.8], [-6.2, 14, -1.2], [-8.2, 16.2, -1.4]], 0.95, 0.55], [[[-6.2, 14, -1.2], [-5.9, 16.4, -2.4], [-6.6, 18.8, -2.8]], 0.72, 0.42], [[[-7.2, 15.1, -1.3], [-9.2, 15.4, -0.2], [-9.8, 16.9, 0.4]], 0.6, 0.4],
        [[[-5.2, 12.2, -1.4], [-6.4, 13.6, -3.6], [-7.6, 16, -4.2]], 0.72, 0.42], [[[-5.8, 13.2, -0.8], [-6.6, 14, 1.2], [-7.4, 15.8, 1.6]], 0.62, 0.4],
      ].map(([p, a, b]) => path('coral', p, a, b, { hard: true })),
      ...crust([4.2, 4.6, 3.9], 0.72), ...crust([2.4, 9, -4.4], 0.85),
      strand([[5.6, 12.8, -1.4], [6, 9.6, -4.2], [5.2, 5.8, -4.6], [5.6, 2.6, -4]], 0.48), strand([[1.6, 13.4, 1.8], [2.6, 10.6, 4.6], [2, 7.4, 4.9]], 0.42),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'shell') return crustC(q, z > 0 ? [0.4, 0.2, 0.9] : [-0.3, 0.2, -0.9]);
      if (q.tag === 'weed') return kelp(q);
      if (q.tag === 'coral') return toneAt(CORAL, lit(q, (y - 15) * 0.05 + (vnoise(x * 2.2, y * 2.2, z * 2.2, 61) > 0.62 ? 0.18 : -0.04)));
      if (q.tag === 'rope') return laid(q, atan2(x, z) * 5, wound(x, y) * 1.4);
      if (torn(x, y, z) < -1 && holes(q, 0.7)) return 0;
      return body.d(x, y, z) < -0.1 ? cloth(GREEN, q, -0.24) : jersey(q);
    },
  });
};

const hips = () => carveForm({
  K, box: [-9.4, 8, -5, 4.4, -6, 7], shell: 0.2, blend: 0.9, core: BONE[1],
  shapes: [
    ...pelvis(), ...spine(1, 4, -2.1),
    cut(sheet(loft('belt', 'y', [[-1.4, 0, 0, 5.7, 3.9, 3.9], [2.2, 0, 0, 5.4, 3.9, 3.8]]), 0.45), (x, y) => abs(y - 0.5 + x * 0.06) - 1.05), slab('buckle', [0.3, 0.5, 4.2], [1.6, 1.45, 0.5], 0.3),
    cut(sheet(loft('slops', 'y', [[-5, 0, 0, 6, 3.7, 3.9], [-2, 0, 0, 5.7, 3.7, 3.8], [0.4, 0, 0, 5.3, 3.6, 3.6]]), 0.4), (x, y) => max(y - 0.6, -4 - y - sin(x * 2.6) * 0.4)),
    // The ring his lantern hangs from.
    path('buckle', [[-4.6, 0.6, 2.6], [-7, 1.2, 3], [-8.3, 0.4, 3.1], [-8.2, -0.7, 3.1]], 0.42, 0.38, { hard: true }),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'buckle') return x > -4 && abs(x - 0.3) < 0.85 && abs(y - 0.5) < 0.7 ? LEATHER[0] : verd(q, 0.1);
    if (q.tag === 'belt') return hide(LEATHER, q, abs(y - 0.5 + x * 0.06) > 0.75 ? -0.16 : 0.08);
    if (q.tag === 'slops') return holes(q, 0.74, 0.8) ? 0 : cloth(SLOPS, q);
    return bone(q, -0.05);
  },
});
/** A torn net that has caught on his belt and hangs behind him, its corks still on it. */
const net = () => {
  const hung = loft('net', 'y', [[-19, 0, -0.7, 7.9, 5.7, 6.8], [-8, 0, -0.3, 6.9, 4.8, 5.4], [-1, 0, 0, 6.2, 4.3, 4.3], [0.8, 0, 0, 5.9, 4.2, 4.1]]);
  const hem = (a) => -13 + 2.4 * sin(a * 2.3 + 0.6) + sin(a * 7) * 0.8;
  const off = (y) => { const k = clamp01(-y / 15); return [6.2 + 1.4 * k, 4.6 + 2 * k]; };
  const cork = (a) => { const y = hem(a) + 0.4; const [rx, rz] = off(y); return { ...ell('cork', [sin(a) * rx, y, cos(a) * rz - 0.4], [0.95, 1.15, 0.95], { hard: true }) }; };
  return carveForm({
    K, box: [-9.6, 9.6, -17, 1.6, -8.6, 6.6], blend: 0.3, core: ROPE[0],
    shapes: [
      cut(sheet(hung, 0.36), (x, y, z) => { const a = atan2(x, z); return max(hem(a) - y, abs(a) < 1.02 - y * 0.02 ? 1 : -9, a < -0.6 && a > -1.5 ? 1 : -9); }),
      ...[1.15, 1.9, 2.7, -2.75, -2].map(cork), strand([[4.6, -0.4, -3.6], [5.4, -5, -4.8], [5, -9.4, -5.4], [5.8, -13, -5.2]], 0.5), strand([[-2.6, -0.6, -4.6], [-2.2, -6, -5.8], [-3, -11.4, -6.4]], 0.5),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'cork') return toneAt([0x2a1610, 0x48261a, 0x6c3a28, 0x8e5440, 0xac7460], lit(q, 0.05 + (abs(sin(q.y * 2.4)) > 0.9 ? -0.2 : 0)));
      if (q.tag === 'weed') return kelp(q);
      // Two ways of cord, and a knot where they cross; whole meshes have gone.
      const a = around(q) * 6.4;
      const cord = (u) => abs(u / 3.7 - Math.round(u / 3.7)) * 3.7;
      const [u, v] = [cord(a + q.y * 0.92), cord(a - q.y * 0.92)];
      if (q.y > -0.9) return laid(q, q.y, a);
      if (min(u, v) > 0.4 || vnoise(a * 0.22, q.y * 0.22, 0, 45) > 0.72) return 0;
      return toneAt(ROPE, lit(q, max(u, v) < 0.7 ? 0.2 : -0.1));
    },
  });
};
/** What light there is where he went down, in a ship's lantern gone green. */
const lantern = () => carveForm({
  K: FINE, box: [-2.8, 2.8, -7, 0.9, -2.8, 2.8], blend: 0.2, core: VERD[0],
  shapes: [
    hoop('brass', [0, -0.1, 0], 0.8, 0.26, 'x', { hard: true }), lathe('brass', [0, 0, 0], [[-0.9, 0.5], [-1.3, 1.2], [-1.9, 2.1], [-2.3, 2.1]]), lathe('brass', [0, 0, 0], [[-5.6, 2.1], [-6.1, 2.1], [-6.6, 1.3]]),
    ...[0, 1, 2, 3].map((i) => { const a = PI / 4 + (i * PI) / 2; return path('brass', [[sin(a) * 1.75, -2.2, cos(a) * 1.75], [sin(a) * 1.75, -5.7, cos(a) * 1.75]], 0.32, 0.32, { hard: true }); }),
    { ...cut(sheet(ell('brass', [0, -4, 0], [2.15, 2.4, 2.15]), 0.26), (x, y) => abs(y + 4) - 0.28), tag: 'brass' },
    ...crust([1.3, -5.9, 1.2], 0.5),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'shell' ? crustC(q, [0.6, 0.2, 0.7]) : verd(q)),
});
const lamp = () => carveForm({
  K: FINE, box: [-1.7, 1.7, -1.8, 1.8, -1.7, 1.7], blend: 0.3, core: DEEP[3], shapes: [ell('light', [0, 0, 0], [1.3, 1.55, 1.3])],
  paint: (q) => (q.d > 0 ? 0 : DEEP[hypot(q.x, q.z) < 0.62 ? 3 : abs(q.y) < 0.9 ? 2 : 1]),
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const head = () => carveForm({
  K: FINE, box: [-5.4, 5.4, -1, 11.2, -6, 5], shell: 0.5, blend: 0.8, core: 0x0a100c,
  shapes: [
    ...skullBone(), ell('spine', [0, -0.2, -0.6], [1.2, 0.9, 1.1], { hard: true }),
    // A knitted cap, down to his brows, and the roll round the edge of it.
    cut(ell('cap', [0.1, 6.2, -0.6], [4.05, 4.3, 4.5], { hard: true }), (x, y, z) => 6.5 - x * 0.1 - y + z * 0.06),
    ...[0, 1].map((n) => ({ ...cut(sheet(ell('roll', [0.1, 6.2, -0.6], [4.35, 4.6, 4.8], { hard: true }), 0.55), (x, y, z) => abs(y - 6.6 + x * 0.1 - z * 0.06 - n * 0.01) - 0.95), tag: 'roll' })).slice(0, 1),
    // A starfish has settled on it.
    ...[0, 1, 2, 3, 4].map((i) => { const a = (i * PI * 2) / 5 + 0.3; return path('star', [[-2.7, 8.4, 2.2], [-2.7 + sin(a) * 1.5, 8.4 + cos(a) * 1.6, 2.2 + sin(a) * 1.25 - cos(a) * 0.9]], 0.62, 0.3, { hard: true }); }),
    ...crust([2.9, 3.1, 1.7], 0.5),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'star') return toneAt([0x7a3c12, 0xb0641e, 0xdc9232, 0xf6c060], lit(q, vnoise(x * 3, y * 3, z * 3, 5) > 0.6 ? 0.2 : 0));
    if (q.tag === 'shell') return crustC(q, [0.7, 0.1, 0.7]);
    // Ribs run up the cap; the roll is worked the other way.
    if (q.tag === 'roll') return cloth(CAP, q, (floor(atan2(x, z + 0.6) * 8 + 60) % 2 ? 0.1 : -0.16));
    if (q.tag === 'cap') return holes(q, 0.8, 0.8) ? CAP[0] : cloth(CAP, q, (floor(atan2(x, z + 0.6) * 6 + 60) % 2 ? 0.04 : -0.18) - 0.04);
    if (hollow(q) && (q.nz < 0.55 || z < 2.4)) return z < 1.9 ? 0x04121a : 0x101c20;
    if (y < 1.7 && z > 0.6 && abs(x) < 2.3) return y < 0.72 ? 0 : teethC(BONE, x, [-1, 2]);
    return boneC(BONE, q, 0.06 - (y < 2.6 && z > 0.8 ? 0.1 : 0) - (abs(x) > 2.1 && y < 2.8 ? 0.26 : 0) - (hollow({ x: x * 0.9, y: 4.35 + (y - 4.35) * 0.88, z }) ? 0.2 : 0), 0.14);
  },
});
/** Two cold lamps at the bottom of his sockets. */
const eyes = () => carveForm({
  K: 2.8, box: [-3.2, 3.2, -1.4, 1.4, -1.4, 1.6], blend: 0.2, core: DEEP[3], shapes: both((s) => [ell('eye', [s * SOCKET[0], 0, 0], [0.6, 0.52, 0.6], { rot: [0, 0, s * 0.3] })]),
  paint: (q) => (q.d > 0 ? 0 : DEEP[hypot(abs(q.x) - SOCKET[0], q.y) < 0.3 ? 3 : 2]),
});
const jaw = () => carveForm({
  K: FINE, box: [-3.8, 3.8, -2.8, 2.8, -2.8, 4.2], blend: 0.6, core: BONE[1], shapes: jawBone(),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'teeth' ? teethC(BONE, q.z > 1.9 ? q.x : q.z * 1.2, [1]) : boneC(BONE, q, 0.02, 0.14)),
});
/** Kelp for a beard, in long blades. */
const beard = () => carveForm({
  K: FINE, box: [-3.6, 3.6, -9.4, 1.4, -2.4, 2], blend: 0.2, core: KELP[1],
  shapes: [[-2.5, -5.2, -1.5, 0.5], [-1.5, -7.4, -0.4, 0.62], [-0.5, -8.8, 0.2, 0.62], [0.6, -7.6, 0.25, 0.66], [1.6, -6.4, -0.4, 0.6], [2.5, -4.6, -1.5, 0.48]].map(([x, y, z, r], i) => blade([[x, 0.4, z], [x * 1.1 + (i % 2 ? 0.3 : -0.2), y * 0.5, z + 0.7], [x * 0.9 + (i % 2 ? -0.4 : 0.3), y, z + 0.1 + (i % 3) * 0.2]], r, 1.35)),
  paint: (q) => (q.d > 0 ? 0 : kelp(q, q.y > -0.6 ? -0.1 : 0)),
});
/** And for hair: down his back, and one hank over each ear. */
const mane = () => carveForm({
  K, box: [-5.4, 5.4, -13.4, 1.6, -3.4, 2], blend: 0.2, core: KELP[1],
  shapes: [[-3.6, -9.6, 0.5], [-2.2, -11.8, -0.3], [-0.8, -10.4, -0.8], [0.7, -12.6, -0.8], [2.2, -9.4, -0.3], [3.6, -11.4, 0.5]].map(([x, y, z], i) => blade([[x * 0.8, 0.8, z + 0.5], [x + (i % 2 ? 0.5 : -0.4), y * 0.45, z - 0.7], [x * 1.1 + (i % 2 ? -0.5 : 0.5), y, z - 0.2 - (i % 3) * 0.3]], 0.56, 1.9)),
  paint: (q) => (q.d > 0 ? 0 : kelp(q, q.y > -1 ? -0.14 : 0)),
});
const hank = (s) => () => carveForm({
  K, box: [-2.4, 2.4, -10.4, 1.4, -2.8, 3], blend: 0.2, core: KELP[1],
  shapes: [[-1.1, -7 - s, 0.5], [0.3, -9, 0.6], [1.5, -5.8 + s, 0.45]].map(([z, y, r], i) => blade([[0, 0.7, z * 0.8], [s * 0.5, y * 0.5, z + (i % 2 ? 0.4 : -0.3)], [s * 0.1, y, z * 1.1 + (i % 2 ? -0.3 : 0.4)]], r * 1.7, 0.42)),
  paint: (q) => (q.d > 0 ? 0 : kelp(q, q.y > -1 ? -0.14 : 0)),
});
/** The long end of his cap, that hangs over one side and has begun to come undone. */
const tassel = () => carveForm({
  K: FINE, box: [-3.4, 6.6, -7.8, 3, -2.8, 2.6], blend: 0.8, core: CAP[1],
  shapes: [path('cap', [[-1.4, -0.9, 0.4], [1, 0.8, 0], [3.4, 0, -0.3], [4.8, -2.6, -0.5], [4.9, -5, -0.4]], 1.8, 0.62), ...[[-0.5, 0.3, 1.6], [0.1, -0.3, 2.6], [0.6, 0.2, 1.9]].map(([x, z, l]) => path('fray', [[4.9 + x * 0.4, -4.9, -0.4 + z * 0.5], [4.9 + x, -5.4 - l, -0.4 + z]], 0.34, 0.24, { hard: true }))],
  paint: (q) => (q.d > 0 ? 0 : cloth(CAP, q, sin(q.y * 3.4 + q.x * 2.6) * 0.16 - 0.04)),
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const sleeve = (side, end) => () => {
  const outer = upperArm('cloth', side, 1.08)[1];
  const cap = ell('cloth', [side * 0.35, -0.7, 0], [2.9, 3.1, 2.9]);
  const cover = { ...cap, d: (x, y, z) => min(cap.d(x, y, z), outer.d(x, y, z)) };
  return carveForm({
    K, box: [-4.6, 4.6, -9.8, 3.4, -4.4, 4.4], blend: 0.5, core: BONE[1],
    shapes: [
      ...shaft(8, 0.88), { ...cut(sheet(cover, 0.42), (x, y, z) => end + sin(atan2(x, z) * 5) * 1.2 - y), tag: 'cloth' },
      ...(side > 0 ? [...crust([1.9, 1.5, 0.9], 1.05), ...crust([2.6, -1.6, -1.2], 0.8), strand([[0.6, 2, -1.6], [1.6, -1, -2.7], [1.2, -5, -2.4], [1.7, -8.6, -2.6]], 0.46)] : [strand([[-1.4, 1.6, 1.4], [-2.2, -2, 1.9], [-1.6, -5.6, 1.6]], 0.42)]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'weed') return kelp(q);
      if (q.tag === 'shell') return crustC(q, [0.8, 0.4, 0.3]);
      if (q.tag === 'bone') return bone(q);
      if (holes(q, 0.72, 0.7) && q.y < 0.4) return 0;
      return cover.d(q.x, q.y, q.z) < -0.12 ? cloth(GREEN, q, -0.24) : jersey(q);
    },
  });
};
/** His right forearm has a green bracelet on it, and rope is wound on the left one to spare the bone. */
const forearm = (side) => () => {
  const wound = loft('rope', 'y', [[-6.6, 0, 0, 1.6, 1.75, 1.6], [-2, 0, 0, 1.8, 1.95, 1.8]]);
  return carveForm({
    K, box: [-3.6, 3.6, -9, 1.8, -3.6, 3.6], blend: 0.6, core: BONE[1],
    shapes: [...twinned(7.8, 0.66), ...(side > 0 ? [{ ...cut(sheet(wound, 0.5), (x, y) => abs(y + 5.6 - x * 0.14) - 0.8), tag: 'brass' }, ...crust([1, -2, 1.2], 0.6)] : [{ ...cut(sheet(wound, 0.5), (x, y) => max(-6.7 - y, y + 2.4)), tag: 'rope' }, strand([[-1.6, -5.6, 1.6], [-2.4, -7.4, 1.8], [-2, -8.7, 1.7]], 0.4)])],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'shell') return crustC(q, [0.6, 0.2, 0.8]);
      if (q.tag === 'weed') return kelp(q);
      if (q.tag === 'brass') return verd(q, 0.04);
      if (q.tag !== 'rope') return bone(q);
      const turn = q.y / 0.95 + around(q) / (PI * 2);
      return abs(turn - Math.round(turn)) > 0.4 ? ROPE[0] : laid(q, around(q) * 3, 0);
    },
  });
};
const hand = (side) => () => carveForm({ K: FINE, box: [-2.6, 2.6, -2.8, 2.8, -2.4, 2.6], blend: 0.4, core: BONE[2], shapes: boneFist(side, 1.16), paint: bony });

/** Slops, cut wide, that end in rags at the knee. */
const thigh = (side, end) => () => {
  const leg = loft('slops', 'y', [[-12, side * 0.45, 0, 2.9, 3.4, 3.2], [-6, side * 0.4, 0, 2.75, 3.1, 3], [-1, side * 0.15, 0, 2.8, 3, 3], [1.6, 0, 0, 2.5, 2.8, 2.9]]);
  return carveForm({
    K, box: [-4.6, 4.6, -13.4, 2.2, -4.6, 4.6], blend: 0.5, core: BONE[1],
    shapes: [...shaft(11, 1), { ...cut(sheet(worked(leg, (x, y, z) => sin(atan2(x, z) * 5) * 0.24 * clamp01(-y / 6)), 0.42), (x, y, z) => end + sin(atan2(x, z) * 4 + side) * 1.2 + sin(atan2(x, z) * 9) * 0.5 - y), tag: 'slops' }, ...(side < 0 ? crust([-2.5, -6.8, 2], 0.72) : [])],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'shell') return crustC(q, [-0.6, 0.2, 0.8]);
      if (q.tag === 'bone') return bone(q);
      if (holes(q, 0.73, 0.8)) return 0;
      return leg.d(q.x, q.y, q.z) < -0.1 ? cloth(SLOPS, q, -0.3) : cloth(SLOPS, q, vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 96) > 0.66 ? 0.18 : 0);
    },
  });
};
const shin = (side) => () => carveForm({
  K, box: [-2.8, 2.8, -11, 1.8, -2.8, 2.8], blend: 0.5, core: BONE[1],
  shapes: [...twinned(10, 0.7), ell('bone', [0, 0.2, 1.1], [0.98, 1.08, 0.62]), ...(side > 0 ? crust([0.7, -4.6, 1.3], 0.62) : [strand([[-1, -2.6, 1.4], [-1.6, -5.6, 1.6], [-1.2, -8.2, 1.9]], 0.4)])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'shell' ? crustC(q, [0.4, 0.2, 0.9]) : q.tag === 'weed' ? kelp(q) : bone(q, 0.04)),
});
/** One of his shoes is still on him, its buckle gone green; the other foot is bare. */
const shoe = () => carveForm({
  K, box: [-3.2, 3.2, -3, 1.8, -3.2, 5.6], blend: 0.8, core: LEATHER[1],
  shapes: [...boot(1, { toe: 4.5, wide: 1.06 }).map((s) => (s.tag === 'boot' ? cut(s, (x, y, z) => y - 0.2 + z * 0.18) : s)), path('bone', [[0, 1.4, 0], [0, -0.8, 0]], 1, 1, { hard: true }), slab('brass', [0.2, -0.5, 2.3], [1.35, 0.5, 0.95], 0.3, { rot: [0.35, 0, 0], hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bone' ? bone(q) : q.tag === 'brass' ? (abs(q.x - 0.2) < 0.6 && abs(q.z - 2.3) < 0.4 ? LEATHER[0] : verd(q, 0.1)) : q.tag === 'sole' ? LEATHER[0] : hide(LEATHER, q, q.z > 3 ? 0.12 : 0)),
});
const bare = () => carveForm({ K, box: [-3, 3, -3, 1.6, -3.4, 5.4], blend: 0.4, core: BONE[1], shapes: boneFoot(-1), paint: (q) => (q.d > 0 ? 0 : bone(q, 0.02)) });

/* ------------------------------------------------------------ the kedge ------------------------------------------------------------ */

/** How long it is either way from his right fist, where its ring is, and how long a length of its chain. */
export const KEDGE = { crown: 17, ring: -10.6, wide: 6.6, lengths: 5, length: 3.9 };
/** Rust, in scales, with what iron is left showing on the edges. */
const rusty = (q, more = 0) => {
  const n = vnoise(q.x * 0.7, q.y * 0.55, q.z * 0.7, 41);
  if (n > 0.66) return metal(IRON, q, more);
  return toneAt(RUST, lit(q, more + (n < 0.34 ? -0.18 : 0.06) + (vnoise(q.x * 2.1, q.y * 2.1, q.z * 2.1, 43) > 0.64 ? 0.2 : 0), { base: 0.5, top: 0.28, front: 0.1, fold: 0.36, mottle: 0.16, size: 1.2 }));
};
/** The small anchor of the ship, its shank up along y and its arms to the front and the back (z), its flukes toward him. */
const kedge = () => carveForm({
  K: FINE, box: [-4.4, 4.4, -12.8, 18.8, -8.6, 8.6], blend: 0.5, core: RUST[1],
  shapes: [
    path('iron', [[0, -9.4, 0], [0, 4, 0], [0, 16.6, 0]], 0.78, 1.15),
    ...both((s) => [
      path('iron', [[0, 17, 0], [0, 16.5, s * 2.6], [0, 14.6, s * 5], [0, 11.4, s * 6.5]], 1.25, 0.72),
      // The palms of it, and their points.
      loft('palm', 'y', [[7.2, 0, s * 7.5, 0.25, 0.4, 0.4], [9.4, 0, s * 7.1, 1.9, 0.5, 0.5], [12, 0, s * 6.3, 2.7, 0.55, 0.55], [14.2, 0, s * 5.2, 1.9, 0.5, 0.5]], { hard: true }),
    ]),
    ell('iron', [0, 17.3, 0], [1.2, 1, 1.9]),
    // What is left of its stock, the band that holds it, and the ring.
    path('wood', [[-1, -7.6, 0], [3.6, -7.9, 0]], 0.95, 0.8, { hard: true }), path('wood', [[-0.4, -7.6, 0], [-1.7, -7.5, 0.1]], 0.95, 0.5, { hard: true }), slab('band', [0, -7.6, 0], [0.5, 1.15, 1.15], 0.3, { hard: true }),
    hoop('ring', [0, KEDGE.ring, 0], 1.45, 0.42, 'x', { hard: true }),
    ...crust([1, 16.6, 1.6], 0.85), ...crust([-0.9, 15.8, -3], 0.7), ...crust([0.6, 7.4, 0.6], 0.6),
    strand([[0.8, 16.6, 1.6], [1.6, 13.4, 1.9], [1.1, 10, 1.7], [1.5, 7.4, 1.5]], 0.46), strand([[-0.8, 16.8, -1.8], [-1.7, 14, -2.4], [-1.3, 11.4, -2.2]], 0.42), strand([[0.8, 15.6, 3.6], [1, 12.6, 4.2], [0.8, 9.6, 4]], 0.4),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'shell') return crustC(q, [q.x > 0 ? 0.9 : -0.9, 0.2, 0.1]);
    if (q.tag === 'weed') return kelp(q);
    if (q.tag === 'wood') return toneAt(LEATHER, lit(q, 0.06 + (floor(atan2(q.y + 7.7, q.z) * 2.4 + 20) % 2 ? 0.12 : -0.1)));
    if (q.tag === 'band') return rusty(q, -0.12);
    // The edges of the palms are ground bright.
    if (q.tag === 'palm' && (abs(q.x) > 0.52 * (q.y - 6.6) || q.y < 8.4)) return metal(IRON, q, 0.24);
    return rusty(q, q.y > 15 ? 0.08 : 0);
  },
});
/** Two links to a length of its chain. */
const chain = () => {
  const pitch = KEDGE.length / 2;
  return carveForm({
    K: 2.2, box: [-1.4, 1.4, -KEDGE.length - 0.7, 0.7, -1.4, 1.4], blend: 0.1, core: RUST[1],
    shapes: [0, 1].map((n) => path('iron', Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * PI * 2; const [u, v] = [sin(a) * 0.72, -(n + 0.5) * pitch + cos(a) * (pitch * 0.5 + 0.22)]; return n ? [0, v, u] : [u, v, 0]; }), 0.36, 0.36, { hard: true })),
    paint: (q) => (q.d > 0 ? 0 : rusty(q)),
  });
};

/** Where the pieces that are his own hang. */
export const DROWNED = { jaw: [0, 1.95, 0.1], beard: [0, -1.2, 2.4], mane: [0, 5.2, -4.2], hankL: [-3.7, 5.2, -0.9], hankR: [3.7, 5.2, -0.9], tassel: [1.2, 10, -1.2], lantern: [-8.2, -1.2, 3.1], lamp: [0, -4, 0], eyes: [0, SOCKET[1] - 0.05, 2.35] };

let form = null;
export function drownedPirateForm() {
  return (form ||= joinForms([], MAN_U, [
    ['chest', cage], ['chest', chest], ['hips', hips], ['skirts', net], ['lantern', lantern], ['lamp', lamp], ['head', head], ['eyes', eyes], ['jaw', jaw], ['beard', beard], ['mane', mane], ['hankL', hank(-1)], ['hankR', hank(1)], ['tassel', tassel],
    ['armR', sleeve(1, -6.6)], ['armL', sleeve(-1, -1.6)], ['foreR', forearm(1)], ['foreL', forearm(-1)], ['handR', hand(1)], ['handL', hand(-1)],
    ['thighR', thigh(1, -9.6)], ['thighL', thigh(-1, -11)], ['shinR', shin(1)], ['shinL', shin(-1)], ['footR', shoe], ['footL', bare], ['kedge', kedge], ['chain', chain],
  ]));
}
