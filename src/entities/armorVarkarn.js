import { hash3, jitter, mix } from '../engine/voxel.js';
import { VARK } from '../data/varkarn.js';

/**
 * Armour made from Varkarn the Unbreakable and its Tusk Beetles. Three bespoke sets on the hunter's canvases
 * (see armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`:
 *
 *   Ironhide Plate (varkarnset)        lapped maroon chitin, every plate edged in old gold: a domed helm with a
 *                                      segmented trunk guard and ruby compound eyes, a fur ruff, a vein crystal at
 *                                      the sternum, spiked dome pauldrons and mammoth-foot sabatons
 *   Tuskhide Leathers (varkarnleather) dark hide under a pair of beetle wing cases, a deep fur collar, shell
 *                                      bracers with a tusk spur at the elbow, shaggy boots
 *   Veinweave Robes (varkarncloth)     maroon robes banded in gold with a fur mantle and cuffs, amber crystal
 *                                      veins running down to a gold hem, a shard floating over each shoulder
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** Lapped plate rows `size` voxels tall: gold along each lower edge, a sheen on the crown, a dark seam under the lip. */
function lapped(x, y, z, size = 5, bow = 0, seed = 1500) {
  const v = (((y + Math.round(bow)) % size) + size) % size;
  if (v === 0) return J(hash3(x, y, z, seed) < 0.2 ? VARK.gold : VARK.goldLo, x, y, z, seed + 1, 0.04);
  if (v === size - 1) return J(VARK.plateLo, x, y, z, seed + 2, 0.04);
  if (v === size - 2) return J(VARK.plateMid, x, y, z, seed + 3, 0.04);
  return J(((x + z) & 3) === 0 ? VARK.plateLo : VARK.plate, x, y, z, seed + 4, 0.04);
}
const gold = (x, y, z, s = 1510) => J(VARK.gold, x, y, z, s, 0.04);
const goldHi = (x, y, z, s = 1511) => J(VARK.goldHi, x, y, z, s, 0.03);
const ivory = (x, y, z, s = 1512) => J(((x + y + z) & 3) === 0 ? VARK.tuskLo : VARK.tusk, x, y, z, s, 0.03);
const tuskCol = (t) => (t > 0.7 ? VARK.tuskHi : t < 0.2 ? VARK.tuskLo : VARK.tusk);
const fur = (x, y, z, s = 1513) => {
  const h = hash3(x, y >> 1, z, s);
  return J(h < 0.3 ? VARK.furLo : h > 0.8 ? VARK.furHi : VARK.fur, x, y, z, s + 1, 0.05);
};
const hide = (x, y, z, s = 1515) => J(((x + (y >> 2)) & 3) === 0 ? VARK.hideLo : VARK.hide, x, y, z, s, 0.05);
/** Beetle shell: a plate of maroon chitin with a faint ribbing along its length. */
const shell = (x, y, z, s = 1516) => J((x & 1) ? VARK.plateMid : hash3(x, y >> 1, z, s) < 0.2 ? VARK.plateHi : VARK.plate, x, y, z, s + 1, 0.04);
const ruby = (x, y, z) => (((x + y + z) & 1) ? VARK.eyeHi : VARK.eye);

/** A ruby compound eye, 2 by 2 and glowing, in a gold ring, on the plane where `n` (0 x, 2 z) is `at`. */
function eye(set, n, at, a0, b0) {
  for (let a = -1; a <= 2; a++)
    for (let b = -1; b <= 2; b++) {
      const rim = a < 0 || a > 1 || b < 0 || b > 1;
      if (rim && (a < 0 || a > 1) && (b < 0 || b > 1)) continue;
      const [x, y, z] = n === 0 ? [at, b0 + b, a0 + a] : [a0 + a, b0 + b, at];
      set(x, y, z, rim ? goldHi(x, y, z) : ruby(x, y, z), !rim);
    }
}

