import { hash3, jitter, mix } from '../engine/voxel.js';
import { BELL } from '../data/bellwarden.js';

/**
 * Armour made from Bellwarden, the Drowned Belfry, and its Shellscuttlers. Three bespoke sets on the hunter's
 * canvases (see armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`:
 *
 *   Tidetoll Plate (bellwardenset)        coral-red crab plate rimmed in bone, a belfry helm of sea-worn ashlar with
 *                                         glowing lancet slits and a verdigris spire, a lit window at the sternum,
 *                                         little bell-tower pauldrons and pointed crab-leg sabatons
 *   Scuttlehide Leathers (bellwardenleather) kelp-dark hide under a fisher's net and rope, coral shell plates, a
 *                                         brass lantern-helm visor and barnacles at every edge
 *   Brinebell Robes (bellwardencloth)     deep sea-green robes banded in verdigris bronze, lancet windows of light
 *                                         along the hem, a kelp mantle and a small bronze bell at the clasp
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** Crab plate in rows `size` tall: bone along each lower edge, coral above, a dark seam under the lip. */
function crab(x, y, z, size = 5, bow = 0, seed = 1600) {
  const v = (((y + Math.round(bow)) % size) + size) % size;
  if (v === 0) return J(hash3(x, y, z, seed) < 0.25 ? BELL.boneHi : BELL.bone, x, y, z, seed + 1, 0.04);
  if (v === size - 1) return J(BELL.coralLo, x, y, z, seed + 2, 0.04);
  if (v === size - 2) return J(BELL.coralMid, x, y, z, seed + 3, 0.04);
  return J(((x + z) & 3) === 0 ? BELL.coralHi : BELL.coral, x, y, z, seed + 4, 0.04);
}
/** Sea-worn ashlar: blocks of grey-green stone, dark mortar joints, slime low down. */
const ashlar = (x, y, z, s = 1610) => {
  const row = Math.floor(y / 3);
  const joint = y % 3 === 0 || (x + z + (row & 1) * 2) % 5 === 0;
  if (joint) return J(BELL.mortar, x, y, z, s, 0.04);
  const h = hash3(x >> 1, row, z >> 1, s + 1);
  return J(h < 0.3 ? BELL.stoneMid : h > 0.85 ? BELL.stoneHi : BELL.stone, x, y, z, s + 2, 0.05);
};
const bone = (x, y, z, s = 1611) => J(((x + y + z) & 3) === 0 ? BELL.boneLo : BELL.bone, x, y, z, s, 0.03);
const boneCol = (t) => (t > 0.7 ? BELL.boneHi : t < 0.2 ? BELL.coral : BELL.bone);
const verdi = (x, y, z, s = 1612) => J(hash3(x, y, z, s) > 0.75 ? BELL.verdiHi : ((x + y) & 3) === 0 ? BELL.verdiLo : BELL.verdi, x, y, z, s + 1, 0.04);
const bronze = (x, y, z, s = 1613) => J(((x + y + z) & 1) ? BELL.bronze : BELL.bronzeHi, x, y, z, s, 0.04);
const barnacle = (x, y, z, s = 1614) => J(hash3(x, y, z, s) > 0.5 ? BELL.barnacle : BELL.barnacleHi, x, y, z, s + 1, 0.04);
const kelp = (x, y, z, s = 1615) => {
  const h = hash3(x, y >> 1, z, s);
  return J(h < 0.3 ? BELL.kelpLo : h > 0.8 ? BELL.kelpHi : BELL.kelp, x, y, z, s + 1, 0.05);
};
const hide = (x, y, z, s = 1616) => J(((x + (y >> 2)) & 3) === 0 ? 0x2c3a34 : 0x3c4c42, x, y, z, s, 0.05);
const rope = (x, y, z, s = 1617) => J((x + y + z) & 1 ? BELL.rope : BELL.ropeLo, x, y, z, s, 0.04);
const light = (x, y) => (((x + y) % 4) === 0 ? BELL.glowHi : BELL.glow);

