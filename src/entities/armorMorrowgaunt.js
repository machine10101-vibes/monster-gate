import { hash3, jitter, mix } from '../engine/voxel.js';
import { MORROW } from '../data/morrowgaunt.js';

/**
 * Armour made from Morrowgaunt, the Barrow Stag, and its Gloamhounds. Three bespoke sets on the hunter's canvases
 * (see armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`:
 *
 *   Barrowhorn Plate (morrowgauntset)       cracked barrow bronze over peat-black hide, ribs of old bone across the
 *                                           chest with grave-fire between them, a stag-skull helm with a crown of
 *                                           antler and burning sockets, antler-tined pauldrons, cloven bronze hooves
 *   Gloamhide Leathers (morrowgauntleather) peat-black hide strapped with burial chain, a ribcage harness, a hound's
 *                                           skull cap with lantern eyes, fang spurs and a ragged shroud collar
 *   Shroudweave Robes (morrowgauntcloth)    grey funeral shrouds over black, rotting at the hem, green corpse-light
 *                                           running in the weave, a bone mantle and a lantern of grave-fire at the
 *                                           breast
 */

const P = MORROW;
const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** Cracked barrow bronze, green with verdigris in patches, a crack of grave-fire here and there. */
const bronze = (x, y, z, s = 1700) => {
  const h = hash3(x >> 1, y >> 1, z >> 1, s);
  return J(h > 0.8 ? P.verdigris : h < 0.18 ? P.bronzeLo : ((x + y + z) % 6 === 0 ? P.bronzeHi : P.bronze), x, y, z, s + 1, 0.04);
};
const bone = (x, y, z, s = 1702) => J(((x + y + z) & 3) === 0 ? P.boneLo : hash3(x, y, z, s) > 0.8 ? P.boneHi : P.bone, x, y, z, s + 1, 0.03);
const hide = (x, y, z, s = 1704) => J(((x + (y >> 2)) & 3) === 0 ? P.hideLo : hash3(x >> 1, y, z, s) > 0.85 ? P.hideHi : P.hide, x, y, z, s + 1, 0.05);
const chain = (x, y, z) => ((x + y + z) & 1 ? P.iron : P.ironHi);
const shroud = (x, y, z, s = 1706) => J(((x + y) % 5) === 0 ? P.shroudLo : hash3(x, y >> 1, z, s) > 0.8 ? P.shroudHi : P.shroud, x, y, z, s + 1, 0.05);
const antlerCol = (t) => (t > 0.75 ? P.boneHi : t < 0.15 ? P.boneLo : P.bone);
const fire = (x, y, z) => (((x + y + z) % 3) === 0 ? P.fireHi : P.fire);

/** Old bone ribs across a plane: rows of rib every 3 voxels, grave-fire between them. */
function ribs(set, x0, x1, y0, y1, z, bow = 0) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const yy = y + Math.round(Math.abs(x - (x0 + x1) / 2) * bow);
      if (yy % 3 === 0) set(x, y, z, bone(x, y, z));
      else set(x, y, z, fire(x, y, z), true);
    }
}

