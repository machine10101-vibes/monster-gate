import { hash3, jitter } from '../engine/voxel.js';
import { CINDER as P } from './weaponsMagma.js';

/**
 * Cindercrust Plate (magmaset): the armour made from the cinderkin of the Emberdeep, painted on the hunter's
 * canvases (see armorBeasts.js for their layout) with the shell helpers that file hands in as `K`.
 *
 * Plates of black basalt lapped like cooling lava, the seams between them glowing where the crust has not closed:
 * a great helm with fire in its eye slit under a crown of black-glass spikes; a cuirass whose breast has cracked
 * open on the molten heart behind it; gauntlets with molten knuckles under pauldrons of piled crust; greaves with a
 * seam of fire down each thigh and an ember caged at each knee; sabatons that glow at the sole.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const mod = (n, m) => ((n % m) + m) % m;
const hot = (c) => ({ c, g: true });

/**
 * Lapped basalt: plates six wide and five tall, laid like brickwork, a grey sheen along each top edge. Where the
 * joint between two plates has not closed (about one joint in three) the molten rock shows through and glows.
 */
function plate(x, y, z, seed = 9000) {
  const row = Math.floor((y + 95) / 5);
  const v = mod(y + 95, 5);
  const h = x + z + (row & 1) * 3;
  const u = mod(h, 6);
  const col = Math.floor(h / 6);
  if (v === 0) return hash3(col, row, 0, seed) < 0.38 ? hot(u === 2 || u === 3 ? P.fireHi : P.fire) : J(P.crustLo, x, y, z, seed + 1, 0.03);
  if (u === 0) return hash3(col, row, 1, seed) < 0.22 ? hot(v === 2 ? P.fireHi : P.fire) : J(P.crustLo, x, y, z, seed + 2, 0.03);
  const tone = hash3(col, row, 2, seed);
  if (v === 4) return J(tone > 0.5 ? P.ash : P.crustHi, x, y, z, seed + 3, 0.03);
  return J(tone < 0.3 ? P.crustLo : hash3(x, y, z, seed + 4) > 0.9 ? P.crustHi : P.crust, x, y, z, seed + 5, 0.03);
}
/** Dead crust with no fire in it, for rims and soles. */
const crust = (x, y, z, seed = 9010) => J(hash3(x >> 1, y >> 1, z >> 1, seed) < 0.3 ? P.crustLo : hash3(x, y, z, seed + 1) > 0.85 ? P.crustHi : P.crust, x, y, z, seed + 2, 0.03);
/** Black glass along a spike: a pale edge at the point. */
const glass = (t) => (t > 0.75 ? P.glassEdge : t > 0.4 ? P.glassHi : P.glass);
const molten = (d) => hot(d < 0.34 ? P.white : d < 0.67 ? P.fireHi : P.fire);

