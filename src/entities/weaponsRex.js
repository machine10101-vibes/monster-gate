/**
 * Tyrant Rex weapons: serrated cream fangs, dense rex bone, grey toe claws and
 * olive hide raked with dark red stripes. The amber eye burns in the staff.
 */
import { J, lerp, shade, mix, hash3, sweep, curve, tube, horn, teethRow, eyeGem, bowShape, crossbowShape } from './monsterKit.js';
import { HILT, prof, outline, emboss, inlay } from './greatswordKit.js';
import { shaft, staffGrip, sculpt, ball3, limb3, box3, join3, melt3, cut3, pair3, narrow3, orb, dangle, motes } from './staffKit.js';

const P = {
  grn: 0x56702e, grnLo: 0x3d5222, grnHi: 0x6f8a3a, tan: 0xb39a68,
  red: 0x8a2a24, redLo: 0x5a1612, gum: 0x8e3a3c,
  fang: 0xf0e6cc, fangLo: 0xc8b890, bone: 0xdccfac, boneLo: 0xa8996f, boneDark: 0x7a6d4c,
  claw: 0x8a8c90, clawLo: 0x5c5e62, clawTip: 0xc8cace,
  eye: 0xffa818, eyeHi: 0xffe8a0, pupil: 0x16100c,
};
const FANG = { root: P.fangLo, body: P.fang, tip: 0xffffff };
const CLAW = { root: P.clawLo, body: P.claw, tip: P.clawTip };
const BONE = { root: P.boneLo, body: P.bone, tip: P.fang };

/** Striped rex hide for grips and wraps. */
const hideCol = (x, y, z) => {
  const f = (((z + Math.round(Math.atan2(y + 0.5, x + 0.5) * 2)) % 5) + 5) % 5;
  return f === 0 ? J(P.red, x, y, z, 700, 0.05) : J(hash3(x, y, z >> 1, 701) < 0.6 ? P.grn : P.grnLo, x, y, z, 702, 0.05);
};
const hideGrip = (K, c, z0, z1, r) => {
  K.rod(c, z0, z1, r, hideCol);
  K.ringAt(c, z0, r, P.bone, 1);
  K.ringAt(c, z1, r, P.bone, 2);
};

/** Fang enamel: a red gum root, ivory body with growth lines, white serrated edge. */
function fangPaint(p) {
  const { t, ed, x, y, z, top } = p;
  if (t < 0.06) return J(((x + z) & 1) ? P.gum : shade(P.gum, 0.8), x, y, z, 703, 0.05);
  if (ed < 1.2) return J(0xffffff, x, y, z, 704, 0.02);
  const tone = mix(P.fangLo, P.fang, Math.min(1, t * 1.5));
  return J(shade(tone, (z % 8 === 0 ? 0.9 : 1) * (top ? 1.04 : 0.9)), x, y, z, 705, 0.03);
}

function clawGuard(K, c, z, half) {
  K.rod(c, z, z + 3, 3.2, (x, y, zz) => J(P.bone, x, y, zz, 709, 0.04));
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (2 + t * half), 0, z + 2 + t * 5 + t * t * 4], half + 4), 2.3, 0.6, CLAW, { ridges: 3 });
}

function rexBlade(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 10, 2.1);
  K.ball(c, 0, 0, -8, 2.8, (x, y, z) => J(P.boneLo, x, y, z, 710, 0.04));
  clawGuard(K, c, 10, 8);
  sweep(c, {
    z0: 15, z1: 96,
    right: (t) => 6.2 * (1 - t ** 1.8) + 0.4,
    left: (t) => 5.2 * (1 - t ** 1.3) + 0.4,
    bend: (t) => -6 * t ** 2.2,
    thick: (t) => Math.round(lerp(6, 2, t)),
    paint: fangPaint,
    teeth: [
      { side: -1, from: 0.12, to: 0.88, every: 3, len: 2, base: 2, col: P.fang, tip: 0xffffff, rake: 0.4 },
      { side: 1, from: 0.12, to: 0.88, every: 3, len: 2, base: 2, col: P.fang, tip: 0xffffff, rake: 0.4 },
    ],
  });
  return c.done();
}

/**
 * Tyrant's Jaw: a whole lower jawbone, lashed to a hilt and ground into a cleaver. The angle of the jaw
 * flares behind the guard, the teeth still stand in their sockets all along the edge, and the chin has been
 * ground down to a point.
 */