/** A lancet window `w` wide and `h` tall, lit sea-green, framed in bone, its foot at (x0, y0) on the plane z. */
function lancet(set, x0, y0, z, w, h, frame = bone) {
  for (let dy = -1; dy <= h; dy++)
    for (let dx = -1; dx <= w; dx++) {
      const top = dy >= h - 1 && (dx === -1 || dx === w);
      if (top && w > 1) continue;
      const rim = dx < 0 || dx >= w || dy < 0 || dy >= h;
      const x = x0 + dx;
      const y = y0 + dy;
      if (rim) set(x, y, z, frame(x, y, z));
      else set(x, y, z, light(x, y), true);
    }
}

function tidetollPlate(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      // A belfry for a helm: sea-worn ashlar, a bronze string course at the brow, lancet slits for eyes.
      capShell(set, rowY, (x, y, z) => ashlar(x, y, z, 1620), { crown: 2.4, low: 2 });
      for (let x = 3; x <= 16; x++) for (const z of [16, 17]) set(x, rowY(11), z, z === 17 ? verdi(x, 11, z) : bronze(x, 11, z));
      for (const x0 of [5, 12]) lancet((x, y, z, c, g) => set(x, rowY(y), z, c, g), x0, 7, 17, 3, 3);
      // A coral nasal plate and bone cheek guards, each with a barnacle or two.
      for (let r = 3; r <= 10; r++) for (const x of [9, 10]) set(x, rowY(r), 17, crab(x, r, 17, 4, 0, 1621));
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? 3 : 16;
        for (let r = 2; r <= 6; r++) for (const z of [13, 14, 15]) set(x0, rowY(r), z, r === 2 ? bone(x0, r, z) : crab(x0, r, z, 4, 0, 1622));
        set(x0 - s, rowY(5), 14, barnacle(x0, 5, 14));
        // A crab's eye stalk standing off each temple.
        hornCurve(set, [x0, rowY(12), 11], [x0 + s * 0.5, rowY(14) + 2, 11], [x0 + s, rowY(14) + 4, 12], 0.9, (t) => (t > 0.85 ? BELL.eye : BELL.coral), 6);
        set(x0 + s, rowY(14) + 5, 12, BELL.eyeHi, true);
      }
      // Crenels round the crown, and a verdigris spire over a tiny open belfry.
      for (let x = 3; x <= 16; x++) for (let z = 3; z <= 16; z++) {
        const edge = x === 3 || x === 16 || z === 3 || z === 16;
        if (edge && ((x + z) & 2) === 0) set(x, rowY(14) + 1, z, ashlar(x, 15, z, 1623));
      }
      for (let k = 0; k < 7; k++) {
        const r = Math.max(0, 3 - k * 0.55);
        for (let x = 6; x <= 13; x++) for (let z = 6; z <= 13; z++) {
          if (Math.hypot(x - 9.5, z - 9.5) > r + 0.4) continue;
          const y = rowY(14) + 2 + k;
          if (k < 2) {
            const open = Math.abs(x - 9.5) < 1.6 || Math.abs(z - 9.5) < 1.6;
            if (open && Math.hypot(x - 9.5, z - 9.5) > r - 0.6) continue;
            set(x, y, z, k === 0 && Math.hypot(x - 9.5, z - 9.5) < 1.2 ? BELL.glow : ashlar(x, y, z, 1624), k === 0 && Math.hypot(x - 9.5, z - 9.5) < 1.2);
          } else set(x, y, z, verdi(x, y, z));
        }
      }
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      // Lapped coral crab plate bowed into chevrons, every lip bone-white.
      bodyShell(set, 5, 18, (x, y, z) => crab(x, y, z, 6, Math.abs(x - 12.5) * 0.45, 1625), 15);
      // A lancet window lit from within at the sternum, framed in the belfry's stone.
      lancet(set, 11, 8, 16, 4, 6, (x, y, z) => ashlar(x, y, z, 1626));
      for (const [x, y] of [[7, 14], [18, 9], [6, 6], [19, 15], [9, 4]]) set(x, y, 16, barnacle(x, y, 16));
      // Tassets of crab plate under the belt.
      for (const [x0, x1] of [[5, 10], [15, 20]]) for (let y = -4; y <= -1; y++) for (let x = x0; x <= x1; x++) set(x, y, 15, y === -4 || x === x0 || x === x1 ? bone(x, y, 15) : crab(x, y + 1, 15, 5, 0, 1627));
      // A rope collar with a swag of chain across the chest.
      shoulderTop(set, 19, (x, y, z) => crab(x, y, z, 5, 0, 1628));
      for (let x = 5; x <= 20; x++) {
        const y = 17 - Math.round(Math.sin(((x - 5) / 15) * Math.PI) * 3);
        set(x, y, 16, (x & 1) ? J(BELL.iron, x, y, 16, 1629) : J(BELL.rust, x, y, 16, 1630));
      }
      for (let x = 4; x <= 21; x++) for (const z of [2, 15]) set(x, 19, z, rope(x, 19, z));
      // The tower on the back: a slab of ashlar with two lit arches and a kelp strand down it.
      for (let y = 5; y <= 18; y++) for (let x = 7; x <= 18; x++) set(x, y, 3, ashlar(x, y, 3, 1631));
      lancet(set, 8, 10, 2, 3, 5, (x, y, z) => ashlar(x, y, z, 1632));
      lancet(set, 14, 10, 2, 3, 5, (x, y, z) => ashlar(x, y, z, 1632));
      for (let y = 4; y <= 18; y++) set(12 + Math.round(Math.sin(y * 0.6)), y, 1, kelp(12, y, 1));
    },
    paintArm(A, set) {
      // A coral vambrace over a bone cuff, and a gauntlet with crab-claw knuckles.
      limb(set, 6, 16, (x, y, z) => crab(x, y, z, 5, 0, 1633), 1, 12, 1, 12);
      box(set, 1, 4, 1, 12, 6, 12, (x, y, z) => bone(x, y, z));
      box(set, 2, 1, 2, 11, 4, 12, (x, y, z) => J(BELL.coralLo, x, y, z, 1634));
      for (const x of [3, 6, 9]) { set(x, 2, 12, bone(x, 2, 12)); set(x, 2, 13, BELL.boneHi); }
      // A little bell tower on the shoulder: stone, an open arch with a verdigris bell, a crenel cap.
      box(set, 1, 20, 1, 12, 24, 12, (x, y, z) => (y === 20 ? bone(x, y, z) : ashlar(x, y, z, 1635)));
      for (let y = 25; y <= 28; y++) for (let x = 3; x <= 10; x++) for (let z = 3; z <= 10; z++) {
        const post = (x <= 4 || x >= 9) && (z <= 4 || z >= 9);
        if (post) set(x, y, z, ashlar(x, y, z, 1636));
      }
      for (let y = 25; y <= 27; y++) {
        const r = 1 + (27 - y) * 0.7;
        for (let x = 4; x <= 9; x++) for (let z = 4; z <= 9; z++) if (Math.hypot(x - 6.5, z - 6.5) <= r + 0.3) set(x, y, z, y === 25 ? bronze(x, y, z) : verdi(x, y, z));
      }
      box(set, 2, 29, 2, 11, 29, 11, (x, y, z) => (((x + z) & 1) ? ashlar(x, y, z, 1637) : null));
      box(set, 3, 29, 3, 10, 29, 10, (x, y, z) => ashlar(x, y, z, 1638));
      hornCurve(set, [6.5, 30, 6.5], [6.5, 31, 6.5], [6.5, 33, 6.5], 0.9, () => BELL.verdi, 4);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => crab(x, y + 1, z, 6, 0, 1639), 1, 12, 1, 12);
        // A bone knee cop with a coral spine.
        for (let y = 11; y <= 14; y++) for (let x = 4; x <= 8; x++) if (Math.abs(x - 6) + Math.abs(y - 12.5) < 3.4) set(x, y, 12, bone(x, y, 12));
        hornCurve(set, [6, 13, 12.5], [6, 14, 14], [6, 16, 15], 0.9, boneCol, 5);
        set(2, 20, 12, barnacle(2, 20, 12));
      }
      if (flags.boots) {
        // Crab-leg sabatons: banded coral, a bone ring at the ankle and a long pointed bone toe.
        limb(set, 3, 11, (x, y, z) => (y === 10 ? bone(x, y, z) : crab(x, y + 2, z, 4, 0, 1640)), 1, 12, 1, 12);
        box(set, 1, 0, 0, 12, 3, 14, (x, y, z) => (y === 0 ? J(BELL.coralLo, x, y, z, 1641) : y === 3 ? bone(x, y, z) : J(BELL.coral, x, y, z, 1642)));
        hornCurve(set, [6.5, 1.5, 14], [6.5, 1.5, 16], [6.5, 0.5, 18], 1.3, boneCol, 6);
      }
    },
  };
}

