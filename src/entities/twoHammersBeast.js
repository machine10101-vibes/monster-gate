/**
 * Two-handed war hammers for the jungle and desert beasts. Each head is carved from the animal itself
 * rather than a shared block: a Tyrant Rex skull with its jaw agape, a Bengal Tiger mask over a hide-bound
 * drum, a Battle Raptor's sickle-clawed foot, a Sandworm's toothed maw, and a whole Scorpion clutching the haft.
 *
 * Grip at the origin, weapon along +z, one voxel per WEAPON_SIZE. The haft is clear for both hands up to z = 28.
 * Needs only ctx, rod, ball and ringAt from the weapon kit.
 */
import { TREX, TIGER, RAPTOR } from '../data/beasts.js';
import { J, lerp, shade, mix, hash3, vnoise, curve, tube, horn } from './monsterKit.js';

/* ------------------------------ shared solids ------------------------------ */

/** Ellipsoid at p with radii r. col(x, y, z, d) with d 0 at the centre -> 1 at the skin. */
function ell(c, p, r, col, glow = false) {
  for (let z = Math.floor(p[2] - r[2]); z <= Math.ceil(p[2] + r[2]); z++)
    for (let y = Math.floor(p[1] - r[1]); y <= Math.ceil(p[1] + r[1]); y++)
      for (let x = Math.floor(p[0] - r[0]); x <= Math.ceil(p[0] + r[0]); x++) {
        const d = Math.hypot((x + 0.5 - p[0]) / r[0], (y + 0.5 - p[1]) / r[1], (z + 0.5 - p[2]) / r[2]);
        if (d > 1) continue;
        const v = typeof col === 'function' ? col(x, y, z, d) : col;
        if (v != null) c.set(x, y, z, v, glow);
      }
}

/** Straight tapered limb from a to b. col(t, x, y, z, d). */
function limb(c, a, b, r0, r1, col, flatY = 1) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  tube(c, curve((t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], len), (t) => lerp(r0, r1, t), (t, d, x, y, z) => (typeof col === 'function' ? col(t, x, y, z, d) : col), false, flatY);
}

/** Quadratic bezier through three control points. */
const bez = (a, m, b) => (t) => [0, 1, 2].map((i) => (1 - t) * (1 - t) * a[i] + 2 * (1 - t) * t * m[i] + t * t * b[i]);

/**
 * Solid of revolution about the x axis through (y 0, z zc). rf(x, ang) is the outer radius, inner(x) a bore.
 * col(x, y, z, q, ang, d): q 0 at the axis -> 1 at the skin, d the distance from the axis.
 */
function latheX(c, x0, x1, zc, rf, col, inner = null) {
  for (let x = x0; x <= x1; x++) {
    const ri = inner ? inner(x + 0.5) : 0;
    const n = Math.ceil(rf(x + 0.5, 0)) + 3;
    for (let dz = -n; dz < n; dz++)
      for (let y = -n; y < n; y++) {
        const d = Math.hypot(y + 0.5, dz + 0.5);
        if (d < ri) continue;
        const ang = Math.atan2(dz + 0.5, y + 0.5);
        const r = rf(x + 0.5, ang);
        if (d > r) continue;
        const v = col(x, y, zc + dz, d / r, ang, d);
        if (v != null) c.set(x, y, zc + dz, v);
      }
  }
}

/** Piecewise-linear profile through [x, r] samples. */
const profile = (pts) => (x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][1];
};

/** Recolour the exposed voxels inside a ball. */
function stain(c, p, r, col) {
  for (let z = Math.floor(p[2] - r); z <= p[2] + r; z++)
    for (let y = Math.floor(p[1] - r); y <= p[1] + r; y++)
      for (let x = Math.floor(p[0] - r); x <= p[0] + r; x++) {
        if (!c.has(x, y, z) || Math.hypot(x + 0.5 - p[0], y + 0.5 - p[1], z + 0.5 - p[2]) > r) continue;
        c.set(x, y, z, typeof col === 'function' ? col(x, y, z) : col);
      }
}

/** Scoop a ball out of whatever is there. */
function scoop(c, p, r) {
  for (let z = Math.floor(p[2] - r); z <= p[2] + r; z++)
    for (let y = Math.floor(p[1] - r); y <= p[1] + r; y++)
      for (let x = Math.floor(p[0] - r); x <= p[0] + r; x++)
        if (Math.hypot(x + 0.5 - p[0], y + 0.5 - p[1], z + 0.5 - p[2]) <= r) c.clear(x, y, z);
}

/* ================================================================== */
/* Tyrant Rex: the skull itself, jaw agape, lashed to a thigh bone     */
/* ================================================================== */

const RX = {
  bone: 0xdccfac, boneLo: 0xa8996f, boneDark: 0x7a6d4c, boneHi: 0xf0e6cc,
  fang: TREX.tooth, fangLo: TREX.toothLo, gum: TREX.mouth, mouth: 0x5a1c1e,
  grn: TREX.green, grnLo: TREX.greenLo, red: TREX.stripe, redLo: TREX.stripeDeep,
  ridge: TREX.ridge, ridgeHi: TREX.ridgeHi,
};
const REX_CLAW = { root: TREX.clawLo, body: TREX.claw, tip: TREX.clawTip };

const rexHide = (x, y, z) => {
  const f = (((z + Math.round(Math.atan2(y + 0.5, x + 0.5) * 2)) % 5) + 5) % 5;
  return f === 0 ? J(RX.red, x, y, z, 900, 0.05) : J(hash3(x, y, z >> 1, 901) < 0.6 ? RX.grn : RX.grnLo, x, y, z, 902, 0.05);
};
/** Old bone: pale on the crown, shadowed underneath, pitted, with the odd crack. */
const rexBone = (x, y, z, zc = 90) => {
  const crack = Math.abs(vnoise(x * 0.33, y * 0.33, z * 0.33, 903) - 0.5) < 0.022;
  if (crack) return J(RX.boneDark, x, y, z, 904, 0.04);
  const base = hash3(x >> 1, y >> 1, z >> 1, 905) < 0.14 ? RX.boneLo : RX.bone;
  return J(shade(base, 1 + Math.max(-0.16, Math.min(0.08, (z - zc) * 0.02))), x, y, z, 906, 0.035);
};
const rexTooth = (c, a, b, r) => limb(c, a, b, r, 0.45, (t, x, y, z) => J(t < 0.16 ? RX.gum : t > 0.72 ? 0xffffff : mix(RX.fangLo, RX.fang, t * 1.6), x, y, z, 907, 0.03));

