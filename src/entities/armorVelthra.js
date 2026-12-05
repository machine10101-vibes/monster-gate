import { hash3, jitter, mix } from '../engine/voxel.js';
import { VEL } from '../data/velthra.js';

/**
 * Armour grown from Velthra, the Briar Queen, and her Thornlings. Three bespoke sets on the hunter's canvases
 * (see armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`:
 *
 *   Briarheart Plate (velthraset)       lapped elm-bark plates with moss in the seams and thorns at every edge: a
 *                                       mantis-headed helm with two great amber eyes and a crown of roses, a bead of
 *                                       heartsap at the sternum, a collar of wing-leaves, thorned pauldrons with a
 *                                       folded scythe-spur, root-gripped sabatons
 *   Thornling Leathers (velthraleather) moss-green leather under folded wing-leaves veined in gold, wound in briar,
 *                                       a glowing seed on the brow and leaf antennae
 *   Bloomweave Robes (velthracloth)     robes of woven wing-leaf, moss to rose, veined in glowing sap down to a hem
 *                                       of petals, a wreath of roses at the brow and a rosebud over each shoulder
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** Lapped bark rows `size` voxels tall: a thorn-dark lip at the bottom, silver on the crown, moss in the seam. */
function bark(x, y, z, size = 5, bow = 0, seed = 2500) {
  const v = (((y + Math.round(bow)) % size) + size) % size;
  if (v === 0) return J(hash3(x, y, z, seed) < 0.3 ? VEL.thornHi : VEL.thorn, x, y, z, seed + 1, 0.04);
  if (v === 1 && hash3(x, y, z, seed + 5) < 0.35) return J(VEL.moss, x, y, z, seed + 6, 0.06);
  if (v === size - 1) return J(hash3(x, y, z, seed + 7) < 0.25 ? VEL.barkSilver : VEL.barkHi, x, y, z, seed + 2, 0.04);
  const f = hash3(x >> 1, y, z, seed + 3);
  return J(f < 0.2 ? VEL.barkLo : f > 0.75 ? VEL.barkMid : VEL.bark, x, y, z, seed + 4, 0.04);
}
const thorn = (x, y, z, s = 2510) => J(((x + y + z) & 3) === 0 ? VEL.thornHi : VEL.thorn, x, y, z, s, 0.04);
const moss = (x, y, z, s = 2511) => {
  const h = hash3(x, y >> 1, z, s);
  return J(h < 0.3 ? VEL.mossLo : h > 0.8 ? VEL.mossHi : VEL.moss, x, y, z, s + 1, 0.05);
};
const leaf = (x, y, z, s = 2512) => J(((x + (y >> 1)) & 3) === 0 ? VEL.leafLo : hash3(x, y, z, s) > 0.8 ? VEL.leafHi : VEL.leaf, x, y, z, s + 1, 0.05);
const wing = (x, y, z, s = 2513) => (Math.abs(((x + y * 2) % 6) - 3) === 0 ? VEL.vein : J(hash3(x, y, z, s) > 0.7 ? VEL.wingHi : VEL.wing, x, y, z, s + 1, 0.04));
const petal = (x, y, z, s = 2514) => {
  const h = hash3(x, y, z, s);
  return J(h < 0.25 ? VEL.petalLo : h > 0.85 ? VEL.petalHi : VEL.petal, x, y, z, s + 1, 0.04);
};
const thornCol = (t) => (t > 0.75 ? VEL.rose : t < 0.25 ? VEL.thornLo : VEL.thorn);
const amber = (x, y, z) => (((x + y + z) & 1) ? VEL.sapHi : VEL.sap);

