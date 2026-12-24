import { tongue } from './cinderModel.js';
import { clawHand, band, both, cape, carveForm, charm, cloth, ell, face, faceShapes, fire, haft, haftPaint, hang, hangTail, hangWings, hash3, holds, hoop, horn, lames, lamp, lampAt, links, lit, man, path, shoulders, skull, skullPaint, slab, spaulder, steel, stitch, sword, throws, toneAt, vnoise, BONE, HAIR, HIDE, IRON, WOOD, sleeve } from './manKit.js';
import { hangSkirt, leather, pawForm, ragged, shag, shinForm } from './giantBody.js';
import { plates } from './giantForm.js';
import { rigOf } from './giantRig.js';

/**
 * The court of Castle Hollowmere, on the swordsman's skeleton: the Duke who sold the morning, the nine who serve him,
 * and the thralls, chaplains and husks who guard his halls. What they are wearing when they fall is what they leave
 * (src/data/grandGear.js), so each has a cut and a colour of its own. Lengths are in the skeleton's units; +z is the
 * way they face; every ramp runs dark to light.
 */

const SOUL = [0x0c6a62, 0x1aa898, 0x3ae0c8, 0x8af4e4, 0xe0fff8];
const GORE = [0x3a0410, 0x6a0616, 0x9c0c20, 0xd8142e, 0xff6a72, 0xffd8da];
const SPARK = [0x1c3c80, 0x3a78d8, 0x6aa8f4, 0xa8d8ff, 0xf4fbff];
const TIDE = [0x123c5a, 0x1f6488, 0x4aa6d8, 0x8ad4f4, 0xe4f8ff];
const BILE = [0x2a4408, 0x4a7a10, 0x7ab824, 0xb4e84a, 0xf0ffb8];
const GOLD = [0x3a2210, 0x64401a, 0x946428, 0xc08c3e, 0xe4b860, 0xf8e0a0];
const SILVER = [0x2a2c36, 0x484c5a, 0x6e7486, 0x9aa2b4, 0xc6cedc, 0xf0f4fc];
const DEADSKIN = [0x32352e, 0x4e5246, 0x6c7060, 0x8c907e, 0xaaae9a, 0xc8ccb8];
const PALE = [0x5c4a58, 0x86707e, 0xb09aa4, 0xd4c2c8, 0xeee0e2, 0xfff6f4];
const DROWNED = [0x1e3a48, 0x345868, 0x507e8c, 0x74a4ae, 0x9ec8ce, 0xcceaec];
const EARTH = [0x1a130c, 0x2c2014, 0x40301e, 0x584430, 0x725c42, 0x8e7656];
const LINEN = [0x4a4438, 0x6e6654, 0x948a74, 0xb8ae96, 0xd8d0ba, 0xf0eadc];

/** `K` is how finely each is carved: the larger it stands, the finer, so a voxel is about as big on all of them. */
const BUILD = {
  gravewright: { W: 11.4, D: 7, belly: 0.1, arm: 4.5, leg: 4.9, shoulderX: 16, legX: 6, neck: 3.6, K: 1.5 },
  grimmaul: { W: 14.6, D: 9.4, belly: 0, arm: 5.7, leg: 5.8, shoulderX: 19.4, legX: 7, neck: 6.2, K: 1.45 },
  headsman: { W: 15, D: 9.4, belly: 0.85, arm: 6.2, leg: 6.2, shoulderX: 20, legX: 7.4, neck: 5.6, K: 1.5 },
  sercorvin: { W: 12.4, D: 7.6, belly: 0, arm: 5, leg: 5.4, shoulderX: 17.4, legX: 6.6, neck: 4.4, K: 1.5 },
  countess: { W: 8.4, D: 5.6, belly: 0, arm: 2.8, leg: 3.9, shoulderX: 11.4, legX: 4.8, neck: 2.3, K: 1.6 },
  vorgrath: { W: 14.6, D: 9, belly: 0, arm: 6, leg: 6.4, shoulderX: 20, legX: 7.6, neck: 5.4, K: 1.5 },
  doctorthorne: { W: 10, D: 6.6, belly: 0, arm: 3.9, leg: 4.4, shoulderX: 14, legX: 5.4, neck: 3.2, K: 1.55 },
  patchwork: { W: 16.6, D: 10.4, belly: 0.65, arm: 7, leg: 7.2, shoulderX: 22.2, legX: 8.2, neck: 6.6, K: 1.5 },
  evaine: { W: 8, D: 5.4, belly: 0, arm: 2.7, leg: 3.8, shoulderX: 11, legX: 4.6, neck: 2.3, K: 1.6 },
  sunlessduke: { W: 13.4, D: 8.2, belly: 0, arm: 5.3, leg: 5.7, shoulderX: 18.6, legX: 6.8, neck: 4, K: 1.6 },
  thrall: { W: 11.6, D: 7.2, belly: 0, arm: 4.7, leg: 5, shoulderX: 16.4, legX: 6.2, neck: 3.8, K: 1.2 },
  acolyte: { W: 9.4, D: 6.2, belly: 0, arm: 3.6, leg: 4.2, shoulderX: 13.2, legX: 5.2, neck: 3, K: 1.25 },
  husk: { W: 9.8, D: 6.2, belly: 0, arm: 3.6, leg: 4.1, shoulderX: 14.4, legX: 5.6, neck: 2.8, K: 1.2 },
};
/** Where each one's mouth, or the light of its eyes, is: metres ahead and up, before its scale. */
export const COURT_FACES = {
  gravewright: { fwd: 0.2, up: 1.54 }, grimmaul: { fwd: 0.4, up: 1.5 }, headsman: { fwd: 0.2, up: 1.54 }, sercorvin: { fwd: 0.02, up: 1.56 }, countess: { fwd: 0.18, up: 1.53 },
  vorgrath: { fwd: 0.3, up: 1.54 }, doctorthorne: { fwd: 0.42, up: 1.46 }, patchwork: { fwd: 0.24, up: 1.54 }, evaine: { fwd: 0.18, up: 1.53 }, sunlessduke: { fwd: 0.2, up: 1.57 },
  brannoch: { fwd: 0.2, up: 1.54 }, quillmarrow: { fwd: 0.22, up: 1.48 }, oletha: { fwd: 0.18, up: 1.54 },
};
const limb = (q) => !['finger', 'thumb', 'hand', 'claw', 'spur'].includes(q.tag);

/* ------------------------------------------------------------ Mortimer Vane, the Gravewright ------------------------------------------------------------ */

const COAT = [0x17130f, 0x28211a, 0x3b3127, 0x504336, 0x695946, 0x85745e];
function gravewright(parts, piece) {
  const B = man(parts, piece, BUILD.gravewright, {
    skin: DEADSKIN, fingers: 0.3,
    head: (K) => carveForm({
      K, box: [-15, 15, -10, 29, -15, 15], blend: 1, shell: 0.6, core: DEADSKIN[0],
      shapes: [
        ...faceShapes({ w: 0.94, jaw: 1.05, nose: 1.3, cheeks: 0.8, brow: 1.2 }),
        ...[-3, -1.6, 0, 1.6, 3].map((x, i) => path('beard', [[x, 0.6, 4.4 - Math.abs(x) * 0.5], [x * 1.1, -4, 5.4 - Math.abs(x) * 0.4], [x * 0.9 + (i % 2) * 0.6, -8.6 + Math.abs(x), 5.4]], 1.2, 0.3, { hard: true })),
        ...both((k) => path('beard', [[k * 4.6, 9, -1], [k * 5.6, 3, -0.6], [k * 6, -4, 1]], 1.4, 0.5)),
        // A sexton's hat, its brim gone soft in the rain, and a corpse-candle stuck to the edge of it with its own wax.
        ell('brim', [0, 12.6, -0.6], [12.6, 1.3, 12.6], { rot: [-0.06, 0, 0.08], hard: true }), ell('crown', [0, 16.4, -1], [6.4, 7, 6.6], { hard: true }), ell('crown', [0.8, 21.6, -2], [4.6, 3, 4.8], { hard: true }),
        path('wax', [[8.4, 12.8, 5], [8.4, 18, 5]], 1.5, 1.2, { hard: true }), ell('wax', [8.4, 13.4, 5], [2.6, 0.9, 2.6], { hard: true }), tongue(8.4, 18, 5, 6, 1.3, 0.4, -0.6, 1),
        path('wax', [[6.2, 12.8, 8], [6.2, 15.4, 8]], 1.2, 1, { hard: true }), tongue(6.2, 15.4, 8, 4.4, 1, 0, -0.5, 2),
      ],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (tag === 'flame') return fire(SOUL, q);
        if (d > (tag === 'brim' ? 0.3 : 0)) return 0;
        if (tag === 'wax') return toneAt(LINEN, 0.7 + q.ny * 0.2);
        if (tag === 'beard') return toneAt(HAIR, 0.5 + hash3(Math.floor(x * 1.4), Math.floor(y / 3), 0, 521) * 0.45);
        if (tag === 'brim') return Math.hypot(x, z) > 11.4 ? COAT[4] : cloth(COAT, q, -0.12, 5);
        if (tag === 'crown') return Math.abs(y - 14.2) < 1.2 ? (Math.abs(x) < 1.7 && z > 0 ? SILVER[4] : COAT[0]) : cloth(COAT, q, 0.02, 4);
        return face(q, DEADSKIN, { eye: [lamp(SOUL[2]), lamp(SOUL[4])], teeth: BONE[3], hollow: 0.3, rim: 0x23261f });
      },
    }),
    extra: (part, k) => (part === 'foreArm' ? [path('cuff', [[0, -1, 0], [0, -4, 0]], 4.6, 5.4)] : part === 'torso' ? [path('scarf', [[-6, 23, 3], [0, 21, 6.6], [6, 23, 3], [5, 25, -4], [-5, 25, -4], [-6, 23, 3]], 2, 2)] : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (part === 'torso') {
        if (tag === 'scarf') return d > 0 ? -1 : Math.abs(((x + y + 40) % 3) - 1.5) < 0.4 ? 0x5a1a22 : cloth([0x2a0c10, 0x401318, 0x5a1a22, 0x74262e], q, 0, 6);
        const w = band(q, 0, 3.6, HIDE, { stud: SILVER[4], th: 1.5 });
        if (w) return w;
        // Two straps over the coat: what he carries his coffins on.
        if (q.nz > 0 && Math.abs(Math.abs(x) - 6 + (y - 10) * 0.12) < 1.1) return d > 1.3 ? -1 : Math.abs(y - 12) < 1.2 ? SILVER[3] : HIDE[2];
        if (d > 1) return -1;
        if (q.nz > 0.35 && Math.abs(x) < 2.6 - (y - 12) * 0.05) return Math.abs(x) < 0.5 && ((y % 3) + 3) % 3 < 1 ? BONE[4] : toneAt([0x1c2422, 0x2c3834, 0x3e4c48], 0.4 + q.ny * 0.3 + (Math.floor(x + 30) % 2) * 0.16);
        if (q.nz > 0.3 && Math.abs(Math.abs(x) - 3.4 + (y - 12) * 0.03) < 0.7) return COAT[4];
        return cloth(COAT, q);
      }
      if (part === 'upperArm') return d > 0.9 ? -1 : k > 0 && Math.abs(y + 7) < 1.6 && Math.abs(x - 2) < 2.4 && z > 0 ? (stitch(x, Math.abs(y + 7) - 1.3, 1.2) ? BONE[3] : COAT[1]) : cloth(COAT, q, 0, 6);
      if (part === 'foreArm') {
        if (tag === 'cuff') return d > 0 ? -1 : y < -4 || y > -1.4 ? COAT[4] : cloth(COAT, q, 0.08, 6);
        if (y < -4 && y > -11 && limb(q)) return d > 0.5 ? -1 : Math.abs((((y + x * 0.4 + z * 0.2) % 2) + 2) % 2 - 1) < 0.24 ? LINEN[1] : toneAt(LINEN, 0.44 + q.nz * 0.2);
        return tag === 'hand' ? (d > 0.4 ? -1 : lit(HIDE, q, -0.1)) : 0;
      }
      if (part === 'thigh') return d > 0.5 ? -1 : cloth(EARTH, q, -0.1, 5);
      if (part === 'shin' && y > -14 && d < 0.8) return y > -1.4 || y < -13 ? HIDE[4] : leather(HIDE.slice(0, 5), Math.atan2(x, z) * 5, y, 2);
      return 0;
    },
  });
  hangSkirt(parts, piece, 'coat', { len: 35, flare: 5.4, open: 1.6, layers: [{ out: 0.4, thick: 1.2, hem: ragged(35, 11, 6, 522), folds: 8, deep: 1.1, paint: (p) => (p.hem < 5 + p.fold * 2 ? toneAt(EARTH, 0.4 + p.fold * 0.2) : stitch(p.h, Math.abs(p.a) - 2.4, 1.6, 0.04) ? COAT[5] : toneAt(COAT, 0.42 + p.fold * 0.22 - p.t * 0.1)) }] });
  shoulders(parts, piece, B, (k) => spaulder(B.K, k, 5.4, HIDE, { n: 2, trim: HIDE[5], shapes: k < 0 ? skull([-1, 3.6, 2.4], 2.6) : [], more: (q) => (q.tag === 'cranium' || q.tag === 'muzzle' ? skullPaint(q, [-1, 3.6, 2.4], 2.6, { eye: lamp(SOUL[2]), heart: lamp(SOUL[4]) }) : 0) }));
  // The coffin on his back is never empty for long.
  hang(parts.body, piece, 'coffin', () => carveForm({
    K: 1.3, box: [-15, 15, -21, 24, -8, 7], core: WOOD[0], shapes: [slab('box', [0, 0, 0], [7.4, 19, 3.6], 0.6, { rot: [0, 0, 0.32] }), path('hand', [[-6.4, 15, 2.6], [-8.6, 12.4, 3.4], [-8.2, 9.6, 4.2]], 1.2, 0.6, { hard: true }), path('hand', [[-4.6, 16, 2.6], [-6.4, 13.6, 3.8], [-6, 10.6, 4.6]], 1, 0.5, { hard: true })],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'hand') return toneAt(BONE, 0.5 + q.ny * 0.3);
      const u = q.x * 0.95 + q.y * 0.31;
      const v = q.y * 0.95 - q.x * 0.31;
      const wide = v > 9 ? 7.4 - (v - 9) * 0.36 : 5 + ((v + 19) / 28) * 2.4;
      if (Math.abs(u) > wide) return 0;
      if (Math.abs(u) > wide - 0.8 || Math.abs(Math.abs(v) - 18) < 0.8) return IRON[4];
      if (q.nz < -0.4 && (Math.abs(u) < 0.8 || (Math.abs(v - 7) < 0.8 && Math.abs(u) < 3.6))) return SILVER[3];
      return Math.abs(((u + 40) % 3) - 1.5) < 0.18 ? WOOD[0] : toneAt(WOOD, 0.36 + (vnoise(u * 0.9, v * 0.12, 0, 523) - 0.5) * 0.7);
    },
  }), 0, 12, -(B.D + 4));
  parts.lantern = hang(parts.body, piece, 'lantern', charm(1.7, [-5, 5, -13, 2, -5, 5], [...links('link', [0, 1, 0], [0, -2.4, 0], 0, 0.7), ell('cap', [0, -3.4, 0], [2.8, 1.3, 2.8], { hard: true }), slab('cap', [0, -11.2, 0], [2.8, 0.8, 2.8], 0.4), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => path('bar', [[a * 2.3, -4, b * 2.3], [a * 2.3, -11, b * 2.3]], 0.45, 0.45, { hard: true })), tongue(0, -10.6, 0, 6, 1.7, 0, 0, 3)], (q) => (q.tag === 'flame' ? fire(SOUL, q) : q.d > 0 ? 0 : steel(IRON, q, 0.14)), SOUL[2]), -(B.W * 0.92), 0.6, 4);
  parts.sword.add(piece('spade', () => carveForm({
    K: B.K, box: [-8, 8, -20, 62, -10, 10], shell: 0.4, blend: 0.7, core: IRON[0],
    shapes: [...haft(-16, 40, 1.4, [38, 34], 0.5), path('grip', [[0, -17, -3.4], [0, -17, 3.4]], 1.3, 1.3, { hard: true }), ell('blade', [0, 48, 0.4], [1.6, 11, 7.6], { hard: true }), path('blade', [[0, 40, 0], [0, 52, 0]], 2, 0.8, { hard: true })],
    paint: (q) => {
      if (q.tag !== 'blade') return q.tag === 'grip' ? (q.d > 0 ? 0 : HIDE[3]) : haftPaint(q);
      if (q.d > 0) return 0;
      const e = 1 - Math.hypot((q.y - 48) / 11, (q.z - 0.4) / 7.6);
      if (q.y < 41 && Math.abs(q.z) > 5) return 0;
      if (e < 0.1) return IRON[6];
      // Names, scratched in it to keep the count, and lit from the other side.
      if (Math.abs(q.x) > 0.7 && Math.abs(q.z) < 3.6 && q.y > 44 && q.y < 55 && Math.floor(q.y / 1.6) % 2 && hash3(Math.floor(q.z * 1.2), Math.floor(q.y / 1.6), 0, 524) > 0.35) return lamp(SOUL[2]);
      return steel(IRON, q, 0.04, 0x4a3420, 0.68);
    },
  })));
  throws(parts, piece, 'thrown', () => carveForm({ K: 1.3, box: [-8, 8, -15, 15, -6, 6], core: WOOD[0], shapes: [slab('box', [0, 0, 0], [6.4, 13.4, 3.6], 0.6)], paint: (q) => { const wide = q.y > 6 ? 6.4 - (q.y - 6) * 0.4 : 4.4 + ((q.y + 13) / 19) * 2; return q.d > 0 || Math.abs(q.x) > wide ? 0 : Math.abs(q.x) > wide - 0.8 || Math.abs(q.x) < 0.7 || Math.abs(q.y - 5) < 0.7 ? IRON[4] : toneAt(WOOD, 0.4 + (vnoise(q.x * 0.9, q.y * 0.12, 0, 525) - 0.5) * 0.7); } }));
}