function scuttlehideLeather(K) {
  const { box, capShell, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => hide(x, y, z), { crown: 2.6 });
      // A brass lantern visor: a bronze frame round two lit panes, a ring and a cap over the crown.
      for (let r = 7; r <= 12; r++) for (let x = 4; x <= 15; x++) {
        const frame = r === 7 || r === 12 || x === 4 || x === 15 || x === 9 || x === 10;
        set(x, rowY(r), 17, frame ? bronze(x, r, 17) : light(x, r), !frame);
      }
      for (let x = 6; x <= 13; x++) for (let z = 6; z <= 13; z++) if (Math.hypot(x - 9.5, z - 9.5) < 4) set(x, rowY(14) + 1, z, bronze(x, 15, z));
      for (const [x, z] of [[9, 9], [10, 9], [9, 10], [10, 10]]) set(x, rowY(14) + 2, z, BELL.bronzeHi);
      for (const x of [8, 11]) set(x, rowY(14) + 3, 9, BELL.bronzeLo);
      for (const x of [9, 10]) set(x, rowY(14) + 4, 9, BELL.bronzeLo);
      // Barnacles round the rim and a fringe of net down the nape.
      for (let x = 3; x <= 16; x += 3) set(x, rowY(6), 17, barnacle(x, 6, 17));
      for (let y = rowY(1); y <= rowY(7); y++) for (let x = 3; x <= 16; x++) for (const z of [2]) if ((x + y) % 3 === 0 || y % 3 === 0) set(x, y, z, rope(x, y, z));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => hide(x, y, z));
      // Two coral shell plates over the breast, bone-rimmed, and a fisher's net slung over everything.
      for (const [x0, x1] of [[6, 11], [14, 19]]) for (let y = 9; y <= 16; y++) for (let x = x0; x <= x1; x++) {
        const rim = y === 9 || y === 16 || x === x0 || x === x1;
        set(x, y, 15, rim ? bone(x, y, 15) : crab(x, y, 15, 4, 0, 1650));
      }
      for (let y = 0; y <= 18; y++) for (let x = 4; x <= 21; x++) for (const z of [16, 3]) if ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) if (T.has(x, ty(y), z === 16 ? 15 : 3)) set(x, y, z, rope(x, y, z));
      // A rope baldric with a little lantern hung at the hip.
      for (let k = 0; k <= 16; k++) set(5 + k, 18 - k, 16, rope(k, 18 - k, 16));
      box(set, 18, 0, 16, 20, 3, 17, (x, y, z) => (y === 0 || y === 3 ? bronze(x, y, z) : x === 19 ? BELL.glow : bronze(x, y, z)));
      set(19, 1, 17, BELL.glowHi, true);
      set(19, 2, 17, BELL.glow, true);
      shoulderTop(set, 19, (x, y, z) => crab(x, y, z, 4, 0, 1651));
      for (const [x, y] of [[6, 19], [12, 20], [19, 19]]) set(x, y + 1, 9, barnacle(x, y, 9));
    },
    paintArm(A, set) {
      box(set, 1, 1, 1, 12, 13, 12, (x, y, z) => (y === 12 ? rope(x, y, z) : hide(x, y, z)));
      // A coral shell bracer, and a crab claw cap on the shoulder.
      for (let y = 5; y <= 11; y++) for (let z = 3; z <= 10; z++) set(12, y, z, y === 5 || y === 11 || z === 3 || z === 10 ? bone(12, y, z) : crab(z, y, 12, 4, 0, 1652));
      box(set, 2, 21, 2, 11, 25, 12, (x, y, z) => (y === 21 ? bone(x, y, z) : crab(x, y, z, 3, 0, 1653)));
      set(12, 24, 7, barnacle(12, 24, 7));
      set(1, 23, 4, barnacle(1, 23, 4));
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => hide(x, y, z));
        for (let y = 12; y <= 16; y++) for (let x = 3; x <= 9; x++) set(x, y, 11, y === 12 || y === 16 ? bone(x, y, 11) : crab(x, y, 11, 3, 0, 1654));
        for (let y = 17; y <= 23; y += 3) for (let x = 1; x <= 11; x++) set(x, y, 11, rope(x, y, 11));
      }
      if (flags.boots) {
        limb(set, 2, 11, (x, y, z) => (y % 3 === 0 ? rope(x, y, z) : hide(x, y, z)), 1, 12, 1, 12);
        box(set, 2, 0, 2, 11, 3, 14, (x, y, z) => (z > 11 ? crab(x, y, z, 2, 0, 1655) : y === 0 ? J(0x1c2622, x, y, z, 1656) : hide(x, y, z)));
      }
    },
  };
}