/** A rose: a 3 by 3 cushion of petals with a glowing sap heart, on the plane where `n` (0 x, 1 y, 2 z) is `at`. */
function rose(set, n, at, a0, b0, out = 1) {
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const heart = a === 0 && b === 0;
      const p = n === 0 ? [at, b0 + b, a0 + a] : n === 1 ? [a0 + a, at, b0 + b] : [a0 + a, b0 + b, at];
      set(p[0], p[1], p[2], heart ? VEL.sapHi : petal(...p), heart);
      if (!heart && (a === 0 || b === 0)) {
        const q = n === 0 ? [at + out, b0 + b, a0 + a] : n === 1 ? [a0 + a, at + out, b0 + b] : [a0 + a, b0 + b, at + out];
        set(q[0], q[1], q[2], J(VEL.petalLip, ...q, 2515, 0.04));
      }
    }
}

/** A great compound eye, 3 by 3 and glowing amber, rimmed in thorn, on the plane where `n` (0 x, 2 z) is `at`. */
function eye(set, n, at, a0, b0) {
  for (let a = -1; a <= 3; a++)
    for (let b = -1; b <= 3; b++) {
      const rim = a < 0 || a > 2 || b < 0 || b > 2;
      if (rim && (a < 0 || a > 2) && (b < 0 || b > 2)) continue;
      const [x, y, z] = n === 0 ? [at, b0 + b, a0 + a] : [a0 + a, b0 + b, at];
      set(x, y, z, rim ? thorn(x, y, z) : a === 1 && b === 2 ? VEL.eyeHi : J(VEL.eye, x, y, z, 2516, 0.05), !rim);
    }
}

