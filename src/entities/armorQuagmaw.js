import { hash3, jitter, mix } from '../engine/voxel.js';
import { QUAG } from '../data/quagmaw.js';

/**
 * Armour grown from Quagmaw, the Mire Hydra, and her Boglings. Three bespoke sets on the hunter's canvases (see
 * armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`:
 *
 *   Mirehide Plate (quagmawset)        lapped plates of moss-slick scale over peat-black iron, barnacled and weeded: a
 *                                      gator-maw helm whose upper jaw juts over the face with a row of yellowed teeth,
 *                                      glowing gill slits on the flanks, a drowned lantern at the sternum, a lantern
 *                                      hanging off each pauldron and a crest of grave reeds down the back
 *   Bogling Leathers (quagmawleather)  mud-brown leather slick with bog clay, a toad hood with two bulging eyes on top
 *                                      and a lantern-lure arcing over the brow, reed bandoliers and wicker eel-trap
 *                                      bracers
 *   Wispweave Robes (quagmawcloth)     robes of woven grave reed, peat-dark at the collar to wisp-green at a ragged hem,
 *                                      a tall eel-jawed cowl lit from inside, wisps hanging over each shoulder
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** Overlapping hide scales, rows `size` tall offset every other column: a dark lip, a slick crown, moss in the seam. */
function scale(x, y, z, size = 4, seed = 2900) {
  const col = Math.floor((x + z) / 3);
  const v = (((y + (col & 1 ? 2 : 0)) % size) + size) % size;
  // Kept low in contrast: a soft dark lip, mid-olive body, a lighter crown only now and then, so it reads as hide, not camouflage.
  if (v === 0) return J(hash3(col, y, 0, seed) < 0.55 ? QUAG.hide : QUAG.hideLo, x, y, z, seed, 0.03);
  if (v === 1 && hash3(x, y, z, seed + 1) < 0.12) return J(QUAG.moss, x, y, z, seed + 2, 0.04);
  if (v === size - 1) {
    const h = hash3(col, y, 0, seed + 3);
    return J(h < 0.08 ? QUAG.slick : h < 0.4 ? QUAG.hideHi : QUAG.hideMid, x, y, z, seed + 4, 0.03);
  }
  return J(hash3(col, y >> 1, 0, seed + 5) < 0.6 ? QUAG.hideMid : QUAG.hide, x, y, z, seed + 6, 0.03);
}
/** Peat-iron trim: rusted, barnacled here and there. */
const iron = (x, y, z, s = 2910) => {
  const h = hash3(x, y, z, s);
  return J(h < 0.12 ? QUAG.barnacleHi : h < 0.35 ? QUAG.rust : h > 0.85 ? QUAG.ironHi : QUAG.iron, x, y, z, s + 1, 0.04);
};
const tooth = (t) => (t > 0.7 ? QUAG.toothHi : t < 0.2 ? QUAG.toothLo : QUAG.tooth);
const reedCol = (t) => (t > 0.8 ? QUAG.cattail : t > 0.55 ? QUAG.reedHi : t < 0.2 ? QUAG.reedLo : QUAG.reed);
const peat = (x, y, z, s = 2912) => {
  const h = hash3(x >> 1, y, z >> 1, s);
  return J(h < 0.3 ? QUAG.peatMid : h > 0.8 ? QUAG.peatHi : QUAG.peat, x, y, z, s + 1, 0.05);
};
const mud = (x, y, z, s = 2914) => J(((x + (y >> 1) + z) % 5) === 0 ? QUAG.muckHi : mix(QUAG.peatMid, QUAG.belly, 0.35), x, y, z, s, 0.05);
const reedWeave = (x, y, z, s = 2916) => J(((x + y) & 1) ? QUAG.reed : QUAG.reedLo, x, y, z, s, 0.05);
const wicker = (x, y, z, s = 2918) => J(((x + y + z) % 3) === 0 ? QUAG.wickerHi : ((x - y) & 3) === 0 ? QUAG.wickerLo : QUAG.wicker, x, y, z, s, 0.05);
const wisp = (x, y, z) => (((x + y + z) & 1) ? QUAG.wispHi : QUAG.wisp);