function ironhidePlate(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      // A chitin dome banded in gold, like the crown of Varkarn's head.
      capShell(set, rowY, (x, y, z) => lapped(x, y, z, 5, 0, 1520), { crown: 3.6, low: 2 });
      for (let x = 3; x <= 16; x++) for (const z of [16, 17]) set(x, rowY(11), z, z === 17 ? goldHi(x, 11, z) : gold(x, 11, z));
      for (let x = 4; x <= 15; x++) set(x, rowY(12), 17, lapped(x, 2, 17, 4, 0, 1521));
      // The trunk guard: gold-banded segments down the nose, and a cheek plate each side of the jaw.
      for (let r = 3; r <= 10; r++) for (const x of [9, 10]) {
        set(x, rowY(r), 17, r % 2 ? J(VARK.plate, x, r, 17, 1522) : gold(x, r, 17));
        if (r >= 6) set(x, rowY(r), 18, r % 2 ? J(VARK.plateHi, x, r, 18, 1523) : goldHi(x, r, 18));
      }
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? 3 : 16;
        for (let r = 3; r <= 6; r++) for (const z of [14, 15]) set(x0, rowY(r), z, r === 3 ? gold(x0, r, z) : lapped(x0, r, z, 4, 0, 1524));
        // A short tusk off each cheek plate (the long pair is worn as the helm's trophy).
        hornCurve(set, [x0, rowY(4), 15], [x0 - s, rowY(2), 18], [x0 + s, rowY(5), 19], 1.2, tuskCol, 8);
        // A ruby compound eye on each temple.
        eye(set, 0, s < 0 ? 2 : 17, 10, rowY(9));
      }
      // The horn ridge over the crown.
      for (let z = 4; z <= 14; z += 3) {
        const h = z === 7 || z === 10 ? 3 : 2;
        for (let k = 0; k < h; k++) for (const x of [9, 10]) set(x, rowY(14) + 2 + k, z, k === h - 1 ? VARK.tuskHi : ivory(x, k, z));
        for (const x of [9, 10]) set(x, rowY(14) + 1, z, gold(x, 15, z));
      }
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      // Lapped plates bowed into chevrons across the chest, the way they sit on its flank.
      bodyShell(set, 5, 18, (x, y, z) => lapped(x, y, z, 7, Math.abs(x - 12.5) * 0.5, 1525), 15);
      // Tassets hanging under the belt.
      for (const [x0, x1] of [[5, 10], [15, 20]]) for (let y = -4; y <= -1; y++) for (let x = x0; x <= x1; x++) set(x, y, 15, y === -4 || x === x0 || x === x1 ? gold(x, y, 15) : lapped(x, y + 1, 15, 5, 0, 1526));
      // A shard of the living vein at the sternum, gripped in gold.
      for (let y = 10; y <= 15; y++) for (let x = 11; x <= 14; x++) {
        const core = y >= 11 && y <= 14 && x >= 12 && x <= 13;
        set(x, y, 16, core ? (y === 12 || y === 13 ? VARK.crystalHi : VARK.crystal) : gold(x, y, 16), core);
      }
      set(12, 16, 16, VARK.crystal, true);
      set(13, 9, 16, VARK.crystal, true);
      // A ruff of mammoth fur round the collar.
      shoulderTop(set, 19, (x, y, z) => lapped(x, y, z, 5, 0, 1527));
      for (let y = 19; y <= 21; y++)
        for (let x = 4; x <= 21; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 9) ** 2 + ((z - 8.5) / 6.6) ** 2;
            if (d < 1 && d > 0.5 - (y - 19) * 0.04 && hash3(x, y, z, 1528) > 0.14) set(x, y, z, fur(x, y, z));
          }
      // The carapace on the back: a raised gold-rimmed plate with the horn ridge down its spine.
      for (let y = 6; y <= 18; y++) for (let x = 7; x <= 18; x++) {
        const d = ((x - 12.5) / 6) ** 2 + ((y - 12) / 6.6) ** 2;
        if (d > 1) continue;
        set(x, y, 3, d > 0.74 ? gold(x, y, 3) : lapped(x, y, 3, 4, Math.abs(x - 12.5) * 0.5, 1529));
        if (d < 0.45) set(x, y, 2, lapped(x, y, 2, 4, Math.abs(x - 12.5) * 0.5, 1530));
      }
      for (const y of [8, 12, 16]) for (const x of [12, 13]) {
        set(x, y, 1, ivory(x, y, 1));
        set(x, y + 1, 0, VARK.tuskHi);
      }
    },
    paintArm(A, set) {
      // A banded vambrace over a fur cuff and a hide glove with ivory knuckles.
      limb(set, 6, 16, (x, y, z) => lapped(x, y, z, 6, 0, 1531), 1, 12, 1, 12);
      box(set, 0, 5, 0, 13, 7, 13, (x, y, z) => (hash3(x, y, z, 1532) > 0.2 ? fur(x, y, z) : null));
      box(set, 2, 1, 2, 11, 5, 12, (x, y, z) => hide(x, y, z));
      for (const x of [3, 6, 9]) set(x, 3, 12, ivory(x, 3, 12));
      // A domed pauldron of lapped plate, gold at the rim, crowned with two horn spikes.
      for (let y = 21; y <= 27; y++) {
        const r = 6.6 - (y - 21) * 0.72;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          if (Math.hypot(x - 6.5, z - 6.5) > r) continue;
          set(x, y, z, y === 21 ? gold(x, y, z) : y === 24 ? J(VARK.goldLo, x, y, z, 1538) : J(y === 25 ? VARK.plateMid : ((x + z) & 3) === 0 ? VARK.plateMid : VARK.plate, x, y, z, 1533, 0.04));
        }
      }
      hornCurve(set, [9, 26, 6.5], [12, 27.5, 6.5], [13, 29, 6.5], 1.3, tuskCol, 6);
      hornCurve(set, [6.5, 27, 4], [7, 28.5, 2.5], [7, 29, 1.5], 1, tuskCol, 5);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => lapped(x, y + 1, z, 6, 0, 1534), 1, 12, 1, 12);
        // A gold knee boss with a tusk tip.
        for (let y = 11; y <= 14; y++) for (let x = 4; x <= 8; x++) if (Math.abs(x - 6) + Math.abs(y - 12.5) < 3.4) set(x, y, 12, Math.abs(x - 6) + Math.abs(y - 12.5) < 1.6 ? ruby(x, y, 12) : gold(x, y, 12), Math.abs(x - 6) + Math.abs(y - 12.5) < 1.6);
        hornCurve(set, [6, 14, 12.5], [6, 15.5, 14], [6, 17.5, 14], 1, tuskCol, 5);
      }
      if (flags.boots) {
        // Mammoth-foot sabatons: a ringed column widening to a broad foot with three blunt ivory nails.
        limb(set, 3, 11, (x, y, z) => (y === 10 ? gold(x, y, z) : lapped(x, y + 2, z, 4, 0, 1535)), 1, 12, 1, 12);
        box(set, 0, 0, 0, 13, 3, 14, (x, y, z) => (y === 0 ? J(VARK.hideLo, x, y, z, 1536) : y === 2 ? gold(x, y, z) : J(VARK.plate, x, y, z, 1537)));
        for (const x of [1, 5, 9]) for (let dx = 0; dx <= 2; dx++) {
          set(x + dx, 0, 14, ivory(x + dx, 0, 14));
          set(x + dx, 1, 14, ivory(x + dx, 1, 14));
          if (dx === 1) set(x + dx, 0, 15, VARK.tuskHi);
        }
      }
    },
  };
}