function briarheartPlate(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      // A dome of lapped bark like the Queen's head, ringed with a thorn band at the brow.
      capShell(set, rowY, (x, y, z) => bark(x, y, z, 5, 0, 2520), { crown: 3.4, low: 2 });
      for (let x = 3; x <= 16; x++) for (const z of [16, 17]) set(x, rowY(11), z, thorn(x, 11, z));
      // A narrow mantis face plate down the nose, a mandible hooking in each side of the jaw.
      for (let r = 3; r <= 10; r++) for (const x of [8, 9, 10, 11]) {
        if (r < 6 && (x === 8 || x === 11)) continue;
        set(x, rowY(r), 17, bark(x, r, 17, 4, 0, 2521));
      }
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? 4 : 15;
        hornCurve(set, [x0, rowY(4), 16], [x0 - s, rowY(2), 18], [x0 + s * 3, rowY(1), 19], 1.1, thornCol, 7);
        // The great amber eyes, wide on the temples.
        eye(set, 0, s < 0 ? 2 : 17, 11, rowY(8));
      }
      // The crown: thorns rising round the head with roses blooming between them.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const x = 9.5 + Math.cos(a) * 6.4, z = 9.5 + Math.sin(a) * 6.4;
        const top = rowY(14);
        hornCurve(set, [x, top, z], [x + Math.cos(a) * 0.6, top + 2.5, z + Math.sin(a) * 0.6], [x + Math.cos(a) * 1.2, top + 4 + (i % 2) * 1.5, z + Math.sin(a) * 1.2], 0.9, thornCol, 6);
        if (i % 2) rose(set, 1, top + 1, Math.round(9.5 + Math.cos(a + 0.4) * 5), Math.round(9.5 + Math.sin(a + 0.4) * 5));
      }
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      // Bark plates bowed into chevrons like a mantis's thorax.
      bodyShell(set, 5, 18, (x, y, z) => bark(x, y, z, 6, Math.abs(x - 12.5) * 0.5, 2525), 15);
      // Tassets of thorn-edged bark under the belt.
      for (const [x0, x1] of [[5, 10], [15, 20]]) for (let y = -4; y <= -1; y++) for (let x = x0; x <= x1; x++) set(x, y, 15, y === -4 || x === x0 || x === x1 ? thorn(x, y, 15) : bark(x, y + 1, 15, 5, 0, 2526));
      // A bead of heartsap at the sternum, cupped in hooked thorns.
      for (let y = 10; y <= 15; y++) for (let x = 11; x <= 14; x++) {
        const core = y >= 11 && y <= 14 && x >= 12 && x <= 13;
        set(x, y, 16, core ? (y === 12 || y === 13 ? VEL.sapHi : VEL.sap) : thorn(x, y, 16), core);
      }
      rose(set, 2, 17, 12, 17);
      // A collar of wing-leaves round the neck.
      shoulderTop(set, 19, (x, y, z) => bark(x, y, z, 5, 0, 2527));
      for (let y = 19; y <= 21; y++)
        for (let x = 4; x <= 21; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 9) ** 2 + ((z - 8.5) / 6.6) ** 2;
            if (d < 1 && d > 0.55 - (y - 19) * 0.04 && hash3(x, y, z, 2528) > 0.2) set(x, y, z, y === 21 ? wing(x, y, z) : leaf(x, y, z));
          }
      // A ridge of thorns down the back over two folded wing-leaves.
      for (let y = 5; y <= 18; y++) for (let x = 6; x <= 19; x++) {
        const side = x < 12.5 ? -1 : 1;
        const dx = Math.abs(x - 12.5);
        if (dx < 1 || dx > 6 - (18 - y) * 0.18) continue;
        set(x, y, 3, (x + y) % 5 === 0 ? VEL.vein : J(VEL.wing, x, y, 3, 2529 + side, 0.05));
      }
      for (const y of [7, 10, 13, 16]) {
        set(12, y, 2, thorn(12, y, 2));
        set(13, y, 2, thorn(13, y, 2));
        set(12, y + 1, 1, VEL.rose);
      }
    },
    paintArm(A, set) {
      // A bark vambrace wound in briar over a moss cuff and a thorn-knuckled glove.
      limb(set, 6, 16, (x, y, z) => bark(x, y, z, 5, 0, 2531), 1, 12, 1, 12);
      for (let y = 6; y <= 15; y++) {
        const a = y * 0.9;
        set(Math.round(6.5 + Math.cos(a) * 6), y, Math.round(6.5 + Math.sin(a) * 6), thorn(0, y, 0));
      }
      box(set, 0, 5, 0, 13, 6, 13, (x, y, z) => (hash3(x, y, z, 2532) > 0.2 ? moss(x, y, z) : null));
      box(set, 2, 1, 2, 11, 5, 12, (x, y, z) => J(VEL.barkLo, x, y, z, 2533));
      for (const x of [3, 6, 9]) set(x, 3, 12, VEL.rose);
      // The folded scythe-spur along the outside of the forearm.
      hornCurve(set, [12, 15, 6.5], [14, 11, 6.5], [13, 5, 7.5], 1.1, thornCol, 9);
      // A pauldron of lapped bark with a rose on top and two hooked thorns.
      for (let y = 21; y <= 26; y++) {
        const r = 6.6 - (y - 21) * 0.8;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          if (Math.hypot(x - 6.5, z - 6.5) > r) continue;
          set(x, y, z, y === 21 ? thorn(x, y, z) : bark(x, y, z, 3, 0, 2534));
        }
      }
      rose(set, 1, 27, 6, 7);
      hornCurve(set, [10, 24, 6.5], [12.5, 26, 6.5], [13.5, 28.5, 5.5], 1, thornCol, 6);
      hornCurve(set, [6.5, 25, 3], [6.5, 27, 1.5], [7.5, 28.5, 0.5], 0.9, thornCol, 5);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => bark(x, y + 1, z, 5, 0, 2535), 1, 12, 1, 12);
        rose(set, 2, 12, 6, 13);
        for (let y = 14; y <= 22; y += 4) for (const x of [1, 11]) set(x, y, 6, thorn(x, y, 6));
      }
      if (flags.boots) {
        // Root-gripped sabatons: ringed bark spreading into roots, three hooked thorns at the toe.
        limb(set, 3, 11, (x, y, z) => (y === 10 ? thorn(x, y, z) : bark(x, y + 2, z, 4, 0, 2536)), 1, 12, 1, 12);
        box(set, 0, 0, 0, 13, 3, 14, (x, y, z) => (y === 0 ? J(VEL.barkLo, x, y, z, 2537) : y === 2 && hash3(x, y, z, 2538) < 0.4 ? moss(x, y, z) : bark(x, y, z, 3, 0, 2539)));
        for (const x of [2, 6, 10]) {
          set(x, 0, 15, thorn(x, 0, 15));
          set(x, 1, 15, thorn(x, 1, 15));
          set(x, 0, 16, VEL.rose);
        }
      }
    },
  };
}