/* ------------------------------------------------------------ Grimmaul, the Kennel Beast ------------------------------------------------------------ */

const PELT = [0x14100f, 0x241d1b, 0x382e2a, 0x50433c, 0x6c5c52, 0x8c7a6c];
const pelt = (q, a, y, thick, more = 0) => { const s = shag(a * 1.3, -y, Math.max(0, q.d), thick, 531, 8.4); return s < 0 ? 0 : toneAt(PELT, s * 0.7 + 0.06 + q.ny * 0.14 + (hash3(Math.floor(a * 1.7), Math.floor(y / 5), 0, 532) - 0.5) * 0.24 + more); };
function grimmaul(parts, piece) {
  const amber = [lamp(0xffb04a), lamp(0xfff0c0)];
  const B = man(parts, piece, BUILD.grimmaul, {
    skin: PELT, shin: pawForm, hands: [clawHand(5.7, -1, 1.15), clawHand(5.7, 1, 1.15)], shell: 3,
    head: (K) => carveForm({
      K, box: [-15, 15, -7, 27, -14, 21], blend: 1.2, shell: 1.8, core: PELT[0],
      shapes: [
        ell('skull', [0, 9.4, -0.6], [6.6, 6, 7.2]), path('snout', [[0, 7.8, 4], [0, 6.6, 10], [0, 6.2, 14.6]], 3.6, 2.5), path('jaw', [[0, 2.6, 2], [0, 0.8, 7.6], [0, 0.6, 12.4]], 2.9, 1.7),
        ell('nose', [0, 7.8, 16.6], [1.7, 1.3, 1.4]), path('brow', [[-5, 11, 3.4], [-2, 10.6, 6], [0, 9.8, 6.4], [2, 10.6, 6], [5, 11, 3.4]], 1.3, 1.3),
        ...both((k) => [
          path('ear', [[k * 4.4, 13, -1.6], [k * 7.4, 18.4, -3.4], [k * 8.4, 24, -5]], 2.9, 0.4, { flat: 0.7 }), ell('ruff', [k * 5.4, 4.6, -1.4], [3.8, 5.4, 4.6]),
          horn('fang', [k * 1.9, 5, 14], [k * 0.1, -1, 0.1], 4.4, 0.95), horn('fang', [k * 1.6, 1.8, 12], [k * 0.1, 1, 0.1], 3.6, 0.8),
          ...[0, 1, 2, 3].map((i) => horn('fang', [k * 2.2, 4.8, 12 - i * 1.9], [0, -1, 0], 2, 0.62)), ...[0, 1, 2].map((i) => horn('fang', [k * 1.9, 2.4, 10.4 - i * 1.9], [0, 1, 0], 1.8, 0.55)),
        ]),
      ],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        const ax = Math.abs(x);
        if (tag === 'fang') return d > 0 ? 0 : toneAt(BONE, 0.5 + q.shape.along(x, y, z) * 0.5);
        if (tag === 'nose') return d > 0 ? 0 : HAIR[q.ny > 0.3 ? 2 : 0];
        if (tag === 'ear') return d > 0 ? 0 : q.nz > 0.35 && ax > 5.2 ? 0x6a3a34 : toneAt(PELT, 0.36 + q.ny * 0.2);
        if (z > 3.4 && y > 6.6 && y < 12) {
          const e = Math.hypot((ax - 2.9) * 0.66, y - 9 - (ax - 2.9) * 0.34);
          if (e < 0.55) return d > 0 ? 0 : amber[1];
          if (e < 1.05) return d > 0 ? 0 : amber[0];
          if (e < 1.7) return d > 0 ? 0 : HAIR[0];
        }
        // The lips drawn back off it all, and three old scars across the muzzle.
        if (z > 5 && y > 2 && y < 4.6 && (tag === 'snout' || tag === 'jaw')) return d > 0 ? 0 : y > 2.6 && y < 4 ? 0x4a0c10 : 0x7a2a2c;
        if (tag === 'snout' && z > 7) return d > 0 ? 0 : Math.abs(((z + y * 0.5) % 2.6) - 1.3) < 0.24 && x > 0 && y > 7.4 ? 0x9a6a5c : toneAt(PELT, 0.4 + q.ny * 0.3);
        return pelt(q, Math.atan2(x, z) * 7, y, tag === 'ruff' ? 1.8 : 1, tag === 'brow' ? 0.1 : z < 0 ? -0.04 : 0.06);
      },
    }),
    extra: (part, k) => (part === 'torso' ? [ell('mane', [0, 23, -3.6], [13, 7.4, 8.4]), ell('mane', [0, 15, -6.4], [9, 8, 5])] : part === 'foreArm' ? [path('cuff', [[0, -6.4, 0], [0, -9.8, 0]], 5.3, 5.3, { hard: true }), ...links('link', [k * 4, -9.4, -2], [k * 5.6, -17, -3.6], 0, 1.1)] : part === 'shin' ? [horn('spur', [0, -13, -5.4], [0, 0.6, -0.8], 3.6, 1.1)] : []),
    worn: (part, k, q, b) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'claw' || tag === 'spur') return 0;
      if (tag === 'cuff') return d > 0 ? -1 : y > -7 || y < -9.4 ? IRON[5] : steel(IRON, q, 0.04, 0x5a3420, 0.62);
      if (tag === 'link') return d > 0 ? -1 : steel(IRON, q, 0.2, 0x5a3420, 0.6);
      if (tag === 'finger' || tag === 'thumb' || tag === 'hand' || tag === 'toe' || tag === 'foot') return d > 0 ? -1 : toneAt(PELT, 0.24 + q.ny * 0.2 - q.crease * 0.2);
      const a = Math.atan2(x, z);
      if (part === 'torso') {
        // His ribs, where the mange has it: bare hide with old whip-cuts over it.
        if (q.nz > 0.25 && y > 5 && y < 19 && Math.abs(x) < 8.4 && tag !== 'mane') {
          if (d > 0) return -1;
          if (Math.abs(((y * 0.8 + x * 0.6 + 40) % 6) - 3) < 0.36 && x < 4) return 0xa87868;
          return toneAt([0x33251f, 0x4c382f, 0x684f42, 0x84685a, 0xa08474], 0.46 + q.ny * 0.24 + q.nz * 0.1 - q.crease * 0.5);
        }
        return pelt(q, a * (tag === 'mane' ? 12 : 10), y, tag === 'mane' ? 2.8 : 1.4, tag === 'mane' ? -0.1 : 0) || -1;
      }
      return pelt(q, a * b.arm, y, part === 'thigh' || part === 'upperArm' ? 2 : 1.2) || -1;
    },
  });
  // The collar the kennel-master put on it, and the length of chain it tore out of the wall.
  hang(parts.body, piece, 'collar', () => carveForm({
    K: B.K, box: [-14, 14, -26, 9, -13, 15], core: IRON[0],
    shapes: [hoop('band', [0, 0, 0.4], 9, 1.7, 'y', { h: 1.9 }), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + 0.3; return horn('spike', [Math.sin(a) * 10, 0, 0.4 + Math.cos(a) * 10], [Math.sin(a), 0.16, Math.cos(a)], 4.4, 1.2); }), hoop('ring', [0, -3.4, 11.4], 2.2, 0.8, 'z'), ...links('link', [0, -5.6, 11.6], [-3, -23, 12.4], 0, 1.35)],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? toneAt(IRON, 0.4 + q.shape.along(q.x, q.y, q.z) * 0.6) : q.tag === 'band' ? (Math.abs(q.y) > 2.4 ? IRON[5] : steel(HIDE, q, -0.06)) : steel(IRON, q, 0.14, 0x5a3420, 0.62)),
  }), 0, 24, 0);
  hangSkirt(parts, piece, 'rags', { len: 17, flare: 2, open: 0.4, layers: [{ out: 0.4, thick: 1, hem: ragged(17, 9, 9, 532), folds: 7, deep: 0.5, paint: (p) => (p.h < 2.4 ? HIDE[1] : toneAt([0x2a1014, 0x40181e, 0x5a242a], 0.5 + p.fold * 0.3)) }] });
  hangTail(parts, piece, B, { thick: 0.92, shell: 2.6, paint: (q) => pelt(q, Math.atan2(q.x, q.z) * 4, q.y - q.z * 0.6, 2.4) });
  parts.head.scale.setScalar(1.12);
}

/* ------------------------------------------------------------ Hask, the Red Headsman ------------------------------------------------------------ */