function rexTwoHammer(K) {
  const c = K.ctx();
  // A thigh bone for a haft, its knuckle left on the butt end.
  K.rod(c, -11, 84, 2.2, (x, y, z) => J(z % 11 === 0 ? RX.boneLo : x + y > 0 ? RX.bone : shade(RX.bone, 0.92), x, y, z, 908, 0.04));
  K.rod(c, -9, 28, 2.55, rexHide);
  K.ringAt(c, -9, 2.6, RX.bone, 1);
  K.ringAt(c, 28, 2.6, RX.bone, 2);
  for (const d of [-1, 1]) K.ball(c, d * 2.1, 0, -13.5, 3.1, (x, y, z) => rexBone(x, y, z, -13));
  horn(c, curve((t) => [0, 0, -15 - t * 5], 5), 2, 0.5, REX_CLAW, { ridges: 2, seed: 909 });
  K.ball(c, 0, 0, 44, 3.1, (x, y, z) => rexBone(x, y, z, 44), false, 0.7);
  // A band of striped hide under the skull, hung with toe claws.
  K.rod(c, 56, 66, 3.3, rexHide);
  K.ringAt(c, 55, 3.4, RX.boneLo, 3);
  K.ringAt(c, 67, 3.4, RX.boneLo, 4);
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2 + 0.6;
    horn(c, curve((t) => [Math.cos(ang) * (3 + Math.sin(t * 1.9) * 4.6), Math.sin(ang) * (3 + Math.sin(t * 1.9) * 4.6), 62 - t * 9], 10), 1.9, 0.45, REX_CLAW, { ridges: 2, seed: 910 });
  }

  // ---- The skull, in profile across the haft: braincase behind, the long snout the striking face. ----
  const bone = (x, y, z) => rexBone(x, y, z, 91);
  ell(c, [-5, 0, 91.5], [9.2, 7.6, 7.4], bone);
  // Jaw hinge below and behind the eye.
  for (const d of [-1, 1]) ell(c, [-7, d * 6, 86], [3.2, 2.1, 3.6], bone);
  const snoutTop = (t) => 98 - 5.2 * t ** 1.6 + (t > 0.78 ? 1.5 * Math.sin(((t - 0.78) / 0.22) * Math.PI) : 0);
  const snoutHalf = (t) => lerp(7.5, 4.3, t ** 0.9) * (t > 0.9 ? 1 - ((t - 0.9) / 0.1) ** 2 * 0.45 : 1);
  for (let x = -1; x <= 22; x++) {
    const t = Math.max(0, x + 0.5) / 22.5;
    const top = snoutTop(t);
    const hy = snoutHalf(t);
    for (let z = 85; z < top; z++)
      for (let y = -Math.ceil(hy); y < Math.ceil(hy); y++) {
        const u = Math.abs(y + 0.5) / hy;
        const v = (z + 0.5 - 85) / (top - 85);
        if (u > 1 || u ** 3 + Math.max(0, v * 2 - 1) ** 3 > 1) continue;
        // The roof of the mouth is hollow between the tooth rows.
        if (z < 87.5 && Math.abs(y + 0.5) < hy - 2.1 && x > 0 && x < 21) continue;
        const roof = z < 89 && Math.abs(y + 0.5) < hy - 2.1;
        c.set(x, y, z, roof ? J(RX.mouth, x, y, z, 911, 0.05) : bone(x, y, z));
      }
  }
  for (const d of [-1, 1]) {
    // Heavy brow over each socket, and the amber still burning inside.
    ell(c, [3.5, d * 5.6, 98], [4.6, 2.6, 2.3], bone);
    scoop(c, [3.5, d * 8.6, 92.8], 3.5);
    stain(c, [3.5, d * 8, 92.8], 4.6, (x, y, z) => (Math.abs(y + 0.5) < 6.6 ? J(0x2a1c14, x, y, z, 912, 0.05) : c.get(x, y, z)));
    ell(c, [3.5, d * 5, 92.8], [1.5, 1.2, 1.5], (x, y, z, q) => (q < 0.6 ? TREX.eyeHi : TREX.eye), true);
    // The window in the snout ahead of the eye, and the nostril.
    scoop(c, [11, d * 8.2, 91.6], 2.9);
    stain(c, [11, d * 7.2, 91.6], 3.3, (x, y, z) => (Math.abs(y + 0.5) < 5.2 ? J(0x3a2a1c, x, y, z, 913, 0.05) : c.get(x, y, z)));
    scoop(c, [19.5, d * 4.6, 92.2], 1.5);
    // The window behind the eye.
    scoop(c, [-5.5, d * 8.8, 91.5], 2.8);
    stain(c, [-5.5, d * 8, 91.5], 3.4, (x, y, z) => (Math.abs(y + 0.5) < 6.2 ? J(0x3a2a1c, x, y, z, 914, 0.05) : c.get(x, y, z)));
  }
  // Upper teeth, a few of them tusk-long.
  for (let i = 0; i < 8; i++) {
    const x = 2.5 + i * 2.5;
    const hy = snoutHalf(x / 22.5) - 1.1;
    const big = i % 3 === 1;
    for (const d of [-1, 1]) rexTooth(c, [x, d * hy, 85.8], [x + 0.8, d * (hy + 0.3), 85.8 - (big ? 6.6 : 4.2)], big ? 1.45 : 1.15);
  }
  for (const y of [-1.6, 1.6]) rexTooth(c, [21.2, y, 86], [22.4, y, 81.6], 1.1);
  // The lower jaw hangs open on its hinge, both halves meeting at the chin.
  for (const d of [-1, 1]) {
    tube(c, curve(bez([-7.5, d * 6.2, 85], [3, d * 6.6, 77.2], [20, d * 2.3, 74.5]), 32), (t) => lerp(3.5, 2.4, t), (t, q, x, y, z) => rexBone(x, y, z, 80), false, 0.62);
    for (let i = 0; i < 7; i++) {
      const t = 0.32 + i * 0.094;
      const p = bez([-7.5, d * 5.2, 85], [3, d * 5.6, 77.2], [20, d * 1.6, 74.5])(t);
      const big = i % 3 === 2;
      rexTooth(c, [p[0], p[1], p[2] + 1.9], [p[0] - 0.4, p[1], p[2] + 1.9 + (big ? 4.6 : 3)], big ? 1.3 : 1.05);
    }
  }
  ell(c, [20, 0, 74.6], [2.8, 3.2, 2.7], (x, y, z) => rexBone(x, y, z, 78));
  // The dark nubs of its spine still stand along the crown.
  for (let i = 0; i < 6; i++) {
    const x = -11 + i * 3.6;
    const top = x < 0 ? 91.5 + 7.4 * Math.sqrt(Math.max(0, 1 - ((x + 5) / 9.2) ** 2)) : snoutTop(x / 22.5) + 0.4;
    limb(c, [x, 0, top - 1], [x - 1.2, 0, top + 3.6 - i * 0.35], 1.5, 0.5, (t, xx, y, z) => J(t > 0.6 ? RX.ridgeHi : RX.ridge, xx, y, z, 915, 0.05));
  }
  // The back of the skull is bound in hide, and three toe claws are lashed there for a pick.
  ell(c, [-10.2, 0, 91.5], [4.4, 7.4, 7.2], (x, y, z, q) => (q > 0.55 ? rexHide(z, y, x) : null));
  for (const [y, zz, len] of [[-4.6, 93, 10], [0, 90, 13], [4.6, 93, 10]])
    horn(c, curve((t) => [-13 - t * len, y * (1 + t * 0.25), zz + t * 2.5 - t * t * 8], len + 3), 2.7, 0.5, REX_CLAW, { ridges: 3, seed: 916 });
  return c.done();
}