function thornlingLeather(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  const hide = (x, y, z, s = 2540) => J(((x + (y >> 2)) & 3) === 0 ? VEL.mossLo : mix(VEL.moss, VEL.leaf, 0.5), x, y, z, s, 0.05);
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => hide(x, y, z), { crown: 2.7 });
      // A briar band at the brow with a thornling seed glowing at its centre.
      for (let x = 3; x <= 16; x++) set(x, rowY(11), 17, (x & 1) ? thorn(x, 11, 17) : J(VEL.barkMid, x, 11, 17, 2541));
      for (const x of [9, 10]) for (const r of [11, 12]) set(x, rowY(r), 18, r === 12 ? VEL.sapHi : VEL.sap, true);
      // Two leaf antennae sweeping back off the brow.
      for (const s of [-1, 1]) hornCurve(set, [s < 0 ? 7 : 12, rowY(14), 14], [s < 0 ? 5 : 14, rowY(14) + 4, 12], [s < 0 ? 3 : 16, rowY(14) + 5, 7], 0.9, (t) => (t > 0.6 ? VEL.leafHi : VEL.leaf), 8);
      for (let y = rowY(1); y <= rowY(8); y++) for (let x = 3; x <= 16; x++) for (const z of [2, 3]) if (hash3(x, y, z, 2542) > 0.3) set(x, y, z, leaf(x, y, z, 2543));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => hide(x, y, z));
      // A pair of folded wing-leaves worn as a breastplate, veined in gold and meeting down the middle.
      for (const [x0, x1] of [[6, 11], [14, 19]]) for (let y = 6; y <= 17; y++) for (let x = x0; x <= x1; x++) {
        const inner = x0 === 6 ? x1 : x0;
        const taper = y < 9 ? 9 - y : 0;
        if (Math.abs(x - inner) > 5 - taper) continue;
        const rim = x === inner || Math.abs(x - inner) === 5 - taper;
        set(x, y, 15, rim ? VEL.vein : wing(x, y, 15));
      }
      // Briar straps crossing the waist and a rose at the throat.
      for (let x = 5; x <= 20; x++) for (const y of [5, 6]) set(x, y, 15, ((x + y) & 1) ? thorn(x, y, 15) : J(VEL.barkMid, x, y, 15, 2544));
      rose(set, 2, 16, 12, 18);
      // A broad bark plate on the back.
      for (let y = 7; y <= 17; y++) for (let x = 8; x <= 17; x++) set(x, y, 3, y === 7 || y === 17 || x === 8 || x === 17 ? thorn(x, y, 3) : bark(x, y, 3, 4, 0, 2545));
      shoulderTop(set, 19, (x, y, z) => leaf(x, y, z, 2546));
    },
    paintArm(A, set) {
      box(set, 1, 1, 1, 12, 13, 12, (x, y, z) => (y === 12 ? leaf(x, y, z, 2547) : hide(x, y, z)));
      // A bark bracer on the outside of the forearm and a thorn spur at the elbow.
      for (let y = 5; y <= 11; y++) for (let z = 3; z <= 10; z++) set(12, y, z, y === 5 || y === 11 || z === 3 || z === 10 ? thorn(12, y, z) : bark(z, y, 12, 4, 0, 2548));
      hornCurve(set, [11, 13, 3], [13, 15, 1.5], [12, 17, 0.5], 1, thornCol, 6);
      // A briar vine winds up the bare upper arm, thorns jutting where it turns.
      for (let y = 13; y <= 20; y++) {
        for (const ph of [0, Math.PI]) {
          const a = y * 0.9 + ph;
          const x = Math.round(6.5 + Math.cos(a) * 5.5), z = Math.round(6.5 + Math.sin(a) * 5.5);
          set(x, y, z, thorn(x, y, z));
          if (y % 3 === 0) set(Math.round(6.5 + Math.cos(a) * 6.5), y, Math.round(6.5 + Math.sin(a) * 6.5), VEL.rose);
        }
      }
      for (let y = 13; y <= 20; y++) for (let x = 3; x <= 10; x++) for (let z = 3; z <= 10; z++) set(x, y, z, hide(x, y, z));
      // A leaf cap on the shoulder.
      box(set, 2, 21, 2, 11, 24, 12, (x, y, z) => (y === 21 ? VEL.vein : wing(x, y, z)));
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => hide(x, y, z));
        for (let y = 12; y <= 16; y++) for (let x = 3; x <= 9; x++) set(x, y, 11, y === 12 || y === 16 ? thorn(x, y, 11) : bark(x, y, 11, 4, 0, 2549));
        for (let y = 2; y < 24; y++) set(Math.round(6 + Math.cos(y * 0.8) * 5.5), y, Math.round(6 + Math.sin(y * 0.8) * 5.5), thorn(0, y, 0));
      }
      if (flags.boots) {
        limb(set, 2, 11, (x, y, z) => hide(x, y, z, 2550), 1, 12, 1, 12);
        box(set, 2, 0, 2, 11, 3, 14, (x, y, z) => (z > 10 ? bark(x, y, z, 3, 0, 2551) : y === 0 ? J(VEL.barkLo, x, y, z, 2552) : hide(x, y, z)));
        for (const x of [5, 6]) set(x, 4, 1, leaf(x, 4, 1, 2553));
      }
    },
  };
}