const HOOD = [0x1c0408, 0x34080e, 0x520c14, 0x74121c, 0x9a1c26, 0xbe3238];
const BRAWN = [0x4a3028, 0x6a463a, 0x8a604e, 0xaa7c66, 0xc49a82, 0xdcb8a0];
function headsman(parts, piece) {
  const B = man(parts, piece, BUILD.headsman, {
    skin: BRAWN,
    head: (K) => carveForm({
      K, box: [-12, 12, -10, 27, -14, 12], blend: 1.4, shell: 0.6, core: HOOD[0],
      shapes: [ell('hood', [0, 8.8, -0.4], [6.8, 7.4, 7.4]), ell('hood', [0, 3, 1.4], [5.6, 5, 5.8]), path('peak', [[0, 13, -2], [0, 19.6, -4], [1.6, 23.6, -7.4], [3.4, 24, -11]], 5, 0.8), path('brow', [[-5, 10.6, 4], [0, 9.4, 6.6], [5, 10.6, 4]], 1.2, 1.2), ell('drape', [0, -3.4, 0.4], [9, 4.6, 8.4]), hoop('noose', [0, -1.4, 0.8], 7, 0.95, 'y', { sq: 0.96, h: 1.1 }), path('noose', [[1.4, -2, 7.8], [2, -6, 9], [2.2, -9, 9]], 1.3, 1.1, { hard: true })],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        const ax = Math.abs(x);
        if (tag === 'noose') return Math.floor((Math.atan2(x, z) * 5 + y * 0.9 + 60) * 1.2) % 2 ? 0xb89a62 : 0x8a6e40;
        if (tag === 'drape' && y < -5.4 + Math.sin(Math.atan2(x, z) * 9) * 1.1) return 0;
        if (z > 3) {
          const e = Math.hypot((ax - 2.7) * 0.78, y - 8.2 - (ax - 2.7) * 0.3);
          if (e < 0.5) return lamp(GORE[5]);
          if (e < 0.95) return lamp(GORE[3]);
          if (e < 1.8) return 0x0c0406;
          // Its mouth is a row of stitches.
          if (Math.abs(y - 2.4) < 0.4 && ax < 3.4) return 0x0c0406;
          if (Math.abs(y - 2.4) < 1.4 && ax < 3.4 && Math.abs(((x + 30.8) % 1.6) - 0.8) < 0.26) return LINEN[3];
        }
        if (ax < 0.32 && y > 9 && z > 0) return HOOD[0];
        return cloth(HOOD, q, tag === 'peak' ? 0.04 : 0, 7);
      },
    }),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (part === 'torso') {
        const w = band(q, 0, 5, HIDE, { th: 1.9, stud: IRON[5], studs: 3.4 });
        if (w) return w;
        // The apron: thick hide to the breastbone, and what it has kept off him.
        if (q.nz > 0.1 && y < 19.4 && Math.abs(x) < 9.4 - Math.max(0, y - 11) * 0.55) {
          if (d > 1.2) return -1;
          if (y > 18.4 || Math.abs(x) > 8.5 - Math.max(0, y - 11) * 0.55) return HIDE[4];
          const s = vnoise(x * 0.32, y * 0.3, 0, 541) - Math.abs(y - 9) * 0.012;
          return s > 0.6 ? toneAt(GORE, s > 0.72 ? 0.12 : 0.28) : leather(HIDE, x * 1.2, y, 2);
        }
        if (Math.abs(Math.abs(x) - 6.6 - (y - 19) * 0.36) < 1.1 && y > 18.6) return d > 1 ? -1 : HIDE[3];
        // Tallies: five and five and five, cut in his own shoulder.
        if (q.nz > 0.1 && y > 17 && y < 22 && x > 7.6 && Math.abs(((x + 40) % 1.5) - 0.75) < 0.24) return d > 0 ? -1 : 0x5a2420;
        return 0;
      }
      if (part === 'upperArm') return band(q, -10.6, -7.6, HIDE, { stud: IRON[5] });
      if (part === 'foreArm' && limb(q)) return y < -1.2 && y > -11.6 ? (d > 0.9 ? -1 : q.nz > 0.6 && Math.abs(((y + 40) % 2.2) - 1.1) < 0.36 ? BONE[3] : leather(HIDE, Math.atan2(x, z) * 6, y, Math.min(-1.2 - y, y + 11.6))) : 0;
      if (part === 'foreArm' && (tag === 'hand' || tag === 'finger' || tag === 'thumb')) return d > 0.3 ? -1 : lit(HIDE, q, -0.16);
      if (part === 'thigh') return d > 0.5 ? -1 : cloth([0x1a1418, 0x2a2026, 0x3c3036, 0x50424a], q, 0, 5);
      if (part === 'shin') return y > -14 ? lames(q, -13.4, 0.6, 3, IRON, { spots: 0x4a2018, th: 1.1 }) : 0;
      return 0;
    },
  });
  hangSkirt(parts, piece, 'apron', { len: 33, flare: 3.4, open: 0, layers: [
    { out: 1.2, thick: 1.2, hem: (a) => (Math.abs(a) < 0.95 ? 30 - Math.abs(a) * 3 : 0), folds: 5, deep: 0.7, paint: (p) => { if (Math.abs(p.a) > 0.87 || p.hem < 1) return HIDE[4]; const s = vnoise(p.x * 0.3, p.h * 0.2, p.a, 542) + p.t * 0.12; return s > 0.62 ? toneAt(GORE, s > 0.74 ? 0.1 : 0.28) : leather(HIDE, p.x * 1.2, p.h, 2); } },
    { out: 0, thick: 1.1, hem: ragged(25, 11, 8, 543), folds: 8, deep: 0.6, paint: (p) => toneAt(HOOD, 0.4 + p.fold * 0.24 - p.t * 0.16) },
  ] });
  shoulders(parts, piece, B, (k) => (k > 0 ? spaulder(B.K, k, 7, IRON, { n: 3, horns: 3, hornRamp: IRON, spots: 0x5a1a1a }) : spaulder(B.K, k, 6, HIDE, { n: 2, trim: HIDE[5] })));
  // The last three, by the hair.
  hang(parts.body, piece, 'heads', charm(1.5, [-7, 7, -21, 2, -5, 6], [path('hair', [[0, 1, 0], [-2.4, -5, 1]], 0.8, 1.2), path('hair', [[0, 1, 0], [2.6, -8, 0.4]], 0.8, 1.2), ...skull([-2.4, -8, 1], 3.2), ...skull([2.8, -13, 0.6], 3.2)], (q) => (q.tag === 'hair' ? (q.d > 0 ? 0 : HAIR[q.nz > 0 ? 3 : 1]) : q.y > -10.4 && q.x < 0.8 ? skullPaint(q, [-2.4, -8, 1], 3.2, { ramp: DEADSKIN }) : skullPaint(q, [2.8, -13, 0.6], 3.2)), BONE[0]), -(B.W * 0.92), 1, 5);
  parts.sword.add(piece('axe', () => {
    const L = 46;
    return carveForm({
      K: B.K, box: [-6, 6, -20, L + 15, -14, 19], shell: 0.5, blend: 0.6, core: IRON[0], skin: 1.6,
      shapes: [...haft(-18, L + 6, 1.7, [L - 8, 20, -15]), slab('head', [0, L, 6], [1.6, 14, 12], 0.2), slab('beak', [0, L, -6], [1.6, 5, 7], 0.2), horn('spike', [0, L + 6, 0], [0, 1, 0], 9, 1.9), ell('eye', [0, L, 0], [2.8, 4.6, 3.2], { hard: true })],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (tag === 'haft' || tag === 'collar') return haftPaint(q, HIDE, IRON, HOOD);
        if (tag !== 'eye' && tag !== 'spike' && Math.hypot(x, z) < 1.7) return haftPaint(q, HIDE, IRON, HOOD);
        if (d > 0) return 0;
        if (tag === 'eye') return steel(IRON, q, 0.1);
        if (tag === 'spike') return toneAt(IRON, 0.5 + q.shape.along(x, y, z) * 0.5);
        const v = y - L;
        if (tag === 'beak') return z < -11 + Math.abs(v) * 1.5 ? 0 : z < -9.6 + Math.abs(v) * 1.5 ? IRON[5] : steel(IRON, q);
        // The great crescent: its edge an arc, its back scooped to the eye.
        const r = Math.hypot(v, z + 1);
        if (r > 17 || (z < 8 && Math.abs(v) > 3.4 + Math.max(0, z) ** 1.5 * 0.42)) return 0;
        const e = 17 - r;
        if (Math.abs(x) > 0.36 + e * 0.34) return 0;
        if (e < 1.7) return IRON[6];
        if (e < 5 && vnoise(v * 0.4, z * 0.3, 1, 544) > 0.56) return GORE[e < 3 ? 2 : 1];
        if (Math.abs(Math.hypot(v, z - 7) - 2.6) < 0.5 || (Math.abs(v) < 0.4 && z > 2 && z < 12)) return lamp(GORE[3]);
        return steel(IRON, q, -0.04);
      },
    });
  }));
  throws(parts, piece, 'block', () => carveForm({ K: 1.3, box: [-11, 11, -10, 10, -9, 9], core: WOOD[0], shapes: [slab('block', [0, 0, 0], [9.4, 8, 7.4], 1), ...both((k) => hoop('band', [k * 6.6, 0, 0], 9, 0.8, 'x', { sq: 0.94 }))], paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? steel(IRON, q) : q.ny > 0.5 && Math.hypot(q.x, q.z - 5) < 4 ? GORE[1] : q.ny > 0.5 && Math.abs(((q.x * 0.9 + q.z * 0.3 + 40) % 3) - 1.5) < 0.24 ? GORE[2] : toneAt(WOOD, 0.4 + (vnoise(q.x * 0.2, q.y * 1.2, q.z * 1.2, 545) - 0.5) * 0.7)) }));
}

/* ------------------------------------------------------------ Ser Corvin, the Headless ------------------------------------------------------------ */

const RAVEN = [0x0c0f16, 0x171c28, 0x252d3e, 0x3a4660, 0x5a6a8a, 0x8a9cbc, 0xc4d2e6];
const feather = (ramp, u, v, seed) => { const row = Math.floor(v / 3.4); const f = v / 3.4 - row; const c = (u / 2.4 + (row % 2) * 0.5 + 40) % 1; return f > 0.84 ? ramp[0] : Math.abs(c - 0.5) < 0.09 ? toneAt(ramp, 0.62) : toneAt(ramp, 0.2 + f * 0.26 + hash3(Math.floor(u / 2.4 + (row % 2) * 0.5), row, 0, seed) * 0.2); };
/** A knight's harness on every part of him: `trim` along its edges, `mark(q, part)` what is worked into it. */
export function harness(ramp, trim, { mark = () => 0, spots = 0, waist = HIDE, knee = 1, gaunt = 5 } = {}) {
  return (part, k, q) => {
    const { x, y, z, d, tag } = q;
    if (part === 'torso') {
      const w = band(q, -0.4, 3.8, waist, { th: 1.7, stud: trim, studs: 3.6 });
      if (w) return w;
      const own = mark(q, part, k);
      if (own) return own;
      if (y < 9 && y > 3.6) return lames(q, 3.8, 9, 2, ramp, { lip: trim, spots });
      if (d > 0.9) return -1;
      // The breastplate comes to a keel down the middle of it.
      if (q.nz > 0.3 && Math.abs(x) < 0.5 && y < 21) return toneAt(ramp, 0.95);
      if (Math.abs(y - 21.4 + Math.abs(x) * 0.14) < 0.5 && q.nz > 0) return trim;
      return y > 22 && tag !== 'trap' && tag !== 'front' ? steel(ramp, q, -0.16, spots) : steel(ramp, q, 0.02, spots);
    }
    const own = mark(q, part, k);
    if (own) return own;
    if (part === 'upperArm') return lames(q, -11, 2, 3, ramp, { lip: trim, spots }) || (d > 0.3 ? -1 : cloth(IRON, q, -0.1, 14));
    if (part === 'foreArm') {
      if (!limb(q)) return d > 0.5 ? -1 : (tag === 'finger' || tag === 'thumb') && ((q.shape.along(x, y, z) * gaunt) % 1) < 0.22 ? ramp[0] : steel(ramp, q, 0.06, spots);
      if (y > -1.4) return d > 0.3 ? -1 : cloth(IRON, q, -0.1, 14);
      return d > 1 ? -1 : y > -2.4 || y < -10.6 ? trim : steel(ramp, q, 0.04, spots);
    }
    if (part === 'thigh') return q.nz > -0.3 && y < -2 && y > -17 ? (d > 0.9 ? -1 : y > -2.8 || y < -16.2 ? trim : steel(ramp, q, 0, spots)) : d > 0.3 ? -1 : cloth(IRON, q, -0.12, 14);
    if (tag === 'knee') return d > 1.1 ? -1 : Math.abs(y) < 0.4 ? trim : steel(ramp, q, 0.1 * knee, spots);
    if (tag === 'boot' || tag === 'sole') return d > 0.4 ? -1 : Math.abs((((z + 40) % 2.6)) - 1.3) < 0.26 ? ramp[0] : steel(ramp, q, 0, spots);
    return d > 0.9 ? -1 : y < -17 || (q.nz > 0.5 && Math.abs(x) < 0.45) ? toneAt(ramp, 0.95) : steel(ramp, q, 0, spots);
  };
}

function sercorvin(parts, piece) {
  const SKULL = [0, 6, 0];
  const B = man(parts, piece, BUILD.sercorvin, {
    skin: RAVEN,
    // Where a head should be there is a cut, and a light coming up out of it.
    head: (K) => carveForm({
      K, box: [-12, 12, -8, 25, -12, 12], blend: 0.8, core: RAVEN[0],
      shapes: [hoop('rim', [0, -1.4, 0], 5.6, 1.3, 'y', { h: 1.9 }), hoop('rim', [0, 1.6, -0.4], 6.6, 0.8, 'y', { h: 2.2 }), ell('stump', [0, -2, 0], [4.8, 2, 4.8]), ...both((k) => path('wingtip', [[k * 6, 1, -1], [k * 8.6, 5, -3.6], [k * 9, 9.6, -7]], 1.4, 0.3, { hard: true, flat: 0.7 })), tongue(0, -1, 0, 21, 3.6, 0.8, -3, 1), tongue(-2.4, -1, 1, 15, 2.4, -1.6, -1, 2), tongue(2.6, -1, 0.4, 16, 2.4, 2, -2, 3), tongue(0, -1, -2.6, 14, 2.4, -0.6, -4, 4), tongue(0.4, -1, 2.6, 11, 2, 0.4, 1, 5)],
      paint: (q) => (q.tag === 'flame' ? fire(SOUL, q, -0.04) : q.d > 0 ? 0 : q.tag === 'stump' ? lamp(SOUL[4]) : q.tag === 'wingtip' ? toneAt(RAVEN, 0.2 + q.shape.along(q.x, q.y, q.z) * 0.6) : Math.abs(q.y - 3) < 0.6 ? SILVER[4] : steel(RAVEN, q, 0.04)),
    }),
    worn: harness(RAVEN, SILVER[4], { waist: RAVEN, mark: (q, part) => {
      if (part !== 'torso' || q.nz < 0.2 || q.d > 0.9) return 0;
      // A raven with its wings spread, in silver.
      const x = Math.abs(q.x);
      const y = q.y - 15.4;
      if ((x < 1.2 && y > -4 && y < 3.6 - x) || (x < 7.4 && Math.abs(y - x * 0.46 - 0.4) < 1.3 - x * 0.12) || (x > 1 && x < 6 && Math.abs(((x * 1.2 + y * 0.4 + 40) % 1.7) - 0.85) < 0.32 && y < x * 0.44 && y > -3.2 + x * 0.36) || (Math.abs(q.x - 1.1) < 1.2 && Math.abs(y - 3.8) < 0.5)) return SILVER[4];
      return 0;
    } }),
  });
  hangSkirt(parts, piece, 'surcoat', { len: 31, flare: 4, open: 1, layers: [
    { out: 1.3, thick: 1.2, hem: (a) => (Math.abs(((a * 3.2 + 40) % 1) - 0.5) < 0.42 ? 12 : 0), paint: (p) => (p.hem < 0.9 ? SILVER[4] : p.h < 1.4 ? SILVER[2] : steelFlat(RAVEN, p.a * 9, p.h)) },
    { out: -0.2, thick: 1.1, hem: ragged(31, 13, 9, 551), folds: 9, deep: 0.8, paint: (p) => (p.hem < 0.9 ? lamp(SOUL[1]) : toneAt([0x101820, 0x1a2834, 0x263a48, 0x365060], 0.42 + p.fold * 0.26 - p.t * 0.16)) },
  ] });
  // Raven's wings on the shoulders of it.
  shoulders(parts, piece, B, (k) => spaulder(B.K, k, 6.4, RAVEN, { n: 3, trim: SILVER[4], shapes: [0, 1, 2, 3].map((i) => path('plume', [[k * 2, 3 - i * 0.6, -2 - i * 0.6], [k * (8 + i), 7.4 - i * 2.4, -4 - i * 0.6], [k * (13.6 - i * 0.6), 9.6 - i * 4, -8 - i * 0.6]], 2, 0.5, { hard: true, flat: 0.8 })), more: (q) => (q.tag === 'plume' ? (q.d > 0 ? -1 : Math.abs(q.crease) > 0.7 ? RAVEN[0] : toneAt(RAVEN, 0.2 + q.shape.along(q.x, q.y, q.z) * 0.3 + q.ny * 0.2)) : 0) }));
  parts.cape = hang(parts.body, piece, 'cape', () => cape(1.35, B.D, { w0: 11, w1: 19, len: 50, folds: 4, hem: (u) => 13 * hash3(Math.floor(u * 7 + 20), 0, 0, 552) * Math.abs(((u * 7 + 20) % 1) - 0.5) * 2, outer: (p) => (p.hem < 1 ? lamp(SOUL[1]) : p.t < 0.62 ? feather(RAVEN, p.x, p.h, 553) : toneAt(RAVEN, 0.16 + p.fold * 0.12)), inner: (p) => toneAt([0x0a2a2c, 0x0e3c3e, 0x145052], 0.5 + p.fold * 0.4) }), 0, 23, 0);
  holds(parts, piece, 'skull', () => carveForm({
    K: 1.7, box: [-8, 8, -2, 18, -9, 8], blend: 1, core: SOUL[2], shapes: [...skull(SKULL, 4.6), ...both((k) => path('horned', [[k * 3.6, 8, -1], [k * 6, 11, -3], [k * 6.4, 14, -6]], 1, 0.3, { hard: true })), tongue(0, 8, -1.4, 9, 2.4, 0.6, -2, 6), tongue(-2, 7, -1.6, 6, 1.7, -1, -1.6, 7), tongue(2, 7, -1.4, 6.6, 1.7, 1.4, -1.6, 8)],
    paint: (q) => (q.tag === 'flame' ? fire(SOUL, q) : q.tag === 'horned' ? (q.d > 0 ? 0 : SILVER[3]) : skullPaint(q, SKULL, 4.6, { eye: lamp(SOUL[2]), heart: lamp(SOUL[4]) })),
  }), 0, -22, 1);
  parts.flame = parts.head;
  throws(parts, piece, 'thrown', () => carveForm({ K: 1.4, box: [-10, 10, -9, 17, -10, 10], blend: 1, core: SOUL[2], shapes: [...skull([0, 0, 0], 6.4), ...[0, 1, 2, 3, 4].map((i) => tongue(Math.sin(i * 1.3) * 3.6, 2, Math.cos(i * 1.3) * 3.6 - 1, 13, 2.4, Math.sin(i * 1.3) * 2, -2, i + 9))], paint: (q) => (q.tag === 'flame' ? fire(SOUL, q) : skullPaint(q, [0, 0, 0], 6.4, { eye: lamp(SOUL[2]), heart: lamp(SOUL[4]) })) }));
  parts.sword.add(piece('rider', () => sword(B.K, {
    L: 60, thick: 1.2, zpad: 9, ramp: RAVEN, edge: SILVER[5], grip: RAVEN, wide: (t) => { const w = t > 0.9 ? (1 - t) * 34 : 3.4 - t * 0.9 + 0.7 * Math.sin(t * 3.1); return [-w, w]; },
    flat: (t, z, x) => (Math.abs(z) < 0.62 && t < 0.86 ? (Math.abs(x) > 0.7 ? lamp(SOUL[t < 0.4 ? 3 : 2]) : lamp(SOUL[4])) : Math.abs(z) < 1.1 && t < 0.88 ? RAVEN[0] : 0),
    guard: [...both((k) => path('quill', [[0, 9, 0], [0, 10.4, k * 4], [0, 14.6, k * 8]], 1.8, 0.4, { hard: true })), ell('boss', [0, 9.6, 0], [2.2, 2.4, 2.4], { hard: true })],
    hilt: (q) => (q.d > 0 ? 0 : q.tag === 'boss' ? (Math.hypot(q.y - 9.6, q.z) < 1.2 ? lamp(SOUL[3]) : SILVER[3]) : steel(SILVER, q)),
  })));
}
const steelFlat = (ramp, u, v) => toneAt(ramp, 0.44 + (vnoise(u * 0.34, v * 0.34, 0, 502) - 0.5) * 0.4);