/** A little drowned lantern, 3 wide and 4 tall, hung with its base at (x, y, z): iron cap, glowing glass. */
function lantern(set, x, y, z, flame = QUAG.lantern) {
  for (let dy = 0; dy < 4; dy++)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const cap = dy === 0 || dy === 3;
        const corner = dx !== 0 && dz !== 0;
        if (cap) set(x + dx, y + dy, z + dz, iron(x + dx, y + dy, z + dz));
        else if (corner) set(x + dx, y + dy, z + dz, J(QUAG.rustHi, x + dx, y + dy, z + dz, 2920));
        else set(x + dx, y + dy, z + dz, dx === 0 && dz === 0 ? QUAG.lanternHi : flame, true);
      }
  set(x, y + 4, z, QUAG.ironHi);
}

/** A slit of glowing marsh gas: a run of wisp voxels with dark gill lips above and below, on the x plane at `at`. */
function gill(set, at, y, z0, z1) {
  for (let z = z0; z <= z1; z++) {
    set(at, y + 1, z, QUAG.hideLo);
    set(at, y, z, wisp(at, y, z), true);
    set(at, y - 1, z, QUAG.hideLo);
  }
}

function mirehidePlate(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      // A low, broad dome of scale like the gator head's skull.
      capShell(set, rowY, (x, y, z) => scale(x, y, z, 4, 2930), { crown: 2.6, low: 2 });
      // The upper jaw: a long snout running out over the face, a row of yellowed teeth hanging from its lip.
      for (let z = 13; z <= 21; z++) {
        const half = z > 18 ? 4 : 5;
        for (let x = 10 - half; x < 10 + half; x++)
          for (let r = 11; r <= 13; r++) {
            if (r === 13 && (x === 10 - half || x === 9 + half)) continue;
            set(x, rowY(r), z, r === 11 ? J(QUAG.bellyLo, x, r, z, 2931) : scale(x, r, z, 3, 2932));
          }
        if (z % 2 === 0) for (const x of [10 - half, 9 + half]) hornCurve(set, [x, rowY(10), z], [x, rowY(9), z], [x, rowY(7), z + 0.5], 0.7, tooth, 4);
      }
      // Nostril bumps and scutes along the snout.
      for (const x of [8, 11]) set(x, rowY(14), 20, QUAG.hideLo);
      for (let z = 6; z <= 18; z += 3) for (const x of [9, 10]) set(x, rowY(14) + (z < 13 ? 2 : 0), z, scale(x, 15, z, 2, 2933));
      // Slit gold eyes in raised brows either side of the snout's root.
      for (const s of [-1, 1]) {
        const x = s < 0 ? 4 : 15;
        for (const dx of [0, s]) {
          set(x + dx, rowY(14), 15, QUAG.hideHi);
          set(x + dx, rowY(13), 16, QUAG.gatorEye, true);
        }
        set(x, rowY(13), 17, QUAG.pupil);
        // Gill slits glowing down the cheek guards.
        gill(set, s < 0 ? 2 : 17, rowY(6), 6, 12);
        gill(set, s < 0 ? 2 : 17, rowY(9), 7, 11);
      }
      // A tuft of grave reeds sprouting from the back of the skull.
      for (let i = 0; i < 6; i++) {
        const x = 7 + i;
        const top = rowY(14) + 2;
        hornCurve(set, [x, top, 5], [x + (i - 2.5) * 0.4, top + 3, 4], [x + (i - 2.5) * 0.9, top + 5 + (i % 3), 2], 0.6, reedCol, 6);
      }
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => scale(x, y, z, 4, 2935), 15);
      // Peat-iron bands across the belly, like the hoops of a drowned cask.
      for (const y of [6, 10]) for (let x = 4; x <= 21; x++) for (const z of [15, 16]) if (z === 15 || (x + y) % 3 === 0) set(x, y, z, iron(x, y, z));
      // A drowned lantern hung at the sternum in a cage of teeth.
      lantern(set, 12, 12, 16, QUAG.wisp);
      lantern(set, 13, 12, 16, QUAG.wisp);
      for (const x of [10, 15]) hornCurve(set, [x, 17, 16], [x + (x < 12 ? 0.5 : -0.5), 15, 17], [x + (x < 12 ? 1 : -1), 13, 17], 0.8, tooth, 5);
      // Glowing gill slits on both flanks.
      for (const s of [3, 22]) for (const y of [9, 12, 15]) gill(set, s, y, 6, 11);
      // A heavy gorget of scale with barnacles crusting it.
      shoulderTop(set, 19, (x, y, z) => scale(x, y, z, 3, 2936));
      for (let y = 19; y <= 21; y++)
        for (let x = 4; x <= 21; x++)
          for (let z = 2; z <= 16; z++) {
            const d = ((x - 12.5) / 8.8) ** 2 + ((z - 8.5) / 7.2) ** 2;
            if (d < 1 && d > 0.6 - (y - 19) * 0.05) set(x, y, z, hash3(x, y, z, 2937) < 0.15 ? QUAG.barnacleHi : y === 21 ? QUAG.hideHi : scale(x, y, z, 3, 2938));
          }
      // A ridge of scutes and a crest of grave reeds down the back.
      for (let y = 5; y <= 18; y += 2)
        for (const x of [11, 12, 13, 14]) {
          set(x, y, 3, scale(x, y, 3, 2, 2939));
          if (x === 12 || x === 13) set(x, y, 2, QUAG.hideHi);
        }
      for (let i = 0; i < 5; i++) hornCurve(set, [12.5, 17 - i * 3, 2], [12.5 + (i % 2 ? 1 : -1), 18 - i * 3, 0], [12.5 + (i % 2 ? 2 : -2), 20 - i * 3, -1], 0.7, reedCol, 5);
      // Weed trailing off the tassets.
      for (const [x0, x1] of [[5, 10], [15, 20]]) for (let y = -4; y <= -1; y++) for (let x = x0; x <= x1; x++) set(x, y, 15, y === -4 ? (x & 1 ? QUAG.weed : QUAG.mossLo) : scale(x, y, 15, 3, 2940));
    },
    paintArm(A, set) {
      // A scaled vambrace over a peat-iron gauntlet.
      limb(set, 6, 16, (x, y, z) => scale(x, y, z, 3, 2941), 1, 12, 1, 12);
      box(set, 0, 5, 0, 13, 7, 13, (x, y, z) => iron(x, y, z));
      box(set, 2, 1, 2, 11, 5, 12, (x, y, z) => J(QUAG.peat, x, y, z, 2942));
      for (const x of [3, 6, 9]) hornCurve(set, [x, 2, 12], [x, 1, 13], [x, 0, 14], 0.6, tooth, 3);
      // A gill on the outside of the forearm.
      gill(set, 12, 11, 3, 9);
      // A great domed pauldron of scale, a rust-iron rim, a drowned lantern swinging off its edge.
      for (let y = 21; y <= 27; y++) {
        const r = 7.2 - (y - 21) * 0.85;
        for (let z = -1; z <= 14; z++) for (let x = -1; x <= 14; x++) {
          if (Math.hypot(x - 6.5, z - 6.5) > r) continue;
          set(x, y, z, y === 21 ? iron(x, y, z) : scale(x, y, z, 3, 2943));
        }
      }
      lantern(set, 13, 16, 6);
      for (let y = 20; y <= 21; y++) set(13, y, 6, QUAG.iron);
      // Two teeth curving up off the crown of the pauldron.
      hornCurve(set, [6.5, 26, 5], [6, 29, 4], [5, 31, 2], 1, tooth, 6);
      hornCurve(set, [9, 25, 9], [10, 27.5, 10], [11, 29, 12], 0.8, tooth, 5);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => scale(x, y, z, 4, 2944), 1, 12, 1, 12);
        for (let x = 2; x <= 10; x++) for (const y of [12, 13]) set(x, y, 12, iron(x, y, 12));
        for (let y = 15; y <= 21; y += 3) set(6, y, 12, QUAG.barnacleHi);
      }
      if (flags.boots) {
        // Webbed sabatons with three hooked claws at the toe.
        limb(set, 3, 11, (x, y, z) => (y === 10 ? iron(x, y, z) : scale(x, y, z, 3, 2945)), 1, 12, 1, 12);
        box(set, 0, 0, 0, 13, 3, 14, (x, y, z) => (y === 0 ? J(QUAG.muck, x, y, z, 2946) : y === 2 && hash3(x, y, z, 2947) < 0.3 ? J(QUAG.moss, x, y, z, 2948) : scale(x, y, z, 2, 2949)));
        for (const x of [2, 6, 10]) hornCurve(set, [x, 1, 14], [x, 1, 16], [x, 0, 17], 0.8, tooth, 3);
      }
    },
  };
}

