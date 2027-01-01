import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { boot, fist, foreArm, lit, shin as shinOf, thigh as thighOf, upperArm, worked } from '../manForm.js';
import { BLUE, CREAM, GOB_OLD, HEAD, NOSE, PITCH, SCARLET, brass, copper, cord, elder, ember, glassEye, gobEar, gobFace, gobJaw, gobSkull, goggle, iron, leather, nub, singed, wood, wool } from './squibPaint.js';

/**
 * Madam Squib, the Rocketeer, carved in pieces over the kit's man with a goblin's bones, and as tall as goblins come. She is not young and sees no
 * reason to be told so: silver hair up in a knot, gold in both ears, a long red military coat with black facings buttoned to the chin, and every
 * button there. It was longer. The tails of it have been behind her when she left. Cream breeches, high boots with a cuff to them and a spur, a hat as
 * wide as she could get through the door with three rockets in the band of it, and brass goggles up on the front of that.
 *
 * Her lance is a length of copper pipe with a brass mouth at the one end, and a rocket engine on the other that was meant for something a good deal
 * larger. It has a saddle. (How she goes about it: src/entities/grand/madamsquib.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const MADAM_U = 0.043;
export const MADAM_BONES = { hip: 20.6, waist: 1.3, neck: [0, 12.6, 1.3], shoulder: [4.9, 10, 0], arm: 8.2, grip: 8.9, wrist: 8.1, leg: [2.5, 0, 0], thigh: 9.2, shin: 8.6, sole: 2.8 };
const H = { hard: true };
const TAU = PI * 2;
const SILVER = [0x2c2c34, 0x50505c, 0x7c7c8a, 0xa6a6b2, 0xcacad2, 0xecece8];
const VELVET = [0x08070a, 0x121016, 0x1f1c25, 0x322e3a, 0x4a4454, 0x6a6474];
const PINK = [0x3a0c20, 0x681a3c, 0x9c2c5c, 0xc84880, 0xe478a4, 0xf8b0cc];

/* ------------------------------------------------------------ her coat ------------------------------------------------------------ */