function rexGreatsword(K) {
  const c = K.ctx();
  const G = HILT.guard + 2;
  const JAW = { lit: 0xd6c8a0, flat: 0xb8a67a, shadow: 0x8c7a52, pit: 0x5e5038 };
  const knob = (x, z, r, seed) => K.ball(c, x, 0, z, r, (xx, yy, zz) => J(hash3(xx >> 1, yy >> 1, zz >> 1, seed) < 0.1 ? JAW.shadow : JAW.flat, xx, yy, zz, seed + 1, 0.04));
  hideGrip(K, c, HILT.grip0, HILT.grip1, 2.3);
  K.rod(c, HILT.riser, HILT.riser + 1, 2.75, (x, y, z) => J(z === HILT.riser ? JAW.shadow : JAW.flat, x, y, z, 730, 0.04));
  // Pommel: the two knobs of a joint.
  for (const d of [-1, 1]) knob(d * 2.2, HILT.pommel - 2.4, 3, 731);
  // Guard: a knuckle of bone with a toe claw hooking out of either end.
  K.rod(c, HILT.guard, HILT.blade - 1, 3, (x, y, z) => J(z === G ? JAW.lit : JAW.flat, x, y, z, 733, 0.04));
  for (const d of [-1, 1]) {
    knob(d * 3, G, 3.2, 734);
    horn(c, curve((t) => [d * (4 + t * 10.5), 0, G + t * 4 + t * t * 6.5], 16), 2.5, 0.6, CLAW, { ridges: 3 });
  }

  const z0 = HILT.blade + 1;
  const z1 = 125;
  const right = prof([0, 3.4], [0.05, 6.4], [0.16, 7], [0.8, 5.8], [0.92, 4], [1, 0.6]);
  const left = prof([0, 3.6], [0.035, 7.6], [0.09, 11], [0.17, 10.2], [0.27, 7.2], [0.34, 6.4], [0.55, 7], [0.78, 6], [0.9, 4.2], [1, 0.3]);
  const bend = (t) => 2.6 * t ** 2;
  // The teeth: great ones and lesser ones by turns, each in its own socket.
  const teeth = [];
  for (let z = z0 + 10, i = 0; z <= z0 + 90; i++) {
    const size = [1, 0.56, 0.78, 0.5, 0.9, 0.6][i % 6];
    const t = (z - z0) / (z1 - z0);
    teeth.push({ x: bend(t) + right(t), z, len: 4 + size * 5.6, r: 1.5 + size * 1.3 });
    z += 5.4 + size * 3;
  }
  /** The lashings that hold the jaw to the hilt. */
  const bound = (z) => (z - z0 >= 2 && z - z0 <= 4) || (z - z0 >= 7 && z - z0 <= 9);
  emboss(c, outline({ z0, z1, right, left, bend }), {
    layers: (p) => {
      if (p.t > 0.84) return p.d < 1.1 ? 2 : 4;
      const n = p.d < 1 ? 4 : p.d < 2.3 ? 6 : 8;
      return bound(p.z) ? n + 2 : n;
    },
    paint: (p) => {
      const { x, y, z, d, side, t, off } = p;
      if (bound(z)) return J((z - z0) % 5 === 3 ? 0x6a4a2c : ((x + z) & 3) === 0 ? 0x2c1c12 : 0x4a3220, x, y, z, 735, 0.05);
      // The chin, ground bright and thin.
      if (t > 0.84) return J(d < 1.1 ? 0xffffff : side > 0 ? JAW.lit : mix(JAW.lit, JAW.flat, 0.6), x, y, z, 736, 0.03);
      if (side > 0) {
        for (const k of teeth) {
          const q = Math.hypot(x + 0.5 - k.x, z + 0.5 - k.z);
          if (q < k.r + 1.1) return J(q < k.r + 0.3 ? shade(P.gum, 0.66) : P.gum, x, y, z, 737, 0.05);
        }
        if (d < 1.1) return J(JAW.lit, x, y, z, 738, 0.03);
      }
      // A groove follows the lower border of the jaw.
      if (side < 0 && t > 0.2 && t < 0.8 && Math.abs(-off - p.wl * 0.55) < 0.6) return J(JAW.shadow, x, y, z, 739, 0.03);
      const h = hash3(x, 0, z, 740);
      if (h < 0.028) return JAW.pit;
      const blotch = hash3(x >> 2, 0, z >> 3, 741);
      return J(blotch < 0.28 ? shade(JAW.flat, 0.92) : blotch > 0.8 ? mix(JAW.flat, JAW.lit, 0.5) : JAW.flat, x, y, z, 742, 0.035);
    },
  });
  // The hinge of the jaw, and the holes the nerves ran through.
  const heel = bend(0.1) - left(0.1) + 3;
  knob(heel, z0 + 0.1 * (z1 - z0), 3.6, 743);
  for (const [f, o] of [[0.3, 0.5], [0.47, 1], [0.63, 0.5]]) {
    const z = Math.round(z0 + f * (z1 - z0));
    const x = Math.round(bend(f) + o - 2);
    for (const [dx, dz] of [[0, 0], [0, 1], [1, 0]]) inlay(c, x + dx, z + dz, JAW.pit, { sink: 1 });
  }
  for (const k of teeth) {
    tube(c, curve((s) => [k.x - 1 + s * k.len, 0, k.z + s * k.len * 0.3 + s * s * 1.2], k.len + 2), (s) => lerp(k.r, 0.5, s ** 1.5), (s, d, x, y, z) =>
      J(s > 0.7 ? 0xffffff : s < 0.1 ? P.gum : mix(0xbfae82, 0xeee2c4, s / 0.7), x, y, z, 712, 0.03));
  }
  return c.done();
}