function tuskhideLeather(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => hide(x, y, z), { crown: 2.7 });
      // A brow plate of beetle shell rimmed in gold, a ruby facet at its centre.
      for (let r = 10; r <= 13; r++) for (let x = 4; x <= 15; x++) {
        if (r === 13 && (x < 6 || x > 13)) continue;
        set(x, rowY(r), 16, r === 10 ? gold(x, r, 16) : shell(x, r, 16));
        if (r > 10 && r < 13) set(x, rowY(r), 17, x === 4 || x === 15 ? gold(x, r, 17) : shell(x, r, 17));
      }
      for (const x of [9, 10]) set(x, rowY(11), 18, ruby(x, 11, 18), true);
      // A small beetle tusk hooking forward from each cheek, and fur down the nape.
      for (const s of [-1, 1]) hornCurve(set, [s < 0 ? 3 : 16, rowY(5), 14], [s < 0 ? 2 : 17, rowY(3), 17], [s < 0 ? 4 : 15, rowY(4), 19], 1, tuskCol, 7);
      for (let y = rowY(1); y <= rowY(8); y++) for (let x = 3; x <= 16; x++) for (const z of [2, 3]) if (hash3(x, y, z, 1540) > 0.25) set(x, y, z, fur(x, y, z, 1541));
      // A low shell crest along the crown.
      for (let z = 5; z <= 14; z++) for (const x of [9, 10]) set(x, rowY(14) + 1, z, z % 3 === 0 ? gold(x, 15, z) : shell(x, 15, z));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => hide(x, y, z));
      // A beetle's wing cases worn as a breastplate: two leaves of shell meeting down the middle, each rimmed in gold.
      for (const [x0, x1] of [[6, 11], [14, 19]]) for (let y = 6; y <= 17; y++) for (let x = x0; x <= x1; x++) {
        const inner = x0 === 6 ? x1 : x0;
        const taper = y < 9 ? 9 - y : 0;
        if (Math.abs(x - inner) > 5 - taper) continue;
        const rim = y === 17 || x === inner || Math.abs(x - inner) === 5 - taper;
        set(x, y, 15, rim ? gold(x, y, 15) : shell(x, y, 15));
      }
      for (let y = 7; y <= 16; y += 3) for (const x of [12, 13]) set(x, y, 15, J(VARK.hideLo, x, y, 15, 1542));
      for (const x of [12, 13]) set(x, 17, 16, ruby(x, 17, 16), true);
      // One broad shell plate on the back.
      for (let y = 7; y <= 17; y++) for (let x = 8; x <= 17; x++) set(x, y, 3, y === 7 || y === 17 || x === 8 || x === 17 ? gold(x, y, 3) : x === 12 || x === 13 ? J(VARK.plateLo, x, y, 3, 1543) : shell(x, y, 3));
      // A deep collar of mammoth fur.
      shoulderTop(set, 19, (x, y, z) => fur(x, y, z, 1544));
      for (let y = 18; y <= 22; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7) ** 2;
            if (d < 1 && d > 0.42 && hash3(x, y, z, 1545) > 0.1 + (y - 18) * 0.08) set(x, y, z, fur(x, y, z, 1546));
          }
    },
    paintArm(A, set) {
      box(set, 1, 1, 1, 12, 13, 12, (x, y, z) => (y === 12 ? fur(x, y, z, 1552) : hide(x, y, z)));
      // A shell bracer on the outside of the forearm, and a tusk spur at the elbow.
      for (let y = 5; y <= 11; y++) for (let z = 3; z <= 10; z++) set(12, y, z, y === 5 || y === 11 || z === 3 || z === 10 ? gold(12, y, z) : shell(z, y, 12));
      hornCurve(set, [11, 13, 3], [13, 15, 1.5], [12, 17, 0.5], 1.1, tuskCol, 6);
      // A shell cap on the shoulder over a tuft of fur.
      box(set, 2, 21, 2, 11, 25, 12, (x, y, z) => (y === 21 ? gold(x, y, z) : shell(x, y, z)));
      box(set, 0, 19, 1, 13, 21, 13, (x, y, z) => (hash3(x, y, z, 1547) > 0.35 ? fur(x, y, z, 1548) : null));
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => hide(x, y, z));
        for (let y = 12; y <= 16; y++) for (let x = 3; x <= 9; x++) set(x, y, 11, y === 12 || y === 16 ? gold(x, y, 11) : shell(x, y, 11));
        for (let y = 18; y < 24; y += 2) for (const x of [2, 10]) set(x, y, 6, fur(x, y, 6, 1549));
      }
      if (flags.boots) {
        limb(set, 2, 11, (x, y, z) => fur(x, y, z, 1550), 1, 12, 1, 12);
        box(set, 2, 0, 2, 11, 3, 14, (x, y, z) => (z === 10 ? gold(x, y, z) : z > 10 ? shell(x, y, z) : y === 0 ? J(VARK.hideLo, x, y, z, 1551) : hide(x, y, z)));
      }
    },
  };
}

