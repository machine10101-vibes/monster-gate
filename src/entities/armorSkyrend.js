import { hash3, jitter, mix } from '../engine/voxel.js';
import { SKY } from '../data/skyrend.js';

/**
 * Armour made from Skyrend, the Tempest Gryphon, and its Stormfledglings. Three bespoke sets on the hunter's
 * canvases (see armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`:
 *
 *   Tempest Plate (skyrendset)          lamellar of slate pinion-scales over a white feathered breast: a gryphon
 *                                       helm with a hooked gold beak for a visor, storm-gold eyes, white ear tufts
 *                                       and a crest of copper quills swept back, a storm eye clasped in gold talons
 *                                       at the sternum, folded wings down the back, wing pauldrons fanning upward,
 *                                       talon gauntlets, lion-fur cuisses and eagle-footed sabatons
 *   Stormfledge Leathers (skyrendleather) silver tempest hide with ear-flaps, storm-gold goggles and two pinfeathers
 *                                       in the cap, a deep ruff of grey down, copper-studded bandoliers, fletched
 *                                       bracers and a feather cape down the back
 *   Stormweave Robes (skyrendcloth)     storm-cloud robes darkening to slate, lightning stitched glowing down to a
 *                                       hem of pinions, a hood framed in a high collar of white feathers with a
 *                                       storm eye at the brow and three lit copper quills, a feathered mantle and
 *                                       a thundercloud over each shoulder
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** Pinion-scale lamellar: rows `size` tall, each scale tipped darker, a white bar across every other row. */
function plume(x, y, z, size = 3, seed = 2900, white = false) {
  const row = Math.floor(y / size);
  const v = ((y % size) + size) % size;
  const col = (x + (row & 1) * 2) % 4;
  if (v === 0) return J(col === 0 ? SKY.slateLo : white ? SKY.whiteLo : SKY.slate, x, y, z, seed, 0.04);
  if (white) return J(col === 3 ? SKY.whiteHi : SKY.white, x, y, z, seed + 1, 0.04);
  if (row & 1 && v === size - 1 && col !== 0) return J(SKY.whiteLo, x, y, z, seed + 2, 0.04);
  const h = hash3(x >> 1, row, z, seed + 3);
  return J(h > 0.75 ? SKY.slateHi : h > 0.3 ? SKY.slateMid : SKY.slate, x, y, z, seed + 4, 0.04);
}
const gold = (x, y, z, s = 2910) => J(((x + y + z) & 3) === 0 ? SKY.goldHi : (y & 3) === 0 ? SKY.goldLo : SKY.gold, x, y, z, s, 0.04);
const copper = (x, y, z, s = 2911) => {
  const h = hash3(x, y, z, s);
  return J(h > 0.8 ? SKY.verdigris : h > 0.5 ? SKY.copperHi : SKY.copper, x, y, z, s + 1, 0.04);
};
const hide = (x, y, z, s = 2912) => {
  const h = hash3(x >> 1, y >> 1, z >> 1, s);
  return J(h > 0.85 ? SKY.slateMid : h > 0.55 ? SKY.furHi : h > 0.15 ? SKY.fur : SKY.furLo, x, y, z, s + 1, 0.045);
};
const down = (x, y, z, s = 2913) => {
  const h = hash3(x, y, z, s);
  return J(h > 0.7 ? SKY.cloudHi : h > 0.3 ? SKY.cloudMid : SKY.cloud, x, y, z, s + 1, 0.05);
};
const goldT = (t) => (t > 0.75 ? SKY.goldHi : t < 0.2 ? SKY.goldLo : SKY.gold);
const quillT = (t) => (t > 0.85 ? SKY.boltHi : t < 0.25 ? SKY.verdigris : t > 0.6 ? SKY.copperHi : SKY.copper);
const featherT = (t) => (t > 0.8 ? SKY.slateLo : t > 0.5 ? SKY.white : t < 0.15 ? SKY.whiteHi : SKY.slateMid);
const whiteT = (t) => (t > 0.8 ? SKY.slateMid : t > 0.4 ? SKY.white : SKY.whiteHi);