/* ------------------------------------------------------------ Countess Isaura, the Red Bath ------------------------------------------------------------ */

const GOWN = [0x26040c, 0x460814, 0x6c0e1e, 0x94162a, 0xbc2a3c, 0xe05a60];
const BLACKLACE = [0x0a0609, 0x160e14, 0x261a22, 0x3a2a34];
/** A lady's hair, dressed high: coils of it, and what is stuck through them. */
const coil = (k) => path('hair', [[k * 3.6, 12, -2], [k * 6.6, 16.4, -3], [k * 6.4, 21.6, -4.6], [k * 3, 23, -5.4]], 3.1, 2.2);
function countess(parts, piece) {
  const B = man(parts, piece, BUILD.countess, {
    skin: PALE, nail: GOWN, hands: [clawHand(2.8, -1, 1.3), undefined],
    head: (K) => carveForm({
      K, box: [-15, 15, -5, 31, -13, 11], blend: 0.9, core: PALE[1],
      shapes: [
        ...faceShapes({ w: 0.84, jaw: 0.84, nose: 0.8, brow: 0.6, ears: 1.6 }), ell('hair', [0, 11.4, -2.6], [5.6, 5.8, 6.4]), coil(-1), coil(1), ell('hair', [0, 17, -5.6], [5, 5.4, 4.4]), path('hair', [[0, 6, -6.4], [0, -2, -7.6]], 3.6, 1.6),
        hoop('tiara', [0, 13.4, -1], 5.6, 0.62, 'y', { sq: 1.1 }), ...[-2, -1, 0, 1, 2].map((i) => horn('tiara', [i * 2, 13.6, 4.6 - Math.abs(i) * 0.9], [i * 0.12, 1, -0.1], 7 - Math.abs(i) * 1.5, 0.8)), ell('gem', [0, 14.2, 5.2], [1.1, 1.3, 0.9], { hard: true }),
        ...both((k) => [path('drop', [[k * 4.6, 5.6, 0], [k * 4.8, 1.4, 0.4]], 0.5, 0.8, { hard: true }), path('pin', [[k * 2, 19, -4], [k * 12, 24, -6]], 0.42, 0.42, { hard: true }), ell('gem', [k * 12.4, 24.2, -6], 1.1, { hard: true })]),
      ],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        if (tag === 'hair') return toneAt(HAIR, 0.3 + q.ny * 0.24 + (Math.sin(Math.atan2(x, z) * 13 + y * 0.7) > 0.5 ? 0.22 : 0) - q.crease * 0.2);
        if (tag === 'gem' || tag === 'drop') return lamp(GORE[q.ny > 0.2 ? 4 : 3]);
        if (tag === 'tiara' || tag === 'pin') return toneAt(GOLD, 0.6 + q.ny * 0.3);
        // One red tear, drawn on.
        if (z > 3 && x > 1.7 && x < 2.5 && y > 3.4 && y < 6.8) return GORE[3];
        return face(q, PALE, { eye: [lamp(GORE[3]), lamp(GORE[5])], mouth: GORE[2], rim: 0x5a2436, brows: HAIR[1], tilt: 0.34 });
      },
    }),
    extra: (part, k) => (part === 'torso' ? [...both((s) => ell('bust', [s * 3.2, 16.4, 3.8], [3, 3, 2.8]))] : part === 'upperArm' ? [ell('puff', [k * 0.6, -1.4, 0], [4.6, 5.4, 4.8])] : part === 'foreArm' && k > 0 ? [] : part === 'foreArm' ? [] : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (part === 'torso') {
        if (tag === 'neck' || y > 20.6 - (q.nz > 0 ? Math.max(0, 5 - Math.abs(x)) * 0.5 : 0)) return 0;
        if (d > 0.8) return -1;
        const w = band(q, 2.4, 4.4, GOLD, { th: 1.2 });
        if (w) return w;
        // Laced up the front in black, over boning.
        if (q.nz > 0.3 && Math.abs(x) < 1.9 && y < 16) return Math.abs(Math.abs(x) - Math.abs(((y + 40) % 2.6) - 1.3) * 1.2) < 0.36 ? GOLD[4] : BLACKLACE[1];
        if (Math.abs(((Math.atan2(x, z) * 5 + 40) % 1.4) - 0.7) < 0.1 && y < 15) return GOWN[4];
        return cloth(GOWN, q, 0.02, 7);
      }
      if (part === 'upperArm') return tag === 'puff' ? (d > 0.4 ? -1 : Math.abs(((Math.atan2(x, z) * 3 + 40) % 1) - 0.5) < 0.16 ? BLACKLACE[1] : cloth(GOWN, q, 0.08, 6)) : d > 0.3 ? -1 : cloth(GOWN, q, 0, 5);
      if (part === 'foreArm') return limb(q) && y > -10 ? (d > 0.35 ? -1 : y < -9.2 || Math.abs(((y + x + 60) % 2.2) - 1.1) < 0.24 || Math.abs(((y - x + 60) % 2.2) - 1.1) < 0.24 ? BLACKLACE[2] : BLACKLACE[0]) : tag === 'claw' ? 0 : (tag === 'finger' ? (d > 0 ? -1 : lit(PALE, q, -q.shape.along(x, y, z) * 0.5)) : 0);
      return d > 0 ? -1 : lit(BLACKLACE, q);
    },
  });
  // The gown: it goes dark and wet from the knee, and it never dries.
  hangSkirt(parts, piece, 'gown', { len: 43, flare: 12, open: 0.05, layers: [
    { out: 1, thick: 1, hem: (a) => (Math.abs(a) > 0.52 ? 30 - Math.abs(Math.sin(a * 4)) * 5 : 0), folds: 6, deep: 1.4, paint: (p) => (p.hem < 1 ? GOLD[4] : p.hem < 1.8 ? GOLD[1] : toneAt(GOWN, 0.5 + p.fold * 0.24 - p.t * 0.1)) },
    { out: -0.6, thick: 1.1, hem: (a) => 43 - Math.abs(Math.sin(a * 6.5)) * 1.6, folds: 9, deep: 1.5, paint: (p) => { const wet = 22 + Math.sin(p.a * 7) * 3 + Math.sin(p.a * 17) * 1.4; return p.h > wet ? (p.fold > 0.7 ? lamp(GORE[2]) : GOWN[p.fold > 0 ? 1 : 0]) : toneAt(BLACKLACE, 0.5 + p.fold * 0.4 + (Math.abs(((p.a * 9 + p.h * 0.4 + 60) % 2) - 1) < 0.16 ? 0.4 : 0)); } },
  ] });
  // A collar like an open fan, black ribs and red web.
  hang(parts.body, piece, 'collar', () => carveForm({
    K: B.K, box: [-19, 19, -4, 24, -14, 7], shell: 0.2, core: GOWN[0], shapes: Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 0.33; return path(i % 2 ? 'web' : 'rib', [[Math.sin(a) * 6, -2, -Math.cos(a) * 4.6 + 1], [Math.sin(a) * 11, 8, -Math.cos(a) * 8 + 1.4], [Math.sin(a) * 16.4, 19 - Math.abs(i - 4) * 1.5, -Math.cos(a) * 10 + 1]], 2, 2.6, { hard: true, flat: 1.5 }); }),
    paint: (q) => { if (q.d > 0.2) return 0; const t = q.shape.along(q.x, q.y, q.z); return t > 0.94 ? GOLD[4] : q.tag === 'rib' ? toneAt(BLACKLACE, 0.4 + t * 0.4) : q.nz > 0 ? toneAt(GOWN, 0.4 + t * 0.4) : toneAt(GOWN, 0.2 + t * 0.2); },
  }), 0, 21, -0.6);
  hang(parts.body, piece, 'jewel', charm(1.8, [-7, 7, -8, 6, -4, 4], [path('string', [[-5, 4, -1], [-3, -1, 1], [0, -3, 1.4], [3, -1, 1], [5, 4, -1]], 0.6, 0.6, { hard: true }), ell('gem', [0, -4.6, 1.6], [1.7, 2.2, 1.1], { hard: true })], (q) => (q.d > 0 ? 0 : q.tag === 'gem' ? lamp(GORE[q.ny > 0.1 ? 4 : 3]) : GOLD[4]), GORE[2]), 0, 20, B.D - 0.6);
  // A sickle of blood, held in the shape of glass.
  parts.sword.add(piece('sickle', () => sword(B.K, {
    L: 50, thick: 0.9, zpad: 17, ramp: GORE, edge: lamp(GORE[5]), grip: BLACKLACE, pommel: 1.7, wide: (t) => { const c = Math.sin(t * 2.5) * 9.4 - t * t * 13; const w = 0.4 + (1 - t) ** 0.7 * 3.2; return [c - w, c + w * 0.8]; },
    flat: (t, z, x, e) => (e < 0.8 ? 0 : lampAt(GORE.slice(1, 5), 0.2 + t * 0.5 + (vnoise(z * 0.6, t * 14, 0, 561) - 0.5) * 0.5)),
    guard: [path('vine', [[0, 8.4, -5], [0, 10, -1], [0, 9.4, 4], [0, 13, 7]], 1.1, 0.4, { hard: true }), ell('gem', [0, 9.6, 0], [1.7, 1.7, 1.9], { hard: true })], hilt: (q) => (q.d > 0 ? 0 : q.tag === 'gem' ? lamp(GORE[4]) : toneAt(GOLD, 0.5 + q.ny * 0.3)),
  })));
}

/* ------------------------------------------------------------ Vorgrath, the Weeping Gargoyle ------------------------------------------------------------ */

const STONE = [0x23262e, 0x383c46, 0x525764, 0x6e7482, 0x8c92a0, 0xaeb4c0];
const MOSS = [0x24321c, 0x3a4c2a, 0x546a3a];
const crackAt = plates(6.4, 571);
/** Carved stone: chiselled flats, cracks with the lake's light in them, moss where the rain sits. */
const masonry = (q, more = 0) => {
  if (q.d > 0) return 0;
  const p = crackAt(q.x, q.y, q.z);
  if (p.edge < 0.24) return p.id > 0.7 ? lamp(TIDE[2]) : STONE[0];
  if (q.ny > 0.45 && vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 572) > 0.52) return toneAt(MOSS, 0.4 + q.ny * 0.4);
  return toneAt(STONE, 0.42 + q.ny * 0.26 + q.nz * 0.12 + more + (p.id - 0.5) * 0.16 - q.crease * 0.4);
};
function vorgrath(parts, piece) {
  const B = man(parts, piece, BUILD.vorgrath, {
    skin: STONE, nail: STONE, shin: pawForm, hands: [clawHand(6, -1, 1.05), clawHand(6, 1, 1.05)],
    head: (K) => carveForm({
      K, box: [-19, 19, -8, 29, -13, 15], blend: 1, core: STONE[0],
      shapes: [
        ell('skull', [0, 9, -0.6], [6.4, 6.4, 6.8]), ell('snout', [0, 5.4, 5.4], [4.2, 3.2, 4]), path('jaw', [[-5.6, 3.4, 0], [-4.4, -0.8, 4.6], [0, -1.8, 8], [4.4, -0.8, 4.6], [5.6, 3.4, 0]], 2.1, 2.1), path('brow', [[-6.6, 11, 2.6], [-3.2, 11.4, 6.4], [0, 9.2, 8], [3.2, 11.4, 6.4], [6.6, 11, 2.6]], 1.6, 1.6),
        ell('nose', [0, 7.4, 8.8], [1.9, 1.3, 1.2]), ...both((k) => [
          path('horn', [[k * 4.8, 13, -0.4], [k * 9.4, 17, -2], [k * 12.6, 21, 0.4], [k * 13, 26, 4.4]], 2.5, 0.5, { hard: true }), path('horn', [[k * 5.6, 9.4, -2], [k * 10, 9.6, -4.6], [k * 14, 8, -4]], 1.7, 0.4, { hard: true }),
          path('ear', [[k * 6, 7, -1], [k * 10, 7, -3.4], [k * 14, 9, -6]], 1.8, 0.4, { flat: 0.6 }), horn('fang', [k * 2.6, -0.4, 7.4], [k * 0.2, 1, 0.1], 5, 0.95), horn('fang', [k * 1.4, 3.4, 8.4], [0, -1, 0], 2.8, 0.7), ell('cheek', [k * 4.4, 5.6, 3.4], [1.9, 1.6, 2.2]),
        ]),
        ...[-1, 0, 1].map((i) => path('beard', [[i * 2.2, -2, 6.4], [i * 2.6, -6.6 + Math.abs(i), 6.8]], 1.2, 0.5, { hard: true })),
      ],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        const ax = Math.abs(x);
        if (tag === 'fang') return toneAt(STONE, 0.8);
        if (z > 3.4) {
          const e = Math.hypot((ax - 3) * 0.74, y - 8.6 - (ax - 3) * 0.24);
          if (e < 0.7) return lamp(TIDE[4]);
          if (e < 1.2) return lamp(TIDE[2]);
          if (e < 1.8) return STONE[0];
          // It has wept so long there are channels worn down its face.
          if (Math.abs(ax - 3.2 - (8 - y) * 0.06) < 0.62 && y < 8 && y > -1) return Math.abs(ax - 3.2 - (8 - y) * 0.06) < 0.3 ? lamp(TIDE[3]) : TIDE[1];
          if (Math.abs(y - 2.2) < 0.9 && ax < 3.8) return STONE[0];
        }
        return masonry(q, tag === 'brow' ? 0.1 : tag === 'horn' ? -0.12 : 0);
      },
    }),
    extra: (part, k) => (part === 'torso' ? [0, 1, 2, 3].map((i) => horn('spur', [0, 6 + i * 4.6, -8.2], [0, 0.4, -0.9], 4.6, 1.6)) : part === 'foreArm' ? [horn('spur', [0, -0.8, -3], [0, 0.4, -0.9], 5.4, 1.5)] : part === 'thigh' ? [ell('plate', [k * 2, -8, 2.4], [4.6, 7, 4.6], { hard: true })] : []),
    worn: (part, k, q) => {
      if (q.tag === 'claw') return q.d > 0 ? -1 : toneAt(STONE, 0.1 + q.shape.along(q.x, q.y, q.z) * 0.3);
      // The mason's mark, a drop in a ring, over its heart.
      if (part === 'torso' && q.nz > 0.3 && q.d <= 0) { const r = Math.hypot(q.x, q.y - 17.4); if (Math.abs(r - 3) < 0.4 || (Math.abs(q.x) < 1.1 - Math.max(0, q.y - 17) * 0.45 && q.y > 15.8 && q.y < 19.6)) return lamp(TIDE[2]); }
      return masonry(q) || -1;
    },
  });
  hangSkirt(parts, piece, 'frieze', { len: 20, flare: 2.6, open: 0, layers: [{ out: 0.6, thick: 1.6, hem: (a) => { const u = Math.abs((((a * 2.2 + 40) % 1) + 1) % 1 - 0.5); return u < 0.44 ? 17 - u * 12 : 0; }, paint: (p) => (p.h < 2.4 ? STONE[Math.floor(p.a * 7 + 40) % 2 ? 4 : 1] : p.hem < 1 ? STONE[5] : vnoise(p.a * 4, p.h * 0.3, 0, 573) > 0.62 ? MOSS[1] : steelFlat(STONE, p.a * 9, p.h)) }] });
  hangWings(parts, piece, B, {
    bone: (q) => masonry(q, -0.06), claw: (q) => toneAt(STONE, 0.7),
    webOf: (q, w) => { const vein = Math.abs(Math.sin(w.s * Math.PI * 3)); return w.edge < 3.4 * hash3(Math.floor(w.s * 7), 0, 0, 574) && w.t > 0.5 ? 0 : w.edge < 1 ? STONE[4] : vein < 0.14 ? STONE[4] : vnoise(q.x * 0.2, q.y * 0.2, 0, 575) > 0.68 ? MOSS[1] : toneAt(STONE, 0.24 + w.t * 0.14 + (vnoise(q.x * 0.3, q.y * 0.3, 1, 576) - 0.5) * 0.4); },
  });
  hangTail(parts, piece, B, { paint: (q) => (q.tag === 'spur' ? (q.d > 0 ? 0 : toneAt(STONE, 0.7)) : masonry(q)), extra: (i, v, r) => (i === 3 ? [...both((k) => path('spur', [[0, v[1] * 0.8, v[2] * 0.8], [k * 4.6, v[1], v[2] - 1]], 1.6, 0.4, { hard: true })), horn('spur', [0, v[1], v[2] + 1], [0, 0, -1], 7, 1.7)] : [horn('spur', [0, v[1] * 0.5 + r * 0.6, v[2] * 0.5], [0, 0.9, -0.5], r * 1.3, r * 0.4)]) });
  shoulders(parts, piece, B, (k) => spaulder(B.K, k, 6.4, STONE, { n: 2, horns: 2, spots: MOSS[1] }));
  parts.head.scale.setScalar(1.12);
}