function veinweaveCloth(K) {
  const { box, hoodShell, bodyShell, shoulderTop, skirt, limb } = K;
  const robe = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (y + 10) / 28));
    return J(mix(VARK.plateLo, ((x + y) & 3) === 0 ? VARK.plate : VARK.plateMid, t), x, y, z, 1560, 0.04);
  };
  // Amber veins wandering down the cloth.
  const vein = (x, y, z) => Math.abs(Math.sin(x * 1.1 + z * 0.9) * 2.2 + Math.sin(y * 0.45 + x * 0.3)) < 0.16;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => robe(x, y + 10, z));
      // A gold band and a shard of the vein at the brow; fur lining frames the face.
      for (let x = 4; x <= 15; x++) set(x, rowY(11), 17, gold(x, 11, 17));
      for (let k = 0; k < 3; k++) for (const x of [9, 10]) set(x, rowY(11) + k, 18, k === 1 ? VARK.crystalHi : VARK.crystal, true);
      for (let r = 2; r <= 10; r++) for (const x of [4, 15]) set(x, rowY(r), 17, fur(x, r, 17, 1561));
      for (let x = 5; x <= 14; x++) set(x, rowY(10), 17, fur(x, 10, 17, 1562));
      for (let z = 4; z <= 14; z += 2) for (const x of [2, 17]) if (H.has(x, rowY(8), z)) set(x, rowY(8), z, VARK.crystal, true);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, robe);
      // The veins run down to a hem banded twice in gold.
      skirt(set, 4, -10, (x, y, z) => (y === -10 || y === -8 ? gold(x, y, z) : y === -9 ? goldHi(x, y, z) : robe(x, y, z)), 0.2);
      for (let y = -7; y <= 17; y++) for (let x = 4; x <= 21; x++) for (const z of [3, 4, 13, 14]) if (T.has(x, ty(y), z) && vein(x, y, z)) set(x, y, z, hash3(x, y, z, 1563) > 0.6 ? VARK.crystalHi : VARK.crystal, true);
      for (let x = 5; x <= 20; x++) for (const z of [13, 14]) if ((x + 1) % 5) set(x, 6, z, gold(x, 6, z));
      // A fur mantle over the shoulders, clasped with a ruby in gold.
      shoulderTop(set, 19, (x, y, z) => fur(x, y, z, 1564));
      for (let y = 17; y <= 20; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7) ** 2;
            if (d < 1 && d > 0.5 && hash3(x, y, z, 1565) > 0.12) set(x, y, z, fur(x, y, z, 1566));
          }
      box(set, 11, 15, 16, 15, 19, 17, (x, y, z) => (x > 11 && x < 14 && y > 15 && y < 18 ? null : goldHi(x, y, z)));
      for (const x of [12, 13]) for (const y of [16, 17]) set(x, y, 16, ruby(x, y, 16), true);
    },
    paintArm(A, set) {
      limb(set, 10, 21, (x, y, z) => robe(x, y, z), 3, 10, 3, 10);
      // Wide sleeves banded in gold over a fur cuff.
      box(set, 1, 6, 1, 12, 11, 12, (x, y, z) => (y === 6 || y === 10 ? gold(x, y, z) : robe(x, y + 2, z)));
      box(set, 1, 4, 1, 12, 6, 12, (x, y, z) => (hash3(x, y, z, 1567) > 0.15 ? fur(x, y, z, 1568) : null));
      box(set, 2, 21, 2, 11, 24, 12, (x, y, z) => fur(x, y, z, 1569));
      // A shard of the vein floating over the shoulder.
      for (let k = 0; k < 4; k++) {
        set(6, 26 + k, 6, k === 0 || k === 3 ? VARK.crystal : VARK.crystalHi, true);
        if (k === 1 || k === 2) set(7, 26 + k, 6, VARK.crystal, true), set(6, 26 + k, 7, VARK.crystal, true);
      }
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 23, (x, y, z) => robe(x, y - 6, z));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 12, z, gold(x, 12, z));
      }
      if (flags.boots) {
        box(set, 2, 0, 3, 11, 5, 13, (x, y, z) => (y === 3 ? gold(x, y, z) : fur(x, y, z, 1570)));
        set(6, 1, 2, VARK.crystal, true);
      }
    },
  };
}

/** Painters for the three Varkarn sets, given armorBeasts' shell helpers. */
export const varkArmor = (K) => ({
  varkarnset: () => ironhidePlate(K),
  varkarnleather: () => tuskhideLeather(K),
  varkarncloth: () => veinweaveCloth(K),
});

/** Each set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const VARK_COVER = {
  varkarnset: { skin: (x, y, z) => lapped(x, y, z, 6, 0, 1580), belt: (x, y, z, b) => (b ? goldHi(x, y, z) : y === 0 || y === 5 ? gold(x, y, z) : J(VARK.plateLo, x, y, z, 1581)) },
  varkarnleather: { skin: (x, y, z) => hide(x, y, z, 1582), belt: (x, y, z, b) => (b ? ivory(x, y, z) : J(VARK.hideLo, x, y, z, 1583)) },
  varkarncloth: { skin: (x, y, z) => J(((x + y) & 3) === 0 ? VARK.plate : VARK.plateMid, x, y, z, 1584), belt: (x, y, z, b) => (b ? VARK.crystal : gold(x, y, z)) },
};