/** A storm eye 2 by 2 and glowing gold, a copper rim round it, on the plane where `n` (0 x, 2 z) is `at`. */
function eye(set, n, at, a0, b0, rim = true) {
  for (let a = -1; a <= 2; a++)
    for (let b = -1; b <= 2; b++) {
      const edge = a < 0 || a > 1 || b < 0 || b > 1;
      if (edge && (!rim || ((a < 0 || a > 1) && (b < 0 || b > 1)))) continue;
      const [x, y, z] = n === 0 ? [at, b0 + b, a0 + a] : [a0 + a, b0 + b, at];
      set(x, y, z, edge ? copper(x, y, z) : a === 1 && b === 1 ? SKY.eyeHi : SKY.eye, !edge);
    }
}

/** A lightning zigzag of glowing voxels running down from (x, y0) to y1 on the plane z. */
function zig(set, x0, y0, y1, z, seed = 2920) {
  let x = x0;
  for (let y = y0; y >= y1; y--) {
    if ((y + seed) % 3 === 0) x += hash3(y, seed, 1, 2921) > 0.5 ? 1 : -1;
    set(x, y, z, (y & 3) === 0 ? SKY.boltHi : SKY.bolt, true);
  }
}

function tempestPlate(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      // A dome of pinion scales like the gryphon's crown, a gold band at the brow.
      capShell(set, rowY, (x, y, z) => plume(x, y, z, 3, 2930), { crown: 3.6, low: 2 });
      for (let x = 3; x <= 16; x++) for (const z of [16, 17]) set(x, rowY(11), z, gold(x, 11, z));
      // The visor: a hooked gold beak jutting from the brow and curling down over the face.
      hornCurve(set, [9.5, rowY(11), 17], [9.5, rowY(11), 21], [9.5, rowY(6), 20], 2.3, goldT, 12);
      for (const x of [8, 11]) set(x, rowY(10), 18, SKY.goldLo);
      // Storm-gold eyes either side of the beak, cheek guards of white feathers.
      for (const s of [-1, 1]) {
        eye(set, 2, 17, s < 0 ? 5 : 13, rowY(9));
        for (let r = 3; r <= 8; r++) for (const z of [15, 16]) set(s < 0 ? 3 : 16, rowY(r), z, plume(z, r, 3, 3, 2931, true));
        // White ear tufts sweeping back off the temples.
        hornCurve(set, [s < 0 ? 3 : 16, rowY(12), 11], [s < 0 ? 1 : 18, rowY(14), 9], [s < 0 ? 0 : 19, rowY(16), 5], 1.2, whiteT, 8);
      }
      // A crest of copper quills swept back over the crown, lit at their points.
      for (const [x, h] of [[6, 4], [8, 6], [10, 7], [12, 6], [14, 4]]) {
        hornCurve(set, [x, rowY(14) + 2, 13], [x, rowY(14) + 3 + h * 0.6, 9], [x, rowY(14) + 2 + h, 2], 0.9, quillT, 10);
      }
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      // Slate lamellar round the body, a breast of white feathers down the front.
      bodyShell(set, 5, 18, (x, y, z) => plume(x, y, z, 3, 2935, z >= 14 && Math.abs(x - 12.5) < 6.5 - (18 - y) * 0.15), 15);
      // Pinion tassets hanging from the belt.
      for (let x = 5; x <= 20; x++) {
        const len = 3 + ((x * 7) % 3);
        for (let y = -len; y <= -1; y++) set(x, y, 15, y === -len ? SKY.slateLo : (x & 1) ? plume(x, y, 15, 3, 2936) : J(SKY.whiteLo, x, y, 15, 2937));
      }
      // A storm eye at the sternum, clasped in four gold talons.
      for (let y = 11; y <= 14; y++) for (let x = 11; x <= 14; x++) {
        const core = y >= 12 && y <= 13 && x >= 12 && x <= 13;
        set(x, y, 16, core ? (y === 13 && x === 13 ? SKY.eyeHi : SKY.eye) : copper(x, y, 16), core);
      }
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x0 = 12.5 + sx * 4.5;
        const y0 = 12.5 + sy * 4;
        hornCurve(set, [x0, y0, 15.5], [x0 - sx * 1.5, y0 - sy * 1.5, 17.5], [12.5 + sx * 2, 12.5 + sy * 2, 17], 0.9, goldT, 7);
      }
      // A copper gorget and a ruff of storm-grey down at the collar.
      shoulderTop(set, 19, (x, y, z) => plume(x, y, z, 3, 2938));
      for (let y = 19; y <= 21; y++)
        for (let x = 4; x <= 21; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 9) ** 2 + ((z - 8.5) / 6.6) ** 2;
            if (d < 1 && d > 0.6 - (y - 19) * 0.05) set(x, y, z, y === 19 ? copper(x, y, z) : down(x, y, z));
          }
      // Two wings folded down the back, their primaries crossing at the small of it.
      for (const s of [-1, 1]) {
        for (let k = 0; k < 6; k++) {
          const x0 = 12.5 + s * (2 + k * 1.3);
          hornCurve(set, [x0, 21, 3], [x0 + s * 0.5, 13, 1.5], [12.5 - s * (1 + k * 0.4), 3 - k * 0.6, 1.5], 1, featherT, 14);
        }
      }
    },
    paintArm(A, set) {
      // Lamellar vambraces banded in gold over a gauntlet of talon gold.
      limb(set, 6, 16, (x, y, z) => (y === 6 || y === 15 ? gold(x, y, z) : plume(x, y, z, 3, 2940)), 1, 12, 1, 12);
      box(set, 2, 1, 2, 11, 6, 12, (x, y, z) => gold(x, y, z, 2941));
      // Talons hooking down off the knuckles.
      for (const x of [3, 6, 9]) hornCurve(set, [x, 3, 11], [x, 2, 13], [x, 0, 12.5], 0.8, goldT, 6);
      // A wing pauldron: a dome of scales with five pinions fanning up and out over the shoulder.
      for (let y = 21; y <= 25; y++) {
        const r = 6.8 - (y - 21) * 0.9;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          if (Math.hypot(x - 6.5, z - 6.5) > r) continue;
          set(x, y, z, y === 21 ? gold(x, y, z) : plume(x, y, z, 2, 2942));
        }
      }
      for (let k = 0; k < 5; k++) {
        const z = 2 + k * 2.4;
        hornCurve(set, [8, 24, z], [12, 26 + (k % 2), z], [13, 29 - Math.abs(k - 2), z + (k - 2) * 0.4], 1.1, featherT, 9);
      }
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        // Cuisses of lion fur with a gold knee cop.
        limb(set, 12, 24, (x, y, z) => hide(x, y, z, 2945), 1, 12, 1, 12);
        box(set, 3, 11, 11, 10, 15, 13, (x, y, z) => gold(x, y, z, 2946));
        eye(set, 2, 13, 5, 12, false);
      }
      if (flags.boots) {
        // Sabatons like an eagle's foot: scaled shin, a gold cuff and three hooked talons at the toe.
        limb(set, 3, 11, (x, y, z) => (y === 10 ? gold(x, y, z) : plume(x, y, z, 2, 2947)), 1, 12, 1, 12);
        box(set, 0, 0, 0, 13, 3, 14, (x, y, z) => (y === 0 ? J(SKY.pad, x, y, z, 2948) : plume(x, y + 1, z, 2, 2949)));
        for (const x of [2, 6, 10]) hornCurve(set, [x, 2, 12], [x, 2.5, 15], [x, 0, 15.5], 0.9, goldT, 6);
        hornCurve(set, [6, 2, 1], [6, 1.5, -0.5], [6, 0, 0], 0.8, goldT, 4);
      }
    },
  };
}

