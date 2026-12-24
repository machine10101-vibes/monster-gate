import * as THREE from 'three';
import { hash3, shade, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { vnoise } from './monsterKit.js';
import { bendWing } from './dragonWing.js';
import { Sculpt, bend, blend, clamp01, cut, ell, lerp, limb, lit, plateAt, scaleRow, scoop, skin, step, tone } from './dragonSculpt.js';

/**
 * Volcanum: the dragon of the volcanic wasteland, sculpted to the volcanic dragon reference and carved with
 * dragonSculpt.js. Rows of charcoal scales hang one over the next, and the fire in him shows in the gaps: dull along
 * the back, white hot at the furnace low in the chest, which glows between the breast plates. Violet wing sails hang
 * from black, lava-veined finger bones, a crown of ridged horns sweeps back from the skull, ember-tipped rock blades
 * run down the back, and the tail ends in a spiked mace.
 *
 * Every shape below is in "units" (one unit = 0.05 world, the scale the rig and its animation were written for) and
 * is cut at R voxels per unit, so the joints stay where volcanumAI.js expects them.
 */
const R = 2.3;
const U0 = 0.05;

const C = {
  hide: [0x17141f, 0x262232, 0x3a344c, 0x564c68],
  lip: 0x9d90b8,
  rock: [0x1a1620, 0x2c2734, 0x453d4e, 0x6b5c66],
  ember: 0xb8300a,
  glow: 0xff5a12,
  glowHi: 0xffa62e,
  white: 0xffe49a,
  horn: [0x2c1a22, 0x6e3427, 0xb8602e, 0xefa850, 0xffe6ae],
  claw: [0x241a1c, 0x5e3620, 0xb87030, 0xffd08a],
  tooth: [0xa87440, 0xe4cd9c, 0xfff6de],
  sail: [0x1a0a3c, 0x34156c, 0x56279e, 0x8148c4],
};

/** How bright the fire is where h is 0 (cold rock) to 1 (the furnace). */
const fire = (h) => (h > 0.84 ? lit(C.white) : h > 0.64 ? lit(C.glowHi) : h > 0.42 ? lit(C.glow) : h > 0.26 ? lit(C.ember) : h > 0.14 ? 0x5a180c : 0x120d16);

/**
 * Scaled hide. u runs round the body and v along it toward the tail; `h` is the heat behind the scales here and `low`
 * how far down the flank the point is, 0 on the back to 1 at the belly.
 */
const GAP = 0.42;
const hide = (x, y, z, u, v, h, low, w = 3.7, l = 3.1) => {
  const s = scaleRow(u, v, w, l);
  if (s.under < GAP) return fire(h + (vnoise(x * 0.2, y * 0.2, z * 0.2, 9) - 0.5) * 0.5);
  const c = tone(C.hide, clamp01(low * 0.5 + 0.16 + (s.id - 0.5) * 0.3));
  if (s.lip < 0.44) return mix(c, C.lip, 0.34);
  return s.under < 1 && h > 0.36 ? mix(c, 0xd8451a, 0.26) : c;
};
/** The gaps between scales are cut in, so each hangs clear of the next. */
const gaps = (uv, w = 3.7, l = 3.1) => ({ deep: 0.5, relief: (x, y, z, n) => (scaleRow(...uv(x, y, z, n), w, l).under < GAP ? 0.46 : 0) });

/** Rock blade: charcoal at the root, dark red up the shaft, an ember tip. */
const BLADE = [0x1e1822, 0x35222a, 0x6a2416, 0xb83c10];
const bladeC = (t) => (t > 0.9 ? lit(C.glowHi) : t > 0.76 ? lit(C.glow) : tone(BLADE, t / 0.76, 1));
/** Horn, ridged to two thirds of its length. */
const hornC = (rings) => (t) => {
  const c = tone(C.horn, t, 2);
  return t < 0.7 && (t * rings) % 1 < 0.26 ? shade(c, 0.6) : c;
};
const ridged = (r0, r1, rings, pow = 1.12) => (t) => lerp(r0, r1, t ** pow) * (t < 0.7 && (t * rings) % 1 < 0.26 ? 0.86 : 1);
const clawC = (t) => tone(C.claw, t, 2);
const toothC = (t) => tone(C.tooth, t, 2);
/** Worn plates of bare rock, for pauldrons, knees and brows. */
const rock = (seed, warm = 0) => (x, y, z, n) => {
  const p = plateAt(x, y, z, 3.4, seed);
  if (p.edge < 0.2) return warm > 0.3 ? fire(warm) : 0x120e16;
  return tone(C.rock, clamp01(0.42 + n[1] * 0.34 + (p.id - 0.5) * 0.24));
};

/** A blade standing on the back or the tail at (x, y, z), h high, leaning to the tail and out by `lean`. */
const blade = (M, x, y, z, h, w, lean = 0, color = bladeC) =>
  M.horn(bend([x, y - 0.9, z + w * 0.4], [x + lean * h * 0.4, y + h * 0.62, z + w * 0.3], [x + lean * h * 0.62, y + h, z - h * 0.6], 7), (t) => lerp(w, 0.2, t ** 1.1), color, { sx: 0.5 });

/* -------------------------------- body -------------------------------- */
const BO = { x: 0, y: 4, z: 21 };

/** Heat behind the hide of the body: the furnace sits low in the chest. */
const bodyHeat = (x, y, z) => clamp01(1.02 - Math.hypot(x / 11, (y - 6.5) / 9.4, (z - 25) / 20));

/** The ladder of plates down his underside, w from its middle (0) to its edge (1), fire showing in the joints. */
const LADDER = 3;
const underside = (v, w, h) => {
  const b = v / LADDER - Math.floor(v / LADDER);
  if (b < 0.3) return fire(h + 0.28 - w * 0.3);
  const c = mix(tone(C.hide, 0.35 + (1 - w) * 0.35, 1), h > 0.9 ? 0xd8581a : 0x9a2c12, clamp01(h * 0.8) * (1 - w * 0.55));
  return b > 0.8 ? mix(c, h > 0.5 ? 0xff8a3a : C.lip, 0.4) : c;
};
const ladder = (v) => (v / LADDER - Math.floor(v / LADDER) < 0.3 ? 0.5 : 0);

function paintBody() {
  const M = new Sculpt(R, -16, 1, -2, 16, 36, 40);
  const trunk = blend(
    [
      ell(0, 10.2, 9.5, 6.6, 5.9, 8.4),
      ell(0, 10.8, 17, 7, 6.4, 9),
      ell(0, 12, 26.5, 7.8, 7.6, 7.8),
      limb([0, 14, 30], [0, 16.4, 34], 6.4, 4.8),
      ...[-1, 1].flatMap((s) => [
        // Haunches, shoulders, and the long muscle that carries the wing.
        ell(s * 6.4, 8.8, 10.4, 3.6, 5.2, 5.6),
        ell(s * 6.2, 11.4, 25.4, 3.5, 6, 4.6),
        limb([s * 3.6, 16.2, 14], [s * 6.8, 17.2, 25], 2.4, 3.2),
      ]),
    ],
    1.8,
  );
  const under = (x, z, n) => (-n[1] + (z > 24 ? 0.9 * n[2] : 0) > 0.4 ? Math.abs(x) / lerp(2.8, 4.8, step(4, 22, z)) : 9);
  const along = (y, z) => -(z + 0.8 * step(26, 34, z) * (y - 13));
  const uv = (x, y, z, n) => [Math.atan2(n[0], n[1]) * 7.2, along(y, z)];
  const g = gaps(uv);
  M.add(trunk, (x, y, z, n) => {
    const h = bodyHeat(x, y, z);
    const w = under(x, z, n);
    if (w < 1) return underside(z > 24 ? y : z, w, h + 0.34);
    return hide(x, y, z, ...uv(x, y, z, n), 0.16 + h * 0.62 - n[1] * 0.14, clamp01(0.56 - n[1] * 0.4));
  }, { deep: 0.55, relief: (x, y, z, n) => (under(x, z, n) < 1 ? ladder(z > 24 ? y : z) : g.relief(x, y, z, n)) });
  for (const s of [-1, 1]) {
    // Ribs hoop down over the furnace.
    for (let r = 0; r < 4; r++) {
      const z = 12 + r * 4;
      M.horn(bend([s * 6.8, 12 + r * 1.1, z + 0.6], [s * 8, 6.6 + r * 0.7, z + 0.9], [s * 3.2, 4.6 + r * 0.5, z], 7), [1, 0.55], (t) => tone(C.rock, 0.62 - t * 0.3, 1));
    }
    // Pauldrons: three plates of rock, each lapping the one below, with the shoulder blade over them.
    for (let i = 0; i < 3; i++) M.add(ell(s * (8.6 + i * 0.5), 17.6 - i * 2.9, 25.2, 3 - i * 0.2, 2.3, 4.7 - i * 0.7), rock(22 + i));
    M.horn(bend([s * 8.8, 18.4, 25.6], [s * 13.4, 23, 24], [s * 13.6, 26.6, 18.6]), ridged(1.7, 0.2, 7), hornC(7));
    M.horn(bend([s * 9.8, 15.6, 27.4], [s * 13.4, 16.6, 28], [s * 14.4, 19, 26]), [1.2, 0.2], hornC(5));
    M.horn(bend([s * 7.6, 12.4, 8.6], [s * 10.6, 14.4, 7], [s * 11.4, 16, 4]), [1.2, 0.2], hornC(5));
    // Breast plates lap in from the sides, leaving a V of open fire.
    for (let i = 0; i < 4; i++) {
      const y = 7.6 + i * 2.1;
      M.horn([[s * (1 + i * 0.62), y - 1.5, 33 + i * 0.35], [s * 4.8, y, 32 + i * 0.3], [s * 7.8, y + 2.2, 28]], [0.95, 1.5], (t) => (t < 0.16 ? 0x8a3a22 : tone(C.rock, 0.36 + t * 0.4, 1)));
    }
  }
  // Blades down the spine, tallest over the shoulders, with a smaller row on each flank.
  for (let z = 3.4; z <= 32; z += 3.1) {
    const y = M.surf(1, 1, 0, z);
    if (y == null) continue;
    const h = 4.2 + 4.8 * Math.sin(clamp01((z - 1) / 33) * Math.PI);
    blade(M, 0, y, z, h, 1.05 + h * 0.13);
    for (const s of [-1, 1]) {
      const py = M.surf(1, 1, s * 3.6, z + 1.5);
      if (py != null && z < 30) blade(M, s * 3.6, py, z + 1.5, h * 0.44, 0.9, s * 0.7);
    }
  }
  return M;
}

/* ------------------------------- neck -------------------------------- */
const NO = [0, 23, 34];
function paintNeck() {
  const M = new Sculpt(R, -8, 8, 26, 8, 40, 48);
  const [a, b] = [[0, 15.6, 33.2], [0, 27, 42.6]];
  const f = blend([limb(a, b, 4.9, 3.6), ...[-1, 1].map((s) => limb([s * 2.4, 19, 32.6], [s * 1.8, 28.6, 41], 2.6, 2))], 1.6);
  // v runs down the neck from the skull to the shoulders.
  const v = (y, z) => (b[1] - y) * 0.77 + (b[2] - z) * 0.63;
  const throat = (x, n) => (n[2] * 0.77 - n[1] * 0.63 > 0.46 ? Math.abs(x) / 2.9 : 9);
  const uv = (x, y, z, n) => [Math.atan2(n[0], n[1] * 0.63 - n[2] * 0.77) * 4.6, v(y, z)];
  const g = gaps(uv, 3.2, 2.8);
  M.add(f, (x, y, z, n) => {
    const q = v(y, z);
    const h = 0.34 + clamp01(q / 15) * 0.34;
    const w = throat(x, n);
    if (w < 1) return underside(q + Math.abs(x) * 0.7, w, h + 0.2);
    return hide(x, y, z, ...uv(x, y, z, n), h - 0.12, clamp01(0.4 + n[2] * 0.3), 3.2, 2.8);
  }, { deep: 0.55, relief: (x, y, z, n) => (throat(x, n) < 1 ? ladder(v(y, z) + Math.abs(x) * 0.7) : g.relief(x, y, z, n)) });
  for (let i = 0; i < 6; i++) {
    const t = i / 5.4 + 0.06;
    const [y, z] = [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const r = lerp(4.9, 3.6, t);
    const h = 5.4 - i * 0.34;
    M.horn(bend([0, y + r * 0.5, z - r * 0.62], [0, y + r * 0.6 + h * 0.7, z - r * 0.7 - h * 0.3], [0, y + r * 0.6 + h * 0.72, z - r - h * 0.84], 6), (q) => lerp(1.5, 0.2, q), bladeC, { sx: 0.5 });
    for (const s of [-1, 1]) if (i % 2) M.horn(bend([s * (r - 0.6), y, z - 0.6], [s * (r + 1.8), y + 0.8, z - 1.4], [s * (r + 2.4), y + 1.6, z - 3.4], 5), [0.95, 0.2], hornC(4));
  }
  return M;
}

/* -------------------------------- head -------------------------------- */
const HO = [0, 8, 10];
function paintHead() {
  const M = new Sculpt(R, -16, 0, -8, 16, 34, 45);
  const eye = [5.7, 14.6, 20.4];
  const skull = scoop(
    cut(
      blend(
        [
          ell(0, 13.2, 14.6, 6.6, 5.8, 8),
          limb([0, 11.8, 21], [0, 9.9, 36.6], 5.2, 3.3, 1, 0.9),
          ell(0, 10.3, 39, 2.9, 2.7, 2.8),
          // The nose ridge, the brows, the cheeks, the lips and the rims of the nostrils.
          limb([0, 15.6, 21], [0, 12.4, 37], 1.9, 1.3),
          ...[-1, 1].flatMap((s) => [
            limb([s * 3.4, 16, 25], [s * 7, 18, 14], 1.4, 2.2),
            ell(s * 5.4, 11, 16.6, 2.9, 3.6, 4.8),
            limb([s * 5, 8.8, 19], [s * 3, 8.4, 36], 1.6, 1.3),
            ell(s * 1.9, 12, 38, 1.5, 1.4, 2),
          ]),
        ],
        1.1,
      ),
      (x, y) => 7 - y,
    ),
    blend([-1, 1].map((s) => ell(s * eye[0], eye[1], eye[2], 1.9, 1.75, 2.8)), 0.1),
  );
  const uv = (x, y, z, n) => [Math.atan2(n[0], n[1]) * 5.4, -z];
  M.add(skull, (x, y, z, n) => {
    const side = Math.abs(x);
    // The roof of the mouth glows with the fire behind it.
    if (y < 7.6 && n[1] < -0.5) return side < 1.1 ? lit(C.glowHi) : side < 2.2 ? lit(C.glow) : 0x2a0a08;
    if (y < 8.5 && z > 18) return Math.abs((z % 1.9) - 0.95) < 0.26 ? 0x120d16 : 0x5a4a5c;
    const low = clamp01(0.45 - n[1] * 0.4);
    return hide(x, y, z, ...uv(x, y, z, n), 0.12 + low * 0.34, low, 2.9, 2.5);
  }, gaps(uv, 2.9, 2.5));
  const plate = (g) => (t) => tone([0x2a2232, 0x4e4256, 0x7c6670, 0xa8847c], g + t * 0.4, 2);
  for (const s of [-1, 1]) {
    const at = (x, y, z) => [s * x, y, z];
    // Slit eye, burning under a heavy brow.
    M.add(ell(s * (eye[0] - 0.35), eye[1], eye[2], 1.65, 1.5, 2.45), (x, y, z) => {
      // How far round the ball from where he looks: ahead and out to the side, so the slit shows from both.
      const off = Math.abs(Math.atan2((z - eye[2]) / 2.45, (s * x - eye[0] + 0.35) / 1.65) - 0.55);
      if (off < 0.2) return 0x160712;
      return lit(off < 0.48 ? C.white : y > eye[1] + 0.2 ? 0xffb42e : 0xff7a14);
    });
    M.horn([at(2.5, 15.4, 26), at(5.9, 16.5, 22), at(7.5, 17.9, 17), at(8.6, 20.6, 11.6)], (t) => 1.45 - t * 0.95, plate(0.2));
    M.horn([at(3, 16.6, 25), at(6.2, 17.8, 21.4), at(7.6, 19.2, 16.6)], [0.42, 0.2], () => lit(C.glow));
    M.horn([at(3.8, 12.9, 24.6), at(6.4, 12.8, 21), at(7.8, 13.6, 16.6)], [0.75, 0.5], plate(0.1));
    // The crown: a great pair swept out and hooked in, a shorter pair under it, and jaw horns.
    M.horn(bend(at(3, 17.4, 14), at(11, 30.4, 11), at(6.4, 30.6, -6.8), 16), ridged(2.75, 0.2, 13), hornC(13));
    M.horn(bend(at(6.2, 15.8, 12), at(14, 16.6, 6), at(13.4, 24.6, -4), 12), ridged(2, 0.2, 10), hornC(10));
    M.horn(bend(at(6.4, 11, 13), at(11, 8, 7), at(12.4, 12.4, 0), 10), ridged(1.6, 0.2, 8), hornC(8));
    // Cheek blades, each with fire along its lower edge.
    for (let i = 0; i < 3; i++) {
      const y = 12.6 - i * 1.9;
      const z = 18.6 - i;
      M.horn(bend(at(5.6, y, z), at(8.6, y - 0.2, z - 3), at(11.6 - i, y + 1.8 - i, z - 8.4), 6), [1.45, 0.2], plate(0.25));
      M.horn([at(6.6, y - 1.1, z - 1.2), at(8.9, y - 1, z - 4.4)], [0.42, 0.22], () => lit(i ? C.ember : C.glow));
    }
    // Plates over the bridge of the nose, and a hot nostril.
    for (let i = 0; i < 5; i++) {
      const z = 36 - i * 2.9;
      const y = M.surf(1, 1, 0, z);
      if (y != null) M.horn([[0, y, z + 0.8], [s * (1.5 + i * 0.3), y - 0.3, z - 0.3], [s * (2.6 + i * 0.4), y - 1.2, z - 1.9]], [0.82, 0.4], plate(0.3));
    }
    M.add(ell(s * 2.3, 12.4, 39.2, 0.75, 0.8, 1.05), () => lit(C.glow));
    // Teeth rooted in the lip; the long canines curve back.
    for (let z = 21, i = 0; z <= 40.6; z += 2.15, i++) {
      const x = M.surf(0, s, 7.7, z);
      if (x == null) continue;
      const canine = i === 7;
      const l = canine ? 4.4 : i === 5 ? 2.9 : 1.5 + (i % 2) * 0.7;
      M.horn([[x - s * 0.8, 8.2, z], [x - s * 0.35, 7 - l * 0.5, z + 0.1], [x - s * 0.7, 7 - l, z - l * 0.26]], [canine ? 1.05 : 0.68, 0.16], toothC);
    }
  }
  for (const [x, l] of [[-1, 1.6], [1, 1.6]]) M.horn([[x, 8.2, 41], [x, 7 - l, 40.8]], [0.62, 0.16], toothC);
  // Crest blades between the horns, and the nose horn.
  for (const [z, h] of [[18, 2.8], [14.4, 4.2], [10.6, 5.2], [7.2, 4.4]]) {
    const y = M.surf(1, 1, 0, z);
    if (y != null) blade(M, 0, y, z, h, 1.15);
  }
  M.horn(bend([0, 11.8, 40], [0, 16.4, 41], [0, 18.6, 37.2]), ridged(1.4, 0.2, 6), hornC(6));
  return M;
}

const JO = [0, 4, 3];
function paintJaw() {
  const M = new Sculpt(R, -9, -4, -4, 9, 9, 31);
  const f = cut(blend([limb([0, 4, 5], [0, 2.9, 25.6], 5, 2.3, 1, 0.62), ell(0, 3.4, 7, 5, 2.8, 5.6), ell(0, 2.6, 26, 2.2, 2, 2.2)], 1.2), (x, y) => y - 4.6);
  const chin = (x, z, n) => (n[1] < -0.36 ? Math.abs(x) / (3.4 - z * 0.05) : 9);
  M.add(f, (x, y, z, n) => {
    const side = Math.abs(x);
    // The floor of the mouth is a bed of fire.
    if (n[1] > 0.55) return side < 0.7 ? lit(C.white) : side < 1.5 ? lit(C.glowHi) : side < 2.7 ? lit(C.glow) : 0x2a0a08;
    const w = chin(x, z, n);
    if (w < 1) return underside(-z, w, 0.5);
    if (y > 3.4) return Math.abs((z % 1.9) - 0.95) < 0.26 ? 0x120d16 : 0x5a4a5c;
    return hide(x, y, z, x + y, -z, 0.3, 0.6, 2.9, 2.5);
  }, { deep: 0.5, relief: (x, y, z, n) => (chin(x, z, n) < 1 ? ladder(-z) : 0) });
  for (const s of [-1, 1]) {
    for (let z = 9, i = 0; z <= 27; z += 2.15, i++) {
      const x = M.surf(0, s, 3.4, z);
      if (x == null) continue;
      const l = i === 7 ? 3 : 1.3 + (i % 2) * 0.7;
      M.horn([[x - s * 0.9, 3, z], [x - s * 0.7, 4.2 + l * 0.6, z], [x - s, 4.2 + l, z - 0.4]], [i === 7 ? 0.85 : 0.64, 0.16], toothC);
    }
    M.horn(bend([s * 4.4, 2.8, 5.5], [s * 7.4, 1.6, 3], [s * 8, 1.8, -1.4]), ridged(1.15, 0.2, 5), hornC(5));
    for (let i = 0; i < 3; i++) M.horn(bend([s * (2.6 - i * 0.4), 1.8, 13 + i * 4.6], [s * (3.4 - i * 0.4), -0.6, 12.6 + i * 4.6], [s * (3.4 - i * 0.4), -1.8, 9.8 + i * 4.6]), [0.85, 0.18], hornC(4));
  }
  M.horn(bend([0, 1.4, 25.6], [0, -1.4, 26], [0, -3, 22.4]), [1.05, 0.2], hornC(5));
  return M;
}

/* -------------------------------- legs -------------------------------- */
// Both are drawn from the joint they hang on: the hip, then the knee.
function paintThigh(big, seed) {
  const M = new Sculpt(R, -7, -12, -9, 7, 5, 9);
  const k = big ? 1.12 : 1;
  const f = cut(blend([ell(0, -2.4, 0, 4.4 * k, 5.6, 5 * k), limb([0, -4, 0], [0, -9, -0.8], 4 * k, 2.9 * k), ell(0, -9, -0.4, 3 * k, 2.6, 3)], 1.4), (x, y) => y - 3.4);
  const uv = (x, y, z, n) => [Math.atan2(n[0], n[2]) * 4.4, -y];
  M.add(f, (x, y, z, n) => hide(x + seed, y, z, ...uv(x, y, z, n), 0.24 + Math.max(0, -y - 2) * 0.03, 0.42), gaps(uv));
  // Knee guard and spur.
  M.add(ell(0, -8.6, 2, 2.3 * k, 2.2, 1.7), rock(seed, 0.34));
  M.horn(bend([0, -7.6, 3], [0, -5.4, 5.2], [0, -3.4, 5]), ridged(1.2, 0.2, 5), hornC(5));
  return M;
}

function paintShin(big, seed) {
  const M = new Sculpt(R, -9, -16.4, -8, 9, 5, 21);
  const k = big ? 1.1 : 1;
  const f = cut(
    blend(
      [
        ell(0, -0.8, 0.6, 3 * k, 3.4, 3.2),
        limb([0, -1, 0.8], [0, -9.6, 3], 3.1 * k, 2.3 * k),
        ell(0, -4.4, -0.6, 2.7 * k, 4, 2.9),
        ell(0, -12.8, 5, 3.9 * k, 2.4, 4.4),
        ...[-1, 0, 1].map((t) => limb([t * 2.4, -12.8, 7.6], [t * 3.9, -13.9, 13.4], 1.6, 1.3)),
        limb([0, -12.4, 2], [0, -13.6, -2.6], 1.7, 1.1),
      ],
      0.9,
    ),
    (x, y) => -15.6 - y,
  );
  const uv = (x, y, z, n) => (y < -10.6 ? [x * 1.1, -z] : [Math.atan2(n[0], n[2]) * 3.6, -y]);
  M.add(f, (x, y, z, n) => (y < -15 ? 0x120e16 : hide(x + seed, y, z, ...uv(x, y, z, n), 0.3 + clamp01((-y - 6) / 12) * 0.2, 0.44, 3, 2.5)), gaps(uv, 3, 2.5));
  for (const t of [-1, 0, 1]) {
    const x = t * 3.9;
    // A knuckle plate on each toe, then the claw.
    M.add(ell(x * 0.86, -12.2, 10.6, 1.35, 1, 1.5), rock(seed + 3));
    M.horn(bend([x, -13.5, 13.2], [x * 1.12, -12.2, 17.2], [x * 1.18, -15.9, 19.4], 8), [1.15, 0.22], clawC);
  }
  M.horn(bend([0, -13.2, -2.2], [0, -12.4, -5.2], [0, -15.4, -6.4]), [0.95, 0.2], clawC);
  M.horn(bend([0, -3.4, -2.6], [0, -2.6, -5], [0, 0.4, -6.4]), [1, 0.2], hornC(4));
  // Scutes lap down the front of the shin to the toes, a hot seam under each.
  for (let i = 0; i < 4; i++) {
    const y = -1.6 - i * 2.5;
    const z = 3.7 + i * 0.66;
    for (const s of [-1, 1]) {
      M.horn([[0, y - 0.8, z + 0.5], [s * 1.9, y + 0.1, z - 0.2], [s * 3, y + 1.2, z - 2.6]], [1.05, 0.6], (t) => tone(C.rock, 0.6 - t * 0.3, 1));
      M.horn([[0, y - 1.8, z + 0.5], [s * 1.9, y - 0.9, z - 0.1]], [0.34, 0.2], () => lit(i > 1 ? C.glow : C.ember));
    }
  }
  return M;
}

/* -------------------------------- wings ------------------------------- */
const WRIST_X = 17;
const LEAD0 = 14;
const WRIST_Z = 21;
// The knuckle in the long fingers, where the outer sail bends again.
const KNUCK_X = 32.5;
const KNUCK_Z = 23.6;

function paintWings() {
  // Drawn as one sail from the shoulder, then cut at the wrist and at the knuckle, where it folds. x is the span, z fore.
  // Bone runs a little way past each joint, and the sail a hair, so a folded wing shows no gap.
  const [inner, outer, hand] = [[-3, WRIST_X], [WRIST_X, KNUCK_X], [KNUCK_X, 52]].map(([a, b]) => {
    const M = new Sculpt(R, a === -3 ? a : a - 0.8, -4, -6, b === 52 ? b : b + 0.8, 8, 34);
    M.span = [a, b];
    return M;
  });
  const both = (fn) => [inner, outer, hand].forEach(fn);
  const tips = [[0, 4], [20, -2], [31, 3], [41, 12], [48, 28]];
  const trailing = (x) => {
    for (let i = 0; i < tips.length - 1; i++) {
      const [x0, z0] = tips[i];
      const [x1, z1] = tips[i + 1];
      if (x < x0 || x > x1) continue;
      const u = (x - x0) / Math.max(1, x1 - x0);
      // Each panel scallops in between its finger tips.
      const bow = i === 0 ? 2.2 : Math.hypot(x1 - x0, z1 - z0) * (i === tips.length - 2 ? 0.07 : 0.26);
      return z0 + (z1 - z0) * u + Math.sin(u * Math.PI) * bow;
    }
    return x < 0 ? 4 : 28;
  };
  const leading = (x) => (x <= WRIST_X ? LEAD0 + (x / WRIST_X) * (WRIST_Z - LEAD0) + Math.sin((x / WRIST_X) * Math.PI) * 1.6 : WRIST_Z + ((x - WRIST_X) / (48 - WRIST_X)) ** 1.35 * 7.4);
  const fingers = [[WRIST_X, WRIST_Z, 48, 28], [WRIST_X, WRIST_Z, 41, 12], [WRIST_X, WRIST_Z, 31, 3], [WRIST_X, WRIST_Z, 20, -2], [0, LEAD0 - 2, 2, 5]];
  const nearBone = (x, z) => Math.min(...fingers.map(([x0, z0, x1, z1]) => {
    const t = clamp01(((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2));
    return Math.hypot(x - x0 - t * (x1 - x0), z - z0 - t * (z1 - z0));
  }));
  // The skin bellies up between the bones, and lies flat at the joints so that a fold has no step in it.
  const lift = (x, z) => 0.5 * Math.min(nearBone(x, z), Math.max(0, z - trailing(x)) * 0.5, Math.abs(x - WRIST_X), Math.abs(x - KNUCK_X), 5) * 0.94;
  const sail = skin([0.4, -1, -5, 47.6, 5, 30], (x, y, z) => [x, z, (y - lift(x, z)) * 0.86], (x, z) => Math.max(trailing(x) - z, z - leading(x)) * 0.7, 0.92);
  const skinC = (x, y, z) => {
    const d = Math.min(nearBone(x, z), leading(x) - z);
    const hem = z - trailing(x);
    // Fire burns along the hem and licks up the skin between the bones.
    const a = Math.atan2(z - WRIST_Z, x - WRIST_X);
    const lick = hem - 1.7 * Math.max(0, Math.cos(a * 30)) ** 5 - Math.min(d, 3) * 0.16;
    if (hem < 0.55) return lit(C.glowHi);
    if (lick < 0.7) return lit(C.glow);
    if (lick < 1.35) return lit(C.ember);
    if (lick < 2.1) return 0x8a2440;
    if (lick < 3) return 0x5a1c64;
    const fold = Math.cos(a * 30);
    return tone(C.sail, clamp01(Math.min(d, 6) * 0.13 + fold * 0.14 + clamp01(hem / 26) * 0.14), 1);
  };
  both((M) => M.add(cut(sail, (x) => Math.max(M.span[0] - 0.4 - x, x - M.span[1] - 0.4)), skinC));
  // Arm and finger bones: black rock, a vein of lava down the back of each.
  const bone = (pts, r0, r1, seed) => both((M) => {
    const line = pts.map(([x, z]) => [x, 0.5, z]);
    M.horn(line, (t) => lerp(r0, r1, t), (t, x, y, z, n) => (n[1] > 0.93 && t < 0.94 && vnoise(x * 0.5, 0, z * 0.5, seed) > 0.34 ? lit(t < 0.6 ? C.glowHi : C.glow) : tone(C.rock, clamp01(0.3 + n[1] * 0.3), 1)));
  });
  bone([[0, LEAD0], [8, 18.4], [WRIST_X, WRIST_Z]], 1.8, 1.4, 75);
  bone([[WRIST_X, WRIST_Z], [34, 23.8], [49.5, 29]], 1.35, 0.4, 76);
  bone([[WRIST_X, WRIST_Z], [30, 15.5], [42.6, 10.8]], 1.05, 0.35, 77);
  bone([[WRIST_X, WRIST_Z], [25, 10.5], [32.2, 1.4]], 1.05, 0.35, 78);
  bone([[WRIST_X, WRIST_Z], [19.4, 8], [20.4, -3.6]], 1, 0.35, 79);
  bone([[0.5, LEAD0 - 2], [2, 5]], 0.95, 0.4, 80);
  // Wrist knuckle, thumb claws, and blades along the leading edge.
  both((M) => {
    if (M !== hand) M.add(ell(WRIST_X, 0.5, WRIST_Z, 2.3, 1.9, 2.3), rock(81, 0.5));
    M.horn(bend([WRIST_X, 0.9, WRIST_Z + 1], [WRIST_X + 2.5, 2.2, WRIST_Z + 9], [WRIST_X + 7.4, 0.2, WRIST_Z + 8.8], 9), ridged(1.5, 0.2, 7), hornC(7));
    M.horn(bend([WRIST_X - 1, 0.9, WRIST_Z + 1], [WRIST_X - 1.8, 2.2, WRIST_Z + 5], [WRIST_X - 0.4, 0.9, WRIST_Z + 7]), [0.9, 0.18], clawC);
    if (M !== inner) M.add(ell(KNUCK_X, 0.5, KNUCK_Z, 1.5, 1.3, 1.5), rock(82, 0.5));
    for (const x of [5, 10.5, 24, 29, 36, 42]) if (x > M.span[0] && x < M.span[1]) M.horn(bend([x, 0.8, leading(x)], [x + 0.6, 1.9, leading(x) + 2], [x + 1.8, 1.4, leading(x) + (x < WRIST_X ? 4 : 3.2)], 5), [0.9, 0.18], bladeC);
  });
  return { inner, outer, hand };
}

/* -------------------------------- tail -------------------------------- */
// Each segment runs back from its joint at z = 0; `from` is how far down the tail it starts.
function tailSeg(w, h, len, from, bladeH, end) {
  const M = new Sculpt(R, -w, -h, -len - 1, w, h + bladeH + 2, 2);
  const at = (z) => lerp(1, end, clamp01(-z / len));
  const f = (x, y, z) => Math.max((Math.hypot(x / (w / 2), y / (h / 2)) - at(z)) * Math.min(w, h) * 0.5, z - 0.6, -len - z);
  f.bb = [-w / 2, -h / 2, -len, w / 2, h / 2, 0.6];
  const under = (x, z, n) => (n[1] < -0.5 ? Math.abs(x) / (w * 0.3 * at(z)) : 9);
  const uv = (x, y, z, n) => [Math.atan2(n[0], n[1]) * w * 0.46 * at(z), from - z];
  const g = gaps(uv, 3.3, 2.8);
  M.add(f, (x, y, z, n) => {
    const q = under(x, z, n);
    if (q < 1) return underside(from - z, q, 0.42);
    return hide(x, y, z - from, ...uv(x, y, z, n), 0.24 - n[1] * 0.16, clamp01(0.45 - n[1] * 0.4), 3.3, 2.8);
  }, { deep: 0.55, relief: (x, y, z, n) => (under(x, z, n) < 1 ? ladder(from - z) : g.relief(x, y, z, n)) });
  for (let z = -1.5; z > -len + 1; z -= 3.1) {
    const y = (h / 2) * at(z);
    blade(M, 0, y, z, bladeH, 0.8 + bladeH * 0.12);
    for (const s of [-1, 1]) blade(M, s * w * 0.27 * at(z), y * 0.86, z - 1.4, bladeH * 0.48, 0.7, s * 0.7);
  }
  return M;
}

/** The tail's end: a ball of cracked rock bristling with spikes, hot at every root. */
function tailMace() {
  const M = new Sculpt(R, -14, -14, -34, 14, 14, 2);
  const bz = -19;
  M.horn([[0, 0, 0], [0, 0, bz + 3]], [2.3, 1.9], (t, x, y, z, n) => hide(x, y, z, Math.atan2(n[0], n[1]) * 2.2, 57 - z, 0.34, 0.4, 3, 2.6));
  const crack = (x, y, z) => plateAt(x, y, z, 3.6, 81);
  M.add(ell(0, 0, bz, 5.2, 5.2, 5.2), (x, y, z) => {
    const p = crack(x, y, z);
    return p.edge < 0.42 ? fire(0.5 + p.id * 0.5) : tone(C.rock, 0.1 + p.id * 0.5, 2);
  }, { deep: 0.6, relief: (x, y, z) => (crack(x, y, z).edge < 0.42 ? 0.5 : 0) });
  const n = 18;
  for (let i = 0; i < n; i++) {
    // Evenly spread directions, skipping the ones that would run back into the tail.
    const dz = 1 - (2 * (i + 0.5)) / n;
    if (dz < -0.72) continue;
    const r = Math.sqrt(1 - dz * dz);
    const a = i * 2.39996;
    const d = [Math.cos(a) * r, Math.sin(a) * r, -dz];
    const l = 9.4 + hash3(i, 2, 3, 83) * 2;
    M.horn([d.map((v, k) => v * 3.8 + (k === 2 ? bz : 0)), d.map((v, k) => v * l + (k === 2 ? bz : 0))], ridged(1.8, 0.2, 7), (t) => (t < 0.2 ? lit(t < 0.13 ? C.glowHi : C.glow) : hornC(7)(t)));
  }
  return M;
}

/* -------------------------------- parts ------------------------------- */
let KIND = null;
/** Every part's geometry, carved the first time he is needed and shared after that. */
function kind() {
  if (KIND) return KIND;
  const wing = paintWings();
  // Each segment narrows to the width of the next, so the tail tapers without steps.
  const segs = [[10, 10, 11, 0, 5, 0.8], [8, 8, 11, 11, 4.4, 0.875], [7, 7, 10, 22, 3.8, 0.72], [5, 5, 10, 32, 3.2, 0.9]];
  KIND = {
    body: paintBody().geometry(U0, [0, BO.y, BO.z]),
    neck: paintNeck().geometry(U0, NO),
    head: paintHead().geometry(U0, HO),
    jaw: paintJaw().geometry(U0, JO),
    thighs: [paintThigh(false, 90).geometry(U0), paintThigh(true, 95).geometry(U0)],
    shins: [paintShin(false, 100).geometry(U0), paintShin(true, 105).geometry(U0)],
    inner: wing.inner.geometry(U0, [0, 0, LEAD0]),
    outer: wing.outer.geometry(U0, [WRIST_X, 0, WRIST_Z]),
    hand: wing.hand.geometry(U0, [KNUCK_X, 0, KNUCK_Z]),
    tail: [...segs.map((s) => tailSeg(...s)), tailMace()].map((m) => m.geometry(U0)),
    tailLen: [...segs.map((s) => s[2]), 30],
  };
  return KIND;
}

/** One part on its materials. The geometry belongs to the kind: Monster.dispose leaves it alone. */
function meshFrom(geo, mat, glow) {
  const grp = new THREE.Group();
  for (const k of ['solid', 'glow']) {
    if (!geo[k]) continue;
    const m = new THREE.Mesh(geo[k], k === 'solid' ? mat : glow);
    m.castShadow = k === 'solid';
    m.userData.sharedGeo = true;
    grp.add(m);
  }
  return grp;
}

/* --------------------------------- rig -------------------------------- */
export function buildVolcanumDragon() {
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  // One glowing material for the whole of him, so the animation can make the veins pulse together. The game's tone
  // mapping would bleach molten orange to a chalky pink, so it is left out of that.
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const G = kind();
  const root = new THREE.Group();
  const bodyG = new THREE.Group();
  bodyG.position.y = 7 * U0;
  root.add(bodyG);
  const body = meshFrom(G.body, mat, glow);
  bodyG.add(body);

  // Two-stage neck/head rig: the neck tracks the target while the skull can
  // counter-steer, look around, and pitch independently.
  const neck = new THREE.Group();
  neck.position.set(0, (23 - BO.y) * U0, (34 - BO.z) * U0);
  neck.add(meshFrom(G.neck, mat, glow));
  bodyG.add(neck);
  const head = new THREE.Group();
  head.position.set(0, (27 - 23) * U0, (42.8 - 34) * U0);
  head.scale.setScalar(0.86);
  head.add(meshFrom(G.head, mat, glow));
  neck.add(head);
  const jaw = new THREE.Group();
  jaw.position.set(0, -1.4 * U0, 4 * U0);
  jaw.rotation.x = 0.38;
  jaw.add(meshFrom(G.jaw, mat, glow));
  head.add(jaw);

  const wings = [];
  const wingsOuter = [];
  const wingJoints = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side * 7.4 * U0, (16.4 - BO.y) * U0, (25 - BO.z) * U0);
    const m = meshFrom(G.inner, mat, glow);
    m.scale.x = side;
    g.add(m);
    const og = new THREE.Group();
    og.position.set(side * WRIST_X * U0, 0, (WRIST_Z - LEAD0) * U0);
    const om = meshFrom(G.outer, mat, glow);
    om.scale.x = side;
    const kg = new THREE.Group();
    kg.position.set(side * (KNUCK_X - WRIST_X) * U0, 0, (KNUCK_Z - WRIST_Z) * U0);
    const km = meshFrom(G.hand, mat, glow);
    km.scale.x = side;
    kg.add(km);
    og.add(om, kg);
    g.add(og);
    bendWing([og, kg], side, { fold: 0.55 });
    g.rotation.z = side * 1.05;
    // Bigger sails, closer to the reference's span.
    g.scale.setScalar(1.22);
    bodyG.add(g);
    wings.push(g);
    wingsOuter.push(og);
    wingJoints.push([og, kg]);
  }

  const legs = [];
  const knees = [];
  const spots = [
    [-6.8, 25, 0],
    [6.8, 25, 0],
    [-7.2, 10, 1],
    [7.2, 10, 1],
  ];
  spots.forEach(([lx, lz, k]) => {
    const hip = new THREE.Group();
    hip.position.set(lx * U0, (8.6 - BO.y) * U0, (lz - BO.z) * U0);
    hip.scale.setScalar(0.84);
    hip.add(meshFrom(G.thighs[k], mat, glow));
    const knee = new THREE.Group();
    knee.position.y = -9 * U0;
    knee.add(meshFrom(G.shins[k], mat, glow));
    hip.add(knee);
    hip.rotation.x = k ? 0.45 : -0.55;
    knee.rotation.x = k ? -0.7 : 0.85;
    bodyG.add(hip);
    legs.push(hip);
    knees.push(knee);
  });

  const tail = [];
  let parent = bodyG;
  G.tail.forEach((s, i) => {
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? (8 - BO.y) * U0 : 0, i === 0 ? (3 - BO.z) * U0 : -(G.tailLen[i - 1] - 0.5) * U0);
    g.rotation.x = i === 0 ? -0.32 : i === G.tail.length - 1 ? 0.48 : -0.06 + i * 0.05;
    g.add(meshFrom(s, mat, glow));
    parent.add(g);
    parent = g;
    tail.push(g);
  });

  return { root, mat, parts: { body, bodyG, neck, head, jaw, legs, knees, tail, wings, wingsOuter, wingJoints, glowMats: [glow] } };
}
