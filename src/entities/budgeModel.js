import * as THREE from 'three';
import { shade, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { BUDGE, LAVA_BUDGE } from '../data/budge.js';
import { vnoise } from './monsterKit.js';
import { bendWing } from './dragonWing.js';
import { Sculpt, bend, blend, clamp01, cut, ell, hornTone, lerp, limb, lit, plateAt, ringed, scaleRow, scoop, skin, step, tone } from './dragonSculpt.js';

/**
 * The Budge Dragon, carved with dragonSculpt.js on the skeleton it has always had: the part groups, their pivots and
 * the sizes in metres are unchanged, so the brain and the animations in monsters.js fit as they did.
 *
 * Its hide is rows of overlapping scales, each with a lit lip and the shadow of the one above, darkest along the
 * back and palest low on the flank, crossed by dark bands. The belly is a ladder of plates with the joints cut in.
 *
 * Two kinds share the body:
 *   green  the Green Budge Dragon: ear frills, ringed cream horns, a comb of horn blades down the back.
 *   lava   the Lava Budge Dragon: the hide has cooled to basalt plates, and the heat shows in the cracks between
 *          them, hotter toward the belly. Obsidian horns with ember tips.
 * Their mother, the Giant Budge Dragon, has a body of her own (src/entities/giantBudge.js).
 *
 * Geometry is built once per kind and shared by every dragon of that kind; each dragon has its own material, since
 * the brain flashes it.
 */

/** Old voxel size; every pivot in monsters.js is written in these. */
const S_OLD = 0.054;
/** The unit the parts below are written in: half an old voxel. */
const S = S_OLD / 2;
/** Where a wing bends, [x, z] from the shoulder. */
const ELBOW = [13, 5];
const WRIST = [25, 3.5];
/** Voxels to a unit. */
const R = 1.1;

/* ------------------------------ paint ------------------------------ */

function painter(P, kind) {
  const lava = kind === 'lava';

  /** How hot a crack burns: dull red on the back, white-orange low on the chest. */
  const heat = (h) => (h > 0.78 ? lit(0xffc258) : h > 0.56 ? lit(P.ember) : h > 0.36 ? lit(0xc23a08) : h > 0.2 ? 0x64190a : 0x2a0b08);

  /**
   * Hide at a point. u runs round the body and v along it toward the tail; `low` is 0 on the back and 1 at the edge
   * of the belly, `size` how big the scales are.
   */
  const hide = (x, y, z, u, v, low, size = 5, band = true) => {
    if (lava) {
      const p = plateAt(x, y, z, size * 1.25, 5);
      if (p.edge < 0.36) return heat(low * 0.72 - 0.06 + (vnoise(x * 0.1, y * 0.1, z * 0.1, 7) - 0.5) * 0.8);
      const c = tone(P.ramp, clamp01(low * 0.7 + (p.id - 0.5) * 0.34));
      // A plate's rim is chipped pale on the back and lit from the crack below.
      return p.edge < 1.3 ? (low < 0.5 ? mix(c, 0xb89aa0, 0.2) : mix(c, 0xff5a18, 0.16)) : c;
    }
    const s = scaleRow(u, v, size, size * 0.86);
    // Bands across the back, tapering to a point down each flank.
    const stripe = band && Math.sin(v * 0.34 + Math.abs(u) * 0.07) > 0.3 + Math.abs(u) * 0.05;
    const c = stripe ? tone(P.bands, low) : tone(P.ramp, low);
    if (s.lip < 0.86) return mix(c, P.lip, stripe ? 0.14 : 0.28);
    return c;
  };
  const GAP = 5;
  /** The ladder of belly plates: w is how far from the middle the point is, 0 to 1. */
  const belly = (v, w) => {
    const b = v / GAP - Math.floor(v / GAP);
    if (b < 0.17) return lava ? lit(w < 0.5 ? 0xffd27a : P.ember) : P.bellySeam;
    const c = tone(P.plates, clamp01(1 - w * 0.9), 1);
    return b > 0.82 ? mix(c, 0xffffff, 0.2) : c;
  };
  const joint = (v) => v / GAP - Math.floor(v / GAP) < 0.17;

  const horn = hornTone(P.horns, 10);
  const hornCol = lava ? (t) => (t > 0.86 ? lit(0xffb040) : t > 0.74 ? lit(P.ember) : horn(t)) : horn;
  const claw = (t) => tone(P.claws, t, 3);
  return { lava, hide, belly, joint, hornCol, claw };
}

/* ------------------------------ parts ------------------------------ */

function buildParts(P, kind) {
  const K = painter(P, kind);
  const { lava } = K;
  const at = (s, [x, y, z]) => [s * x, y, z];

  /** A flat blade of horn standing on the back or the tail, swept toward the tail. */
  const blade = (part, y, z, h, w) => {
    part.horn(bend([0, y - 1.6, z + w * 0.3], [0, y + h * 0.62, z + w * 0.24], [0, y + h, z - h * 0.62]), (t) => lerp(w, 0.45, t ** 1.15),
      (t) => (lava && t < 0.16 ? lit(P.ember) : lava && t > 0.8 ? K.hornCol(t) : tone(P.horns, t * 0.95 + 0.05, 1)), { sx: 0.42 });
  };

  /* ---- body and neck: pivot at the bottom centre of the trunk ---- */
  const trunk = blend(
    [
      ell(0, 17, -1, 13.6, 12.6, 21),
      ell(0, 16.4, 9, 13.4, 13.2, 12.5),
      limb([0, 20, 13], [0, 26, 22], 10.6, 8.2),
      limb([0, 26, 22], [0, 32, 30], 8.2, 7),
      limb([0, 17, -14], [0, 15.4, -22], 10.2, 8),
      ...[-1, 1].flatMap((s) => [
        // Shoulder, haunch, the muscle between them and the root of the wing.
        ell(s * 11.4, 16.5, 12, 6.2, 9.4, 8.2),
        ell(s * 11, 14.6, -17, 7.2, 10.6, 10),
        ell(s * 9.6, 24.4, 7, 4.6, 4.6, 7.4),
        limb([s * 6, 26, 14], [s * 4.6, 32, 26], 4.4, 3.2),
      ]),
    ],
    3.4,
  );
  const alongBody = (x, y, z) => -(z + 0.75 * step(12, 26, z) * (y - 27));
  const lowOf = (n, y) => clamp01(0.52 - n[1] * 0.58 + (16 - y) * 0.012);
  const bellyWide = (z) => lerp(lerp(5.4, 9, step(-24, 2, z)), 5.2, step(12, 27, z));
  /** 0 at the middle of the belly to 1 at its edge; more when the point is not on it. */
  const onBelly = (x, z, n) => (-n[1] + (z > 13 ? 1.05 * n[2] : 0.25 * n[2]) > 0.42 ? Math.abs(x) / bellyWide(z) : 9);
  const bb = trunk.bb;
  const B = new Sculpt(R, -20, bb[1] - 1, -36, 20, bb[4] + 16, bb[5] + 2);
  B.add(trunk, (x, y, z, n) => {
    const v = alongBody(x, y, z);
    const w = onBelly(x, z, n);
    if (w < 1) return K.belly(v, w);
    const low = w < 1.16 ? 1 : lowOf(n, y);
    return K.hide(x, y, z, Math.atan2(n[0], n[1]) * 12, v, low, 5);
  }, {
    deep: 0.95,
    relief: (x, y, z, n) => (onBelly(x, z, n) < 1 ? (K.joint(alongBody(x, y, z)) ? 0.7 : 0) : 0),
  });
  // Blades down the back from the tail root to the nape, tallest over the shoulders.
  for (let z = -21; z <= 28; z += 5.4) {
    const y = B.surf(1, 1, 0, z);
    if (y == null) continue;
    const k = Math.sin(clamp01((z + 26) / 58) * Math.PI);
    const h = 5.4 + k * 6.4;
    blade(B, y, z, h, 1.6 + h * 0.17);
  }

  /* ---- head: pivot at the neck joint, snout toward +z, mouth line at y = -2 ---- */
  const eye = [7.1, 8.3, 15.6];
  const skull = scoop(
    cut(
      blend(
        [
          ell(0, 6.4, 6, 9.4, 8.2, 11),
          limb([0, 3.4, 13], [0, 1.9, 29.4], 7.4, 5.3, 1, 0.86),
          // The bridge of the nose, the brows over the eyes, the cheeks, and a rim round each nostril.
          limb([0, 8.6, 13], [0, 5.4, 29], 3, 2),
          ...[-1, 1].flatMap((s) => [
            limb([s * 4.6, 11, 20.6], [s * 8.6, 13, 9.4], 1.9, 2.9),
            limb([s * 8.6, 13, 9.4], [s * 8, 12, 3], 2.9, 2.2),
            ell(s * 8, 1.4, 6, 4.2, 5.4, 6.8),
            limb([s * 7.6, 4.4, 11], [s * 5.6, 3.4, 23], 2.2, 1.5),
            ell(s * 3, 5.2, 30.4, 2.5, 2.3, 3.3),
          ]),
        ],
        1.8,
      ),
      (x, y) => -2 - y,
    ),
    blend([-1, 1].map((s) => ell(s * eye[0], eye[1], eye[2], 3.2, 2.7, 3.8)), 0.1),
  );
  const H = new Sculpt(R, -26, -9, -27, 26, 45, 38);
  H.add(skull, (x, y, z, n) => {
    const ax = Math.abs(x);
    if (y < -1.1 && n[1] < -0.5) return ax < 2.6 && z > 6 ? shade(P.mouth, 0.72) : P.mouth;
    if (y < 0.5 && z > 9) return Math.abs((z % 2.6) - 1.3) < 0.36 ? shade(P.lipPlate, 0.7) : P.lipPlate;
    // The hide of the brow and the bridge of the nose is one row of plates, lipped like the scales.
    const low = clamp01(0.46 - n[1] * 0.44 + (5 - y) * 0.022);
    return K.hide(x, y, z, Math.atan2(n[0], n[1]) * 9, -z, low, 4.4, false);
  });
  for (const s of [-1, 1]) {
    // The eye: a slit pupil in a clear iris, bright under the heavy lid.
    H.add(ell(s * (eye[0] - 0.5), eye[1] - 0.1, eye[2] - 0.1, 2.7, 2.35, 3.2), (x, y, z) => {
      const dy = y - eye[1];
      // How far round the ball from where he looks: ahead and out to the side, so the slit shows from both.
      const off = Math.atan2((z - eye[2] + 0.1) / 3.2, (s * x - eye[0] + 0.5) / 2.7) - 0.62;
      if (dy > 0.4 && dy < 1.5 && off < -0.3 && off > -0.68) return lit(0xffffff);
      if (Math.abs(off) < 0.22 && Math.abs(dy) < 1.9) return P.pupil;
      return lit(dy < -0.5 ? P.iris[1] : P.iris[0]);
    });
    // The lid slopes down to the nose, which is what gives it its scowl.
    H.horn([[s * 5, 9.6, 20.4], [s * 8.4, 10.9, 16], [s * 9.6, 12.2, 11]], [0.95, 1.35], (t) => (lava ? P.ramp[0] : tone(P.bands, 0.1 + t * 0.2)));
    H.horn([[s * 5.6, 5.8, 19.4], [s * 8.2, 5.6, 16], [s * 9.2, 6.6, 12]], [0.6, 0.9], () => (lava ? P.ramp[1] : P.ramp[2]));
    // Nostril.
    H.add(ell(s * 3.6, 6.1, 32, 1, 1.15, 1.5), () => (lava ? lit(P.ember) : 0x120a0a));
    // Upper teeth, rooted in the lip and curved back; two long fangs near the front.
    for (let z = 14.4, i = 0; z <= 33.4; z += 2.4, i++) {
      const x = H.surf(0, s, -1.4, z);
      if (x == null) continue;
      const l = i === 6 ? 5.4 : i === 4 ? 3.8 : 1.7 + (i % 2) * 0.8;
      const r = i === 6 ? 1.25 : i === 4 ? 1.05 : 0.8;
      H.horn([[x - s * 1.1, -0.9, z], [x - s * 0.4, -2.2 - l * 0.5, z + 0.1], [x - s * 0.8, -2 - l, z - l * 0.24]], [r, 0.3], (t) => tone(P.teeth, t, 3));
    }
    // Main horns: thick and ringed at the brow, swept up and back to a bare point.
    H.horn(bend(at(s, [5.8, 11.6, 5]), at(s, [11.4, 26, 1]), at(s, [13, 28, -16]), 14), ringed(3.4, 0.5, 10, 1.15), K.hornCol);
    // A short pair behind the jaw, and cheek spurs under the eye.
    H.horn(bend(at(s, [9, 5, 2]), at(s, [14, 5.4, -2]), at(s, [16.4, 9.4, -9])), [2.1, 0.4], K.hornCol);
    for (let i = 0; i < 2; i++) H.horn(bend(at(s, [9.6, 1.6 - i * 2.4, 8 - i * 3]), at(s, [13, 0.4 - i * 3, 5 - i * 3]), at(s, [15 + i, 1.4 - i * 3.6, -1 - i * 3])), [1.6, 0.35], K.hornCol);
    // Ear frill: a fan of horn rays with membrane between them.
    const O = [s * 9.4, 6.6, 0];
    const far = 14.6;
    const [a0, a1] = [-0.8, 1.02];
    const rays = 4;
    const gap = (a1 - a0) / rays;
    const plane = (x, y, z) => {
      const r = Math.hypot(y - O[1], z - O[2]);
      return [Math.atan2(y - O[1], O[2] - z), r, s * (x - O[0]) - 0.6 - r * 0.3];
    };
    const web = (a, r) => {
      if (a < a0 || a > a1) return 9;
      const k = (a - a0) / gap;
      const f = k - Math.floor(k);
      return Math.max(1.5 - r, r - far * (1 - 0.3 * Math.sin(f * Math.PI)));
    };
    H.add(skin([Math.min(O[0], O[0] + s * 8) - 1, O[1] - far, O[2] - far - 1, Math.max(O[0], O[0] + s * 8) + 1, O[1] + far, O[2] + 3], plane, web, 1), (x, y, z) => {
      const [a, r] = plane(x, y, z);
      const f = Math.abs((((a - a0) / gap) % 1) - 0.5) * 2;
      const e = -web(a, r);
      if (e < 0.9) return lava ? lit(P.ember) : P.membraneRim;
      return tone(P.sail, clamp01(r / far * 0.95 - f * 0.22 + (Math.abs((r % 4) - 2) < 0.4 ? -0.18 : 0)));
    });
    for (let i = 0; i <= rays; i++) {
      const a = a0 + i * gap;
      const tip = (r) => [O[0] + s * (0.6 + r * 0.3), O[1] + Math.sin(a) * r, O[2] - Math.cos(a) * r];
      H.horn([tip(0), tip(far * 0.55), tip(far + 1)], [0.95, 0.42], (t) => (t > 0.76 ? K.hornCol(t) : lava ? P.ramp[0] : tone(P.bands, t * 1.2)));
    }
  }
  // Crest: a row of small blades down the middle of the skull, and plates over the bridge of the nose.
  for (const [z, h] of [[12, 3.4], [7, 5], [2, 6.2], [-3, 5.2]]) {
    const y = H.surf(1, 1, 0, z);
    if (y != null) blade(H, y, z, h, 1.5 + h * 0.1);
  }
  for (let i = 0; i < 5; i++) {
    const z = 15.6 + i * 3.1;
    const y = H.surf(1, 1, 0, z);
    if (y == null) continue;
    const w = 3.7 - i * 0.42;
    for (const s of [-1, 1]) H.horn([[0, y + 0.1, z + 1.1], [s * w * 0.6, y - 0.3, z], [s * w, y - 1.3, z - 1.5]], [1.15, 0.7], (t) => (lava ? tone(P.ramp, 0.1 + t * 0.3) : tone(P.ramp, 0.5 + t * 0.4)));
  }
  // The egg tooth.
  H.horn(bend([0, 5, 32.4], [0, 8.6, 33.6], [0, 9.4, 31.4]), [1.5, 0.4], K.hornCol);

  /* ---- lower jaw: hinged under the skull, top face at y = 0 ---- */
  const jawF = cut(blend([limb([0, -1.6, 1], [0, -1.2, 29.6], 7.2, 3.8, 1, 0.72), ell(0, -3, 7, 6.8, 4.4, 7), ell(0, -2.4, 29, 3.4, 3.2, 3)], 2), (x, y) => y);
  const JW = new Sculpt(R, -14, -22, -9, 14, 6, 40);
  JW.add(jawF, (x, y, z, n) => {
    const ax = Math.abs(x);
    if (n[1] > 0.6 && y > -1.2) {
      if (ax < 2.5 && z > 5 && z < 27) return ax < 0.5 ? shade(P.tongue, 0.76) : ax > 1.8 ? shade(P.tongue, 0.88) : P.tongue;
      return ax > 3.8 ? shade(P.mouth, 0.8) : P.mouth;
    }
    if (n[1] < -0.42 && ax < 5.4 - z * 0.08) return K.belly(-z, ax / (5.4 - z * 0.08));
    if (y > -1.7) return Math.abs((z % 2.6) - 1.3) < 0.36 ? shade(P.lipPlate, 0.7) : P.lipPlate;
    return K.hide(x, y, z, x * 1.1 + y, -z, clamp01(0.62 - n[1] * 0.3), 3.7, false);
  }, { deep: 0.95, relief: (x, y, z, n) => (n[1] < -0.42 && Math.abs(x) < 5.4 - z * 0.08 && K.joint(-z) ? 0.6 : 0) });
  for (const s of [-1, 1]) {
    for (let z = 9, i = 0; z <= 30; z += 2.6, i++) {
      const x = JW.surf(0, s, -0.8, z);
      if (x == null) continue;
      const l = i === 7 ? 4 : i === 5 ? 3 : 1.5 + (i % 2) * 0.7;
      JW.horn([[x - s * 1.6, -0.8, z], [x - s * 1.5, l * 0.6, z], [x - s * 1.9, l, z - 0.5]], [i === 7 ? 1.05 : 0.8, 0.3], (t) => tone(P.teeth, t, 3));
    }
    JW.horn(bend([s * 6, -3.4, 3], [s * 9.4, -5.6, 0], [s * 11, -5, -5]), [1.6, 0.4], K.hornCol);
  }
  JW.horn(bend([0, -4.4, 27], [0, -7.4, 27], [0, -8.6, 23.4]), [1.4, 0.4], K.hornCol);

  /* ---- legs: pivot at the hip, sole at y = -20 ---- */
  const makeLeg = (rear) => {
    const knee = rear ? [0, -8, 5] : [0, -8.6, 2.4];
    const ankle = rear ? [0, -15.2, -3] : [0, -15.8, -0.6];
    const wide = rear ? 5.8 : 5;
    const f = cut(
      blend(
        [
          limb([0, 1.4, -0.6], knee, rear ? 7.6 : 6, rear ? 4.6 : 4, rear ? 0.86 : 0.92),
          limb(knee, ankle, rear ? 4.5 : 3.9, 3),
          // The calf, the ball of the foot, and three toes.
          ell(0, rear ? -11 : -11.8, rear ? -0.4 : -1.4, 3.7, 4, 3.6),
          ell(0, -17.6, 2.6, wide, 2.9, rear ? 6.6 : 5.8),
          ...[-1, 0, 1].map((k) => limb([k * 3.2, -17.8, 6], [k * 4.7, -18.5, k ? 10.6 : 12], 2.1, 1.7)),
        ],
        1.4,
      ),
      // The top of the thigh is always inside the trunk.
      (x, y) => Math.max(-20 - y, y - 3.4),
    );
    const L = new Sculpt(R, -11, -20.6, -13, 11, 10, 19);
    L.add(f, (x, y, z, n) => {
      if (y < -19.2) return shade(P.ramp[0], 0.8);
      // Bands of plate over the toes and up the front of the shin.
      if (n[2] > 0.2 && y < -8.6 && Math.abs(x) < 3 && y > -16.4) return K.belly(y * 1.6, 0.35 + Math.abs(x) * 0.18);
      const low = clamp01((lava ? 0.24 : 0.5) - n[2] * 0.12 - n[1] * 0.3 + (-y - 6) * 0.018);
      if (y < -16.4) return K.hide(x, y, z, x * 1.2, -z, low, 3, false);
      return K.hide(x, y, z, Math.atan2(n[0], n[2]) * 6, -y, low, 4, !lava && y > -9);
    }, { deep: 0.95, relief: (x, y, z, n) => (n[2] > 0.2 && y < -8.6 && y > -16.4 && Math.abs(x) < 3 && K.joint(y * 1.6) ? 0.5 : 0) });
    for (const k of [-1, 0, 1]) {
      const [x, z] = [k * 4.7, k ? 10.6 : 12];
      L.horn(bend([x, -18, z], [x * 1.08, -16.8, z + 3.4], [x * 1.14, -19.9, z + 5.6], 7), [1.75, 0.42], K.claw);
    }
    // A knee guard with its spur, a dew claw, and a heel spur behind.
    const front = L.surf(2, 1, 0, knee[1] + 0.5) ?? 6;
    L.horn(bend([0, knee[1] - 1, front - 1], [0, knee[1] + 1, front + 2.4], [0, knee[1] + 4.6, front + 2]), [2, 0.4], K.hornCol);
    L.horn(bend([0, ankle[1] + 1.5, ankle[2] - 2], [0, ankle[1] + 1.6, ankle[2] - 5], [0, ankle[1] + 4, ankle[2] - 7]), [1.4, 0.36], K.hornCol);
    return L;
  };

  /* ---- wing, built for the +x side: pivot at the shoulder, lying flat at y = 0, trailing edge toward -z ----
     Drawn whole, then cut across at the elbow and the wrist, where it bends: the arm, the forearm and the hand. */
  const makeWing = () => {
    const Sh = [0, 0];
    const El = ELBOW;
    const Wr = WRIST;
    const tips = [[43, -1], [38.5, -17], [27, -26], [3, -17]];
    const poly = [Sh, El, Wr, ...tips];
    // Bone and knuckle run a little way past each joint, and the sail a hair, so a bent wing shows no gap.
    const [arm, fore, hand] = [[-4, El[0]], [El[0], Wr[0]], [Wr[0], 46]].map(([a, b]) => {
      const M = new Sculpt(R, a === -4 ? a : a - 1.7, -5, -30, b === 46 ? b : b + 1.7, 8, 14);
      M.inSlab = (x) => Math.max(a - 0.5 - x, x - b - 0.5);
      return M;
    });
    const all = [arm, fore, hand];
    /** How far a point is outside the sail: its straight edges, then the scallops between the finger tips. */
    const edge = (x, z) => {
      let inn = false;
      let near = Infinity;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, zi] = poly[i];
        const [xj, zj] = poly[j];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inn = !inn;
        const l2 = (xj - xi) ** 2 + (zj - zi) ** 2;
        const t = clamp01(((x - xi) * (xj - xi) + (z - zi) * (zj - zi)) / l2);
        near = Math.min(near, Math.hypot(x - xi - t * (xj - xi), z - zi - t * (zj - zi)));
      }
      let d = inn ? -near : near;
      for (let i = 0; i < tips.length - 1; i++) {
        const [ax, az] = tips[i];
        const [bx, bz] = tips[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (len * len);
        if (t < 0 || t > 1) continue;
        const inward = ((x - ax) * (bz - az) - (z - az) * (bx - ax)) / len;
        d = Math.max(d, len * 0.22 * 4 * t * (1 - t) - inward);
      }
      return d;
    };
    const fingers = [...tips.slice(0, 3).map((t) => [Wr, t]), [Sh, tips[3]], [Sh, El], [El, Wr]];
    const bone = (x, z) => Math.min(...fingers.map(([a, b]) => {
      const t = clamp01(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2));
      return Math.hypot(x - a[0] - t * (b[0] - a[0]), z - a[1] - t * (b[1] - a[1]));
    }));
    // The skin bellies up between the bones that hold it, and lies flat where the wing bends.
    const lift = (x, z) => 0.5 + Math.min(1.7, bone(x, z) * 0.34, Math.abs(x - El[0]) * 0.4, Math.abs(x - Wr[0]) * 0.4);
    const sail = skin([-1, -1, -29, 45, 4, 9], (x, y, z) => [x, z, (y - lift(x, z)) * 0.9], edge, 1.25);
    const spots = [[33.4, -7.4, 3.3], [27, -14.8, 3.6], [15.6, -9.8, 4]];
    const skinCol = (x, y, z) => {
      const e = -edge(x, z);
      const b = bone(x, z);
      if (e < 0.95) return lava ? lit(0xffa030) : P.membraneRim;
      if (e < 2) return lava ? lit(P.ember) : shade(P.sail[0], 0.9);
      const d = Math.min(...spots.map(([sx, sz, r]) => Math.hypot(x - sx, z - sz) / r));
      if (!lava && d < 1) return d > 0.74 ? P.sail[0] : d > 0.48 ? P.spot : d > 0.26 ? P.sail[0] : lit(P.vein);
      // Folds fan out from the wrist, darkest where the skin meets a bone; veins fork across them.
      const a = Math.atan2(z - Wr[1], x - Wr[0]);
      const fold = Math.cos(a * 22);
      if (lava && Math.abs(Math.sin(a * 11 + vnoise(x * 0.12, 0, z * 0.12, 3) * 2.4)) < 0.07 && b > 1.6) return lit(0xc23a08);
      return tone(P.sail, clamp01(0.1 + Math.min(b, 6) * 0.1 + fold * 0.13 + (6 - Math.min(6, e)) * 0.05), 1);
    };
    for (const M of all) M.add(cut(sail, M.inSlab), skinCol);
    const limbCol = (t, x, y, z) => K.hide(x, y, z, (y + z) * 1.1, -x, 0.34 + (0.5 - y) * 0.06, 3.2, false);
    for (const M of [arm, fore]) M.horn([[-1, 0.5, 0], [6, 1, 3.6], [El[0], 0.5, El[1]]], [2.9, 2.2], limbCol);
    for (const M of all) M.horn([[El[0], 0.5, El[1]], [19, 0.9, 4.8], [Wr[0], 0.5, Wr[1]]], [2.2, 1.8], limbCol);
    for (const M of [arm, fore]) M.add(ell(El[0], 0.5, El[1], 2.7, 2.4, 2.7), (x, y, z) => limbCol(0, x, y, z));
    for (const M of [fore, hand]) M.add(ell(Wr[0], 0.5, Wr[1], 2.4, 2.1, 2.4), (x, y, z) => limbCol(0, x, y, z));
    // The finger bones, knuckled where they bend, ending in small claws.
    const fing = (t) => (t > 0.93 ? K.claw(1) : lava ? (t < 0.5 ? P.ramp[0] : P.ramp[1]) : tone([P.bands[1], P.bands[0]], t));
    for (const [a, b] of fingers.slice(0, 3)) hand.horn([[a[0], 0.5, a[1]], [lerp(a[0], b[0], 0.5), 1, lerp(a[1], b[1], 0.5)], [b[0], 0.4, b[1]]], (t) => lerp(1.5, 0.62, t) + (Math.abs(t - 0.45) < 0.05 ? 0.4 : 0), fing);
    arm.horn([[0, 0.5, 0], [3, 0.4, -17]], [1.4, 0.6], fing);
    hand.horn(bend([Wr[0], 0.8, Wr[1] + 1], [Wr[0] + 1.4, 2.6, Wr[1] + 6], [Wr[0] + 5, 0.4, Wr[1] + 8.4]), [1.6, 0.4], K.hornCol);
    arm.horn(bend([El[0], 1, El[1] + 1.4], [El[0] - 0.6, 2.4, El[1] + 4], [El[0] - 2.4, 1.4, El[1] + 6]), [1.3, 0.36], K.hornCol);
    arm.add(ell(0, 0.6, 0.4, 3.6, 2.9, 3.8), (x, y, z) => limbCol(0, x, y, z));
    return all;
  };

  /* ---- tail: three segments, each reaching toward -z from its joint ---- */
  const makeTail = (r0, r1, len, from, tip) => {
    const T = new Sculpt(R, -r0 - 6, -r0 - 3, -len - (tip ? 17 : 2), r0 + 6, r0 + 14, 9);
    const f = limb([0, 0, 1.5], [0, 0, -len], r0, r1);
    const under = (x, n, z) => (n[1] < -0.5 ? Math.abs(x) / (lerp(r0, r1, clamp01(-z / len)) * 0.68) : 9);
    T.add(f, (x, y, z, n) => {
      const w = under(x, n, z);
      const v = from - z;
      if (w < 1) return K.belly(v, w);
      return K.hide(x, y, z - from, Math.atan2(n[0], n[1]) * lerp(r0, r1, clamp01(-z / len)) * 0.95, v, w < 1.2 ? 1 : lowOf(n, 16), 4.4);
    }, { deep: 0.95, relief: (x, y, z, n) => (under(x, n, z) < 1 ? (K.joint(from - z) ? 0.6 : 0) : 0) });
    for (let z = -1.6; z >= -len + 3; z -= 5) {
      const y = T.surf(1, 1, 0, z);
      if (y == null) continue;
      const h = Math.max(2.4, lerp(r0, r1, -z / len) * 0.74);
      blade(T, y, z, h, 1.1 + h * 0.12);
    }
    if (tip) {
      // The tail fin: a leaf of membrane on a horn midrib, with barbs along its rim.
      const L = 15.5;
      const half = (t) => 6.4 * Math.sin(Math.PI * clamp01(t * 0.9 + 0.1)) ** 0.75;
      const leaf = skin([-9, -1.5, -len - 14, 9, 1.5, -len + 4], (x, y, z) => [x, (-len + 3 - z) / L, y], (x, t) => Math.max(-t, t - 1, 0) * L + Math.abs(x) - half(clamp01(t)), 1.4);
      T.add(leaf, (x, y, z) => {
        const t = (-len + 3 - z) / L;
        const e = half(clamp01(t)) - Math.abs(x);
        if (e < 1) return lava ? lit(P.ember) : P.membraneRim;
        return tone(P.sail, clamp01(0.3 + e * 0.02 + (Math.abs(((t * L - Math.abs(x) * 0.8) % 3.4) - 1.7) < 0.45 ? -0.3 : 0.35)), 1);
      });
      T.horn([[0, 0, -len + 4], [0, 0, -len + 3 - L - 1]], [1.7, 0.4], (t) => K.hornCol(0.2 + t * 0.8));
      for (const s of [-1, 1]) {
        const x = s * half(0.36);
        const z = -len + 3 - 0.36 * L;
        T.horn([[x - s, 0, z], [x + s * 2, 0, z - 0.8], [x + s * 3.2, 0, z - 3.4]], [1, 0.36], K.hornCol);
      }
    }
    return T;
  };

  return {
    body: B,
    head: H,
    jaw: JW,
    legFront: makeLeg(false),
    legRear: makeLeg(true),
    wing: makeWing(),
    tail: [makeTail(8.6, 6.2, 20, 22, false), makeTail(6.2, 4.2, 18, 40, false), makeTail(4.2, 2, 14, 57, true)],
  };
}