function cindercrustPlate(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  /** Lets a painter hand back { c, g } for a voxel that glows. */
  const glowing = (set) => (x, y, z, v, g) => (v && typeof v === 'object' ? set(x, y, z, v.c, v.g) : set(x, y, z, v, g));
  return {
    paintHelm(H, rowY) {
      const set = glowing((x, y, z, c, g) => H.set(x, y, z, c, g));
      capShell(set, rowY, (x, y, z) => plate(x, y, z, 9100), { crown: 2.6, low: 1 });
      // The face plate: a great helm closed to the chin, fire burning in the eye slit.
      for (let x = 4; x <= 15; x++) {
        const zf = Math.abs(x - 9.5) < 4 ? 17 : Math.abs(x - 9.5) < 5.5 ? 16 : 15;
        for (let r = 1; r <= 12; r++) {
          const slit = (r === 7 || r === 8) && x >= 5 && x <= 14 && !(x === 9 || x === 10);
          if (slit) { set(x, rowY(r), zf - 1, hot(r === 8 ? P.fireHi : P.fire)); continue; }
          const nasal = x === 9 || x === 10;
          set(x, rowY(r), zf, r === 9 || r === 6 ? crust(x, r, zf, 9101) : nasal && r < 9 ? J(P.crustHi, x, r, zf, 9102, 0.03) : plate(x, r + 2, zf, 9103));
          if ((r === 9 || r === 6) && !nasal) set(x, rowY(r), zf + 1, J(P.crustHi, x, r, zf, 9104, 0.03));
        }
      }
      // A crack runs from the brow down one cheek.
      for (const [x, r] of [[12, 12], [12, 11], [13, 10], [13, 5], [12, 4], [12, 3], [11, 2]]) set(x, rowY(r), 17, hot(r % 2 ? P.fire : P.fireHi));
      // Breathing holes low on the other cheek.
      for (const [x, r] of [[6, 3], [7, 4], [6, 5]]) set(x, rowY(r), 17, hot(P.fireDeep));
      // A crown of black-glass spikes, tallest at the brow.
      for (const [x, z, h] of [[9.5, 14, 6], [5.5, 12, 4.5], [13.5, 12, 4.5], [4.5, 7, 3.5], [14.5, 7, 3.5], [9.5, 4.5, 4]]) {
        const base = rowY(12) + Math.round(2.6 * (1 - (((x - 9.5) ** 2 + (z - 9.5) ** 2) / 66) * 0.95));
        hornCurve(set, [x, base, z], [x + (x - 9.5) * 0.12, base + h * 0.6, z + (z - 9.5) * 0.1], [x + (x - 9.5) * 0.3, base + h, z + (z - 9.5) * 0.2], 1.5, glass, 9);
      }
    },
    paintChest(T, ty) {
      const set = glowing((x, y, z, c, g) => T.set(x, ty(y), z, c, g));
      bodyShell(set, 5, 18, (x, y, z) => plate(x, y, z, 9110), 14);
      // The breast has cracked open on the molten heart behind it.
      for (let y = 7; y <= 17; y++) for (let x = 7; x <= 18; x++) {
        const dx = x - 12.5, dy = y - 12.5;
        const d = Math.hypot(dx, dy * 0.9);
        const ang = Math.atan2(dy, dx);
        if (d < 2.7) set(x, y, 15, molten(d / 2.7));
        else if (d < 3.8) set(x, y, 16, crust(x, y, 16, 9111));
        else if (d < 6.2 && Math.abs(Math.sin(ang * 2.5 + 0.6)) < 0.2) set(x, y, 15, hot(d < 5 ? P.fireHi : P.fire));
      }
      // A seam of fire down the spine, between two ridges of crust.
      for (let y = 5; y <= 18; y++) {
        for (const x of [12, 13]) if (y % 4 !== 0) set(x, y, 3, hot(y % 2 ? P.fire : P.fireHi));
        for (const x of [11, 14]) set(x, y, 3, crust(x, y, 3, 9112));
      }
      shoulderTop(set, 19, (x, y, z) => crust(x, y, z, 9113));
      // Spikes of black glass stand along the shoulders.
      for (const [x, h] of [[4.5, 4], [7, 3], [18, 3], [20.5, 4]]) hornCurve(set, [x, 20, 8.5], [x + (x - 12.5) * 0.06, 20 + h * 0.6, 8.5], [x + (x - 12.5) * 0.14, 20 + h, 8], 1.4, glass, 7);
      // Tassets: two lapped rows of basalt below the belt, front and back, the lower edge of each still glowing.
      for (const z of [3, 15]) for (let x = 6; x <= 19; x++) {
        if (z === 15 && (x === 12 || x === 13)) continue;
        for (let y = -7; y <= -1; y++) {
          if (y < -4 && (x < 8 || x > 17)) continue;
          const k = mod(y + 7, 3);
          set(x, y, z, y === -7 || (y === -4 && (x < 8 || x > 17)) ? hot(x % 3 ? P.fire : P.fireHi) : k === 2 ? J(P.crustHi, x, y, z, 9114, 0.03) : crust(x, y, z, 9115));
        }
      }
      for (const x of [3, 22]) for (let z = 5; z <= 12; z++) for (let y = -4; y <= -1; y++) set(x, y, z, y === -4 ? hot(P.fire) : crust(x, y, z, 9116));
    },
    paintArm(A, rawSet) {
      const set = glowing(rawSet);
      limb(set, 6, 17, (x, y, z) => plate(x, y, z, 9130), 1, 12, 1, 12);
      // A flared cuff of crust at the wrist.
      for (let x = 0; x <= 12; x++) for (let z = 0; z <= 12; z++) {
        if (x > 0 && x < 12 && z > 0 && z < 12) continue;
        for (const y of [7, 8]) set(x, y, z, y === 8 ? J(P.crustHi, x, y, z, 9131, 0.03) : crust(x, y, z, 9132));
      }
      box(set, 1, 1, 1, 12, 6, 12, (x, y, z) => crust(x, y, z, 9133));
      // Molten knuckles.
      for (const x of [2, 5, 8]) for (const dx of [0, 1]) {
        set(x + dx, 5, 12, hot(P.fire));
        set(x + dx, 4, 12, hot(P.fireHi));
        set(x + dx, 3, 12, hot(P.fire));
      }
      // The pauldron: crust piled in lumps, fire in the cracks, a spike of black glass standing on it.
      for (let y = 18; y <= 28; y++) {
        const r0 = y < 21 ? 5.6 + (y - 18) * 0.9 : 8.3 - (y - 21) * 0.75;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          const d = Math.hypot(x - 6.5, z - 6.5);
          const r = r0 + (hash3(x >> 1, y >> 1, z >> 1, 9134) - 0.5) * 1.6;
          if (d > r || (d < r - 2.4 && y < 27)) continue;
          const crack = hash3((x + z) >> 2, Math.floor((y - 18) / 4), (x - z + 20) >> 2, 9135) < 0.16;
          set(x, y, z, (y - 18) % 4 === 3 && crack ? hot(x % 2 ? P.fire : P.fireHi) : (y - 18) % 4 === 2 ? J(P.crustHi, x, y, z, 9136, 0.03) : crust(x, y, z, 9137));
        }
      }
      hornCurve(set, [7.5, 27, 6.5], [10, 28.5, 6.5], [12.6, 29.4, 6.5], 1.6, glass, 9);
      void A;
    },
    paintLeg(rawSet, flags) {
      const set = glowing(rawSet);
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => plate(x, y + 2, z, 9150), 1, 12, 1, 12);
        // A seam of fire down the front of the thigh.
        for (let y = 18; y <= 23; y++) for (const x of [6, 7]) set(x, y, 12, hot(y % 3 ? P.fire : P.fireHi));
        // A living ember caged at the knee.
        for (let y = 12; y <= 17; y++) for (let x = 3; x <= 10; x++) {
          const d = Math.hypot(x - 6.5, y - 14.5);
          if (d > 3.3) continue;
          if (d > 2) set(x, y, 12, J(P.crustHi, x, y, 12, 9151, 0.03));
          else set(x, y, 12, (x + y) % 3 === 0 ? crust(x, y, 12, 9152) : molten(d / 2));
          if (d > 2 && d < 3 && (x + y) % 2 === 0) set(x, y, 13, crust(x, y, 13, 9153));
        }
      }
      if (flags.boots) {
        limb(set, 3, 11, (x, y, z) => plate(x, y + 6, z, 9154), 1, 12, 1, 12);
        for (let x = 0; x <= 12; x++) for (let z = 0; z <= 12; z++) {
          if (x > 0 && x < 12 && z > 0 && z < 12) continue;
          set(x, 11, z, J(P.crustHi, x, 11, z, 9155, 0.03));
        }
        // Broad sabatons, glowing at the sole as if they had just stepped out of the flow.
        box(set, 0, 0, 0, 13, 4, 15, (x, y, z) => {
          const rim = x === 0 || x === 12 || z === 0 || z === 14;
          if (y === 0) return rim ? hot((x + z) % 3 ? P.fire : P.fireHi) : crust(x, y, z, 9156);
          if (y === 1 && rim && hash3(x, 1, z, 9157) < 0.3) return hot(P.fireDeep);
          return y === 3 ? J(P.crustHi, x, y, z, 9158, 0.03) : crust(x, y, z, 9159);
        });
        for (const x of [2, 6, 10]) set(x, 2, 15, J(P.glassHi, x, 2, 15, 9160, 0.03));
      }
    },
  };
}

/** The painter for the Cindercrust Plate set, given armorBeasts' shell helpers. */
export const magmaArmor = (K) => ({
  magmaset: () => cindercrustPlate(K),
});

/** The set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
const flat = (v) => (typeof v === 'object' ? P.fireDeep : v);
export const MAGMA_COVER = {
  magmaset: {
    skin: (x, y, z) => flat(plate(x, y, z, 9400)),
    belt: (x, y, z, b) => (b ? ((x === 12 || x === 13) && (y === 2 || y === 3) ? P.fireHi : P.gold) : y === 0 || y === 5 ? J(P.crustLo, x, y, z, 9401, 0.03) : mod(x + z, 5) === 0 ? P.gold : crust(x, y, z, 9402)),
  },
};