function bloomweaveCloth(K) {
  const { box, hoodShell, hornCurve, bodyShell, shoulderTop, skirt, limb } = K;
  const robe = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (y + 10) / 28));
    return J(mix(VEL.roseLo, ((x + y) & 3) === 0 ? VEL.leafLo : VEL.leaf, t), x, y, z, 2560, 0.04);
  };
  // Veins of glowing sap wandering down the cloth.
  const vein = (x, y, z) => Math.abs(Math.sin(x * 1.1 + z * 0.9) * 2.2 + Math.sin(y * 0.45 + x * 0.3)) < 0.16;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => robe(x, y + 10, z));
      // A wreath of small roses round the brow; petals frame the face.
      for (let x = 4; x <= 15; x++) set(x, rowY(11), 17, leaf(x, 11, 17, 2561));
      for (const x of [5, 9, 13]) rose(set, 2, 18, x + 0.5 | 0, rowY(11));
      for (let r = 2; r <= 10; r++) for (const x of [4, 15]) set(x, rowY(r), 17, petal(x, r, 17, 2562));
      for (let z = 4; z <= 14; z += 2) for (const x of [2, 17]) if (H.has(x, rowY(8), z)) set(x, rowY(8), z, VEL.sap, true);
      // Two long leaves sweeping back from the crown of the hood, and a bead of sap at its tip.
      const leafCol = (t) => (t > 0.8 ? VEL.leafHi : t < 0.2 ? VEL.leafLo : VEL.leaf);
      for (const s of [-1, 1]) {
        hornCurve(set, [9.5 + s * 3, rowY(14), 12], [9.5 + s * 6, rowY(14) + 3, 7], [9.5 + s * 7, rowY(14) + 2, 1], 1.4, leafCol, 9);
        hornCurve(set, [9.5 + s * 2, rowY(14) + 1, 9], [9.5 + s * 3, rowY(14) + 4, 5], [9.5 + s * 3, rowY(14) + 5, 0], 1, leafCol, 7);
      }
      set(9, rowY(14) + 2, 10, VEL.sapHi, true);
      set(10, rowY(14) + 2, 10, VEL.sapHi, true);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, robe);
      // Sap veins run down to a hem of petals.
      skirt(set, 4, -10, (x, y, z) => (y <= -9 ? petal(x, y, z, 2563) : y === -8 ? J(VEL.petalLip, x, y, z, 2564) : robe(x, y, z)), 0.2);
      for (let y = -7; y <= 17; y++) for (let x = 4; x <= 21; x++) for (const z of [3, 4, 13, 14]) if (T.has(x, ty(y), z) && vein(x, y, z)) set(x, y, z, hash3(x, y, z, 2565) > 0.6 ? VEL.sapHi : VEL.sap, true);
      for (let x = 5; x <= 20; x++) for (const z of [13, 14]) if ((x + 1) % 5) set(x, 6, z, thorn(x, 6, z));
      // A mantle of leaves over the shoulders, clasped with a bloom.
      shoulderTop(set, 19, (x, y, z) => leaf(x, y, z, 2566));
      for (let y = 17; y <= 20; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7) ** 2;
            if (d < 1 && d > 0.5 && hash3(x, y, z, 2567) > 0.15) set(x, y, z, y === 17 ? wing(x, y, z) : leaf(x, y, z, 2568));
          }
      rose(set, 2, 16, 12, 17);
    },
    paintArm(A, set) {
      limb(set, 10, 21, (x, y, z) => robe(x, y, z), 3, 10, 3, 10);
      // Wide petal sleeves over a leaf cuff.
      box(set, 1, 6, 1, 12, 11, 12, (x, y, z) => (y === 6 ? J(VEL.petalLip, x, y, z, 2569) : petal(x, y, z, 2570)));
      box(set, 1, 4, 1, 12, 6, 12, (x, y, z) => (hash3(x, y, z, 2571) > 0.15 ? leaf(x, y, z, 2572) : null));
      box(set, 2, 21, 2, 11, 24, 12, (x, y, z) => leaf(x, y, z, 2573));
      // A rosebud floating over the shoulder.
      rose(set, 1, 27, 6, 6);
      set(6, 26, 6, VEL.sap, true);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 23, (x, y, z) => robe(x, y - 6, z));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 12, z, thorn(x, 12, z));
      }
      if (flags.boots) {
        box(set, 2, 0, 3, 11, 5, 13, (x, y, z) => (y === 3 ? J(VEL.petalLip, x, y, z, 2574) : leaf(x, y, z, 2575)));
        set(6, 1, 2, VEL.sap, true);
        for (const x of [6, 7]) set(x, 2, 14, petal(x, 2, 14, 2576));
      }
    },
  };
}

/** Painters for the three Velthra sets, given armorBeasts' shell helpers. */
export const velthArmor = (K) => ({
  velthraset: () => briarheartPlate(K),
  velthraleather: () => thornlingLeather(K),
  velthracloth: () => bloomweaveCloth(K),
});

/** Each set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const VELTH_COVER = {
  velthraset: { skin: (x, y, z) => bark(x, y, z, 5, 0, 2580), belt: (x, y, z, b) => (b ? amber(x, y, z) : y === 0 || y === 5 ? thorn(x, y, z) : J(VEL.barkLo, x, y, z, 2581)) },
  velthraleather: { skin: (x, y, z) => J(((x + (y >> 2)) & 3) === 0 ? VEL.mossLo : VEL.moss, x, y, z, 2582), belt: (x, y, z, b) => (b ? VEL.rose : J(VEL.barkMid, x, y, z, 2583)) },
  velthracloth: { skin: (x, y, z) => J(((x + y) & 3) === 0 ? VEL.leafLo : VEL.leaf, x, y, z, 2584), belt: (x, y, z, b) => (b ? VEL.sap : thorn(x, y, z)) },
};