/* ------------------------------------------------------------ Doctor Malachai Thorne ------------------------------------------------------------ */

const WAX = [0x0c0e0d, 0x181c1a, 0x272e2a, 0x3a443e, 0x505c54, 0x6c7a70];
function doctorthorne(parts, piece) {
  const BEAK = [[0, 6.6, 4], [0, 5.8, 10], [0, 3.4, 15.4], [0, -0.6, 19]];
  const B = man(parts, piece, BUILD.doctorthorne, {
    skin: WAX,
    head: (K) => carveForm({
      K, box: [-15, 15, -9, 26, -14, 21], blend: 1, core: WAX[0], shell: 0.3,
      shapes: [ell('hood', [0, 8, -1], [6.2, 7.4, 6.8]), ell('hood', [0, -2, -0.4], [8.4, 5.4, 7]), path('beak', BEAK, 3.9, 0.7), ...both((k) => hoop('lens', [k * 3, 8.4, 5], 1.9, 0.62, 'z')), ...both((k) => ell('glass', [k * 3, 8.4, 4.8], [1.7, 1.7, 0.9])), ell('brim', [0, 13.4, -0.8], [12.4, 1, 12.4], { rot: [0.05, 0, -0.05], hard: true }), slab('crown', [0, 18.4, -1], [5.4, 5.4, 5.4], 1.6), hoop('sash', [0, 14.8, -1], 5.7, 0.9, 'y', { h: 1.4 }), path('quill', [[5, 15, -2], [9, 21, -5], [9.6, 25, -9]], 1, 0.3, { hard: true, flat: 1.6 })],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > (tag === 'brim' ? 0.2 : 0)) return 0;
        if (tag === 'glass') return lampAt(BILE, 0.5 + q.ny * 0.3 + (x > 0 ? 0.1 : 0));
        if (tag === 'lens') return toneAt(GOLD, 0.56 + q.ny * 0.3);
        if (tag === 'beak') {
          const t = q.shape.along(x, y, z);
          if (t > 0.9) return SILVER[3];
          if (Math.abs(x) < 0.34 && q.ny > 0) return BONE[4];
          if (Math.abs(Math.abs(q.ny) - 0.1) < 0.12 && Math.floor(t * 26) % 2) return BONE[1];
          // Gill slits, and a green breath in them.
          if (t > 0.3 && t < 0.52 && q.ny < 0.24 && q.ny > -0.4 && Math.floor(t * 24) % 2) return lamp(BILE[2]);
          return toneAt([0x3a3026, 0x5a4c3c, 0x7e6c56, 0xa08c72, 0xc0ac90], 0.46 + q.ny * 0.34);
        }
        if (tag === 'brim' || tag === 'crown') return tag === 'brim' && Math.hypot(x, z) > 11.3 ? WAX[4] : lit(WAX, q, -0.12);
        if (tag === 'sash') return Math.abs(x) < 1.4 && z > 0 ? GOLD[4] : BILE[1];
        if (tag === 'quill') return toneAt(HAIR, 0.6);
        return tag === 'hood' && y < -5.4 ? WAX[4] : cloth(WAX, q, 0, 6);
      },
    }),
    extra: (part) => (part === 'foreArm' ? [path('cuff', [[0, -6.4, 0], [0, -10.4, 0]], 3.9, 5.2)] : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (part === 'torso') {
        const w = band(q, 0, 3, HIDE, { th: 1.7 });
        if (w) return w;
        // A bandolier of phials.
        const u = (y - 12 - x * 0.8) * 0.78;
        if (q.nz > 0 && Math.abs(u) < 2.2) { const n = (((x * 1.28 + 40) % 2.6) + 2.6) % 2.6 - 1.3; if (Math.abs(n) < 0.8 && Math.abs(u) < 1.8) return d > 2 ? -1 : u > 1.1 ? BONE[3] : lampAt(x > 1.6 ? BILE : x < -3 ? GORE : SPARK, 0.4 + q.ny * 0.4); return d > 1.2 ? -1 : HIDE[2]; }
        if (d > 0.8) return -1;
        if (q.nz > 0.5 && Math.abs(x) < 0.44) return WAX[0];
        if (q.nz > 0.4 && Math.abs(Math.abs(x) - 1.7) < 0.5 && ((y % 3) + 3) % 3 < 1) return GOLD[4];
        return cloth(WAX, q, 0.02, 7);
      }
      if (part === 'upperArm') return d > 0.7 ? -1 : k < 0 && Math.abs(y + 6) < 1.3 ? LINEN[3] : cloth(WAX, q, 0, 5);
      if (part === 'foreArm') return tag === 'cuff' ? (d > 0 ? -1 : y < -9.6 ? HIDE[5] : leather(HIDE, Math.atan2(x, z) * 5, y, 2)) : limb(q) ? (d > 0.6 ? -1 : cloth(WAX, q, 0, 5)) : d > 0.3 ? -1 : vnoise(x, y, z, 581) > 0.66 && y < -15 ? GORE[1] : lit(HIDE, q, -0.06);
      return part === 'shin' && y < -4 ? 0 : d > 0.4 ? -1 : lit(WAX, q, -0.1);
    },
  });
  hangSkirt(parts, piece, 'coat', { len: 39, flare: 6.4, open: 0.9, layers: [
    { out: 1.2, thick: 1.1, hem: (a) => (Math.abs(a) < 0.62 ? 26 : 0), folds: 3, deep: 0.5, paint: (p) => (p.hem < 0.8 || Math.abs(p.a) > 0.55 ? LINEN[4] : vnoise(p.x * 0.4, p.h * 0.24, 0, 582) > 0.62 ? toneAt(GORE, 0.24) : vnoise(p.x * 0.4, p.h * 0.24, 9, 582) > 0.7 ? BILE[1] : toneAt(LINEN, 0.6 + p.fold * 0.16)) },
    { out: 0, thick: 1.2, hem: ragged(39, 9, 3, 583), folds: 7, deep: 1.1, paint: (p) => (p.hem < 1 ? WAX[4] : toneAt(WAX, 0.42 + p.fold * 0.24 - p.t * 0.12)) },
  ] });
  // A capelet over the shoulders, buttoned at the throat, and a pack of tubes that never stops bubbling.
  hang(parts.body, piece, 'capelet', () => carveForm({ K: B.K, box: [-21, 21, -13, 7, -12, 12], shell: 0.2, core: WAX[0], shapes: [ell('cloth', [0, -4, -0.4], [18.4, 9.6, 9.8], { hard: true })], paint: (q) => { const a = Math.atan2(q.x, q.z); const hem = -9.4 + Math.sin(a * 9) * 0.7; return q.y < hem || q.d < -1.4 || q.d > 0.2 || (q.nz > 0 && Math.abs(q.x) < 0.8 + Math.max(0, 2 - q.y) * 0.24 && q.y < 3) ? 0 : q.y < hem + 1 ? BILE[1] : cloth(WAX, q, 0.08, 9); } }), 0, 23.4, 0);
  hang(parts.body, piece, 'still', () => carveForm({
    K: B.K, box: [-11, 11, -10, 17, -10, 5], blend: 0.6, core: HIDE[0],
    shapes: [slab('case', [0, 0, 0], [7.4, 8, 3], 0.8), ...[-4.6, 0, 4.6].map((x, i) => path(`tube${i}`, [[x, -5, -4], [x, 9 + i * 1.6, -4]], 1.9, 1.7, { hard: true })), path('pipe', [[-4.6, 9, -4], [-5, 13.4, -4], [0, 14.6, -4], [0, 11, -4]], 0.6, 0.6, { hard: true }), path('pipe', [[4.6, 12, -4], [7.6, 13, -2], [8, 5, 1]], 0.6, 0.6, { hard: true })],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'case') return Math.abs(Math.abs(q.x) - 6) < 0.7 || Math.abs(Math.abs(q.y) - 7) < 0.6 ? GOLD[3] : leather(HIDE, q.x, q.y, 2);
      if (q.tag === 'pipe') return toneAt(GOLD, 0.6 + q.ny * 0.3);
      const i = Number(q.tag[4]);
      const full = [4, 6, 8][i];
      return q.y > full + 2.4 ? GOLD[3] : q.y > full ? 0xc8d8c4 : lampAt([BILE, GORE, BILE][i], 0.3 + (vnoise(q.x, q.y * 0.6, q.z, 584) > 0.6 ? 0.5 : 0.1) + q.nx * 0.14);
    },
  }), 0, 9, -(B.D + 2.6));
  parts.censer = hang(parts.body, piece, 'bag', charm(1.6, [-6, 6, -14, 2, -5, 5], [path('strap', [[0, 1, 0], [0, -4, 0]], 0.8, 0.8), slab('bag', [0, -8, 0], [4.6, 4, 3.2], 1), ell('clasp', [0, -6.4, 3.2], [1.2, 1, 0.7], { hard: true }), path('tool', [[-2.6, -4.6, 0], [-3.4, 0.4, 0.4]], 0.6, 0.6, { hard: true }), path('tool', [[2.4, -4.6, 0], [2.6, -0.6, 0]], 0.7, 0.4, { hard: true })], (q) => (q.d > 0 ? 0 : q.tag === 'tool' ? SILVER[4] : q.tag === 'clasp' ? GOLD[4] : leather(HIDE, q.x, q.y, 2)), HIDE[0]), -(B.W * 0.95), 1, 2);
  parts.sword.add(piece('bonesaw', () => sword(B.K, {
    L: 44, thick: 0.9, zpad: 10, ramp: SILVER, edge: SILVER[5], grip: HIDE, wide: (t) => { const y = t * 34.6; const tooth = Math.abs(((y / 2.1) % 1) - 0.5) * 2.6; return [-3.6 + t * 1.6 + (t > 0.93 ? (t - 0.93) * 60 : 0), 4.6 - t * 1.4 - tooth - (t > 0.95 ? (t - 0.95) * 50 : 0)]; },
    flat: (t, z) => (Math.hypot(z, (t - 0.86) * 34) < 1 ? -1 : z < -1.6 + t * 1.4 ? toneAt(GOLD, 0.5) : vnoise(t * 14, z * 0.5, 0, 585) > 0.6 ? GORE[1] : 0),
    guard: [path('bow', [[0, 8.6, -3.6], [0, 9.6, 0], [0, 8.6, 4], [0, 2, 6], [0, -5, 4.6]], 0.9, 0.7, { hard: true })], hilt: (q) => (q.d > 0 ? 0 : toneAt(GOLD, 0.52 + q.ny * 0.3)),
  })));
  throws(parts, piece, 'flask', () => carveForm({ K: 1.6, box: [-7, 7, -7, 13, -7, 7], core: BILE[2], shapes: [ell('glass', [0, 0, 0], [5.8, 5.6, 5.8]), path('neck', [[0, 4, 0], [0, 9, 0]], 1.9, 1.6, { hard: true }), ell('cork', [0, 10, 0], [1.7, 1.5, 1.7], { hard: true })], paint: (q) => (q.d > 0 ? 0 : q.tag === 'cork' ? BONE[2] : q.tag === 'neck' ? 0xc8d8c4 : Math.abs(q.y) < 1.8 && q.nz > 0.6 ? (Math.abs(q.x) < 0.5 || Math.abs(q.y) < 0.4 ? HAIR[0] : BONE[4]) : lampAt(BILE, 0.4 + q.ny * 0.3 + (vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 586) - 0.5) * 0.7)) }));
}

/* ------------------------------------------------------------ Old Patchwork, the Stitched Giant ------------------------------------------------------------ */