function barrowhornPlate(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      // A stag's skull for a helm: bone over the crown, a long bronze-banded brow, burning sockets for the eyes.
      capShell(set, rowY, (x, y, z) => (y > rowY(12) ? bone(x, y, z, 1710) : bronze(x, y, z, 1711)), { crown: 3.4, low: 2 });
      for (let x = 3; x <= 16; x++) for (const z of [16, 17]) set(x, rowY(11), z, z === 17 ? J(P.bronzeHi, x, 11, z, 1712) : bronze(x, 11, z));
      // The long face down the nose, bone, with a dark nasal cavity.
      for (let r = 3; r <= 10; r++) for (const x of [8, 9, 10, 11]) set(x, rowY(r), 17, r < 5 && (x === 9 || x === 10) ? P.hideLo : bone(x, r, 17));
      for (let r = 5; r <= 9; r++) for (const x of [9, 10]) set(x, rowY(r), 18, bone(x, r, 18));
      for (const s of [-1, 1]) {
        const ex = s < 0 ? 5 : 13;
        for (let x = ex; x <= ex + 1; x++) for (let r = 8; r <= 9; r++) set(x, rowY(r), 17, r === 9 ? P.fireHi : P.fire, true);
        // An antler beam off each side of the crown, branching once (the full crown is the helm's trophy).
        const x0 = s < 0 ? 3 : 16;
        hornCurve(set, [x0, rowY(14), 10], [x0 + s * 2, rowY(14) + 3, 9], [x0 + s * 3, rowY(14) + 6, 7], 1.2, antlerCol, 8);
      }
      for (let z = 5; z <= 14; z += 3) for (const x of [9, 10]) set(x, rowY(14) + 1, z, z === 11 ? P.mossHi : J(P.moss, x, 15, z, 1713));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => bronze(x, y, z, 1714), 15);
      // The ribcage across the front: bone ribs bowed like the stag's, grave-fire burning between them.
      ribs(set, 7, 18, 7, 16, 15, 0.35);
      for (let y = 6; y <= 17; y++) for (const x of [12, 13]) set(x, y, 16, bone(x, y, 16, 1715));
      // Tassets of bronze over hanging shroud.
      for (const [x0, x1] of [[5, 10], [15, 20]]) for (let y = -4; y <= -1; y++) for (let x = x0; x <= x1; x++) set(x, y, 15, y === -1 ? J(P.bronzeHi, x, y, 15, 1716) : y < -2 ? shroud(x, y, 15) : bronze(x, y, 15));
      shoulderTop(set, 19, (x, y, z) => bronze(x, y, z, 1717));
      // A gorget of chain round the collar.
      for (let x = 6; x <= 19; x++) for (const z of [3, 14]) set(x, 19, z, chain(x, 19, z));
      // The spine down the back, vertebrae of bone.
      for (let y = 5; y <= 18; y++) for (const x of [12, 13]) {
        set(x, y, 3, y % 3 === 0 ? J(P.boneLo, x, y, 3, 1718) : bone(x, y, 3));
        if (y % 3 === 1) set(x, y, 2, bone(x, y, 2, 1719));
      }
    },
    paintArm(A, set) {
      // A bronze vambrace over a hide glove with bone knuckles.
      limb(set, 6, 16, (x, y, z) => ((y - 6) % 5 === 0 ? chain(x, y, z) : bronze(x, y, z, 1720)), 1, 12, 1, 12);
      box(set, 2, 1, 2, 11, 5, 12, (x, y, z) => hide(x, y, z));
      for (const x of [3, 6, 9]) set(x, 3, 12, bone(x, 3, 12));
      // A domed bronze pauldron with a short tine of antler and a green crack.
      for (let y = 21; y <= 27; y++) {
        const r = 6.6 - (y - 21) * 0.72;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          if (Math.hypot(x - 6.5, z - 6.5) > r) continue;
          const crack = y === 23 && x === 12;
          set(x, y, z, crack ? P.fire : y === 21 ? J(P.bronzeHi, x, y, z, 1721) : bronze(x, y, z, 1722), crack);
        }
      }
      hornCurve(set, [9, 26, 6.5], [12, 28, 6.5], [13, 30.5, 5], 1.2, antlerCol, 7);
      hornCurve(set, [11.5, 28.5, 6.5], [13, 29.5, 8], [14, 30, 9], 0.8, antlerCol, 4);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => ((y - 12) % 6 === 0 ? chain(x, y, z) : bronze(x, y + 1, z, 1723)), 1, 12, 1, 12);
        // A bronze knee boss with an eye of grave-fire.
        for (let y = 11; y <= 14; y++) for (let x = 4; x <= 8; x++) {
          const d = Math.abs(x - 6) + Math.abs(y - 12.5);
          if (d < 3.4) set(x, y, 12, d < 1.6 ? fire(x, y, 12) : J(P.bronzeHi, x, y, 12, 1724), d < 1.6);
        }
      }
      if (flags.boots) {
        // Cloven bronze hooves: two toes split down the middle, cracked with fire.
        limb(set, 3, 11, (x, y, z) => (y === 10 ? J(P.bronzeHi, x, y, z, 1725) : hide(x, y, z, 1726)), 1, 12, 1, 12);
        box(set, 0, 0, 0, 13, 3, 15, (x, y, z) => {
          if (z > 12 && x >= 6 && x <= 7) return null;
          if (y === 2 && z === 13) return P.fire;
          return y === 0 ? J(P.bronzeLo, x, y, z, 1727) : bronze(x, y, z, 1728);
        });
      }
    },
  };
}