const TRUNK = loft('coat', 'y', [[-2.4, 0, 0, 4.3, 3.3, 3.2], [0.6, 0, 0.1, 3.9, 3, 2.9], [3.6, 0, 0.1, 4, 3.3, 3], [6.8, 0, 0.1, 4.7, 4.1, 3.3], [9, 0, 0, 4.9, 3.7, 3.4], [11, 0, 0, 3.8, 2.6, 3.1], [12.6, 0, 0.4, 2.3, 2, 2.2]]);
const ROWS = [9.9, 8.1, 6.3, 4.5, 2.7, 0.9];
/** How wide the black front of it is at a height: broad at the shoulder, and nothing at the waist. */
const facing = (y) => 1.1 + 2.1 * clamp01((y + 1) / 11);
const chest = () => ({
  K: 2.6, box: [-7.8, 7.8, -3.2, 15, -5.6, 6], blend: 0.7, core: SCARLET[0],
  shapes: [
    worked(TRUNK, (x, y, z) => 0.06 * sin(y * 1.7 + x * 0.9)), ...both((s) => ell('coat', [s * 4.7, 10, 0], [1.8, 1.6, 2])), path('skin', [[0, 11, 0.2], [0, 14.8, 1.2]], 1.8, 1.7),
    { tag: 'collar', hard: true, d: (x, y, z) => max(abs(hypot(x / 2.75, (z - 0.7) / 2.65) - 1 - 0.04 * (y - 12)) * 2.7 - 0.42, abs(y - 13) - 1.5, abs(x) < 0.5 && z > 0 ? 0.4 - abs(x) : -9) },
    ...both((s) => ell('gold', [s * 5.2, 11.5, 0], [2.1, 0.55, 1.9], H)), ...both((s) => Array.from({ length: 11 }, (_, i) => { const a = -0.2 + i * 0.34; return path('fringe', [[s * (5.3 + 1.9 * sin(a)), 11.4, 1.75 * cos(a)], [s * (5.5 + 2.2 * sin(a)), 9.7, 1.95 * cos(a)]], 0.3, 0.22, H); })),
    // A cord from her shoulder to her breast, and a star she gave herself.
    path('gold', [[4.4, 11.2, 2.2], [4.3, 8, 4.1], [2.4, 7, 4.7], [1.6, 9.2, 4]], 0.34, 0.34, H), path('gold', [[4.9, 10.9, 2], [4.9, 6.9, 3.6], [2.3, 5.9, 4.6], [1.5, 9, 4]], 0.3, 0.3, H),
    { tag: 'star', hard: true, d: (x, y, z) => { const [u, v] = [x + 3, y - 7.6]; const a = atan2(u, v); return max(hypot(u, v) - 0.75 - 0.5 * cos(a * 5), abs(z - 3.95) - 0.5); } },
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.3) - 0.42, abs(y + 0.9 + 0.1 * x) - 1.15) },
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    const a = abs(x);
    const front = z > 1.4 && tag === 'coat';
    // (The buttons stand on the cloth wherever that is.)
    const near = front ? min(...ROWS.map((r) => hypot(a - facing(r) + 0.5, y - r))) : 9;
    if (d > (near < 0.5 ? 0.34 : 0)) return 0;
    if (near < 0.52) return brass(q, 0.26);
    if (d > 0) return 0;
    if (tag === 'skin') return elder(q);
    if (tag === 'gold' || tag === 'fringe' || tag === 'star') return brass(q, tag === 'star' ? 0.2 : 0.06);
    if (tag === 'sash') return wool(VELVET, q, 0.12 * sin(y * 4));
    if (tag === 'collar') return y > 14 || abs(y - 11.9) < 0.3 ? brass(q, 0.06) : a < 1.7 && z > 0 ? SCARLET[3] : wool(VELVET, q, 0.08);
    if (front && a < facing(y)) return a > facing(y) - 0.24 ? brass(q, -0.02) : a < 0.16 ? VELVET[0] : ROWS.some((r) => abs(y - r) < 0.24) ? brass(q, -0.1) : wool(VELVET, q, 0.02);
    return wool(SCARLET, q, abs(a - 3 - 0.1 * y) < 0.14 && z < 0 ? -0.24 : 0);
  },
});
const hips = () => ({ K: 2.1, box: [-5.8, 5.8, -5.6, 2.2, -4.8, 4.8], blend: 0.6, core: CREAM[0], shapes: [loft('breeks', 'y', [[-4.8, 0, 0, 4.3, 3, 3.4], [-1.4, 0, 0, 4.5, 3.3, 3.6], [1.6, 0, 0.1, 4.1, 3.1, 3.1]])], paint: (q) => (q.d > 0 ? 0 : wool(CREAM, q, -0.06)) });
/** The skirts of it, cut away before her; and behind, where they went to her heels, they go to her knees, and not all of them that far. */
const FALL = loft('coat', 'y', [[-14, 0, -1.2, 6.8, 4.6, 7.6], [-6, 0, -0.5, 5.8, 4.4, 5.6], [0, 0, 0, 4.7, 3.7, 3.9], [2, 0, 0.1, 4.3, 3.4, 3.3]]);
const hem = (x, z) => { const a = atan2(x, -z); return -12.4 + 1.1 * sin(a * 6 + 1) + 2 * vnoise(a * 4, 3, 1, 871) + 2.2 * clamp01(1 - abs(a) / 1.5); };
const open = (x, y, z) => (z > 0 ? 1.6 + 0.5 * max(0, -y) - abs(x) : 0.24 + 0.12 * max(0, -y - 2) - abs(x));
const fold = (x, z) => 0.34 * sin(atan2(x, z) * 9);
const skirts = () => ({
  K: 2.2, box: [-8, 8, -14, 2.2, -9.4, 6.6], blend: 0.2, core: SCARLET[0],
  shapes: [{ tag: 'coat', hard: true, d: (x, y, z) => max(abs(FALL.d(x, y, z) - fold(x, z) * clamp01(-y / 5)) - 0.5, hem(x, z) - y, y - 1.4, open(x, y, z)) }, ...both((s) => nub('button', [s * 1.3, 0.3, -4.3], 0.6)), ...both((s) => slab('flap', [s * 5.1, -3.2, 1.2], [0.5, 0.9, 1.8], 0.3, { rot: [0, s * 0.2, 0] }))],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'button') return brass(q, 0.2);
    const e = y - hem(x, z);
    if (e < 0.5) return vnoise(x * 1.3, y, z * 1.3, 873) > 0.72 ? ember(1) : PITCH[0];
    if (FALL.d(x, y, z) - fold(x, z) * clamp01(-y / 5) < -0.1) return singed(q, wool(CREAM, q, -0.1), 0.5 - 0.12 * e);
    if (open(x, y, z) > -0.75) return tag === 'flap' ? wool(SCARLET, q, 0) : e < 2 ? PITCH[1] : z > 0 ? wool(VELVET, q, 0.1) : brass(q, -0.06);
    return singed(q, wool(SCARLET, q, 0.3 * fold(x, z) - 0.06 + (tag === 'flap' ? 0.1 : 0)), 0.72 - 0.15 * e - 0.04 * max(0, z));
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const EYES = [2.2, 5.3, 3.5];
const head = () => ({
  K: 2.8, box: [-6.4, 6.4, -4, 11, -7.6, 10], blend: 0.7, core: GOB_OLD[1],
  shapes: [
    ...gobSkull({ nose: 0.85, droop: 0.5, cheek: 1.12, brow: 0.5, up: 0.06, teeth: [-3.2, -2.2, -1.1, 0, 1.1, 2.2, 3.2] }),
    ...both((s) => ell('eye', [s * EYES[0], EYES[1], EYES[2]], [1.35, 1.25, 1.3])), ...both((s) => path('lash', [[s * 0.95, 5.75, 4.75], [s * 2.3, 6.45, 4.75], [s * 3.7, 6.2, 3.6], [s * 4.6, 6.9, 2.9]], 0.34, 0.16, H)),
    ...both((s) => path('hair', [[s * 0.9, 7.6, 4.3], [s * 2.6, 8.5, 3.9], [s * 4.3, 7.7, 2.5]], 0.34, 0.24, H)),
    // Up, off her neck, with a cartridge through it; and what gets away from that.
    ell('hair', [0, 7.2, -1.9], [5, 3.6, 4]), ell('knot', [0, 4.4, -5.6], [2.6, 2.4, 2], H), path('pin', [[-3.6, 5.6, -5.9], [3.6, 3.6, -5.9]], 0.34, 0.34, H),
    ...both((s) => path('hair', [[s * 4.3, 7.6, 1.8], [s * 5.1, 5, 2], [s * 4.5, 3, 2.7], [s * 5, 1.8, 2.5]], 0.6, 0.22, H)), ell('skin', [-3.4, 2.9, 3.9], [0.2, 0.2, 0.2]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hair' || tag === 'knot') return wool(SILVER, q, 0.24 * sin(x * 1.6 + (tag === 'knot' ? hypot(y - 4.4, x) * 4 : z * 2.2)));
    if (tag === 'pin') return x > 2.8 || x < -2.8 ? brass(q, 0.1) : copper(q, 0.1);
    if (tag === 'lash') return PITCH[0];
    if (tag === 'eye') {
      const [u, v] = [(abs(x) - 2.2) / 1.2, (y - 5.3) / 1.1];
      // Her eyelids are painted, and a little down; she is not impressed.
      if (v > 0.26) return toneAt(PINK, 0.36 + 0.1 * q.ny);
      const e = hypot((x - Math.sign(x) * 2.1) / 1.15, v + 0.12);
      return q.nz < 0.15 ? elder(q) : hypot(u * Math.sign(x) + 0.3, v - 0.1) < 0.17 ? 0xffffff : e < 0.26 ? 0x0c0806 : e < 0.56 ? 0xd8a020 : 0xe8e0c4;
    }
    if (tag === 'skin' && hypot(x + 3.4, y - 2.7, (z - 4) * 0.5) < 0.42) return 0x1c1408;
    const mouth = abs(y - 0.75 - 0.06 * x * x);
    if (tag === 'skin' && z > 2.4 && mouth < 0.95 && abs(x) < 3.3 && y > 0.7) return SCARLET[3];
    if (tag === 'skin' && hypot(abs(x) - 3.4, y - 3.3) < 1.1 && z > 2.4) return toneAt(NOSE, 0.6);
    return gobFace(q, elder, { red: 6.9 });
  },
});
const jaw = () => ({ K: 2.8, box: [-5.2, 5.2, -4, 3.2, -2.4, 6.4], pivot: HEAD.jaw, blend: 0.7, core: GOB_OLD[1], shapes: gobJaw({ chin: 0.9, up: 0.06, teeth: [-2.6, -1.3, 0.1, 1.5, 2.7] }), paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' && q.z > 3 && abs(q.y - 0.4 - 0.06 * q.x * q.x) < 0.6 && abs(q.x) < 2.8 ? SCARLET[3] : gobFace(q, elder)) });

/** The hat, about the middle of its brim: where it sits on her, how it is set; and where in its band each of her three rockets is, and how that lies. */
export const HAT = { at: [0, 8.5, -0.3], tilt: [-0.12, 0, -0.13], sticks: [[-3.6, 2.4, 2.6, 0.24, 0.42], [-5, 2.6, -0.4, -0.06, 0.52], [-3.6, 2.4, -3.3, -0.36, 0.42]], brim: [-9.2, 1.1, 1.6] };
const lift = (x, z) => 0.012 * x * x + (x < -3 ? 0.055 * (x + 3) ** 2 : 0) - 0.008 * z * z + 0.18 * sin(atan2(x, z) * 3);
const hat = () => ({
  K: 2.3, box: [-11.4, 11.4, -2.4, 8, -9.6, 9.6], blend: 0.3, core: VELVET[0],
  shapes: [
    { tag: 'brim', hard: true, d: (x, y, z) => { const r = hypot(x / 1.12, z); return max((abs(y - lift(x, z)) - 0.42) * 0.8, r - 8.9); } },
    lathe('crown', [0, 6.6, 0], [[0, 4.1], [0.7, 4.7], [3, 4.9], [7, 5.2]], 'y', H), hoop('band', [0, 1.6, 0], 5.15, 0.5, 'y', { h: 2.4, hard: true }),
    nub('boss', [-4.9, 1.9, 2.6], 1.15), path('plume', [[-4.9, 2, 2], [-6.6, 6, -1.2], [-5.4, 7.6, -5.4], [-2, 6.8, -8.6]], 0.9, 0.5, { hard: true, flat: 1.7 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'band') return wool(SCARLET, q, 0.1);
    if (tag === 'boss') return brass(q, 0.2);
    if (tag === 'plume') return singed(q, wool(CREAM, q, 0.2 * sin(z * 3 + y)), z < -7 ? 0.7 : 0.04);
    const r = hypot(x / 1.12, z);
    if (tag === 'brim' && r > 8.1) return brass(q, 0.04);
    return singed(q, wool(VELVET, q, tag === 'crown' ? 0.06 : q.ny > 0 ? 0.02 : -0.1), 0.06);
  },
});
/** A small rocket, nose along y: one of those in her hat. */
const squib = (ramp) => () => carveForm({
  K: 2.8, box: [-1.5, 1.7, -5.4, 6.4, -1.5, 1.5], blend: 0.2, core: CREAM[1],
  shapes: [path('case', [[0, 0, 0], [0, 3.6, 0]], 0.95, 0.95, H), path('nose', [[0, 3.6, 0], [0, 5.9, 0]], 1.3, 0.2, H), path('stick', [[0.85, 2, 0], [0.85, -5, 0]], 0.3, 0.26, H), hoop('tie', [0, 1, 0], 1, 0.26, 'y', H)],
  paint(q) { if (q.d > 0) return 0; const v = q.y * 0.5 + atan2(q.nx, q.nz) / TAU; return q.tag === 'nose' ? wool(ramp, q, 0.2) : q.tag === 'stick' ? wood(q, q.x, q.y, 0.1) : q.tag === 'tie' ? cord(q, q.y) : wool(v - floor(v) < 0.5 ? CREAM : ramp, q, 0.1); },
});
/** Her goggles, about the bridge of them, and where that is: up on her hat, and on her nose. */
export const GOGGLES = { up: [0.4, 10.9, 4.9], down: [0, 5.3, 4.7] };
const LENS = [2.2, 0, 0.5];
const goggles = () => ({
  K: 2.8, box: [-6, 6, -2.8, 2.8, -4.6, 2.6], blend: 0.2, core: 0x2a1a0f,
  shapes: [...both((s) => goggle([s * LENS[0], 0, LENS[2]], 1.85, 1)), slab('strap', [0, 0, 0.2], [0.7, 0.5, 0.5], 0.3), ...both((s) => path('strap', [[s * 3.9, 0, 0], [s * 5, 0.1, -1.6], [s * 5.1, 0.2, -4]], 0.55, 0.5, { hard: true, flat: 0.6 }))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rim' ? brass(q, 0.16) : q.tag === 'glass' ? (q.nz > 0.3 ? glassEye(q, [q.x > 0 ? LENS[0] : -LENS[0], 0], 1.75, { iris: 0xffb020 }) : 0x2a1a0f) : leather(q, 0.1)),
});

/* ------------------------------------------------------------ her arms and legs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K: 2.3, box: [-3.6, 3.6, -9.8, 2.8, -3.4, 3.4], blend: 0.5, core: SCARLET[0],
  shapes: [worked(loft('coat', 'y', [[-8.8, 0, 0, 1.75, 1.8, 1.8], [-5, s * 0.1, 0, 1.9, 2, 1.9], [-1, s * 0.25, 0, 2.15, 2.2, 2.2], [1.8, s * 0.1, 0, 1.4, 1.7, 1.7]]), (x, y, z) => 0.1 * sin(y * 2.2 + x + z * 0.5)), ...upperArm('coat', s, 0.6)],
  paint: (q) => (q.d > 0 ? 0 : wool(SCARLET, q, 0.12 * sin(q.y * 2.2 + q.x))),
});
/** Gauntlets, and the cuffs of them nearly to her elbow. */
const fore = (s) => () => ({
  K: 2.4, box: [-3.4, 3.4, -9, 2.2, -3.4, 3.4], blend: 0.5, core: CREAM[0],
  shapes: [...foreArm('glove', 0.76), loft('coat', 'y', [[-4, 0, 0, 1.7, 1.7, 1.7], [-1, 0, 0, 1.75, 1.75, 1.75], [1.2, 0, 0, 1.4, 1.5, 1.6]], H), lathe('cuff', [0, -2.6, 0], [[0, 2.75], [0.8, 2.6], [4.4, 1.65]], 'y', H), ...[0, 1, 2].map((i) => nub('button', [s * (2.5 - 0.26 * i), -3.3 - 1.1 * i, 0.3], 0.4))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'button' ? brass(q, 0.2) : q.tag === 'coat' ? wool(SCARLET, q, 0) : q.tag === 'cuff' ? (q.y > -3.1 ? brass(q, 0.04) : wool(CREAM, q, 0)) : singed(q, wool(CREAM, q, 0.1), s > 0 ? 0.2 : 0.06)),
});
const hand = (s) => () => ({ K: 2.6, box: [-2.9, 2.9, -2.6, 2.7, -2.9, 3.1], blend: 0.4, core: CREAM[0], shapes: fist(s, 1), paint: (q) => (q.d > 0 ? 0 : singed(q, wool(CREAM, q, q.tag === 'finger' ? 0.16 : 0.08), s > 0 ? 0.24 : 0.06)) });
const thigh = () => ({ K: 2, box: [-3.6, 3.6, -10.8, 2.2, -3.6, 3.6], blend: 0.8, core: CREAM[0], shapes: thighOf('breeks', 1, 0.82).map((t) => worked(t, (x, y, z) => 0.07 * sin(y * 1.9 + z))), paint: (q) => (q.d > 0 ? 0 : q.nx > 0.9 && abs(q.z) < 0.34 ? SCARLET[2] : wool(CREAM, q, 0)) });
const shin = () => ({
  K: 2.3, box: [-3.4, 3.4, -9.4, 2.6, -3.6, 3.4], blend: 0.4, core: PITCH[0],
  shapes: [...shinOf('boot', 0.86), ell('breeks', [0, 1.2, 0.2], [1.9, 1.3, 2]), lathe('cuff', [0, 1.3, 0], [[0, 2.55], [0.5, 2.7], [3, 2.15]], 'y', H), hoop('strap', [0, -7, 0], 1.45, 0.34, 'y', { h: 0.8, hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'breeks' ? wool(CREAM, q, 0) : q.tag === 'cuff' ? (q.y > 0.9 ? brass(q, 0) : leather(q, 0.16)) : q.tag === 'strap' ? leather(q, 0.1) : toneAt(VELVET, lit(q, 0.04 + 0.1 * sin(q.y * 2.4) * clamp01(-q.y / 6 - 0.3), { base: 0.44, top: 0.3, front: 0.2, fold: 0.3 }))),
});
const foot = (s) => () => ({
  K: 2.3, box: [-3, 3, -3, 2, -4.6, 6], blend: 0.5, core: PITCH[0],
  shapes: [...boot(s, { toe: 5, wide: 0.92 }), path('spur', [[0, -0.9, -2], [0, -0.7, -3.5]], 0.32, 0.26, H), { tag: 'spur', hard: true, d: (x, y, z) => max(hypot(y + 0.7, z + 3.5) - 0.62 - 0.26 * cos(atan2(y + 0.7, z + 3.5) * 6), abs(x) - 0.26) }, hoop('spur', [0, -0.8, -0.3], 1.75, 0.28, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'spur' ? brass(q, 0.1) : q.tag === 'sole' ? PITCH[1] : toneAt(VELVET, lit(q, 0.04, { base: 0.44, top: 0.34, front: 0.2, fold: 0.3 }))),
});

/* ------------------------------------------------------------ the lance ------------------------------------------------------------ */

/** The lance along y: the mouth of it, the end of the bell, how thick the pipe is, and where on it she sits. (Level before her, its -z is up.) */
export const LANCE = { mouth: 28, bell: -22, r: 1.15, seat: -4.4 };
const R = LANCE.r;
const bell = (y) => 1.5 + 2.3 * clamp01((-15.6 - y) / 6.4) ** 0.7;
const lance = () => ({
  K: 2.5, box: [-4.8, 4.8, -22.6, 32, -4.8, 4.8], blend: 0.2, core: 0x120d0a,
  shapes: [
    { tag: 'pipe', hard: true, d: (x, y, z) => max(hypot(x, z) - R, abs(y - 6) - 19) },
    // The mouth: a tulip of brass, and the blade she had put on beside it, in case.
    { tag: 'mouth', hard: true, d: (x, y, z) => { const r = hypot(x, z); const w = R + 0.5 + 1.5 * clamp01((y - 22) / 6) ** 1.5 + 0.14 * cos(atan2(x, z) * 6); return max(r - w, y - LANCE.mouth, 21 - y, y > 24 ? w - 0.55 - r : -9); } },
    path('blade', [[0, 20.4, 2], [0, 25, 3.2], [0, 31.4, 2.4]], 0.95, 0.15, { hard: true, flat: 0.5 }), slab('iron', [0, 20.8, 1.5], [0.5, 1, 1.2], 0.3),
    ...[19.2, 13.4, 1.6, -10.4].map((y) => hoop('ring', [0, y, 0], R + 0.1, 0.46, 'y', { h: 1.1, hard: true })), hoop('cord', [0, 7.4, 0], R, 0.34, 'y', { h: 6.4, hard: true }), hoop('cord', [0, -8, 0], R, 0.34, 'y', { h: 3.4, hard: true }),
    // The engine: a pot of riveted copper, two pipes that feed it, a gauge, and the bell it all comes out of.
    lathe('pot', [0, -10.8, 0], [[0, 1.6], [0.9, 2.9], [3.6, 3.1], [4.7, 1.9]], 'y', H), { tag: 'bell', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(r - bell(y), y + 15.2, LANCE.bell - y, y < -17.4 ? bell(y) - 0.6 - r : -9); } },
    ...both((s) => path('feed', [[s * 1.1, -6, 0.7], [s * 2.7, -8.6, 1.4], [s * 3.1, -12, 1.6], [s * 2, -15.8, 1]], 0.5, 0.5, H)), lathe('gauge', [0, -12.6, 2.6], [[0, 1.3], [1, 1.3]], 'z', H), hoop('ring', [0, -12.6, 3.6], 1.25, 0.28, 'z', H), ...Array.from({ length: 8 }, (_, i) => nub('rivet', [3.15 * sin(i * 0.785), -13.9, 3.15 * cos(i * 0.785)], 0.36)),
    // Two fins, and the saddle.
    ...both((s) => slab('fin', [s * 3.6, -18.6, 0], [1.6, 2.2, 0.28], 0.2, { rot: [0, 0, s * 0.3] })), slab('saddle', [0, LANCE.seat, -1.6], [1.9, 3.4, 0.75], 0.7), slab('saddle', [0, LANCE.seat - 3.3, -2.3], [1.6, 0.6, 1.1], 0.5),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'mouth': return hypot(x, z) < R + 0.3 ? PITCH[0] : brass(q, y > 27.2 ? 0.24 : 0.04);
      case 'blade': return iron(q, 0.3);
      case 'iron': case 'fin': return tag === 'fin' ? singed(q, wool(SCARLET, q, 0.06), 0.24) : iron(q, 0.1);
      case 'ring': return brass(q, 0.08);
      case 'rivet': return brass(q, 0.2);
      case 'cord': return cord(q, y * 0.9);
      case 'feed': return brass(q, -0.04);
      case 'gauge': { const r = hypot(x, y + 12.6); return q.nz < 0.5 ? brass(q) : abs(x * 0.8 - (y + 12.6)) < 0.18 && x > -0.3 ? SCARLET[3] : r > 0.95 ? PITCH[1] : CREAM[4]; }
      case 'saddle': return leather(q, abs(abs(x) - 1.3) < 0.14 ? 0.3 : 0.06);
      case 'bell': return hypot(x, z) < bell(y) - 0.45 && y < -17.2 ? (y > -19.6 ? ember(1) : PITCH[0]) : singed(q, copper(q, -0.06), 0.3 + 0.1 * clamp01((-18 - y) / 4));
      default: return singed(q, copper(q, 0.04 + (y > 19 ? -0.1 : 0)), tag === 'pot' ? 0.14 : 0.05);
    }
  },
});
/** What is in the mouth of it: the head of a rocket, blue, with a star on a stripe. About its own middle, nose along y; and with its stick, as it goes. */
const shot = (whole) => () => carveForm({
  K: 2.6, box: [-2.4, 2.4, -11.4, 5.4, -2.4, 2.4], blend: 0.2, core: CREAM[1],
  shapes: [path('case', [[0, -2.6, 0], [0, 0.8, 0]], 1.35, 1.35, H), path('nose', [[0, 0.8, 0], [0, 4.6, 0]], 1.75, 0.24, { hard: true, pow: 1.3 }), ...(whole ? [path('stick', [[1.2, 0, 0], [1.2, -11, 0]], 0.36, 0.3, H), ...[0, 1, 2].map((i) => slab('tail', [1.6 * sin(i * 2.1), -2.6, 1.6 * cos(i * 2.1)], [0.2, 1.2, 0.9], 0.14, { rot: [0, i * 2.1, 0] }))] : [])],
  paint(q) { if (q.d > 0) return 0; const v = q.y * 0.4 + atan2(q.nx, q.nz) / TAU; return q.tag === 'nose' ? (abs(q.y - 1.4) < 0.5 ? CREAM[4] : wool(BLUE, q, 0.16)) : q.tag === 'stick' ? wood(q, q.x, q.y, 0.1) : q.tag === 'tail' ? wool(PINK, q, 0.1) : wool(v - floor(v) < 0.5 ? CREAM : PINK, q, 0.08); },
});
/** What comes out of an engine: fire, pointing back down y from nothing, ten units of it. */
const jet = () => ({ K: 2, box: [-2.8, 2.8, -11.4, 1, -2.8, 2.8], blend: 0.5, core: ember(4), shapes: [path('hot', [[0, 0, 0], [0, -6, 0]], 1.5, 0.3), ...[0, 1, 2, 3].map((i) => path('fire', [[0.7 * sin(i * 1.57), 0, 0.7 * cos(i * 1.57)], [1.5 * sin(i * 1.57 + 0.3), -9.6 + 1.1 * i, 1.5 * cos(i * 1.57 + 0.3)]], 1.25, 0.18))], paint: (q) => (q.d > 0 ? 0 : ember(q.y > -2.4 ? 4 : q.y > -4.8 ? 3 : q.y > -7 ? 2 : 1)) });
/** A star out of a roman candle. */
const star = () => ({ K: 2.6, box: [-2, 2, -2, 2, -2, 2], core: ember(4), shapes: [0, 1, 2].map((i) => slab('star', [0, 0, 0], [0, 1, 2].map((k) => (k === i ? 1.6 : 0.5)), 0.16)), paint: (q) => (q.d > 0 ? 0 : ember(hypot(q.x, q.y, q.z) > 1.2 ? 3 : 4)) });

let form = null;
export function madamForm() {
  return (form ||= joinForms([], MADAM_U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['jaw', () => carveForm(jaw())], ['hat', () => carveForm(hat())], ['goggles', () => carveForm(goggles())],
    ['hatA', squib(BLUE)], ['hatB', squib(PINK)], ['hatC', squib(SCARLET)],
    ['earR', () => gobEar(1, { hang: 0.8, skin: elder, ring: 'ring', long: 8.6 })], ['earL', () => gobEar(-1, { hang: 0.8, skin: elder, ring: 'ring', long: 8.6 })],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [[`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore(s)())], [`hand${k}`, () => carveForm(hand(s)())], [`foot${k}`, () => carveForm(foot(s)())]]),
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }],
    ['lance', () => carveForm(lance())], ['shot', shot(false)], ['rocket', shot(true)], ['jet', () => carveForm(jet())], ['star', () => carveForm(star())],
  ]));
}