function rexHammer(K) {
  const c = K.ctx();
  K.rod(c, -14, 60, 2.1, (x, y, z) => J(z % 9 === 0 ? P.boneLo : P.bone, x, y, z, 713, 0.04));
  hideGrip(K, c, -12, 24, 2.35);
  horn(c, curve((t) => [0, 0, -14 - t * 6], 6), 3, 1.2, BONE, { ridges: 2 });
  // A rex knuckle bone: a double-knobbed barrel lying across the haft.
  for (const dir of [-1, 1]) K.ball(c, dir * 7.5, 0, 68, 8.6, (x, y, z, d) => J(d > 0.85 ? P.boneLo : hash3(x >> 1, y >> 1, z >> 1, 714) < 0.12 ? P.boneDark : P.bone, x, y, z, 715, 0.04));
  K.rod(c, 60, 76, 6.4, (x, y, z) => J(P.bone, x, y, z, 716, 0.04));
  // Ringed with toe claws.
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    horn(c, curve((t) => [dx * (6 + t * 6), dy * (6 + t * 6), 68 + (a % 2 ? 4 : -4) + t * 2], 8), 2.2, 0.5, CLAW, { ridges: 2 });
  }
  // A hide band and a red stripe where the head meets the haft.
  K.rod(c, 56, 59, 3.4, hideCol);
  return c.done();
}

function rexSpear(K) {
  const c = K.ctx();
  K.rod(c, -30, 104, 2, (x, y, z) => J(z % 11 === 0 ? P.boneLo : P.bone, x, y, z, 717, 0.04));
  hideGrip(K, c, -6, 30, 2.25);
  K.rod(c, 96, 104, 3.4, hideCol);
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2;
    tube(c, curve((t) => [Math.cos(ang) * (3 + t * 2.5), Math.sin(ang) * (3 + t * 2.5), 100 - t * 9], 9), (t) => lerp(1.4, 0.5, t), (t, d, x, y, z) => hideCol(x, y, z));
  }
  sweep(c, {
    z0: 104, z1: 150,
    right: (t) => 5 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) ** 0.8 * (1 - t ** 3) + 0.4,
    left: (t) => 5 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) ** 0.8 * (1 - t ** 3) + 0.4,
    bend: (t) => -2.5 * t ** 2.4,
    thick: (t) => Math.round(lerp(6, 2, t)),
    paint: fangPaint,
  });
  return c.done();
}

/** Two jawbones joined at a hide grip, teeth along the belly. */
function rexBow(K) {
  const L = 44;
  const limbZ = (a) => -Math.round(21 * a ** 1.6) + (a > 0.82 ? Math.round(((a - 0.82) / 0.18) ** 1.3 * 7) : 0);
  return bowShape(K, {
    L,
    grip: 6,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : Math.max(1.4, 2.9 * (1 - a) + 0.8), dz: g ? 4 : 4 }),
    paint: ({ a, x, y, z, k, grip }) => {
      if (grip) return hideCol(x, y, z);
      if (a > 0.92) return J(P.fang, x, y, z, 718, 0.03);
      return J(k === 3 ? P.bone : k === 0 ? P.boneLo : shade(P.bone, 0.95), x, y, z, 719, 0.04);
    },
    tips: (c, dir, y, z) => horn(c, curve((t) => [0, y + dir * t * 7, z + 2 + t * 5], 9), 1.9, 0.5, CLAW, { ridges: 2 }),
    decor: (c) => {
      for (const dir of [-1, 1]) teethRow(c, [0, dir * 9, limbZ(9 / L) + 3], [0, dir * 32, limbZ(32 / L) + 3], 8, [0, 0, 1], 3, 0.9, { body: P.fang, tip: 0xffffff }, 720 + dir);
      eyeGem(c, [0, 0, 4], 1.6, P.eye, P.pupil, P.bone);
    },
    string: { color: 0xd8ccb0 },
  });
}

function rexCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => {
      if (pistol) return hideCol(x, y, z);
      if (z < 14) return hideCol(x, y + 4, z);
      return y >= 2 ? J(P.bone, x, y, z, 721, 0.04) : hideCol(x, y, z);
    },
    prod: (a) => ({ z: 60 - 9 * a ** 1.5 + (a > 0.86 ? ((a - 0.86) / 0.14) * 5 : 0), th: a < 0.2 ? 6 : a < 0.7 ? 5 : 3 }),
    prodPaint: ({ a, x, y, z }) => J(a > 0.9 ? P.clawTip : a < 0.2 ? P.clawLo : P.claw, x, y, z, 722, 0.03),
    stringCol: 0xd8ccb0,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, J(P.bone, x, z, 0, 723, 0.04));
    },
    decor: (c) => {
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 56; z <= 63; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, J(Math.abs(x + 0.5) > 3.6 ? P.boneLo : P.bone, x, y, z, 724, 0.04));
      }
      teethRow(c, [-4, 0, 64], [3, 0, 64], 5, [0, 0, 1], 3, 1, { body: P.fang, tip: 0xffffff }, 725);
      horn(c, curve((t) => [0, -1 - t * 2, -11 - t * 5], 6), 3.2, 1.4, BONE, { ridges: 2 });
    },
  });
}

/**
 * Amber Eye Staff: a young rex's skull lashed to a shaft of its own bone, jaws agape round the amber fire it
 * still spits, eyes still lit. Toe claws stand behind the skull like a crest and fangs hang from the lashings.
 * The snout points along +y.
 */