/* ================================================================== */
/* Bengal Tiger: the snarling mask on a hide-bound, bronze-faced drum  */
/* ================================================================== */

const TG = {
  lo: TIGER.orangeLo, mid: TIGER.orange, hi: TIGER.orangeHi, black: 0x17110d, blackHi: 0x2a201a,
  white: TIGER.white, whiteLo: TIGER.whiteLo, pink: TIGER.pink, nose: TIGER.nose, mouth: 0x4a141e,
  fang: TIGER.tooth, bronze: 0xb07a34, bronzeHi: 0xe3b25c, bronzeLo: 0x6e4a1e, wood: 0x2a1c12,
};
const TIGER_CLAW = { root: 0x3a2c22, body: 0xe6d8b6, tip: 0xfff8e6 };
const tgFur = (x, y, z, s = 920) => J(hash3(x >> 1, y >> 1, z >> 1, s) < 0.3 ? TG.hi : hash3(x >> 1, y >> 1, z >> 1, s + 1) < 0.25 ? TG.lo : TG.mid, x, y, z, s + 2, 0.035);
const tgBronze = (x, y, z, hi = false) => J(hi ? TG.bronzeHi : hash3(x, y >> 1, z >> 1, 923) < 0.2 ? TG.bronzeLo : TG.bronze, x, y, z, 924, 0.04);