const PATCH = [[0x2e3a34, 0x48584e, 0x64786a, 0x849a8a, 0xa6baa8], [0x3e2a30, 0x5e424a, 0x7e5c64, 0x9e7a80, 0xbc9a9c], [0x34342a, 0x52523e, 0x727256, 0x929272, 0xb2b292], [0x262e40, 0x3c485e, 0x56647e, 0x74849e, 0x98a6bc]];
const patchAt = plates(13, 591, 1.1);
/** Whoever's skin it was: patches of it, sewn edge to edge with black cord. */
const sewn = (q, more = 0) => {
  if (q.d > 0.5) return 0;
  const p = patchAt(q.x, q.y, q.z);
  if (p.edge < 0.34) return q.d > 0 ? 0 : 0x1c1418;
  if (p.edge < 1.2 && Math.abs((((q.x * 0.7 + q.y + q.z * 0.7) % 3) + 3) % 3 - 1.5) < 0.34) return 0x2c2026;
  return q.d > 0 ? 0 : lit(PATCH[Math.floor(p.id * 4) % 4], q, more);
};
function patchwork(parts, piece) {
  const B = man(parts, piece, BUILD.patchwork, {
    skin: PATCH[0],
    head: (K) => carveForm({
      K, box: [-14, 14, -5, 22, -12, 13], blend: 1.1, shell: 0.6, core: PATCH[0][0],
      shapes: [slab('skull', [0, 9.6, -0.4], [6.4, 6.4, 6.6], 3, { hard: false }), ell('jaw', [0, 1.8, 3], [5.6, 3.6, 5]), path('brow', [[-6, 10, 4.4], [0, 9.4, 7.4], [6, 10, 4.4]], 1.9, 1.9), path('nose', [[0, 8, 6.6], [0, 5.4, 8]], 1.1, 1.5), hoop('band', [0, 13.6, -0.4], 6.4, 0.8, 'y', { h: 1.4 }), ...both((k) => [path('bolt', [[k * 5.6, 4.4, -1], [k * 10.4, 4.4, -1]], 1.5, 1.5, { hard: true }), ell('bolt', [k * 10.6, 4.4, -1], [1, 2.4, 2.4], { hard: true }), path('ear', [[k * 6.2, 7, -0.6], [k * 7.8, 9.4, -1.6]], 1.5, 0.6), path('rod', [[k * 3.4, 14, -2], [k * 4.4, 19.4, -3]], 0.7, 0.7, { hard: true }), ell('spark', [k * 4.5, 20.2, -3.1], 1.3, { hard: true })])],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (tag === 'bolt' || tag === 'rod' || tag === 'band') return d > 0 ? 0 : tag === 'band' && Math.floor((Math.atan2(x, z) + 9) * 4) % 2 ? IRON[5] : steel(IRON, q, 0.16, 0x5a3420, 0.68);
        if (tag === 'spark') return d > 0 ? 0 : lamp(SPARK[4]);
        const ax = Math.abs(x);
        if (z > 4 && d <= 0) {
          // One eye is his and burns; the other is a button.
          const e = Math.hypot(ax - 2.8, y - 7.4);
          if (x > 0) { if (e < 0.7) return lamp(SPARK[4]); if (e < 1.3) return lamp(SPARK[2]); if (e < 1.8) return PATCH[0][0]; } else if (e < 1.8) return e > 1.4 ? GOLD[2] : Math.abs(ax - 2.8) < 0.3 || Math.abs(y - 7.4) < 0.3 ? 0x1c1418 : GOLD[3];
          if (Math.abs(y - 2.4) < 0.9 && ax < 4) return Math.abs(y - 2.4) < 0.3 ? 0x1c1418 : Math.floor((x + 30.5) / 1.5) % 2 ? toneAt(BONE, 0.5) : 0x1c1418;
        }
        return sewn(q, tag === 'brow' ? 0.08 : 0);
      },
    }),
    extra: (part, k) => (part === 'upperArm' && k > 0 ? [ell('delt', [1, -2, 0], [8.4, 9.4, 8.4])] : part === 'foreArm' ? (k > 0 ? [path('cage', [[0, -1, 0], [0, -9.6, 0]], 6.8, 6.4, { hard: true })] : [path('cuff', [[0, -7.4, 0], [0, -10.6, 0]], 5.6, 5.6, { hard: true }), ...links('link', [-4, -10, -3], [-5, -17, -4], 0, 1.2)]) : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'link') return d > 0 ? -1 : steel(IRON, q, 0.12);
      if (tag === 'cuff') return d > 0 ? -1 : y > -8 || y < -10 ? IRON[5] : steel(IRON, q, 0, 0x5a3420, 0.62);
      // The right arm is somebody else's, much bigger, and held on with iron.
      if (tag === 'cage') return d > 0 ? -1 : Math.abs(((Math.atan2(x, z) * 3 + 40) % 1) - 0.5) < 0.2 || y > -2.4 || y < -8.6 ? steel(IRON, q, 0.08, 0x5a3420, 0.66) : d > -0.9 ? -1 : lampAt(SPARK, 0.24 + (vnoise(x, y, z, 592) - 0.5) * 0.9);
      if (part === 'torso') {
        const w = band(q, -0.6, 4.4, HIDE, { th: 1.7, stud: IRON[5], studs: 3 });
        if (w) return w;
        // The cut they put the heart in by, and the heart, which can be seen going.
        if (q.nz > 0.2 && y > 5) {
          const c = Math.abs(x) - Math.max(0, (y - 16) * 0.9);
          const r = Math.hypot(x + 3, y - 15.4);
          if (r < 2.6) return d > 0 ? -1 : lampAt(SPARK, 1 - r * 0.34);
          if (r < 3.5) return d > 0.7 ? -1 : IRON[5];
          if (Math.abs(c) < 0.42 && y < 23) return d > 0 ? -1 : 0x1c1418;
          if (Math.abs(c) < 1.7 && Math.abs(((y + 40) % 2.6) - 1.3) < 0.36) return d > 0.6 ? -1 : 0x2c2228;
        }
      }
      if (part === 'thigh') return d > 0.6 ? -1 : cloth(EARTH, q, -0.04, 5);
      if (part === 'shin' && y > -9) return d > 0.6 ? -1 : y < -7.4 + Math.sin(Math.atan2(x, z) * 6) * 1.2 ? -1 : cloth(EARTH, q, -0.04, 5);
      if (part === 'shin') return y > -14 ? (Math.abs(((y - x * 0.3 + 40) % 2.4) - 1.2) < 0.3 ? LINEN[1] : d > 0.4 ? -1 : LINEN[3]) : 0;
      return sewn(q) || (d > 0 ? -1 : 0);
    },
  });
  hangSkirt(parts, piece, 'apron', { len: 29, flare: 3, open: 0, layers: [
    { out: 1, thick: 1.1, hem: (a) => (Math.abs(a) < 0.8 ? 27 - Math.abs(a) * 5 : 0), folds: 4, deep: 0.5, paint: (p) => (p.hem < 0.9 || Math.abs(p.a) > 0.73 ? HIDE[4] : vnoise(p.x * 0.3, p.h * 0.2, 0, 593) > 0.6 ? toneAt(GORE, 0.2) : toneAt(LINEN, 0.36 + p.fold * 0.2)) },
    { out: -0.2, thick: 1.1, hem: ragged(22, 11, 9, 594), folds: 8, deep: 0.6, paint: (p) => toneAt(EARTH, 0.42 + p.fold * 0.24 - p.t * 0.14) },
  ] });
  shoulders(parts, piece, B, (k) => spaulder(B.K, k, 6, IRON, { n: 2, spots: 0x5a3420 }), { sides: [-1], y: 25 });
  parts.head.scale.setScalar(1.05);
  // Two lightning rods bolted to his spine, wound with copper.
  hang(parts.body, piece, 'rods', () => carveForm({
    K: B.K, box: [-14, 14, 14, 46, -18, -2], blend: 0.5, core: IRON[0],
    shapes: both((s) => [path('rod', [[s * 5, 18, -6], [s * 8, 28, -12], [s * 9.6, 40, -12.6]], 1.5, 0.9, { hard: true }), ...[24, 27.4, 30.8].map((y, i) => hoop('coil', [s * (6.8 + i * 0.9), y, -9.6 - i * 1.3], 2.2, 0.8, 'y')), ell('spark', [s * 9.7, 41.4, -12.6], 2.2, { hard: true })]),
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'spark' ? lamp(SPARK[q.ny > 0.2 ? 4 : 3]) : q.tag === 'coil' ? toneAt([0x5a2e14, 0x94522a, 0xc8803e, 0xf0b468], 0.5 + q.ny * 0.3) : steel(IRON, q, 0.12)),
  }));
  parts.sword.visible = false;
  throws(parts, piece, 'table', () => carveForm({ K: 1.15, box: [-17, 17, -9, 7, -10, 10], core: IRON[0], shapes: [slab('top', [0, 3, 0], [15.4, 1.6, 8.4], 0.5), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => path('leg', [[a * 12.6, 2, b * 6.4], [a * 13.6, -8, b * 7.2]], 1.2, 1, { hard: true })), ...[-8, 0, 8].map((x) => slab('strap', [x, 4.6, 0], [1.3, 0.7, 8.8], 0.3)), path('leg', [[-13, -4, -6.8], [-13, -4, 6.8]], 0.8, 0.8, { hard: true }), path('leg', [[13, -4, -6.8], [13, -4, 6.8]], 0.8, 0.8, { hard: true })], paint: (q) => (q.d > 0 ? 0 : q.tag === 'strap' ? (Math.abs(q.z) < 1 ? GOLD[4] : HIDE[3]) : q.tag === 'top' && q.ny > 0.5 && vnoise(q.x * 0.24, 0, q.z * 0.24, 595) > 0.6 ? GORE[1] : steel(SILVER, q, -0.12, 0x5a3420, 0.72)) }));
}

/* ------------------------------------------------------------ Lady Evaine, the Drowned Bride ------------------------------------------------------------ */

const BRIDE = [0x4a626c, 0x6c868e, 0x92aab0, 0xb6cacc, 0xd6e4e4, 0xf4fafa];
const WEED = [0x122a22, 0x1e4234, 0x2e5e48, 0x46805e];
function evaine(parts, piece) {
  const B = man(parts, piece, BUILD.evaine, {
    skin: DROWNED, nail: DROWNED, hands: [clawHand(2.7, -1, 1.1), undefined],
    head: (K) => carveForm({
      K, box: [-12, 12, -16, 23, -13, 11], blend: 0.9, core: DROWNED[0],
      shapes: [
        ...faceShapes({ w: 0.82, jaw: 0.82, nose: 0.8, brow: 0.6, ears: 0 }), ell('hair', [0, 10.6, -2.4], [5.8, 6, 6.6]), ...[-1, -0.6, -0.2, 0.2, 0.6, 1].map((u, i) => path('hair', [[u * 5, 11, -1 - (1 - Math.abs(u)) * 5], [u * 6.4, 1, -2 - (1 - Math.abs(u)) * 6], [u * 6.8 + (i % 2), -13 + (i % 3) * 2, (1 - Math.abs(u)) * -7]], 2.1, 0.8)),
        path('hair', [[-2, 14.6, 2.6], [-4.6, 9, 4.4], [-4.8, -4, 3.6]], 1.2, 0.5), path('weed', [[4.4, 13, 1], [6, 4, 2.6], [5.6, -7, 3.4]], 0.9, 0.5), path('weed', [[-3.6, 14, -3], [-7, 5, -3], [-6.6, -9, -1.6]], 0.9, 0.5),
        // Her crown was orange-blossom. It is coral now, and small white shells.
        hoop('crown', [0, 13.4, -0.8], 5.8, 0.8, 'y', { sq: 1.08 }), ...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2; return horn('coral', [Math.sin(a) * 5.9, 13.6, Math.cos(a) * 6.2 - 0.8], [Math.sin(a) * 0.5, 1, Math.cos(a) * 0.4], 4.6 + (i % 3) * 1.6, 0.85); }), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.26; return ell('shell', [Math.sin(a) * 6.4, 13, Math.cos(a) * 6.7 - 0.8], 1.3, { hard: true }); }),
      ],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        if (tag === 'hair') return toneAt([0x0e2028, 0x18323c, 0x264a56, 0x386672], 0.36 + q.ny * 0.2 + (Math.sin(Math.atan2(x, z) * 15 + y * 0.3) > 0.4 ? 0.26 : 0));
        if (tag === 'weed') return toneAt(WEED, 0.5 + q.nz * 0.3);
        if (tag === 'coral') return toneAt([0xa05a62, 0xc88088, 0xeab0b0, 0xffe0dc], 0.2 + q.shape.along(x, y, z) * 0.8);
        if (tag === 'shell') return q.ny > 0 ? 0xffffff : BRIDE[3];
        if (tag === 'crown') return WEED[2];
        return face(q, DROWNED, { eye: [lamp(TIDE[3]), lamp(0xffffff)], mouth: 0x1e4a5c, rim: 0x16303c, hollow: 0.14, wide: 1.15, tilt: -0.1 });
      },
    }),
    extra: (part) => (part === 'torso' ? both((s) => ell('bust', [s * 3, 16.4, 3.6], [2.8, 2.8, 2.6])) : part === 'foreArm' ? [sleeve(-3, 2.6, -10, 5.4, { lean: 1 })] : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (part === 'torso') {
        if (tag === 'neck' || y > 21.4 - (q.nz > 0 ? Math.max(0, 5.4 - Math.abs(x)) * 0.8 : 0)) return 0;
        if (d > 0.7) return -1;
        if (y > 3 && y < 4.8) return SILVER[4];
        if (q.nz > 0.2 && Math.abs(Math.abs(x) - (y - 4) * 0.34) < 0.4) return SILVER[4];
        if (((x * x + y * 7 + z * 3) % 11 + 11) % 11 < 0.8 && y < 17) return 0xffffff;
        return vnoise(x * 0.4, y * 0.3, z * 0.4, 601) > 0.68 ? toneAt(WEED, 0.6) : cloth(BRIDE, q, 0.04, 8);
      }
      if (part === 'upperArm') return y < -1 ? (d > 0.4 ? -1 : Math.abs(((y + x + 60) % 2.4) - 1.2) < 0.24 || Math.abs(((y - x + 60) % 2.4) - 1.2) < 0.24 ? BRIDE[5] : cloth(BRIDE, q, -0.14, 5)) : 0;
      if (part === 'foreArm') return tag === 'sleeve' ? (d > 0 || (y < -9.6 + Math.sin(Math.atan2(x, z) * 5) * 0.8) ? -1 : y < -8.8 ? BRIDE[5] : cloth(BRIDE, q, 0, 6)) : 0;
      return d > 0 ? -1 : lit(DROWNED, q);
    },
  });
  // The gown is whole at the waist and lace at the knee; below that it is the lake's.
  hangSkirt(parts, piece, 'gown', { len: 44, flare: 11, open: 0.05, layers: [
    { out: 0.9, thick: 0.9, hem: ragged(26, 9, 9, 602), folds: 7, deep: 1.2, paint: (p) => (p.hem < 0.9 ? 0xffffff : p.hem < 2.6 && Math.abs(((p.a * 8 + 40) % 1) - 0.5) < 0.2 ? 0 : toneAt(BRIDE, 0.62 + p.fold * 0.2 - p.t * 0.2)) },
    { out: -0.6, thick: 1.1, hem: ragged(44, 15, 9, 603), folds: 10, deep: 1.4, paint: (p) => (p.hem < 1.2 ? lamp(TIDE[3]) : p.h > 27 + Math.sin(p.a * 9) * 4 ? (Math.abs(((p.a * 5 + p.h * 0.1 + 40) % 1) - 0.5) < 0.08 ? WEED[2] : toneAt(TIDE.slice(0, 4), 0.2 + p.fold * 0.16 + p.t * 0.16)) : toneAt(BRIDE, 0.4 + p.fold * 0.22 - p.t * 0.12)) },
  ] });
  // The veil and the train: one piece, and long.
  parts.cape = hang(parts.body, piece, 'veil', () => cape(1.35, B.D, { w0: 8, w1: 19, len: 62, folds: 4.5, deep: 1.7, thick: 0.9, curve: 3.4, hem: (u) => 16 * hash3(Math.floor(u * 8 + 20), 0, 0, 604) * Math.abs(((u * 8 + 20) % 1) - 0.5) * 2, outer: (p) => (Math.abs(((p.x + p.h * 0.7 + 80) % 4) - 2) < 0.22 || Math.abs(((p.x - p.h * 0.7 + 160) % 4) - 2) < 0.22 ? BRIDE[4] : p.hem < 1.2 ? lamp(TIDE[3]) : (Math.floor(p.x * 1.3 + 60) + Math.floor(p.h * 1.3)) % 2 ? toneAt(BRIDE, 0.5 + p.fold * 0.2 - p.t * 0.2) : 0) }), 0, 26, 0);
  hang(parts.head, piece, 'veiltop', () => carveForm({ K: B.K, box: [-9, 9, -2, 18, -12, 4], core: BRIDE[0], shapes: [ell('veil', [0, 8.4, -3.4], [7.4, 8.4, 7.6], { hard: true })], paint: (q) => (q.d > 0 || q.d < -1 || q.z > -1.6 ? 0 : (Math.floor(q.x * 1.4 + 60) + Math.floor(q.y * 1.4)) % 2 ? toneAt(BRIDE, 0.6 + q.ny * 0.2) : 0) }), 0, 0, 0);
  // The candlestick from the altar where she was left, its candles still lit under the water.
  parts.sword.add(piece('candelabrum', () => {
    const L = 46;
    const cup = (y, z) => [ell('cup', [0, y, z], [2, 1.1, 2], { hard: true }), path('wax', [[0, y, z], [0, y + 4, z]], 1, 0.9, { hard: true }), tongue(0, y + 4, z, 5.4, 1.2, 0, 0, Math.round(z + 20))];
    return carveForm({
      K: B.K, box: [-6, 6, -22, L + 17, -13, 13], shell: 0.4, blend: 0.6, core: SILVER[0],
      shapes: [...haft(-18, L, 1.1, [L - 2, L - 14, 12, -12]), ell('knop', [0, L - 8, 0], [2.4, 3, 2.4], { hard: true }), ...both((k) => [path('arm', [[0, L - 4, 0], [0, L - 5, k * 5], [0, L - 1, k * 9.4], [0, L + 2, k * 9.4]], 0.9, 0.8, { hard: true }), path('arm', [[0, L - 1, 0], [0, L, k * 3], [0, L + 4, k * 4.8]], 0.8, 0.7, { hard: true }), ...cup(L + 2, k * 9.4), ...cup(L + 4.4, k * 4.8)]), ...cup(L + 6, 0), horn('foot', [0, -17, 0], [0, -1, 0], 5, 1.7), path('weed', [[0, 32, 1], [1.2, 26, 1.6], [0, 20, 1.8], [-1, 14, 1.4]], 0.8, 0.4)],
      paint: (q) => (q.tag === 'flame' ? fire(TIDE, q) : q.d > (q.tag === 'haft' ? 0.4 : 0) ? 0 : q.tag === 'wax' ? BRIDE[4] : q.tag === 'weed' ? WEED[2] : q.tag === 'haft' ? haftPaint(q, SILVER, SILVER, BRIDE) : steel(SILVER, q, 0.08, 0x2e6a5a, 0.72)),
    });
  }));
}