function stormfledgeLeather(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => hide(x, y, z, 2950), { crown: 2.4 });
      // Ear-flaps of hide hanging down past the jaw, lined with down.
      for (const x of [2, 17]) for (let r = 1; r <= 9; r++) for (let z = 7; z <= 13; z++) set(x, rowY(r), z, r < 3 ? down(x, r, z) : hide(x, r, z, 2951));
      // Storm-gold goggles in copper rims on the brow.
      for (let x = 3; x <= 16; x++) set(x, rowY(12), 17, J(SKY.pad, x, 12, 17, 2952));
      for (const x0 of [5, 12]) eye(set, 2, 18, x0, rowY(12));
      // Two pinfeathers stuck in the band, one taller than the other.
      hornCurve(set, [14, rowY(13), 10], [16, rowY(13) + 5, 8], [17, rowY(13) + 8, 4], 1, featherT, 9);
      hornCurve(set, [13, rowY(13), 8], [15, rowY(13) + 3, 6], [15, rowY(13) + 5, 3], 0.9, featherT, 7);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => hide(x, y, z, 2955));
      // Two copper-studded bandoliers crossing the chest.
      for (let y = 5; y <= 18; y++)
        for (const s of [-1, 1]) {
          const x = Math.round(12.5 + s * ((y - 11.5) * 0.85));
          for (const dx of [0, 1]) {
            const xx = x + dx;
            if (xx < 5 || xx > 20) continue;
            set(xx, y, 15, y % 3 === 0 && dx === 0 ? copper(xx, y, 15) : J(SKY.slateLo, xx, y, 15, 2956));
          }
        }
      // A deep ruff of grey down round the neck and over the shoulders.
      shoulderTop(set, 19, (x, y, z) => down(x, y, z));
      for (let y = 17; y <= 22; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 1; z <= 16; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7.6) ** 2;
            if (d < 1 && d > 0.42 + (y - 17) * 0.06 && hash3(x, y, z, 2957) > 0.12) set(x, y, z, down(x, y, z, 2958));
          }
      // A cape of short feathers hanging down the back.
      for (let y = 5; y <= 17; y++) for (let x = 6; x <= 19; x++) {
        if (hash3(x, y >> 1, 2, 2959) < 0.1) continue;
        set(x, y, 2, plume(x, y + (x & 1), 2, 3, 2960));
      }
    },
    paintArm(A, set) {
      box(set, 1, 1, 1, 12, 13, 12, (x, y, z) => (y < 6 ? J(SKY.furLo, x, y, z, 2961) : hide(x, y, z, 2962)));
      // Fletching along the outside of the bracer, as on an arrow.
      for (let k = 0; k < 4; k++) {
        const y = 6 + k * 2;
        hornCurve(set, [12, y, 6.5], [13.5, y + 2, 6.5], [13.5, y + 4, 6], 0.9, featherT, 6);
      }
      for (let z = 2; z <= 11; z++) set(1, 12, z, copper(1, 12, z));
      // A puff of down on the shoulder.
      for (let y = 20; y <= 26; y++) for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
        const d = Math.hypot((x - 6.5) / 6.8, (y - 22) / 4.2, (z - 6.5) / 6.8);
        if (d <= 1 && (d > 0.6 || y > 24)) set(x, y, z, down(x, y, z, 2963));
      }
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => hide(x, y, z, 2964));
        for (const y of [15, 20]) for (let x = 2; x <= 10; x++) set(x, y, 11, x % 3 === 0 ? copper(x, y, 11) : J(SKY.slateLo, x, y, 11, 2965));
      }
      if (flags.boots) {
        limb(set, 2, 11, (x, y, z) => hide(x, y, z, 2966), 1, 12, 1, 12);
        box(set, 0, 9, 0, 13, 12, 13, (x, y, z) => down(x, y, z, 2967));
        box(set, 2, 0, 2, 11, 3, 14, (x, y, z) => (y === 0 ? J(SKY.pad, x, y, z, 2968) : hide(x, y, z, 2969)));
      }
    },
  };
}