/* ------------------------------ assembly ------------------------------ */

/**
 * Keep the dragon finishes local so crafted equipment retains its own palette. `ramp` is the hide from the back down
 * to the edge of the belly, `bands` the dark stripes over it, `plates` the belly from its edge to its middle.
 */
const PALETTES = {
  green: {
    ...BUDGE,
    ramp: [0x0c5a48, 0x14805a, 0x22a566, 0x48c677, 0x9fe08e], bands: [0x083a3c, 0x0d5148, 0x178055], lip: 0xb6f0b4,
    plates: [0xc99a4e, 0xf0c876, 0xffe6ae], bellySeam: 0x8a6234, lipPlate: 0xa9d98a,
    horns: [0x6d4222, 0xb27a3e, 0xe6c587, 0xfff2d2], claws: [0x7a5632, 0xd9b67c, 0xfff4da], teeth: [0xcfae74, 0xf6e8c4, 0xffffff],
    sail: [0x0c3350, 0x135c78, 0x1f8f96, 0x43c4ae], iris: [0xffb81c, 0xff8a0c], membraneRim: 0xa8f2cc, spot: 0xffd36a, vein: 0x9fffea,
  },
  lava: {
    ...LAVA_BUDGE,
    ramp: [0x1c161f, 0x2a1c24, 0x40201f, 0x5e241b, 0x82301a], bands: [0x120c10, 0x1a1012, 0x2a1412], lip: 0xff7a30,
    plates: [0xa8380e, 0xe86a18, 0xffa63a], bellySeam: 0xffc258, lipPlate: 0x5c2418,
    horns: [0x120e14, 0x241c26, 0x3c2c34, 0x8a2c14], claws: [0x1c161c, 0x3a2a30, 0xff8a34], teeth: [0xb07a4a, 0xf2d8a8, 0xfff6e0],
    sail: [0x2a0c12, 0x5a1614, 0x992a12, 0xd84e16], iris: [0xffb020, 0xff6a0a], membraneRim: 0xff9a2a, spot: 0xffb236,
  },
};
const KINDS = {};