/* ------------------------------------------------------------ Duke Valdric Corvane, the Sunless ------------------------------------------------------------ */

const NIGHT = [0x09070d, 0x14101a, 0x221b2a, 0x352b40, 0x4e425a, 0x74667e, 0xa89ab0];
const ROYAL = [0x1e0410, 0x3a0818, 0x5e0c20, 0x86142a, 0xb02a3a, 0xd85a5c];
const WHITEHAIR = [0x6e6a7a, 0x9a96a6, 0xc2c0ce, 0xe4e4ee, 0xffffff];
/** The Duke's badge: a black sun with a ragged crown of rays. True on it, for (u, v) from its middle. */
export function blackSun(u, v, r) {
  const d = Math.hypot(u, v) / r;
  if (Math.abs(d - 0.62) < 0.1) return true;
  const a = Math.atan2(u, v) / ((Math.PI * 2) / 9);
  return d > 0.72 && Math.abs(a - Math.round(a)) < (1.12 - d) * 0.62;
}
function sunlessduke(parts, piece) {
  const B = man(parts, piece, BUILD.sunlessduke, {
    skin: PALE,
    head: (K) => carveForm({
      K, box: [-13, 13, -14, 29, -13, 11], blend: 0.95, core: PALE[0],
      shapes: [
        ...faceShapes({ w: 0.92, jaw: 0.98, nose: 1.1, cheeks: 0.9, brow: 1, ears: 2 }), ell('hair', [0, 10.8, -2.8], [5.9, 6, 6.4]), ...both((k) => [path('hair', [[k * 3.4, 14, 1.4], [k * 6, 8, 0.6], [k * 6.6, -2, 1.6], [k * 6.2, -11, 3.4]], 1.9, 0.6), path('hair', [[k * 4, 12, -3], [k * 6.4, 2, -4], [k * 6.4, -11, -4.6]], 2.4, 0.9), path('moustache', [[k * 0.6, 4, 6.6], [k * 2.6, 3.2, 5.8], [k * 4, 0.6, 4.6]], 0.7, 0.3, { hard: true })]), path('hair', [[0, 10, -7], [0, -2, -8], [0, -12, -8]], 3.6, 1.4),
        path('moustache', [[0, 0.4, 6], [0, -3.4, 6.8]], 1, 0.3, { hard: true }), ...both((k) => horn('fang', [k * 1.2, 2.6, 5.9], [0, -1, 0.1], 1.9, 0.45)),
        // The crown: iron, nine rays of it, bent in over his brow as if to keep something off.
        hoop('crown', [0, 13.6, -0.8], 6, 1.05, 'y', { h: 1.7, sq: 1.06 }), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return path('ray', [[Math.sin(a) * 6, 14.4, Math.cos(a) * 6.4 - 0.8], [Math.sin(a) * 8, 19, Math.cos(a) * 8.2 - 0.8], [Math.sin(a) * 7, 24.6 + (i === 0 ? 3 : 0), Math.cos(a) * 7 - 0.8]], 1.3, 0.3, { hard: true }); }), ell('gem', [0, 14, 6.2], [1.5, 1.8, 1], { hard: true }),
      ],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        if (tag === 'hair' || tag === 'moustache') return toneAt(WHITEHAIR, 0.42 + q.ny * 0.2 + (Math.sin(Math.atan2(x, z) * 14 + y * 0.24) > 0.4 ? 0.24 : 0) - q.crease * 0.2);
        if (tag === 'gem') return lamp(GORE[q.ny > 0.2 ? 5 : 3]);
        if (tag === 'fang') return 0xffffff;
        if (tag === 'ray') { const t = q.shape.along(x, y, z); return t > 0.86 ? lamp(GORE[3]) : toneAt(NIGHT, 0.4 + t * 0.5 + q.ny * 0.1); }
        if (tag === 'crown') return Math.abs(y - 13.6) < 0.5 && Math.floor((Math.atan2(x, z) + 9) * 4) % 2 ? lamp(GORE[3]) : steel(NIGHT, q, 0.24);
        return face(q, PALE, { eye: [lamp(GORE[3]), lamp(GORE[5])], rim: 0x4a1c2c, brows: WHITEHAIR[1], hollow: 0.24, tilt: 0.3, mouth: GORE[1] });
      },
    }),
    extra: (part, k) => (part === 'foreArm' ? [path('fin', [[k * 3, -3, 0], [k * 7, -4, -2.4], [k * 9.4, -1, -5]], 1.4, 0.3, { hard: true }), path('fin', [[k * 3, -7, 0], [k * 6.6, -8, -2.4], [k * 8.6, -5.4, -5]], 1.3, 0.3, { hard: true })] : part === 'shin' ? [horn('fin', [0, 1.4, 4], [0, 1, 0.5], 6, 1.7)] : part === 'torso' ? [ell('sun', [0, 16.4, 6.8], [4.4, 4.4, 2], { hard: true })] : []),
    worn: harness(NIGHT, GOLD[3], { waist: ROYAL, mark: (q, part) => {
      const { x, y, d, tag } = q;
      if (tag === 'fin') return d > 0 ? -1 : toneAt(NIGHT, 0.36 + q.shape.along(q.x, q.y, q.z) * 0.6);
      if (part === 'torso' && q.nz > 0) {
        const r = Math.hypot(x, y - 16.4);
        if (tag === 'sun') return d > 0 ? -1 : r < 2.6 ? 0x050308 : r < 3.3 ? lamp(GORE[4]) : GOLD[4];
        if (r < 8 && y < 22 && blackSun(x, y - 16.4, 7.8)) return d > 0.9 ? -1 : lamp(GORE[2]);
      }
      // Thorns of gold run down the plate of his arms and legs.
      if ((part === 'thigh' || part === 'foreArm' || part === 'upperArm') && q.nz > 0.3 && limb(q) && Math.abs(x - Math.sin(y * 0.8) * 1.3) < 0.42 && y < -2 && y > -15) return d > 0.8 ? -1 : GOLD[4];
      return 0;
    } }),
  });
  parts.head.scale.setScalar(1.08);
  const seg = Math.PI / 5;
  const at = (a) => ((((a + seg / 2) % seg) + seg) % seg) / seg;
  hangSkirt(parts, piece, 'tassets', { len: 38, flare: 6, open: 0.8, layers: [
    { out: 1.5, thick: 1.4, hem: (a) => { const u = Math.abs(at(a) - 0.5); return u < 0.45 ? 19 - u * 17 : 0; }, paint: (p) => { const u = (at(p.a) - 0.5) * 8; return p.hem < 0.9 || Math.abs(u) > 3.2 ? GOLD[3] : p.h < 1.6 ? GOLD[4] : blackSun(u, p.h - 8, 3) ? lamp(GORE[3]) : Math.abs(((p.h + 1) % 5.4) - 2.7) < 0.24 ? NIGHT[0] : steelFlat(NIGHT, p.a * 9, p.h); } },
    { out: -0.4, thick: 1.2, hem: ragged(38, 13, 8, 611), folds: 10, deep: 1.1, paint: (p) => (p.hem < 1 ? GOLD[3] : p.hem < 1.8 ? GOLD[1] : toneAt(ROYAL, 0.42 + p.fold * 0.26 - p.t * 0.16)) },
  ] });
  // Shoulders in the shape of bats' wings, three plates and three spurs to each.
  shoulders(parts, piece, B, (k) => spaulder(B.K, k, 7.6, NIGHT, { n: 3, trim: GOLD[4], shapes: [0, 1, 2].map((i) => path('batwing', [[k * 1, 4.4 - i, 3 - i * 4], [k * (8.4 + i * 0.6), 9.4 - i * 2.4, 3.4 - i * 4.4], [k * (12 + i * 0.4), 17 - i * 4, 2 - i * 5.6]], 1.9, 0.3, { hard: true })), more: (q) => (q.tag === 'batwing' ? (q.d > 0 ? -1 : q.shape.along(q.x, q.y, q.z) > 0.84 ? GOLD[5] : toneAt(NIGHT, 0.36 + q.shape.along(q.x, q.y, q.z) * 0.4 + q.ny * 0.2)) : 0) }), { y: 25 });
  hang(parts.body, piece, 'collar', () => carveForm({
    K: B.K, box: [-22, 22, -4, 27, -16, 8], shell: 0.2, core: ROYAL[0], shapes: Array.from({ length: 11 }, (_, i) => { const a = (i - 5) * 0.31; return path(i % 2 ? 'web' : 'rib', [[Math.sin(a) * 8, -2, -Math.cos(a) * 6 + 1], [Math.sin(a) * 13, 9, -Math.cos(a) * 9.6 + 1.4], [Math.sin(a) * 18.4, 22 - Math.abs(i - 5) * 1.5 + (i % 2 ? -3 : 0), -Math.cos(a) * 11.4 + 1]], 2.1, i % 2 ? 2.2 : 1.6, { hard: true, flat: 1.5 }); }),
    paint: (q) => { if (q.d > 0.2) return 0; const t = q.shape.along(q.x, q.y, q.z); return t > 0.93 ? GOLD[4] : q.nz > 0 ? toneAt(ROYAL, 0.44 + t * 0.4 - q.crease * 0.3) : q.tag === 'rib' ? NIGHT[4] : toneAt(NIGHT, 0.3 + t * 0.2); },
  }), 0, 22, -1);
  // A cloak cut like a wing: black without and red within, its hem in points.
  parts.cape = hang(parts.body, piece, 'cape', () => cape(1.4, B.D, { w0: 14, w1: 29, len: 60, folds: 3.5, deep: 2.2, thick: 1.3, curve: 7, hem: (u) => 11 * (1 - Math.abs(((u * 3.5 + 20) % 1) - 0.5) * 2) ** 1.6, outer: (p) => (p.hem < 1.2 ? GOLD[3] : Math.abs(((p.u * 3.5 + 20) % 1) - 0.5) > 0.47 ? NIGHT[5] : blackSun(p.x, p.h - 21, 9) ? lamp(GORE[2]) : toneAt(NIGHT, 0.24 + p.fold * 0.16)), inner: (p) => toneAt(ROYAL, 0.5 + p.fold * 0.24 - p.t * 0.2) }), 0, 24, -1.4);
  // What he traded for: the sun, as it is over Hollowmere.
  parts.halo = hang(parts.body, piece, 'halo', () => carveForm({
    K: 1.2, box: [-22, 22, -22, 22, -2, 2], core: GORE[2], shapes: [hoop('ring', [0, 0, 0], 13, 0.9, 'z'), hoop('ring', [0, 0, 0], 10.6, 0.45, 'z'), ...Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; const l = i % 2 ? 4 : 7.4; const w = i % 2 ? 0 : 0.09; return path('ray', [[Math.sin(a) * 13.4, Math.cos(a) * 13.4, 0], [Math.sin(a + w) * (13.4 + l * 0.6), Math.cos(a + w) * (13.4 + l * 0.6), 0], [Math.sin(a) * (13.4 + l), Math.cos(a) * (13.4 + l), 0]], 1.1, 0.25, { hard: true }); })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? lamp(Math.hypot(q.x, q.y) < 12 ? 0xff7a3a : GORE[4]) : lampAt([GORE[1], GORE[2], GORE[3], 0xff7a3a], 1 - q.shape.along(q.x, q.y, q.z))),
  }), 0, 35, -(B.D + 5));
  // Daybane: a blade with the light taken out of it, and a red edge where it went.
  parts.sword.add(piece('daybane', () => sword(B.K, {
    L: 66, thick: 1.5, zpad: 13, pad: 6, ramp: NIGHT, edge: lamp(GORE[3]), grip: ROYAL, pommel: 2.6,
    wide: (t) => { const y = t * 56.6; const flame = Math.sin(y * 0.42) * 1.1 * (1 - t); const w = t > 0.88 ? (1 - t) * 44 : 5.2 - t * 1.6; return [-w + flame, w + flame]; },
    flat: (t, z, x, e) => { const c = z - Math.sin(t * 56.6 * 0.42) * 1.1 * (1 - t); return e > 0.95 && e < 1.7 ? lamp(GORE[1]) : Math.abs(c) < 0.6 && t < 0.8 ? (Math.floor(t * 30) % 3 ? lamp(GORE[2]) : 0x050308) : t < 0.12 && Math.hypot(c, (t - 0.06) * 56) < 2.4 ? GOLD[4] : 0; },
    guard: [...both((k) => path('quill', [[0, 9, 0], [0, 9, k * 6], [0, 13, k * 11.4]], 2, 0.4, { hard: true })), ...both((k) => path('quill', [[0, 8, 0], [0, 5.4, k * 5], [0, 2.4, k * 6.4]], 1.4, 0.3, { hard: true })), ell('boss', [0, 9.4, 0], [2.8, 3.4, 3.4], { hard: true })],
    hilt: (q) => { if (q.d > 0) return 0; if (q.tag !== 'boss') return q.tag === 'pommel' ? lamp(GORE[3]) : steel(GOLD, q, 0.06); const r = Math.hypot(q.y - 9.4, q.z); return r < 1.5 ? 0x050308 : r < 2.2 ? lamp(0xff7a3a) : GOLD[4]; },
  })));
  parts.shouldered = false;
  throws(parts, piece, 'moon', () => carveForm({ K: 1.3, box: [-13, 13, -13, 15, -13, 13], blend: 1.2, core: GORE[3], shapes: [ell('moon', [0, 0, 0], 9.6), ...Array.from({ length: 6 }, (_, i) => tongue(Math.sin(i * 1.05) * 7, 3, Math.cos(i * 1.05) * 7, 10, 2.4, Math.sin(i) * 2, Math.cos(i) * 2, i + 30))], paint: (q) => (q.tag === 'flame' ? fire(GORE, q) : q.d > 0 ? 0 : vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 612) > 0.6 ? lamp(GORE[1]) : lampAt(GORE.slice(2), 0.3 + q.ny * 0.3)) }));
}