function tigerTwoHammer(K) {
  const c = K.ctx();
  const ZC = 88;
  K.rod(c, -10, 82, 2.2, (x, y, z) => J(shade(TG.wood, (z >> 2) & 1 ? 1 : 0.88), x, y, z, 925, 0.05));
  // Grip of striped hide.
  K.rod(c, -8, 28, 2.55, (x, y, z) => {
    const f = (((z + Math.round(Math.atan2(y + 0.5, x + 0.5) * 1.6)) % 6) + 6) % 6;
    return f < 2 ? J(TG.black, x, y, z, 926, 0.05) : tgFur(x, y, z, 927);
  });
  for (const z of [-9, 29, 42]) K.ringAt(c, z, 2.7, TG.bronze, z);
  // Pommel: a bronze cap gripping one fang.
  K.ball(c, 0, 0, -11, 3.2, (x, y, z) => tgBronze(x, y, z, z > -11), false, 0.8);
  horn(c, curve((t) => [t * t * 2.2, 0, -13 - t * 7], 7), 1.9, 0.45, { root: TG.whiteLo, body: TG.fang, tip: 0xffffff }, { ridges: 1, seed: 928 });
  // The ringed tail winds up the haft to the head, its black tip flicking free.
  tube(c, curve((t) => {
    const a = t * Math.PI * 3.4 + 1.2;
    const r = 4 + (t < 0.18 ? (1 - t / 0.18) ** 1.5 * 6 : 0);
    return [Math.cos(a) * r, Math.sin(a) * r, 46 + t * 30];
  }, 70), (t) => lerp(1.5, 2.7, Math.min(1, t * 1.6)), (t, d, x, y, z) => (t < 0.1 || Math.floor(t * 13) % 2 === 1 ? J(TG.black, x, y, z, 929, 0.05) : tgFur(x, y, z, 930)));

  // ---- The drum: tiger hide stretched round a core, capped in bronze at both striking faces. ----
  for (let x = -20; x < 20; x++) {
    const ax = Math.abs(x + 0.5);
    const cap = ax > 13;
    const rim = (ax > 13 && ax < 15) || ax > 18;
    const r = cap ? (rim ? 11 : 10) : 9.1 + Math.sin((ax / 13) * Math.PI) * 0.5;
    for (let dz = -12; dz < 12; dz++)
      for (let y = -12; y < 12; y++) {
        const d = Math.hypot(y + 0.5, dz + 0.5);
        if (d > r) continue;
        let col;
        if (cap) {
          // Each face is ringed and bossed, like a paw pad pressed in bronze.
          const face = ax > 19;
          col = face ? tgBronze(x, y, dz, d < 2.6 || (d > 5.6 && d < 7)) : tgBronze(x, y, dz, rim);
          if (face && d > 2.6 && d < 3.6) col = J(TG.bronzeLo, x, y, dz, 931, 0.04);
        } else {
          const ang = Math.atan2(dz + 0.5, y + 0.5);
          // Stripes fork and taper as they run down toward the white belly.
          const down = Math.max(0, -Math.sin(ang));
          const wob = Math.sin(ang * 2.3 + x * 0.35) * 1.3;
          const f = ((((x + 0.5 + wob) % 5) + 5) % 5);
          const stripe = f < 1.9 * (1 - down * 0.75);
          const belly = down > 0.86;
          col = stripe && !belly ? J(TG.black, x, y, dz, 932, 0.05) : belly ? J(hash3(x >> 1, y, dz, 933) < 0.3 ? TG.whiteLo : TG.white, x, y, dz, 934, 0.03) : tgFur(x, y, dz, 935);
        }
        c.set(x, y, ZC + dz, col);
      }
  }
  // Four claws hook out past the rim of each face.
  for (const d of [-1, 1])
    for (let a = 0; a < 4; a++) {
      const ang = (a / 4) * Math.PI * 2 + Math.PI / 4;
      horn(c, curve((t) => {
        const r = 9.8 + Math.sin(t * Math.PI * 0.75) * 3.6 - t * t * 4;
        return [d * (14 + t * 11), Math.cos(ang) * r, ZC + Math.sin(ang) * r];
      }, 14), 2.3, 0.45, TIGER_CLAW, { ridges: 2, seed: 936 });
    }

  // ---- The mask: the tiger's own head, snarling out of the front of the drum. ----
  const HY = 7.8;
  const HZ = ZC + 1.5;
  ell(c, [0, HY, HZ], [9.8, 7, 9.2], (x, y, z) => {
    // Brow stripes: a centre blaze and chevrons either side, cheeks barred.
    const ax = Math.abs(x + 0.5);
    const up = z + 0.5 - HZ;
    const chev = up > 2.2 && ((((up - ax * 0.55) % 3.2) + 3.2) % 3.2) < 1.1 && ax > 1;
    const blaze = up > 3.4 && ax < 1 && Math.floor(up) % 3 !== 0;
    const bar = up <= 2.2 && up > -4 && ax > 5.2 && ((((up + ax * 0.5) % 3) + 3) % 3) < 1;
    return chev || blaze || bar ? J(TG.black, x, y, z, 937, 0.05) : tgFur(x, y, z, 938);
  });
  // Ears, black-backed with a white spot, pale inside.
  for (const d of [-1, 1]) {
    ell(c, [d * 7, HY - 0.5, HZ + 9.6], [3.5, 2.2, 3.9], (x, y, z) => (y + 0.5 > HY + 0.3 ? J(z + 0.5 > HZ + 11.9 ? TG.black : TG.white, x, y, z, 939, 0.03) : Math.hypot(x + 0.5 - d * 7, z + 0.5 - HZ - 9.8) < 1.4 ? TG.white : J(TG.black, x, y, z, 940, 0.05)));
    // White cheek ruffs sweeping out and down.
    ell(c, [d * 8.4, HY + 1.6, HZ - 4], [4.2, 3.5, 4.6], (x, y, z) => (hash3(x, y, z >> 1, 941) < 0.22 && Math.abs(x + 0.5) > 9.2 ? J(TG.black, x, y, z, 942, 0.05) : J(hash3(x >> 1, y, z, 943) < 0.3 ? TG.whiteLo : TG.white, x, y, z, 944, 0.03)));
    limb(c, [d * 10, HY + 2, HZ - 4.6], [d * 13.8, HY + 1, HZ - 8.6], 2.3, 0.6, (t, x, y, z) => J(t > 0.75 ? TG.whiteLo : TG.white, x, y, z, 945, 0.03));
  }
  // Muzzle, nose and the open mouth.
  ell(c, [0, HY + 6.2, HZ - 2.4], [5.2, 3.8, 3.6], (x, y, z) => J(z + 0.5 > HZ - 0.4 && Math.abs(x + 0.5) < 2.8 ? TG.mid : TG.white, x, y, z, 946, 0.03));
  ell(c, [0, HY + 9.6, HZ - 0.9], [2.1, 1.3, 1.5], (x, y, z) => J(TG.nose, x, y, z, 947, 0.03));
  ell(c, [0, HY + 4.4, HZ - 7.6], [4.4, 3.8, 3.4], (x, y, z, q) => J(q > 0.8 ? TG.black : z + 0.5 < HZ - 8.4 && Math.abs(x + 0.5) < 2.4 ? TG.pink : TG.mouth, x, y, z, 948, 0.04));
  ell(c, [0, HY + 3.6, HZ - 11.4], [3.6, 3.2, 1.7], (x, y, z) => J(z + 0.5 > HZ - 11 ? TG.black : TG.white, x, y, z, 949, 0.03));
  for (const d of [-1, 1]) {
    // Eyes burning yellow in black rims.
    ell(c, [d * 4.4, HY + 5.9, HZ + 3], [2.4, 1.6, 1.8], (x, y, z) => J(TG.black, x, y, z, 950, 0.04));
    ell(c, [d * 4.4, HY + 6.9, HZ + 3], [1.5, 1.1, 1.2], (x, y, z, q) => (q < 0.55 ? TIGER.eyeHi : TIGER.eye), true);
    // The long upper fangs and the shorter lowers.
    horn(c, curve((t) => [d * (3 + t * 0.6), HY + 8.4 + Math.sin(t * 2.2) * 1.3, HZ - 4.6 - t * 10.5], 11), 1.7, 0.4, { root: TG.whiteLo, body: TG.fang, tip: 0xffffff }, { ridges: 1, seed: 951 });
    limb(c, [d * 2.2, HY + 5.6, HZ - 11], [d * 2.3, HY + 6.2, HZ - 7.4], 1, 0.4, (t, x, y, z) => J(t > 0.6 ? 0xffffff : TG.fang, x, y, z, 952, 0.03));
  }
  // A bronze band clamps the drum to the haft.
  K.rod(c, 74, 78, 4, (x, y, z) => tgBronze(x, y, z, z === 74 || z === 78));
  return c.done();
}

/* ================================================================== */
/* Battle Raptor: the killing foot, sickle talon out, armour for a poll */
/* ================================================================== */

const RP = {
  olive: RAPTOR.olive, oliveHi: RAPTOR.oliveHi, oliveLo: RAPTOR.oliveLo, khaki: 0x7d7a48, tan: RAPTOR.tan, tanHi: RAPTOR.tanHi,
  brown: RAPTOR.brown, belly: RAPTOR.belly, grey: RAPTOR.grey, greyHi: RAPTOR.greyHi, greyLo: RAPTOR.greyLo, seam: 0x34363a,
  scar: 0x8a2022, scarDeep: RAPTOR.scarDeep, wood: 0x5b4a30,
};
const RAPTOR_CLAW = { root: 0x2c2d31, body: 0x5a5c62, tip: 0xd9d4c2 };
/** Camouflage hide laid in two-voxel tiles: olive and khaki blotched with tan and brown. */
const rpHide = (x, y, z, s = 960) => {
  const tx = x >> 1, ty = y >> 1, tz = z >> 1;
  const n = vnoise(tx * 0.42, ty * 0.42, tz * 0.42, s);
  const h = hash3(tx, ty, tz, s + 1);
  const base = n > 0.64 ? (h < 0.5 ? RP.tan : RP.tanHi) : n < 0.34 ? (h < 0.5 ? RP.brown : RP.oliveLo) : h < 0.3 ? RP.khaki : h < 0.6 ? RP.oliveHi : RP.olive;
  return J(base, x, y, z, s + 2, 0.035);
};
const rpPlate = (x, y, z, edge = false, s = 963) => J(edge ? RP.greyHi : hash3(x >> 1, y >> 1, z >> 1, s) < 0.22 ? RP.greyLo : RP.grey, x, y, z, s + 1, 0.04);