function boglingLeather(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => mud(x, y, z), { crown: 1.8, r: 8.4 });
      // A wide toad brow rolled forward over the face.
      for (let x = 2; x <= 17; x++) for (const z of [16, 17]) set(x, rowY(12), z, z === 17 ? J(QUAG.belly, x, 12, z, 2950) : mud(x, 12, z));
      // Two bulging eyes sat high on the crown, gold with a dark bar of pupil.
      for (const cx of [5.5, 13.5]) {
        for (let y = 0; y <= 4; y++)
          for (let x = -3; x <= 3; x++)
            for (let z = -3; z <= 3; z++) {
              const d = Math.hypot(x, y - 1.5, z);
              if (d > 3.1) continue;
              const X = Math.round(cx + x), Y = rowY(14) + y, Z = 12 + z;
              const front = z >= 2 && d > 2.2;
              set(X, Y, Z, front ? (y === 2 ? QUAG.pupil : QUAG.toadEye) : J(QUAG.hideMid, X, Y, Z, 2951), front && y !== 2);
            }
      }
      // The lantern-lure: a stalk arching up off the crown and over the brow, a glowing bulb hanging at its end.
      hornCurve(set, [10, rowY(14) + 2, 9], [10, rowY(14) + 9, 13], [10, rowY(14) + 6, 20], 0.9, (t) => (t > 0.7 ? QUAG.peatHi : QUAG.hideMid), 12);
      for (let y = -2; y <= 1; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (Math.abs(x) + Math.abs(y + 0.5) + Math.abs(z) < 3) set(10 + x, rowY(14) + 4 + y, 20 + z, x === 0 && z === 0 ? QUAG.lanternHi : QUAG.lantern, true);
      // A reed fringe round the back of the neck.
      for (let x = 3; x <= 16; x++) if (x % 2) set(x, rowY(1), 2, reedWeave(x, 1, 2));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => mud(x, y, z));
      // A pale, wrinkled belly panel like the Bogling's throat.
      for (let y = 6; y <= 16; y++) for (let x = 8; x <= 17; x++) set(x, y, 15, J((y % 3) === 0 ? QUAG.bellyLo : QUAG.belly, x, y, 15, 2952));
      // Two reed bandoliers crossing the chest, a bog-clay pouch on each.
      for (let k = 0; k <= 14; k++)
        for (const s of [-1, 1]) {
          const x = s < 0 ? 5 + k : 20 - k, y = 18 - k;
          for (const z of [15, 16]) set(x, y, z, reedWeave(x, y, z));
          set(x, y, 3, reedWeave(x, y, 3));
        }
      for (const x of [7, 17]) box(set, x, 7, 16, x + 3, 10, 18, (X, Y, Z) => J(Y === 9 ? QUAG.muckHi : QUAG.peatMid, X, Y, Z, 2953));
      // A lure clasp glowing at the crossing.
      set(12, 11, 17, QUAG.lantern, true);
      set(13, 11, 17, QUAG.lanternHi, true);
      // A wicker eel-trap carried on the back.
      for (let y = 6; y <= 17; y++)
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const r = 3.2 - Math.abs(y - 11.5) * 0.12;
          const x = Math.round(12.5 + Math.cos(ang) * r), z = Math.round(0 + Math.sin(ang) * r * 0.7);
          if (z <= 3) set(x, y, z, (y % 3 === 0 || a % 4 === 0) ? wicker(x, y, z) : null);
        }
      shoulderTop(set, 19, (x, y, z) => J(QUAG.belly, x, y, z, 2954));
    },
    paintArm(A, set) {
      box(set, 1, 1, 1, 12, 13, 12, (x, y, z) => mud(x, y, z));
      // A wicker eel-trap bracer: open hoops of rotten withy round the forearm.
      for (const y of [5, 8, 11])
        for (let a = 0; a < 24; a++) {
          const ang = (a / 24) * Math.PI * 2;
          set(Math.round(6.5 + Math.cos(ang) * 6.2), y, Math.round(6.5 + Math.sin(ang) * 6.2), wicker(a, y, 0));
        }
      for (let y = 4; y <= 12; y++) for (const [x, z] of [[0, 6], [13, 6], [6, 0], [6, 13]]) set(x, y, z, wicker(x, y, z));
      // Webbed fingers of pale hide.
      for (const x of [2, 5, 8, 10]) set(x, 1, 12, QUAG.bellyHi);
      // A bare mud-slick upper arm with a reed binding.
      for (let y = 13; y <= 20; y++) for (let x = 3; x <= 10; x++) for (let z = 3; z <= 10; z++) set(x, y, z, mud(x, y, z));
      for (let x = 2; x <= 11; x++) for (const z of [2, 11]) set(x, 17, z, reedWeave(x, 17, z));
      // A frog-skin shoulder cap with a wart of bog clay.
      box(set, 2, 21, 2, 12, 24, 12, (x, y, z) => (y === 21 ? QUAG.bellyLo : J(((x + z) % 4) === 0 ? QUAG.hideHi : QUAG.hideMid, x, y, z, 2955)));
      set(6, 24, 6, QUAG.toxic, true);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => mud(x, y, z));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) for (const y of [14, 19]) set(x, y, z, reedWeave(x, y, z));
      }
      if (flags.boots) {
        limb(set, 2, 11, (x, y, z) => mud(x, y, z, 2956), 1, 12, 1, 12);
        // Splayed, webbed toes.
        box(set, 0, 0, 2, 13, 2, 15, (x, y, z) => (z > 11 && (x % 4) === 3 ? null : y === 0 ? J(QUAG.bellyLo, x, y, z, 2957) : J(QUAG.hideMid, x, y, z, 2958)));
        for (const x of [1, 5, 9]) set(x, 0, 15, QUAG.bellyHi);
      }
    },
  };
}