function brinebellCloth(K) {
  const { box, hoodShell, bodyShell, shoulderTop, skirt, limb } = K;
  const robe = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (y + 10) / 28));
    return J(mix(0x0f3a36, ((x + y) & 3) === 0 ? 0x1f6a5a : 0x18564c, t), x, y, z, 1660, 0.04);
  };
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => robe(x, y + 10, z));
      // A verdigris band at the brow with a small lit lancet, kelp framing the face.
      for (let x = 4; x <= 15; x++) set(x, rowY(11), 17, verdi(x, 11, 17));
      for (let k = 0; k < 3; k++) for (const x of [9, 10]) set(x, rowY(12) + k, 18, k === 2 ? BELL.glowHi : BELL.glow, true);
      for (let r = 2; r <= 10; r++) for (const x of [4, 15]) set(x, rowY(r), 17, kelp(x, r, 17));
      for (let z = 4; z <= 14; z += 3) for (const x of [2, 17]) if (H.has(x, rowY(8), z)) set(x, rowY(8), z, barnacle(x, 8, z));
      // The hood rises to a little verdigris bell for a peak, and kelp lappets hang down past the cheeks.
      let top = rowY(0);
      for (let y = 0; y < H.sy; y++) for (let z = 4; z <= 15; z++) for (let x = 6; x <= 13; x++) if (H.has(x, y, z) && y > top) top = y;
      for (let k = 0; k < 5; k++) {
        const r = 1.2 + k * 0.55 + (k === 4 ? 0.5 : 0);
        for (let x = 5; x <= 14; x++) for (let z = 4; z <= 15; z++) if (Math.hypot(x - 9.5, z - 9.5) <= r) set(x, top + 5 - k, z, k === 4 ? bronze(x, k, z) : verdi(x, k, z));
      }
      for (const x of [1, 18]) for (let r = -1; r <= 7; r++) for (const z of [12, 13]) set(x, rowY(r), z, kelp(x, r, z, 1667));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, robe);
      // The hem is banded in verdigris bronze, with a row of lit lancet windows above it.
      skirt(set, 4, -10, (x, y, z) => (y === -10 || y === -7 ? verdi(x, y, z) : y === -9 ? bronze(x, y, z) : robe(x, y, z)), 0.2);
      for (let y = -6; y <= -2; y++) for (let x = 4; x <= 21; x++) for (const z of [13, 14, 3, 4]) {
        if (!T.has(x, ty(y), z)) continue;
        const k = (x - 4) % 4;
        if (k === 1 || k === 2) set(x, y, z, y === -2 ? robe(x, y, z) : light(x, y), y !== -2);
      }
      for (let x = 5; x <= 20; x++) for (const z of [13, 14]) set(x, 6, z, verdi(x, 6, z));
      // A kelp mantle over the shoulders, clasped with a small bronze bell.
      shoulderTop(set, 19, (x, y, z) => kelp(x, y, z, 1661));
      for (let y = 16; y <= 20; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 2; z <= 15; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7) ** 2;
            if (d < 1 && d > 0.5 && hash3(x, y, z, 1662) > 0.15 + (20 - y) * 0.12) set(x, y, z, kelp(x, y, z, 1663));
          }
      for (let y = 13; y <= 17; y++) {
        const r = y === 17 ? 0.6 : 0.6 + (17 - y) * 0.45;
        for (let x = 10; x <= 15; x++) for (let z = 16; z <= 18; z++) if (Math.hypot(x - 12.5, (z - 16) * 1.4) <= r + 0.4) set(x, y, z, y === 13 ? bronze(x, y, z) : verdi(x, y, z));
      }
      set(12, 12, 17, BELL.glowHi, true);
    },
    paintArm(A, set) {
      limb(set, 10, 21, (x, y, z) => robe(x, y, z), 3, 10, 3, 10);
      // Wide sleeves banded in verdigris, a barnacled cuff and a shoulder cap of kelp.
      box(set, 1, 6, 1, 12, 11, 12, (x, y, z) => (y === 6 || y === 10 ? verdi(x, y, z) : robe(x, y + 2, z)));
      box(set, 1, 4, 1, 12, 6, 12, (x, y, z) => (hash3(x, y, z, 1664) > 0.6 ? barnacle(x, y, z) : robe(x, y, z)));
      box(set, 2, 21, 2, 11, 24, 12, (x, y, z) => kelp(x, y, z, 1665));
      // Kelp fronds trailing from the shoulder cap down the outside of the arm.
      for (const z of [3, 6, 9]) for (let y = 13; y <= 20; y++) set(12 + (y < 16 ? 1 : 0), y, z + (y & 1), kelp(12, y, z, 1668));
      // A mote of sea-green light hovering over the shoulder, like a window seen from far off.
      for (let k = 0; k < 3; k++) set(6, 26 + k, 6, k === 1 ? BELL.glowHi : BELL.glow, true);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 23, (x, y, z) => robe(x, y - 6, z));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 12, z, verdi(x, 12, z));
      }
      if (flags.boots) {
        box(set, 2, 0, 3, 11, 5, 13, (x, y, z) => (y === 3 ? verdi(x, y, z) : y === 0 ? J(0x0c2a26, x, y, z, 1666) : robe(x, y, z)));
        set(6, 2, 2, BELL.glow, true);
      }
    },
  };
}

/** Painters for the three Bellwarden sets, given armorBeasts' shell helpers. */
export const bellArmor = (K) => ({
  bellwardenset: () => tidetollPlate(K),
  bellwardenleather: () => scuttlehideLeather(K),
  bellwardencloth: () => brinebellCloth(K),
});

/** Each set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const BELL_COVER = {
  bellwardenset: { skin: (x, y, z) => crab(x, y, z, 6, 0, 1680), belt: (x, y, z, b) => (b ? verdi(x, y, z) : y === 0 || y === 5 ? bone(x, y, z) : J(BELL.coralLo, x, y, z, 1681)) },
  bellwardenleather: { skin: (x, y, z) => hide(x, y, z, 1682), belt: (x, y, z, b) => (b ? bronze(x, y, z) : rope(x, y, z)) },
  bellwardencloth: { skin: (x, y, z) => J(((x + y) & 3) === 0 ? 0x1f6a5a : 0x18564c, x, y, z, 1684), belt: (x, y, z, b) => (b ? BELL.glow : verdi(x, y, z)) },
};