function raptorTwoHammer(K) {
  const c = K.ctx();
  K.rod(c, -10, 84, 2.1, (x, y, z) => J(shade(RP.wood, (z >> 2) & 1 ? 1 : 0.9), x, y, z, 965, 0.05));
  // Camouflage hide grip, cross-bound with a scar-red thong.
  K.rod(c, -8, 28, 2.5, (x, y, z) => {
    const ang = Math.round(Math.atan2(y + 0.5, x + 0.5) * 1.9);
    const f = (((z + ang) % 9) + 9) % 9;
    const g = (((z - ang) % 9) + 9) % 9;
    return f === 0 || g === 0 ? J(RP.scar, x, y, z, 966, 0.05) : rpHide(x, y, z, 967);
  });
  K.ringAt(c, -9, 2.6, RP.grey, 1);
  K.ringAt(c, 29, 2.6, RP.grey, 2);
  // Pommel: a stone plate cap and a hooked finger claw.
  K.rod(c, -12, -10, 3.3, (x, y, z) => rpPlate(x, y, z, z === -10));
  horn(c, curve((t) => [Math.sin(t * 2) * 4.2, 0, -12.5 - t * 6 + t * t * 3.5], 9), 2, 0.4, RAPTOR_CLAW, { ridges: 2, seed: 968 });
  // Lapped armour plates climb the haft to the head, like the shin.
  for (let k = 0; k < 4; k++) {
    const z0 = 58 + k * 5;
    for (let z = z0; z < z0 + 6; z++) K.rod(c, z, z, 3 + (z - z0) * 0.32 + k * 0.15, (x, y, zz) => (zz === z0 + 5 ? rpPlate(x, y, zz, true) : zz === z0 ? J(RP.seam, x, y, zz, 969, 0.04) : rpPlate(x, y, zz)));
  }

  // ---- The foot: a knuckle of camouflage hide, the great sickle talon sweeping out and down. ----
  const ZC = 89;
  ell(c, [1, 0, ZC], [8.6, 6.2, 8], (x, y, z) => (z + 0.5 < ZC - 5.4 ? J(RP.belly, x, y, z, 970, 0.04) : rpHide(x, y, z, 971)));
  limb(c, [5, 0, ZC + 1.5], [13, 0, ZC + 5.2], 5.6, 4.6, (t, x, y, z) => rpHide(x, y, z, 972), 0.85);
  // The talon: charcoal at the quick, grey along the blade, worn pale at the edge and point.
  const sickle = curve((t) => {
    const a = lerp(2.05, -0.62, t);
    const r = 14.2 - t * 2.4;
    return [13.5 + Math.cos(a) * r, 0, ZC - 6.5 + Math.sin(a) * r];
  }, 40);
  tube(c, sickle, (t) => lerp(4.7, 0.55, t ** 0.85), (t, d, x, y, z) => {
    if (t > 0.86) return J(RAPTOR_CLAW.tip, x, y, z, 973, 0.02);
    const ring = Math.floor(t * 30) % 5 === 0;
    const base = t < 0.2 ? mix(RAPTOR_CLAW.root, RAPTOR_CLAW.body, t / 0.2) : mix(RAPTOR_CLAW.body, 0x8c8e94, (t - 0.2) / 0.66);
    return J(ring ? shade(base, 0.8) : d > 0.8 ? shade(base, 1.14) : base, x, y, z, 974, 0.035);
  }, false, 0.62);
  // A cuff of grey scutes where talon meets toe.
  tube(c, curve((t) => [sickle[0][0] - 1 + t * 3.4, 0, sickle[0][2] - 0.6 + t * 1.6], 4), 5.3, (t, d, x, y, z) => rpPlate(x, y, z, t > 0.7), false, 0.85);
  // The two walking toes splay either side, each with its own claw.
  for (const d of [-1, 1]) {
    tube(c, curve(bez([4, d * 3.6, ZC - 3], [12, d * 6.6, ZC - 3.4], [17.5, d * 8.2, ZC - 8]), 16), (t) => lerp(3.3, 2.3, t), (t, q, x, y, z) => (Math.floor(t * 9) % 3 === 2 ? J(RP.oliveLo, x, y, z, 975, 0.04) : rpHide(x, y, z, 976)));
    horn(c, curve((t) => [17.5 + t * 6.4 - t * t * 1.6, d * (8.2 + t * 0.8), ZC - 8 - t * 2.6 - t * t * 5.2], 10), 2.1, 0.45, RAPTOR_CLAW, { ridges: 2, seed: 977 });
    // The dark red X they wear on the flank.
    stain(c, [0, d * 6.4, ZC + 0.5], 5.2, (x, y, z) => {
      if (Math.abs(y + 0.5) < 3.6) return c.get(x, y, z);
      const u = x + 0.5 - 0;
      const v = z + 0.5 - ZC - 0.5;
      return (Math.abs(u - v) < 0.9 || Math.abs(u + v) < 0.9) && Math.hypot(u, v) < 4.6 ? J(Math.hypot(u, v) < 1.2 ? RP.scarDeep : RP.scar, x, y, z, 978, 0.05) : c.get(x, y, z);
    });
  }
  // The poll: stone-grey back plates stacked into a square striking face.
  for (let x = -19; x < -5; x++) {
    const k = Math.floor((x + 19) / 3.5);
    const f = (x + 19) - k * 3.5;
    const face = x < -17;
    const half = face ? 7.6 : 6.1 + (3.5 - f) * 0.34 + (x < -12 ? 0.5 : 0);
    const hy = half * 0.86;
    for (let dz = -Math.ceil(half); dz < Math.ceil(half); dz++)
      for (let y = -Math.ceil(hy); y < Math.ceil(hy); y++) {
        const u = Math.abs(y + 0.5) / hy;
        const v = Math.abs(dz + 0.5) / half;
        if (u > 1 || v > 1 || u + v > 1.62) continue;
        const rimmed = u > 0.84 || v > 0.84 || u + v > 1.46;
        let col = f < 1 && !face ? J(RP.greyLo, x, y, dz, 979, 0.04) : rpPlate(x, y, dz, rimmed && (face || f >= 2.5));
        if (x === -19 && !rimmed) col = (Math.abs(Math.abs(y + 0.5) - Math.abs(dz + 0.5)) < 0.8 && u < 0.6 && v < 0.6) ? J(RP.scar, x, y, dz, 980, 0.05) : rpPlate(x, y, dz, ((y + dz) & 3) === 0);
        c.set(x, y, ZC + dz, col);
      }
  }
  // The crest: three raked grey spikes off the crown, tallest at the back.
  for (const [x, len] of [[-12.5, 11], [-5, 9], [2.5, 6.5]]) {
    const base = x < -5.5 ? ZC + 6 : ZC + 8 * Math.sqrt(Math.max(0.1, 1 - ((x - 1) / 8.6) ** 2)) - 0.5;
    horn(c, curve((t) => [x - t * len * 0.2 - t * t * len * 0.42, 0, base - 1.5 + t * (len + 1.5)], len + 3), 3.1, 0.5, { root: RP.greyLo, body: RP.grey, tip: RP.greyHi }, { ridges: 3, seed: 981, tipFrom: 0.78 });
  }
  // Small plates armour the top of the knuckle either side of the crest.
  stain(c, [1, 0, ZC + 7], 5.6, (x, y, z) => (z + 0.5 > ZC + 4.6 ? ((x & 3) === 0 ? J(RP.seam, x, y, z, 982, 0.04) : rpPlate(x, y, z, (x & 3) === 1)) : c.get(x, y, z)));
  return c.done();
}