function gloamhideLeather(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => hide(x, y, z, 1730), { crown: 2.7 });
      // A hound's skull worn over the brow: a bone muzzle, lantern eyes, a chain round the jaw.
      for (let r = 10; r <= 13; r++) for (let x = 5; x <= 14; x++) {
        if (r === 13 && (x < 7 || x > 12)) continue;
        set(x, rowY(r), 16, bone(x, r, 16, 1731));
        if (r > 10 && r < 13) set(x, rowY(r), 17, bone(x, r, 17, 1732));
      }
      for (const x of [6, 7, 12, 13]) set(x, rowY(11), 18, x === 7 || x === 12 ? P.fireHi : P.fire, true);
      for (let x = 3; x <= 16; x++) set(x, rowY(4), 16, chain(x, 4, 16));
      // A fang hooking down from each cheek; a ragged shroud down the nape.
      for (const s of [-1, 1]) hornCurve(set, [s < 0 ? 3 : 16, rowY(6), 14], [s < 0 ? 2 : 17, rowY(4), 16], [s < 0 ? 3 : 16, rowY(2), 17], 0.9, antlerCol, 6);
      for (let y = rowY(1); y <= rowY(8); y++) for (let x = 3; x <= 16; x++) for (const z of [2, 3]) if (hash3(x, y, z, 1733) > 0.3) set(x, y, z, shroud(x, y, z, 1734));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => hide(x, y, z, 1735));
      // A ribcage harness of bone over the hide, strapped with chain, fire glowing through the gaps.
      for (let y = 8; y <= 17; y++) for (let x = 7; x <= 18; x++) {
        if (x === 12 || x === 13) {
          set(x, y, 15, bone(x, y, 15, 1736));
          continue;
        }
        if (y % 3 === 0) set(x, y, 15, bone(x, y, 15, 1737));
        else if (Math.abs(x - 12.5) < 4 && y % 3 === 1) set(x, y, 15, fire(x, y, 15), true);
      }
      for (let k = 0; k < 16; k++) {
        const x = 5 + k;
        const y = 18 - Math.round(k * 0.75);
        set(x, y, 16, chain(x, y, 16));
      }
      for (let y = 7; y <= 17; y++) for (let x = 8; x <= 17; x++) if (y % 4 === 0 || x === 8 || x === 17) set(x, y, 3, x === 8 || x === 17 ? chain(x, y, 3) : J(P.hideHi, x, y, 3, 1738));
      // A ragged collar of shroud.
      shoulderTop(set, 19, (x, y, z) => hide(x, y, z, 1739));
      for (let y = 18; y <= 21; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7) ** 2;
            if (d < 1 && d > 0.45 && hash3(x, y, z, 1740) > 0.18 + (y - 18) * 0.1) set(x, y, z, shroud(x, y, z, 1741));
          }
    },
    paintArm(A, set) {
      box(set, 1, 1, 1, 12, 13, 12, (x, y, z) => (y === 12 ? chain(x, y, z) : hide(x, y, z, 1742)));
      // A bone splint down the forearm, and a fang spur at the elbow.
      for (let y = 4; y <= 11; y++) for (let z = 4; z <= 9; z++) set(12, y, z, y === 4 || y === 11 ? chain(12, y, z) : bone(z, y, 12, 1743));
      hornCurve(set, [11, 13, 3], [13, 15, 1.5], [12, 17, 0.5], 1, antlerCol, 6);
      box(set, 2, 21, 2, 11, 25, 12, (x, y, z) => (y === 21 ? chain(x, y, z) : hide(x, y, z, 1744)));
      box(set, 0, 19, 1, 13, 21, 13, (x, y, z) => (hash3(x, y, z, 1745) > 0.4 ? shroud(x, y, z, 1746) : null));
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => hide(x, y, z, 1747));
        for (let y = 12; y <= 16; y++) for (let x = 3; x <= 9; x++) set(x, y, 11, y === 12 || y === 16 ? chain(x, y, 11) : bone(x, y, 11, 1748));
      }
      if (flags.boots) {
        limb(set, 2, 11, (x, y, z) => (y % 4 === 0 ? chain(x, y, z) : hide(x, y, z, 1749)), 1, 12, 1, 12);
        box(set, 2, 0, 2, 11, 3, 14, (x, y, z) => (z > 11 ? bone(x, y, z, 1750) : y === 0 ? J(P.hideLo, x, y, z, 1751) : hide(x, y, z, 1752)));
      }
    },
  };
}