function wispweaveCloth(K) {
  const { box, hoodShell, hornCurve, bodyShell, shoulderTop, skirt, limb } = K;
  const robe = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (18 - y) / 28));
    return J(mix(QUAG.peatMid, ((x + y) & 3) === 0 ? QUAG.weed : QUAG.wispLo, t), x, y, z, 2960, 0.05);
  };
  // Threads of wisp-light woven through the cloth in a diamond twill.
  const thread = (x, y, z) => ((x + y + z) % 7 === 0) && ((x - y) % 5 === 0);
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => robe(x, y + 6, z));
      // The eel's lantern jaw: a long underslung lip framing the face, lit from inside with marsh gas.
      for (let x = 4; x <= 15; x++) for (const r of [0, 1]) set(x, rowY(r), 18, r === 0 ? J(QUAG.hideLo, x, r, 18, 2961) : wisp(x, r, 18), r === 1);
      for (let r = 1; r <= 9; r++) for (const x of [4, 15]) set(x, rowY(r), 17, (r & 1) ? QUAG.wisp : QUAG.hideLo, (r & 1) === 1);
      // A tall cowl drawn up into a curling eel crest, a fin of reed weave running down its back.
      const crestCol = (t) => (t > 0.85 ? QUAG.wispHi : t > 0.6 ? QUAG.wisp : QUAG.wispLo);
      hornCurve(set, [10, rowY(14) + 2, 10], [10, rowY(14) + 9, 8], [10, rowY(14) + 8, 15], 2.2, crestCol, 12);
      for (let k = 0; k < 10; k++) for (let a = 0; a < 3; a++) set(10, rowY(14) + 2 + k - a, 9 - k * 0.6 | 0, reedWeave(10, k, a));
      // Pale eel eyes either side.
      for (const x of [3, 16]) set(x, rowY(11), 15, QUAG.eelEye, true);
      // Glowing tassels of gas trailing off the hood.
      for (const x of [3, 16]) for (let y = 0; y < 5; y++) set(x, rowY(0) - y, 9, y === 4 ? QUAG.wispHi : QUAG.wispLo, y === 4);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, robe);
      // A long skirt falling to a ragged hem of reeds, glowing threads all through it.
      skirt(set, 4, -11, (x, y, z) => (y <= -10 ? (hash3(x, y, z, 2962) > 0.45 ? reedWeave(x, y, z) : null) : y === -9 ? J(QUAG.reedHi, x, y, z, 2963) : robe(x, y, z)), 0.24);
      for (let y = -8; y <= 17; y++) for (let x = 4; x <= 21; x++) for (const z of [3, 14]) if (T.has(x, ty(y), z) && thread(x, y, z)) set(x, y, z, wisp(x, y, z), true);
      // A sash of reed weave with a drowned lantern on a chain.
      for (let x = 5; x <= 20; x++) for (const z of [13, 14]) set(x, 6, z, reedWeave(x, 6, z));
      for (let y = 1; y <= 5; y++) set(16, y, 15, QUAG.iron);
      lantern(set, 16, -3, 15, QUAG.wisp);
      // A mantle of hanging weed and reed over the shoulders, wisps caught in it.
      shoulderTop(set, 19, (x, y, z) => J(QUAG.weed, x, y, z, 2964));
      for (let y = 16; y <= 20; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7) ** 2;
            if (d < 1 && d > 0.55 && hash3(x, y, z, 2965) > 0.3 && (y > 16 || (x & 1))) set(x, y, z, y === 16 ? J(QUAG.mossLo, x, y, z, 2966) : J(QUAG.weed, x, y, z, 2967));
          }
      set(12, 16, 16, QUAG.wispHi, true);
      set(13, 16, 16, QUAG.wisp, true);
    },
    paintArm(A, set) {
      limb(set, 10, 21, (x, y, z) => robe(x, y, z), 3, 10, 3, 10);
      // Deep bell sleeves trailing weed and a hem of reed.
      box(set, 0, 4, 0, 13, 11, 13, (x, y, z) => (y === 4 ? (hash3(x, y, z, 2968) > 0.35 ? reedWeave(x, y, z) : null) : y === 5 ? J(QUAG.wispLo, x, y, z, 2969) : robe(x, y + 6, z)));
      for (const [x, z] of [[0, 3], [12, 9], [4, 12]]) for (let y = 1; y <= 3; y++) set(x, y, z, J(QUAG.weed, x, y, z, 2970));
      box(set, 2, 21, 2, 11, 24, 12, (x, y, z) => robe(x, y - 10, z));
      // A wisp floating over each shoulder.
      for (let y = 26; y <= 29; y++) for (let x = 5; x <= 8; x++) for (let z = 5; z <= 8; z++) if (Math.hypot(x - 6.5, y - 27.5, z - 6.5) < 2.1) set(x, y, z, Math.hypot(x - 6.5, y - 27.5, z - 6.5) < 1.2 ? QUAG.wispHi : QUAG.wisp, true);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 23, (x, y, z) => robe(x, y - 8, z));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 12, z, reedWeave(x, 12, z));
      }
      if (flags.boots) {
        box(set, 2, 0, 3, 11, 5, 13, (x, y, z) => (y === 4 ? reedWeave(x, y, z) : J(QUAG.peat, x, y, z, 2971)));
        set(6, 1, 13, QUAG.wisp, true);
      }
    },
  };
}

/** Painters for the three Quagmaw sets, given armorBeasts' shell helpers. */
export const quagArmor = (K) => ({
  quagmawset: () => mirehidePlate(K),
  quagmawleather: () => boglingLeather(K),
  quagmawcloth: () => wispweaveCloth(K),
});

/** Each set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const QUAG_COVER = {
  quagmawset: { skin: (x, y, z) => scale(x, y, z, 4, 2980), belt: (x, y, z, b) => (b ? wisp(x, y, z) : y === 0 || y === 5 ? iron(x, y, z) : J(QUAG.hideLo, x, y, z, 2981)) },
  quagmawleather: { skin: (x, y, z) => mud(x, y, z, 2982), belt: (x, y, z, b) => (b ? QUAG.lantern : reedWeave(x, y, z, 2983)) },
  quagmawcloth: { skin: (x, y, z) => J(((x + y) & 3) === 0 ? QUAG.weed : QUAG.wispLo, x, y, z, 2984), belt: (x, y, z, b) => (b ? QUAG.wispHi : reedWeave(x, y, z, 2985)) },
};