/* ------------------------------------------------------------ those who stand guard ------------------------------------------------------------ */

const RUST = [0x181418, 0x2a2428, 0x3e363a, 0x564c4e, 0x746868, 0x988c88];
/** A man-at-arms, rusted into his harness. */
function courtthrall(parts, piece) {
  const B = man(parts, piece, BUILD.thrall, {
    skin: DEADSKIN,
    head: (K) => carveForm({
      K, box: [-10, 10, -4, 23, -11, 10], blend: 0.9, core: RUST[0], shapes: [...faceShapes({ ears: 0, cheeks: 0.7, w: 0.94 }), ell('kettle', [0, 13, -0.4], [6.8, 5.4, 7.2], { hard: true }), ell('brim', [0, 11.4, -0.4], [9.4, 1.1, 9.6], { hard: true }), horn('spike', [0, 17, -0.4], [0, 1, 0], 5, 1.2), ell('coif', [0, 3, -1.6], [6.2, 6.4, 6]), hoop('coif', [0, 0, 0.4], 5, 1.4, 'y', { h: 1.6 })],
      paint: (q) => (q.d > 0 ? 0 : q.tag === 'coif' ? (q.tag === 'coif' && q.nz > 0.3 && q.y > 1.6 && Math.abs(q.x) < 4.4 ? 0 : (Math.floor(q.x * 1.2 + 40) + Math.floor(q.y * 1.2 + 40)) % 2 ? IRON[2] : IRON[4]) : q.tag === 'kettle' || q.tag === 'brim' || q.tag === 'spike' ? (q.tag === 'brim' && Math.hypot(q.x, q.z) > 8.6 ? RUST[5] : Math.abs(q.x) < 0.6 && q.tag === 'kettle' ? RUST[5] : steel(RUST, q, 0.06, 0x5c3018, 0.58)) : face(q, DEADSKIN, { eye: [lamp(GORE[3]), lamp(GORE[5])], teeth: BONE[3], hollow: 0.34, rim: HAIR[0] })),
    }),
    worn: (part, k, q, b) => {
      // The Duke's colours over the plate, with his sun on the breast.
      if (part === 'torso' && q.nz > 0 && Math.abs(q.x) < 6 && q.y > 3 && q.y < 22) return q.d > 1.2 ? -1 : blackSun(q.x, q.y - 14.4, 4.4) ? BONE[4] : Math.abs(q.x) > 5.2 ? GOLD[2] : cloth(ROYAL, q, -0.02, 4);
      return harness(RUST, RUST[5], { spots: 0x5c3018 })(part, k, q, b);
    },
  });
  hangSkirt(parts, piece, 'tabard', { K: 1.1, len: 29, flare: 3, open: 0, layers: [{ out: 0.9, thick: 1, hem: (a) => (Math.abs(a) < 0.6 || Math.abs(a) > 2.5 ? ragged(29, 17, 8, 621)(a) : 0), folds: 4, deep: 0.5, paint: (p) => (Math.abs(Math.abs(p.a) > 1.5 ? Math.PI - Math.abs(p.a) : p.a) > 0.52 ? GOLD[2] : toneAt(ROYAL, 0.42 + p.fold * 0.24 - p.t * 0.16)) }, { out: 0, thick: 1, hem: () => 14, paint: (p) => ((Math.floor(p.a * 11 + 40) + Math.floor(p.h * 1.1 + 40)) % 2 ? IRON[2] : IRON[4]) }] });
  shoulders(parts, piece, B, (k) => spaulder(1.15, k, 5.8, RUST, { n: 2, spots: 0x5c3018 }));
  parts.sword.add(piece('halberd', () => {
    const L = 50;
    return carveForm({
      K: 1.2, box: [-4, 4, -20, L + 15, -10, 13], shell: 0.4, blend: 0.6, core: IRON[0], shapes: [...haft(-18, L + 2, 1.3, [L - 7, 14]), slab('head', [0, L, 4.4], [1.3, 8, 7.4], 0.2), path('hook', [[0, L + 1, 0], [0, L + 1, -5], [0, L - 3, -8.4]], 1.6, 0.3, { hard: true }), horn('spike', [0, L + 2, 0], [0, 1, 0], 12, 1.6)],
      paint: (q) => { if (q.tag === 'haft' || q.tag === 'collar') return haftPaint(q); if (q.d > 0) return 0; if (q.tag === 'head' && Math.hypot(q.x, q.z) < 1.35) return haftPaint(q); if (q.tag !== 'head') return toneAt(RUST, 0.5 + q.shape.along(q.x, q.y, q.z) * 0.5); const v = q.y - L; const front = 11 - Math.abs(v) * 0.3; if (q.z > front || Math.abs(v) > 3 + q.z * 0.5) return 0; return front - q.z < 1.4 ? RUST[5] : Math.abs(q.x) > 0.5 && Math.hypot(v, q.z - 4) < 1.2 ? GORE[2] : steel(RUST, q, 0, 0x5c3018, 0.6); },
    });
  }));
}
/** A chaplain in red, with a bowl of what the rest are made to give. */
function bloodacolyte(parts, piece) {
  const B = man(parts, piece, BUILD.acolyte, {
    skin: PALE, hands: [clawHand(3.6, -1, 0.7), undefined],
    head: (K) => carveForm({
      K, box: [-11, 11, -9, 27, -13, 10], blend: 1.1, core: ROYAL[0], shapes: [...faceShapes({ ears: 0, w: 0.9 }), ell('hood', [0, 9.6, -2.4], [7, 7.8, 7]), path('peak', [[0, 14, -2], [0, 20, -4.4], [0, 24, -8]], 5.4, 1), path('edge', [[-5.4, -2, 3], [-6.4, 7, 4], [-4, 14.6, 4.4], [0, 17, 4.6], [4, 14.6, 4.4], [6.4, 7, 4], [5.4, -2, 3]], 1.3, 1.3), ell('drape', [0, -2.4, -0.6], [9.4, 5.4, 7.6])],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        if (tag === 'edge') return Math.abs(((x + y * 1.3 + 60) % 3) - 1.5) < 0.6 ? GOLD[4] : GOLD[2];
        if (tag === 'hood' || tag === 'peak' || tag === 'drape') return tag === 'hood' && z > 3.4 ? 0 : tag === 'drape' && y < -6.4 ? GOLD[2] : cloth(ROYAL, q, 0.04, 6);
        // A blindfold, with the sun on it, and it sees through that.
        if (Math.abs(y - 7.6) < 1.7) return Math.hypot(x, y - 7.6) < 1.2 && z > 3 ? lamp(GORE[4]) : 0x1c1014;
        return face(q, PALE, { eye: [0x1c1014, 0x1c1014], mouth: GORE[2], hollow: 0.2 });
      },
    }),
    extra: (part) => (part === 'foreArm' ? [sleeve(0.4, 3.6, -9.8, 6, { lean: 1 })] : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (part === 'torso') { const s = Math.abs(Math.abs(x) - 3.6) < 1.5 && q.nz > 0; return band(q, 1, 3.2, GOLD, { th: 1.4 }) || (d > (s ? 1.4 : 0.8) ? -1 : s ? (blackSun((Math.abs(x) - 3.6) * 1.1, ((y + 40) % 6) - 3, 1.7) ? GORE[3] : BONE[3]) : cloth(ROYAL, q, 0, 7)); }
      if (part === 'upperArm') return d > 0.7 ? -1 : cloth(ROYAL, q, 0, 5);
      if (part === 'foreArm') return tag === 'sleeve' ? (d > 0 ? -1 : y < -8.8 ? GOLD[3] : cloth(ROYAL, q, 0.04, 6)) : limb(q) ? (d > 0 ? -1 : lit(PALE, q, -0.1)) : tag === 'claw' ? 0 : d > 0 ? -1 : y < -15 ? GORE[1] : lit(PALE, q);
      return d > 0 ? -1 : lit(ROYAL, q, -0.2);
    },
  });
  hangSkirt(parts, piece, 'robe', { K: 1.15, len: 42, flare: 7, open: 0.2, layers: [{ out: 1, thick: 1, hem: (a) => (Math.abs(a) < 0.34 ? 33 : 0), paint: (p) => (Math.abs(p.a) > 0.27 || p.hem < 1 ? GOLD[3] : blackSun(p.a * 15, ((p.h + 1) % 9) - 4.5, 2.4) ? GORE[3] : BONE[3]) }, { out: 0, thick: 1.1, hem: ragged(42, 11, 4, 631), folds: 8, deep: 1.1, paint: (p) => (p.hem < 1.2 ? GOLD[2] : p.h > 32 ? toneAt(GOWN, 0.1 + p.fold * 0.14) : toneAt(ROYAL, 0.44 + p.fold * 0.26 - p.t * 0.14)) }] });
  holds(parts, piece, 'bowl', () => carveForm({ K: 1.5, box: [-7, 7, -4, 13, -7, 7], blend: 0.6, core: GORE[2], shapes: [ell('bowl', [0, 0, 0], [4.6, 3, 4.6], { hard: true }), hoop('rim', [0, 1.4, 0], 4.4, 0.6), ell('foot', [0, -3, 0], [2, 0.9, 2], { hard: true }), ell('orb', [0, 5.4, 0], 3.1), tongue(-2, 1, 1, 6, 1.1, 1.4, 0, 1), tongue(2, 1, -1, 7, 1.1, -1.2, 0, 2)], paint: (q) => (q.tag === 'flame' ? fire(GORE, q) : q.d > 0 || (q.tag === 'bowl' && q.y > 1.4) ? 0 : q.tag === 'orb' ? lampAt(GORE.slice(2), 0.3 + q.ny * 0.4) : toneAt(GOLD, 0.5 + q.ny * 0.3)) }), 0, -5, 4.4);
  parts.sword.visible = false;
}
/** What Mortimer Vane digs up: long in the arm, and it never had time to close its mouth. */
function gravehusk(parts, piece) {
  const HUSK = [0x201c18, 0x38322a, 0x544c3e, 0x726854, 0x92866e, 0xb0a48a];
  man(parts, piece, BUILD.husk, {
    skin: HUSK, nail: BONE, shin: shinForm, hands: [clawHand(3.6, -1, 1.5), clawHand(3.6, 1, 1.5)], fingers: 0.4,
    head: (K) => carveForm({
      K, box: [-8, 8, -7, 18, -10, 11], blend: 0.9, core: HUSK[0], shapes: [ell('skull', [0, 9, -1], [5, 5.8, 6]), ell('face', [0, 5.4, 2.4], [3.6, 3.6, 3.6]), path('brow', [[-4, 9.8, 3], [0, 8.8, 5.4], [4, 9.8, 3]], 0.9, 0.9), path('jaw', [[-3.6, 3, 0], [-3, -3.6, 3], [0, -4.6, 5.4], [3, -3.6, 3], [3.6, 3, 0]], 1.1, 1.1), ...both((k) => ell('cheek', [k * 3, 5.6, 3.4], [1.2, 1, 1.4])), ...[-3, -1, 1, 3].map((x) => path('hair', [[x, 13, -3], [x * 1.6, 7, -6.4], [x * 1.5, -3 + Math.abs(x), -5]], 0.8, 0.4, { hard: true }))],
      paint: (q) => {
        const { x, y, z, d, tag } = q;
        if (d > 0) return 0;
        if (tag === 'hair') return HAIR[3];
        const ax = Math.abs(x);
        if (z > 2.6) {
          const e = Math.hypot(ax - 2.1, y - 7.4);
          if (e < 0.5) return lamp(SOUL[4]);
          if (e < 0.9) return lamp(SOUL[2]);
          if (e < 1.7) return HAIR[0];
          if (ax < 0.7 && y > 4.6 && y < 6) return HAIR[0];
          if (y > 2 && y < 3.6 && ax < 3 && tag !== 'jaw') return Math.floor((x + 30.4) / 0.85) % 2 ? BONE[4] : HAIR[0];
        }
        if (tag === 'jaw' && q.ny > 0.4 && z > 2) return Math.floor((x + 30.4) / 0.85) % 2 ? BONE[4] : HAIR[0];
        return lit(HUSK, q, tag === 'brow' ? 0.1 : 0);
      },
    }),
    extra: (part) => (part === 'torso' ? [0, 1, 2, 3, 4].map((i) => horn('spur', [0, 4 + i * 4.2, -5.6], [0, 0.2, -1], 2.6, 1.1)) : []),
    worn: (part, k, q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'spur' || tag === 'claw') return 0;
      if (part === 'torso') {
        const ax = Math.abs(x);
        if (y > 6 && y < 20 && tag !== 'trap') { const u = (((y + ax * 0.42) % 2.7) + 2.7) % 2.7; if (u < 1.3) return d > 0.6 * Math.sin((u / 1.3) * Math.PI) ? -1 : toneAt(HUSK, 0.62 + q.ny * 0.2); return d > -0.5 ? -1 : ax < 4 && q.nz > 0 ? SOUL[0] : HUSK[0]; }
        // Half a shroud, still pinned.
        if (y < 6.4 + Math.sin(Math.atan2(x, z) * 6) * 1.4) return d > 0.8 ? -1 : cloth(LINEN, q, -0.2, 6);
        return 0;
      }
      if (part === 'upperArm' && k < 0) return y > -7 + Math.sin(Math.atan2(x, z) * 5) * 1.6 ? (d > 0.7 ? -1 : cloth(LINEN, q, -0.2, 5)) : 0;
      if (part === 'foreArm' && limb(q)) return Math.abs(((y * 1 + x * 0.4 + 40) % 2.6) - 1.3) < 0.8 && y < -3 && y > -10 && k > 0 ? (d > 0.4 ? -1 : toneAt(LINEN, 0.4 + q.nz * 0.2)) : 0;
      if (part === 'shin' && y < -17) return d > 0 ? -1 : lit(EARTH, q);
      return 0;
    },
  });
  hangSkirt(parts, piece, 'shroud', { K: 1.1, len: 27, flare: 2.4, open: 0.5, layers: [{ out: 0.3, thick: 1, hem: ragged(27, 13, 15, 641), folds: 8, deep: 0.7, paint: (p) => (p.h > 17 ? toneAt(EARTH, 0.5 + p.fold * 0.2) : toneAt(LINEN, 0.34 + p.fold * 0.24 - p.t * 0.14)) }] });
  parts.sword.visible = false;
  // It fights with its nails: the ribbon behind a stroke comes off them (src/entities/strikeFx.js).
  parts.strikers = [parts.elbowR, parts.elbowL].map((node) => ({ node, kind: 'claw' }));
}

const COURT_BUILD = { gravewright, grimmaul, headsman, sercorvin, countess, vorgrath, doctorthorne, patchwork, evaine, sunlessduke, courtthrall, bloodacolyte, gravehusk };
/** Each builds a model: `COURT_RIGS[type]()`. */
export const COURT_RIGS = Object.fromEntries(Object.entries(COURT_BUILD).map(([k, fn], i) => [k, rigOf(`hw${i}`, fn)]));