/* ================================================================== */
/* Sandworm: the maw itself, three rings of teeth round a red throat   */
/* ================================================================== */

const SW = {
  tan: [0xd9b98a, 0xceac7c, 0xc29e6e, 0xe3c79a, 0xd2b082, 0xb8915f], blot: [0x8f6a45, 0x7a5638, 0xa07a52],
  band: 0x5e3f2a, bandLo: 0x4f3423, lip: 0xe6cc9e, lipHi: 0xeed6aa,
  throat: 0xa8463e, throatLo: 0x8a3430, ridge: 0x6a2422, deep: 0x220909, tongue: 0xc0605a,
  tooth: 0xf6eedc, toothLo: 0xdccdaa, gum: 0xc9a88a,
  collar: 0x4a4744, collarLo: 0x2f2d2b, collarHi: 0x6a6660, hide: 0x8f6a45, hideLo: 0x6b4a30,
};
const SW_HORN = { root: 0x8e6e4c, body: 0xd8bc8c, tip: 0xf2e4c6 };
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
/** Mottled worm hide in two-voxel tiles, with darker blotches. */
const swHide = (x, y, z, s = 1000) => {
  const tx = x >> 1, ty = y >> 1, tz = z >> 1;
  const blot = vnoise(tx * 0.5, ty * 0.5, tz * 0.5, s) > 0.69;
  return J(blot ? pick(SW.blot, hash3(tx, ty, tz, s + 1)) : pick(SW.tan, hash3(tx, ty, tz, s + 2)), x, y, z, s + 3, 0.03);
};
const swCollar = (x, y, z, hi = false) => J(hi ? SW.collarHi : hash3(x, y >> 1, z >> 1, 1004) < 0.3 ? SW.collarLo : SW.collar, x, y, z, 1005, 0.04);

function sandwormTwoHammer(K) {
  const c = K.ctx();
  const ZC = 88;
  // Haft of pale spine-bone, lashed in strips of worm hide.
  K.rod(c, -10, 80, 2.2, (x, y, z) => J(z % 7 === 0 ? SW_HORN.root : SW_HORN.body, x, y, z, 1006, 0.04));
  K.rod(c, -8, 28, 2.55, (x, y, z) => {
    const ang = Math.round(Math.atan2(y + 0.5, x + 0.5) * 1.6);
    const f = (((z + ang) % 6) + 6) % 6;
    return f === 0 ? J(SW.bandLo, x, y, z, 1007, 0.05) : f < 3 ? J(SW.hide, x, y, z, 1008, 0.05) : J(SW.hideLo, x, y, z, 1009, 0.05);
  });
  // Cross lashings up the bare haft.
  K.rod(c, 34, 52, 2.5, (x, y, z) => {
    const ang = Math.round(Math.atan2(y + 0.5, x + 0.5) * 1.9);
    const f = (((z + ang) % 6) + 6) % 6;
    const g = (((z - ang) % 6) + 6) % 6;
    return f === 0 || g === 0 ? J(SW.band, x, y, z, 1010, 0.05) : null;
  });
  // Iron-grey collars, as ring its body, each sprouting sand spines.
  const collarRing = (z, r, n, len, up, seed) => {
    K.rod(c, z, z + 2, r, (x, y, zz) => swCollar(x, y, zz, zz === z + (up > 0 ? 2 : 0)));
    for (let a = 0; a < n; a++) {
      const ang = (a / n) * Math.PI * 2 + seed;
      horn(c, curve((t) => [Math.cos(ang) * (r - 0.6 + Math.sin(t * 1.7) * len * 0.62), Math.sin(ang) * (r - 0.6 + Math.sin(t * 1.7) * len * 0.62), z + 1 + up * t * len * 0.85], len + 2), 1.7, 0.4, SW_HORN, { ridges: 3, seed: 1011 });
    }
  };
  collarRing(-11, 3.1, 4, 5, -1, 0.4);
  collarRing(29, 3, 0, 0, 1, 0);
  collarRing(60, 3.3, 5, 7, 1, 0.9);
  horn(c, curve((t) => [0, 0, -12 - t * 8], 8), 2.6, 0.4, SW_HORN, { ridges: 3, seed: 1012 });

  // ---- The head: the worm's own front end laid across the haft, lip to tail spine. ----
  // Nested ring plates lap back from the lip like dune crests; the tail runs out to a spine.
  const body = profile([[-21, 2.6], [-17, 5], [-12, 7.2], [-6, 8.8], [0, 9.4], [4, 9], [7, 8.4], [10, 9.6], [14, 11.8], [17, 12.4], [19, 11.6], [20, 10.6]]);
  const SEAMS = [-17, -12.5, -7.5, -2, 4, 9.5];
  const plateOf = (x, ang) => {
    // The trailing edge of each plate ripples, so the seams run like wind ridges in sand.
    const xs = x + Math.sin(ang * 4) * 0.9;
    let k = 0;
    while (k < SEAMS.length && xs > SEAMS[k]) k++;
    const a = k ? SEAMS[k - 1] : -21;
    const b = k < SEAMS.length ? SEAMS[k] : 20;
    return { k, f: (xs - a) / (b - a), fromBack: xs - a };
  };
  const bore = (x) => (x > 7.5 ? Math.min(9.4, (x - 7.5) * 1.05 + 1) : 0);
  latheX(c, -21, 19, ZC, (x, ang) => {
    const { f } = plateOf(x, ang);
    return body(x) * (1 + (1 - f) * 0.11) + (x > 6 ? 0 : 0.2);
  }, (x, y, z, q, ang, d) => {
    const inside = d < bore(x + 0.5) + 1.25;
    if (inside && x > 7) {
      // The throat: ribbed red flesh running back into the dark.
      if (x < 11.5) return J(SW.deep, x, y, z, 1013, 0.04);
      return J(x % 3 === 0 ? SW.ridge : hash3(x, y >> 1, z >> 1, 1014) < 0.4 ? SW.throatLo : SW.throat, x, y, z, 1015, 0.04);
    }
    const { fromBack, f } = plateOf(x + 0.5, ang);
    if (x >= 18) return J(q > 0.8 ? SW.lipHi : SW.lip, x, y, z, 1016, 0.03);
    if (fromBack < 1.1) return J(hash3(x, y, z, 1017) < 0.5 ? SW.band : SW.bandLo, x, y, z, 1018, 0.04);
    if (f > 0.84) return J(SW.lip, x, y, z, 1019, 0.03);
    return swHide(x, y, z);
  }, bore);
  // A fat tongue down in the throat.
  ell(c, [11.6, 0, ZC - 1], [3, 2.4, 1.8], (x, y, z, q) => J(q > 0.7 ? SW.throat : SW.tongue, x, y, z, 1020, 0.04));
  // Three rings of cream teeth, pointing in and forward.
  for (const [x, r, n, len, off] of [[19.4, 9.4, 12, 4.4, 0], [16.6, 8, 9, 3.4, 0.35], [13.8, 5.6, 7, 2.6, 0.1]])
    for (let a = 0; a < n; a++) {
      const ang = (a / n) * Math.PI * 2 + off;
      const cy = Math.cos(ang), cz = Math.sin(ang);
      limb(c, [x, cy * r, ZC + cz * r], [x + len * 0.55, cy * (r - len * 0.62), ZC + cz * (r - len * 0.62)], 1.2, 0.42, (t, xx, y, z) => J(t < 0.2 ? SW.gum : t > 0.7 ? 0xfffaf0 : SW.tooth, xx, y, z, 1021, 0.03));
    }
  // Iron collars round the neck and the body, each with its crown of curved horn-tusks.
  for (const [x, n, len, off] of [[6, 7, 9.5, 0.15], [-8.5, 6, 7.5, 0.52]]) {
    latheX(c, x - 1, x + 1, ZC, () => body(x) + 1.25, (xx, y, z, q) => (q > 0.72 ? swCollar(xx, y, z, xx === x + 1) : null));
    for (let a = 0; a < n; a++) {
      const ang = (a / n) * Math.PI * 2 + off;
      // None on the underside, where the haft comes through.
      if (Math.sin(ang) < -0.8 && Math.abs(x) < 7) continue;
      const cy = Math.cos(ang), cz = Math.sin(ang);
      const r0 = body(x) + 0.6;
      horn(c, curve((t) => {
        const r = r0 + Math.sin(t * 1.75) * len * 0.72;
        return [x + t * len * 0.62 + t * t * 2.4, cy * r, ZC + cz * r];
      }, len + 3), 2.15, 0.45, SW_HORN, { ridges: 4, seed: 1022 });
    }
  }
  // The tail end runs out into one long sand spine: the breaker point.
  horn(c, curve((t) => [-20 - t * 13, 0, ZC + t * t * 2.6], 14), 3.1, 0.45, SW_HORN, { ridges: 5, seed: 1023 });
  K.rod(c, 76, 79, 3.6, (x, y, z) => swCollar(x, y, z, z === 79));
  return c.done();
}