/** Geometry of one kind of Budge Dragon, built on first use. `tris` is the triangle count of one dragon. */
export function budgeKind(kind = 'green') {
  if (KINDS[kind]) return KINDS[kind];
  const parts = buildParts(PALETTES[kind], kind);
  const geo = (p) => p.geometry(S);
  const g = {
    body: geo(parts.body),
    head: geo(parts.head),
    jaw: geo(parts.jaw),
    legFront: geo(parts.legFront),
    legRear: geo(parts.legRear),
    wing: parts.wing.map((M, i) => M.geometry(S, [[0, 0, 0], [ELBOW[0], 0.5, ELBOW[1]], [WRIST[0], 0.5, WRIST[1]]][i])),
    tail: parts.tail.map(geo),
  };
  const count = (e) => ['solid', 'glow'].reduce((n, k) => n + (e[k] ? e[k].index.count / 3 : 0), 0);
  const tris = count(g.body) + count(g.head) + count(g.jaw) + 2 * count(g.legFront) + 2 * count(g.legRear) + 2 * g.wing.reduce((n, e) => n + count(e), 0) + g.tail.reduce((n, e) => n + count(e), 0);
  KINDS[kind] = { geo: g, tris };
  return KINDS[kind];
}

// Tone mapping would bleach the ember orange to a chalky pink.
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