function shroudweaveCloth(K) {
  const { box, hoodShell, bodyShell, shoulderTop, skirt, limb } = K;
  const robe = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (y + 10) / 28));
    return J(mix(P.shroudLo, ((x + y) % 5) === 0 ? P.shroud : P.shroudHi, t * 0.8), x, y, z, 1760, 0.05);
  };
  // Green corpse-light wandering down the weave.
  const wisp = (x, y, z) => Math.abs(Math.sin(x * 0.9 + z * 1.1) * 2.4 + Math.sin(y * 0.4 + x * 0.35)) < 0.15;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => robe(x, y + 10, z));
      // A funeral cowl: the crown pinches up into a peak that droops back, and a ragged shroud veil hangs behind.
      for (let k = 0; k < 6; k++) {
        const r = 3.2 - k * 0.45;
        const cz = 8 - k * 0.9;
        for (let x = 2; x <= 17; x++)
          for (let z = 0; z <= 17; z++)
            if (((x + 0.5 - 10) / r) ** 2 + ((z + 0.5 - cz) / r) ** 2 <= 1) set(x, rowY(15) + 3 + k, z, robe(x, 16 + k, z));
      }
      for (let y = rowY(-1) + 1; y <= rowY(8); y++)
        for (let x = 4; x <= 15; x++)
          if (!(y <= rowY(0) + 1 && hash3(x, y, 1, 1770) > 0.55)) set(x, y, 1, robe(x, y + 10, 1));
      // A bronze circlet with a flame at the brow; a bone rim frames the face, dark inside.
      for (let x = 4; x <= 15; x++) set(x, rowY(11), 17, bronze(x, 11, 17, 1761));
      for (let k = 0; k < 3; k++) for (const x of [9, 10]) set(x, rowY(11) + k, 18, k === 1 ? P.fireHi : P.fire, true);
      for (let r = 2; r <= 10; r++) for (const x of [4, 15]) set(x, rowY(r), 17, bone(x, r, 17, 1762));
      for (let x = 5; x <= 14; x++) set(x, rowY(10), 17, J(P.hideLo, x, 10, 17, 1763));
      for (let z = 4; z <= 14; z += 2) for (const x of [2, 17]) if (H.has(x, rowY(8), z)) set(x, rowY(8), z, P.fire, true);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, robe);
      // The shroud hangs to a ragged hem, rotting at the edge; corpse-light runs in the weave.
      skirt(set, 4, -10, (x, y, z) => (y === -10 && hash3(x, y, z, 1764) > 0.6 ? null : y <= -9 ? J(P.shroudLo, x, y, z, 1765) : robe(x, y, z)), 0.2);
      for (let y = -7; y <= 17; y++) for (let x = 4; x <= 21; x++) for (const z of [3, 4, 13, 14]) if (T.has(x, ty(y), z) && wisp(x, y, z)) set(x, y, z, hash3(x, y, z, 1766) > 0.6 ? P.fireHi : P.fire, true);
      // A sash of chain at the waist.
      for (let x = 5; x <= 20; x++) for (const z of [13, 14]) set(x, 6, z, chain(x, 6, z));
      // A mantle of bone over the shoulders, and a grave lantern at the breast.
      shoulderTop(set, 19, (x, y, z) => bone(x, y, z, 1767));
      for (let y = 17; y <= 20; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7) ** 2;
            if (d < 1 && d > 0.55 && (x + y) % 3) set(x, y, z, bone(x, y, z, 1768));
          }
      box(set, 11, 12, 16, 14, 17, 17, (x, y, z) => (x > 11 && x < 14 && y > 12 && y < 17 ? null : bronze(x, y, z, 1769)));
      for (const x of [12, 13]) for (let y = 13; y <= 16; y++) set(x, y, 16, y > 14 ? P.fire : P.fireHi, true);
    },
    paintArm(A, set) {
      limb(set, 10, 21, (x, y, z) => robe(x, y, z), 3, 10, 3, 10);
      // Wide sleeves banded in bronze, ragged at the cuff.
      box(set, 1, 6, 1, 12, 11, 12, (x, y, z) => (y === 10 ? bronze(x, y, z, 1770) : robe(x, y + 2, z)));
      box(set, 1, 4, 1, 12, 6, 12, (x, y, z) => (hash3(x, y, z, 1771) > 0.35 ? J(P.shroudLo, x, y, z, 1772) : null));
      box(set, 2, 21, 2, 11, 24, 12, (x, y, z) => bone(x, y, z, 1773));
      // A wisp of corpse-light floating over the shoulder.
      for (let k = 0; k < 4; k++) {
        set(6, 26 + k, 6, k === 0 || k === 3 ? P.fire : P.fireHi, true);
        if (k === 1 || k === 2) set(7, 26 + k, 6, P.fire, true), set(6, 26 + k, 7, P.fire, true);
      }
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 23, (x, y, z) => robe(x, y - 6, z));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 12, z, chain(x, 12, z));
      }
      if (flags.boots) {
        box(set, 2, 0, 3, 11, 5, 13, (x, y, z) => (y === 3 ? bronze(x, y, z, 1774) : y < 3 ? J(P.hideLo, x, y, z, 1775) : J(P.shroudLo, x, y, z, 1776)));
        set(6, 1, 2, P.fire, true);
      }
    },
  };
}

/** Painters for the three Morrowgaunt sets, given armorBeasts' shell helpers. */
export const morrowArmor = (K) => ({
  morrowgauntset: () => barrowhornPlate(K),
  morrowgauntleather: () => gloamhideLeather(K),
  morrowgauntcloth: () => shroudweaveCloth(K),
});

/** Each set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const MORROW_COVER = {
  morrowgauntset: { skin: (x, y, z) => (y % 6 === 0 ? chain(x, y, z) : bronze(x, y, z, 1780)), belt: (x, y, z, b) => (b ? J(P.boneHi, x, y, z, 1781) : y === 0 || y === 5 ? J(P.bronzeHi, x, y, z, 1782) : J(P.hideLo, x, y, z, 1783)) },
  morrowgauntleather: { skin: (x, y, z) => hide(x, y, z, 1784), belt: (x, y, z, b) => (b ? P.fire : chain(x, y, z)) },
  morrowgauntcloth: { skin: (x, y, z) => J(((x + y) % 5) === 0 ? P.shroudLo : P.shroud, x, y, z, 1785), belt: (x, y, z, b) => (b ? P.fire : J(P.hideLo, x, y, z, 1786)) },
};