function stormweaveCloth(K) {
  const { box, hoodShell, hornCurve, bodyShell, shoulderTop, skirt, limb } = K;
  const robe = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (y + 10) / 28));
    return J(mix(SKY.slateLo, ((x + y) & 3) === 0 ? SKY.cloud : SKY.cloudMid, t), x, y, z, 2970, 0.04);
  };
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => robe(x, y + 10, z));
      // A high collar of white feathers framing the face, rising past the brow.
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const x = s < 0 ? 4 + k * 0.4 : 15 - k * 0.4;
        hornCurve(set, [x, rowY(1 + k * 2), 17], [x + s * 1.2, rowY(5 + k * 2), 18], [x + s * 2, rowY(9 + k * 2), 17], 1, whiteT, 9);
      }
      // A storm eye at the brow, and three lit copper quills standing up from the crown.
      for (let x = 6; x <= 13; x++) set(x, rowY(12), 17, copper(x, 12, 17));
      eye(set, 2, 18, 9, rowY(12));
      for (const [x, z, h] of [[7, 9, 6], [9.5, 8, 8], [12, 9, 6]]) hornCurve(set, [x, rowY(14) + 2, z], [x, rowY(14) + 2 + h * 0.6, z - 1], [x + (x - 9.5) * 0.3, rowY(14) + 2 + h, z - 1], 0.8, quillT, 9);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, robe);
      // A hem of pinions below the skirt.
      skirt(set, 4, -10, (x, y, z) => (y <= -9 ? plume(x, y, z, 2, 2971) : robe(x, y, z)), 0.2);
      // Lightning stitched glowing down the front and back.
      for (const [x0, z] of [[7, 14], [12, 14], [17, 14], [9, 3], [16, 3]]) zig(set, x0, 17, -8, z, x0 * 3 + z);
      // A mantle of layered feathers over the shoulders, clasped with a storm eye.
      shoulderTop(set, 19, (x, y, z) => plume(x, y, z, 2, 2972, true));
      for (let y = 15; y <= 20; y++)
        for (let x = 2; x <= 23; x++)
          for (let z = 1; z <= 16; z++) {
            const d = ((x - 12.5) / 10.8) ** 2 + ((z - 8.5) / 7.8) ** 2;
            if (d < 1 && d > 0.5 + (y - 15) * 0.02) set(x, y, z, plume(x, y, z, 2, 2973, y > 17));
          }
      eye(set, 2, 17, 12, 17);
    },
    paintArm(A, set) {
      limb(set, 10, 21, (x, y, z) => robe(x, y, z), 3, 10, 3, 10);
      // Wide bell sleeves edged in white pinions, a lightning stitch round the cuff.
      box(set, 0, 5, 0, 13, 11, 13, (x, y, z) => (y === 5 ? plume(x, y, z, 2, 2974, true) : robe(x, y + 6, z)));
      for (let x = 0; x <= 12; x++) set(x, 8, 12, (x & 1) ? SKY.bolt : SKY.boltHi, true);
      box(set, 2, 21, 2, 11, 24, 12, (x, y, z) => plume(x, y, z, 2, 2975, true));
      // A small thundercloud over the shoulder, a spark beneath it.
      for (let y = 25; y <= 29; y++) for (let z = 1; z <= 12; z++) for (let x = 1; x <= 12; x++) {
        const d = Math.hypot((x - 6.5) / 5.5, (y - 27) / 2.4, (z - 6.5) / 5.5);
        if (d <= 1 - hash3(x >> 1, y, z >> 1, 2976) * 0.25) set(x, y, z, down(x, y, z, 2977));
      }
      set(6, 24, 6, SKY.boltHi, true);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 23, (x, y, z) => robe(x, y - 6, z));
        zig(set, 6, 23, 12, 11, 2978);
      }
      if (flags.boots) {
        box(set, 2, 0, 3, 11, 5, 13, (x, y, z) => (y === 4 ? plume(x, y, z, 2, 2979, true) : down(x, y, z, 2980)));
        for (const x of [5, 6, 7]) set(x, 1, 13, copper(x, 1, 13));
      }
    },
  };
}

/** Painters for the three Skyrend sets, given armorBeasts' shell helpers. */
export const skyrArmor = (K) => ({
  skyrendset: () => tempestPlate(K),
  skyrendleather: () => stormfledgeLeather(K),
  skyrendcloth: () => stormweaveCloth(K),
});

/** Each set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const SKYR_COVER = {
  skyrendset: { skin: (x, y, z) => plume(x, y, z, 3, 2990), belt: (x, y, z, b) => (b ? SKY.eye : y === 0 || y === 5 ? gold(x, y, z) : J(SKY.slateLo, x, y, z, 2991)) },
  skyrendleather: { skin: (x, y, z) => hide(x, y, z, 2992), belt: (x, y, z, b) => (b ? SKY.copperHi : J(SKY.slateLo, x, y, z, 2993)) },
  skyrendcloth: { skin: (x, y, z) => J(((x + y) & 3) === 0 ? SKY.cloud : SKY.cloudMid, x, y, z, 2994), belt: (x, y, z, b) => (b ? SKY.bolt : copper(x, y, z)) },
};