function meshOf(e, mat) {
  const grp = new THREE.Group();
  for (const k of ['solid', 'glow']) {
    if (!e[k]) continue;
    const m = new THREE.Mesh(e[k], k === 'solid' ? mat : glowMat);
    m.castShadow = k === 'solid';
    // Shared between every dragon of the kind: Monster.dispose leaves it alone.
    m.userData.sharedGeo = true;
    grp.add(m);
  }
  return grp;
}

/** A Budge Dragon of the given kind ('green' or 'lava'): { root, mat, parts } as monsters.js animates it. */
export function buildBudge(kind = 'green') {
  const { geo } = budgeKind(kind);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const U = S_OLD;

  const root = new THREE.Group();
  const bodyG = new THREE.Group();
  bodyG.position.y = 6 * U;
  root.add(bodyG);
  const body = meshOf(geo.body, mat);
  bodyG.add(body);

  const head = new THREE.Group();
  head.position.set(0, 16 * U, 16 * U);
  head.add(meshOf(geo.head, mat));
  bodyG.add(head);
  const jaw = new THREE.Group();
  jaw.position.set(0, -1 * U, 0);
  jaw.add(meshOf(geo.jaw, mat));
  head.add(jaw);

  const wings = [];
  const wingJoints = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side * 5.4 * U, 13 * U, 4 * U);
    const [arm, fore, hand] = geo.wing.map((e) => {
      const m = meshOf(e, mat);
      m.scale.x = side;
      return m;
    });
    const elbow = new THREE.Group();
    elbow.position.set(side * ELBOW[0] * S, 0.5 * S, ELBOW[1] * S);
    elbow.add(fore);
    const wrist = new THREE.Group();
    wrist.position.set(side * (WRIST[0] - ELBOW[0]) * S, 0, (WRIST[1] - ELBOW[1]) * S);
    wrist.add(hand);
    elbow.add(wrist);
    g.add(arm, elbow);
    g.rotation.z = side * 1.25;
    bendWing([elbow, wrist], side, { fold: 0.55 });
    bodyG.add(g);
    wings.push(g);
    wingJoints.push([elbow, wrist]);
  }

  const legs = [];
  for (const [lx, lz, e] of [[-4.6, 6.5, geo.legFront], [4.6, 6.5, geo.legFront], [-5.4, -8.5, geo.legRear], [5.4, -8.5, geo.legRear]]) {
    const g = new THREE.Group();
    g.position.set(lx * U, 10 * U, lz * U);
    g.add(meshOf(e, mat));
    root.add(g);
    legs.push(g);
  }

  const tail = [];
  const lens = [10, 9, 8];
  let parent = bodyG;
  geo.tail.forEach((e, i) => {
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? 7.5 * U : 0, i === 0 ? -10 * U : -(lens[i - 1] - 0.5) * U);
    g.add(meshOf(e, mat));
    parent.add(g);
    parent = g;
    tail.push(g);
  });

  return { root, mat, parts: { body, bodyG, head, jaw, legs, tail, wings, wingJoints } };
}