function rexStaff(K) {
  const c = K.ctx();
  const FIRE = [0xffd860, 0xffa818, 0xff7a10, 0xe04a08];
  const bone = (seed) => (x, y, z) => {
    const h = hash3(x >> 1, y >> 1, z >> 2, seed);
    return J(h < 0.16 ? P.boneLo : h > 0.82 ? P.fang : P.bone, x, y, z, seed + 1, 0.04);
  };
  const lash = (x, y, z, ang) => J(Math.floor(z + ang * 1.4) & 1 ? P.tan : shade(P.tan, 0.7), x, y, z, 733, 0.05);
  // Foot: a toe claw.
  horn(c, curve((t) => [t * t * 3, 0, -13 - t * 9], 10), 2.7, 0.5, CLAW, { ridges: 3, seed: 734 });
  shaft(c, -15, -12, 3, (x, y, z) => J(P.boneLo, x, y, z, 735, 0.04));
  // Shaft: a long bone, thick at both ends, with growth rings.
  shaft(c, -12, 96, prof([0, 2.5], [0.08, 2.05], [0.84, 2.05], [1, 2.9]), (x, y, z) => (z % 13 === 0 ? J(P.boneLo, x, y, z, 726, 0.04) : bone(727)(x, y, z)));
  staffGrip(c, { wrap: hideCol, ferrule: P.bone, riser: P.fang });
  // Two hide sleeves lashed on with sinew; fangs and a claw swing from the upper one.
  for (const z0 of [40, 62]) {
    shaft(c, z0, z0 + 7, 2.6, hideCol);
    shaft(c, z0 - 1, z0 - 1, 2.75, lash);
    shaft(c, z0 + 8, z0 + 8, 2.75, lash);
  }
  for (const [x, y, l, claw] of [[3, 0, 3, 0], [-4, 0, 5, 1], [0, -4, 4, 0], [0, 3, 6, 0]]) {
    dangle(c, [x, y, 61], l, shade(P.tan, 0.6), (cc, cx, cy, cz) => tube(cc, curve((t) => [cx + 0.5 + (claw ? -t * t * 2 : 0), cy + 0.5, cz - t * 6], 6), (t) => lerp(1.35, 0.4, t), (t, d, xx, yy, zz) => J(claw ? (t > 0.7 ? P.clawTip : P.claw) : t > 0.6 ? 0xffffff : t < 0.15 ? P.gum : P.fang, xx, yy, zz, 736, 0.03)));
  }
  // A collar of fangs, points down, under the skull.
  shaft(c, 84, 88, 2.9, lash);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    tube(c, curve((t) => [Math.cos(a) * (3.3 + t * 1.6), Math.sin(a) * (3.3 + t * 1.6), 85 - t * 5], 5), (t) => lerp(1.2, 0.4, t), (t, d, x, y, z) => J(t > 0.55 ? 0xffffff : P.fang, x, y, z, 737, 0.03));
  }
  // The skull: deep and narrow, brow ridges over the sockets, windows behind them, jaws agape.
  const Z = 96;
  const upper = cut3(
    melt3(1.6, ball3(0, -1, Z + 9, 5, 5.8, 5.2), narrow3(limb3([0, 2, Z + 9], [0, 16, Z + 7.2], 5.2, 3.3), 1.2), pair3(ball3(3.4, 4.6, Z + 12.6, 1.9, 2.6, 1.5))),
    box3(0, 11, Z + 2.2, 7, 9.5, 3),
    pair3(ball3(4.6, 4.2, Z + 9.8, 2, 2.2, 2)),
    pair3(ball3(4.8, -1.2, Z + 8.6, 1.7, 2, 2.1)),
    pair3(ball3(2.2, 15.6, Z + 8.6, 1, 1.3, 1)),
  );
  const jaw = melt3(1.2, narrow3(limb3([0, -2.5, Z + 3.4], [0, 14, Z - 1.6], 2.5, 1.7), 0.78), limb3([0, -3.4, Z + 8], [0, -2.6, Z + 3.4], 2.4));
  sculpt(c, [-7, 6, -8, 20, Z - 5, Z + 16], join3(upper, jaw), (p) => {
    const { x, y, z, px, py, pz } = p;
    if (pair3(ball3(4.6, 4.2, Z + 9.8, 2, 2.2, 2))(px, py, pz) < 1.1 || pair3(ball3(4.8, -1.2, Z + 8.6, 1.7, 2, 2.1))(px, py, pz) < 0.9) return J(P.boneDark, x, y, z, 738, 0.05);
    // The roof of the mouth and the tongue side of the jaw are lit by what burns between them.
    if (py > 1 && pz > Z + 0.6 && pz < Z + 6.4 && Math.abs(px) < 2.6) return J(0xb86a24, x, y, z, 739, 0.06);
    return bone(728)(x, y, z);
  });
  for (const sx of [-1, 1]) {
    teethRow(c, [sx * 3.5, 4.5, Z + 5.4], [sx * 2.6, 15, Z + 5], 7, [0, 0, -1], 3, 0.85, { body: P.fang, tip: 0xffffff }, 731 + sx);
    teethRow(c, [sx * 2.9, 4.5, Z + 1.6], [sx * 2, 13, Z - 0.6], 5, [0, 0, 1], 2.4, 0.75, { body: P.fang, tip: 0xffffff }, 741 + sx);
    eyeGem(c, [sx * 4, 4.2, Z + 9.8], 1.9, P.eye, P.pupil, null);
  }
  // The fire in its throat, licking out past the teeth.
  orb(c, [0, 5, Z + 3.4], 2.9, FIRE, { kind: 'flame', seed: 742, glint: null });
  tube(c, curve((t) => [Math.sin(t * 5) * 0.8, 6 + t * 9, Z + 3.2 + t * t * 7], 12), (t) => lerp(1.9, 0.4, t), (t, d) => ({ c: t < 0.3 ? FIRE[0] : t < 0.65 ? FIRE[1] : FIRE[2], g: true }));
  // Toe claws lashed up behind the skull like a crest.
  shaft(c, Z + 0, Z + 2, 3.1, lash);
  for (const [x, lean, len, r] of [[0, 0, 22, 2.6], [-4, -0.5, 17, 2.1], [4, 0.5, 17, 2.1]]) {
    horn(c, curve((t) => [x + lean * t * 10, -5.5 - Math.sin(t * 1.7) * 3.6 + t * t * 7, Z + 9 + t * len], len + 4), r, 0.5, CLAW, { ridges: 5, seed: 743 });
  }
  motes(c, [0, 8, Z + 12], 5, 10, 9, [FIRE[0], FIRE[1], FIRE[2]], 744, 0.6);
  return c.done();
}

export function rexWeapons(K) {
  return {
    rexblade: () => rexBlade(K),
    rexgreatsword: () => rexGreatsword(K),
    rexhammer: () => rexHammer(K),
    rexspear: () => rexSpear(K),
    rexbow: () => rexBow(K),
    rexcrossbow: () => rexCrossbow(K),
    rexstaff: () => rexStaff(K),
  };
}