/* ================================================================== */
/* Desert Scorpion: the whole animal, claws out, tail arched to strike */
/* ================================================================== */

const SC = {
  shell: 0xc4a15a, shellHi: 0xe0c078, shellLo: 0x8d6a38, belly: 0xe8d2a4, dark: 0x4a3424, darkLo: 0x32221a,
  claw: 0xb88948, clawHi: 0xd8ac62, sting: 0xe8d080, eye: 0xffd24a, eyeHi: 0xfff2b0, venom: 0xb8f04a,
};
const SC_FINGER = { root: 0x8d6a38, body: 0xb88948, tip: 0x4a3424 };
/** Bronze-gold chitin with a bright crown and shadowed flank. */
const scShell = (x, y, z, lift = 0, s = 1040) => J(shade(hash3(x >> 1, y >> 1, z >> 1, s) < 0.2 ? mix(SC.shell, SC.shellLo, 0.5) : SC.shell, 1 + lift), x, y, z, s + 1, 0.035);

function scorpionTwoHammer(K) {
  const c = K.ctx();
  const ZB = 84; // the body's midline
  K.rod(c, -10, 80, 2.1, (x, y, z) => J(shade(SC.dark, (z >> 2) & 1 ? 1 : 0.86), x, y, z, 1042, 0.05));
  // The grip is jointed like the tail: short chitin segments with dark seams between.
  for (let z = -8; z <= 28; z++) {
    const f = (((z + 8) % 6) + 6) % 6;
    K.rod(c, z, z, f === 0 ? 2.2 : 2.62, (x, y, zz) => (f === 0 ? J(SC.darkLo, x, y, zz, 1043, 0.04) : f === 5 ? J(SC.shellHi, x, y, zz, 1044, 0.03) : scShell(x, y, zz, x + y > 0 ? 0.04 : -0.08, 1045)));
  }
  // Pommel: a sting bulb and its barb.
  K.ball(c, 0, 0, -11.5, 3.3, (x, y, z) => scShell(x, y, z, z > -11 ? 0.06 : -0.1, 1046), false, 0.95);
  horn(c, curve((t) => [Math.sin(t * 1.9) * 3.4, 0, -14 - t * 6.4 + t * t * 2], 8), 1.9, 0.4, { root: SC.shellLo, body: SC.sting, tip: SC.dark }, { ridges: 2, seed: 1047 });
  for (const z of [36, 48]) K.ball(c, 0, 0, z, 3, (x, y, zz) => scShell(x, y, zz, zz > z ? 0.06 : -0.1, 1048), false, 0.6);

  // ---- The body lies across the haft: seven lapped back plates over a pale belly. ----
  ell(c, [-2, 0, ZB], [11.6, 8.6, 6], (x, y, z, q) => {
    if (z + 0.5 < ZB - 2.2) return J(((x + 40) % 4 === 0) ? shade(SC.belly, 0.84) : SC.belly, x, y, z, 1049, 0.03);
    const f = (((x + 40) % 4) + 4) % 4;
    if (f === 0) return J(SC.dark, x, y, z, 1050, 0.04);
    if (f === 3) return J(SC.shellHi, x, y, z, 1051, 0.03);
    return scShell(x, y, z, Math.abs(y + 0.5) < 2 ? -0.12 : z + 0.5 > ZB + 3 ? 0.05 : -0.04, 1052);
  });
  // Head shield with its cluster of eyes.
  ell(c, [10.5, 0, ZB + 0.4], [5.6, 7.2, 5.2], (x, y, z) => (z + 0.5 < ZB - 2 ? J(SC.belly, x, y, z, 1053, 0.03) : scShell(x, y, z, z + 0.5 > ZB + 3 ? 0.08 : 0, 1054)));
  for (const d of [-1, 1]) {
    ell(c, [12.4, d * 1.9, ZB + 5.4], [1.3, 1.1, 1], (x, y, z, q) => (q < 0.6 ? SC.eyeHi : SC.eye), true);
    c.set(14.6, d * 5 - 0.5, ZB + 3.6, SC.eye, true);
    c.set(13.4, d * 5.6 - 0.5, ZB + 3.9, SC.eye, true);
  }

  // ---- Pincers: arm, elbow, a heavy hand, and two fingers standing open. ----
  for (const d of [-1, 1]) {
    tube(c, curve(bez([11, d * 5, ZB], [18, d * 13.5, ZB + 0.5], [21, d * 7.6, ZB + 1]), 18), (t) => lerp(2.6, 3.1, t), (t, q, x, y, z) => (Math.abs(t - 0.5) < 0.05 ? J(SC.dark, x, y, z, 1055, 0.04) : scShell(x, y, z, z + 0.5 > ZB + 1.5 ? 0.06 : -0.08, 1056)));
    ell(c, [24.5, d * 6.8, ZB + 1], [5.6, 4.1, 5.4], (x, y, z, q) => J(z + 0.5 > ZB + 3.6 ? SC.clawHi : hash3(x >> 1, y >> 1, z >> 1, 1057) < 0.2 ? SC.shellLo : SC.claw, x, y, z, 1058, 0.035));
    // The fixed finger above, hooked down at the tip.
    horn(c, curve((t) => [27.5 + t * 11, d * (6.8 - t * 2.2), ZB + 4.2 + Math.sin(t * Math.PI) * 2.4 - t * t * 2.2], 13), 2.7, 0.5, SC_FINGER, { ridges: 3, seed: 1059, tipFrom: 0.8 });
    // The moving finger below, hooked up.
    horn(c, curve((t) => [27.5 + t * 10.5, d * (6.8 - t * 2.2), ZB - 2.4 - Math.sin(t * Math.PI) * 2.6 + t * t * 2.6], 12), 2.3, 0.5, SC_FINGER, { ridges: 3, seed: 1060, tipFrom: 0.8 });
    // Dark knuckles along the inner edge of each finger.
    for (let i = 0; i < 4; i++) c.set(30.5 + i * 2, d * (6.2 - i * 0.4) - 0.5, ZB + 2.6 - (i === 0 ? 0 : 0.4), SC.dark);
  }

  // ---- Eight legs fold down and clutch the haft. ----
  for (let i = 0; i < 4; i++) {
    const x0 = 6.5 - i * 4.2;
    for (const d of [-1, 1]) {
      const knee = [x0 * 1.25 - 1, d * 13, ZB + 2.6];
      const foot = [x0 * 0.55, d * 3.2, ZB - 14 - (i % 2) * 2.6];
      limb(c, [x0, d * 7.4, ZB - 0.6], knee, 1.75, 1.45, (t, x, y, z) => scShell(x, y, z, 0.04, 1061));
      tube(c, curve(bez(knee, [knee[0] * 0.9, d * 11.5, ZB - 8], foot), 20), (t) => lerp(1.45, 0.7, t), (t, q, x, y, z) => (t > 0.86 ? J(SC.dark, x, y, z, 1062, 0.04) : Math.abs(t - 0.45) < 0.04 ? J(SC.shellLo, x, y, z, 1063, 0.04) : scShell(x, y, z, -0.04, 1064)));
    }
  }

  // ---- The tail: five swollen segments arching over the back, the sting hanging ready over the claws. ----
  const arc = (t) => {
    const a = lerp(Math.PI * 1.15, Math.PI * 0.17, t);
    return [-4 + Math.cos(a) * 14.5, 0, ZB + 9.4 + Math.sin(a) * 10.6];
  };
  const SEG = 5;
  tube(c, curve(arc, 42), (t) => {
    const k = Math.min(SEG - 1, Math.floor(t * SEG));
    const f = t * SEG - k;
    return lerp(4.3, 3, t) * (0.66 + 0.34 * Math.sin(Math.min(1, f * 1.08) * Math.PI) ** 0.55);
  }, (t, q, x, y, z) => {
    const f = t * SEG - Math.min(SEG - 1, Math.floor(t * SEG));
    if (f < 0.1 || f > 0.95) return J(SC.dark, x, y, z, 1065, 0.04);
    // A keel line down each segment, as on the real tail.
    return Math.abs(y + 0.5) < 0.6 && q > 0.7 ? J(SC.shellHi, x, y, z, 1066, 0.03) : scShell(x, y, z, q > 0.8 && Math.abs(y + 0.5) > 2 ? -0.1 : 0.03, 1067);
  }, false, 0.86);
  // The bulb and the barb.
  const tipP = arc(1);
  ell(c, [tipP[0] + 2, 0, tipP[2] - 1.6], [3.9, 3, 3.6], (x, y, z) => J(z + 0.5 > tipP[2] - 1 ? SC.sting : shade(SC.sting, 0.86), x, y, z, 1068, 0.03));
  const barb = curve((t) => [tipP[0] + 4.4 + Math.sin(t * 1.9) * 4.6, 0, tipP[2] - 3.4 - t * 7.4 + t * t * 1.2], 10);
  horn(c, barb, 2.1, 0.4, { root: SC.sting, body: 0x9a5a2a, tip: SC.dark }, { ridges: 2, seed: 1069, tipFrom: 0.7 });
  // A bead of venom at the point.
  const bp = barb[barb.length - 1];
  ell(c, [bp[0], 0, bp[2] - 0.8], [0.9, 0.9, 1.1], SC.venom, true);
  // A chitin collar under the belly where the haft goes in.
  K.rod(c, 72, 78, 3.4, (x, y, z) => (z % 3 === 0 ? J(SC.dark, x, y, z, 1070, 0.04) : scShell(x, y, z, x + y > 0 ? 0.05 : -0.08, 1071)));
  return c.done();
}

export function beastTwoHammers(K) {
  return {
    rexhammer_twohand: () => rexTwoHammer(K),
    tigerhammer_twohand: () => tigerTwoHammer(K),
    raptorhammer_twohand: () => raptorTwoHammer(K),
    sandwormhammer_twohand: () => sandwormTwoHammer(K),
    scorpionhammer_twohand: () => scorpionTwoHammer(K),
  };
}
