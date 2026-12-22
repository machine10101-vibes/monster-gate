import { hash3, jitter, shade } from '../engine/voxel.js';
import { GIANT as P } from './weaponsGiant.js';

/**
 * Herdking Hide (cyclopsset): the armour made from the cyclopes of the Titan's Fold, painted on the hunter's
 * canvases (see armorBeasts.js for their layout) with the shell helpers that file hands in as `K`.
 *
 * Slabs of sun-browned giant's hide stitched edge to edge with pale sinew: a cap under a brow of bone with one
 * amber eye burning in the middle of the forehead and a copper-banded tusk curving up from each cheek; a harness
 * crossed by two studded straps that meet at a boss of knucklebones, a shaggy pelt over the shoulders and a kilt of
 * hide strips hung with bones; bracers banded in copper with knucklebones over each fist under a pauldron with a
 * tusk standing on it; greaves with a band of pelt round the thigh and a knucklebone at each knee; boots wound in sinew and capped in bone.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const mod = (n, m) => ((n % m) + m) % m;

/**
 * Stitched hide: squares six wide and six tall, laid like brickwork, each its own shade of brown, joined by a dark
 * seam with a stitch of pale sinew every third voxel.
 */
function patch(x, y, z, seed = 8000) {
  const row = Math.floor((y + 96) / 6);
  const v = mod(y + 96, 6);
  const h = x + z + (row & 1) * 3;
  const u = mod(h, 6);
  if (v === 0 || u === 0) return (v === 0 ? mod(h, 3) === 1 : mod(y + 96, 6) === 3) ? J(P.hidePale, x, y, z, seed, 0.03) : J(P.hideDeep, x, y, z, seed + 1, 0.03);
  const tone = hash3(Math.floor(h / 6), row, 0, seed + 2);
  const base = tone < 0.3 ? P.hideLo : tone > 0.72 ? P.hideHi : P.hide;
  // Each square is lit along its top and shadowed along its foot, where the next laps under it.
  return J(v === 5 ? shade(base, 1.1) : v === 1 ? shade(base, 0.88) : hash3(x, y, z, seed + 3) < 0.06 ? P.hidePale : base, x, y, z, seed + 4, 0.025);
}
/** Doubled hide, darker, wound in sinew on the slant. */
const wound = (x, y, z, seed = 8010) => (mod(x + z + y * 2, 8) === 0 ? J(P.hidePale, x, y, z, seed, 0.03) : J(hash3(x >> 1, y >> 1, z >> 1, seed + 1) < 0.35 ? P.hideDeep : P.hideLo, x, y, z, seed + 2, 0.03));
const bone = (x, y, z, seed = 8020) => J(hash3(x, y, z, seed) < 0.18 ? P.boneLo : hash3(x, y, z, seed + 1) > 0.8 ? P.boneHi : P.bone, x, y, z, seed + 2, 0.025);
const copper = (x, y, z, seed = 8030) => J(hash3(x, y, z, seed) < 0.25 ? P.copperLo : hash3(x, y, z, seed + 1) > 0.75 ? P.copperHi : P.copper, x, y, z, seed + 2, 0.03);
/** Shaggy pelt for the collar and the rims. */
const pelt = (x, y, z, seed = 8040) => J(hash3(x, y >> 1, z, seed) < 0.35 ? P.hideDeep : hash3(x, y, z, seed + 1) > 0.8 ? P.hideLo : P.peltHi, x, y, z, seed + 2, 0.05);
/** A tusk along a curve: copper at the root, ivory with growth rings, bright at the point. */
const tusk = (t) => (t < 0.18 ? P.copper : t > 0.8 ? P.tuskHi : Math.floor(t * 12) % 3 === 0 ? P.tuskLo : P.tusk);

function herdkingHide(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => patch(x, y, z, 8100), { crown: 3.4, low: 2 });
      // A heavy brow of bone across the forehead, jutting over the face.
      for (let x = 4; x <= 15; x++) {
        const zf = Math.abs(x - 9.5) < 4 ? 17 : Math.abs(x - 9.5) < 5.5 ? 16 : 15;
        for (const r of [9, 10, 11, 12, 13]) {
          if ((r === 13 || r === 9) && Math.abs(x - 9.5) > 4) continue;
          set(x, rowY(r), zf, bone(x, r, zf, 8101));
        }
        set(x, rowY(9), zf + 1, J(P.boneLo, x, 9, zf, 8102, 0.03));
      }
      // The one eye, burning in a socket in the middle of it.
      for (const x of [8, 9, 10, 11]) for (const r of [10, 11, 12]) {
        const mid = (x === 9 || x === 10);
        set(x, rowY(r), 18, mid && r !== 12 ? (r === 11 ? P.eyeHi : P.eye) : mid ? P.eyeDeep : J(P.boneLo, x, r, 18, 8103, 0.03), mid);
      }
      for (const x of [9, 10]) set(x, rowY(11), 19, x === 9 ? P.pupil : P.eye, x !== 9);
      // Cheek flaps of hide, studded in copper, and a tusk curving up from each.
      for (const x of [2, 17]) {
        for (let r = 3; r <= 9; r++) for (let z = 8; z <= 14; z++) {
          if (r < 5 && z < 10) continue;
          set(x, rowY(r), z, (r === 6 && z % 3 === 0) ? P.copperHi : wound(x, r, z, 8104));
        }
        const s = x < 10 ? -1 : 1;
        hornCurve(set, [x + s * 0.3, rowY(4), 13], [x + s * 2.2, rowY(5), 19.5], [x + s * 1.4, rowY(12), 18.5], 1.7, tusk, 14);
      }
      // A seam of sinew over the crown and a row of knucklebones round the back of the cap.
      for (let z = 4; z <= 14; z++) {
        const top = rowY(12) + Math.round(3.4 * (1 - (((z + 0.5 - 10) / 8.1) ** 2) * 0.95));
        for (const x of [9, 10]) set(x, top + 1, z, z % 2 ? P.sinew : J(P.hideDeep, x, top, z, 8105, 0.03));
      }
      for (let x = 4; x <= 15; x += 2) { set(x, rowY(7), 2, bone(x, 7, 2, 8106)); set(x, rowY(8), 2, bone(x, 8, 2, 8107)); }
      for (const x of [1, 18]) for (let z = 5; z <= 7; z++) set(x, rowY(8), z, bone(x, 8, z, 8108));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => patch(x, y, z, 8110), 14);
      // Two straps cross on the breast, studded in copper, and meet at an amber eye in a ring of knucklebones.
      for (let y = 6; y <= 18; y++) {
        const a = Math.round(6 + ((18 - y) * 12) / 12);
        for (const x0 of [a, 25 - a - 1]) for (const x of [x0, x0 + 1]) {
          if (x < 5 || x > 20) continue;
          set(x, y, 15, y % 3 === 0 && x === x0 ? P.copperHi : wound(x, y, 15, 8111));
        }
      }
      for (let y = 9; y <= 15; y++) for (let x = 9; x <= 16; x++) {
        const d = Math.hypot(x - 12.5, y - 12);
        if (d > 3.6) continue;
        if (d > 2.2) set(x, y, 16, bone(x, y, 16, 8112));
        else set(x, y, 16, d < 1.2 ? P.eyeHi : P.eye, true);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        set(Math.round(12.5 + Math.cos(a) * 3.2 - 0.5), Math.round(12 + Math.sin(a) * 3.2), 17, P.boneHi);
      }
      // One strap runs on over the back, a row of knucklebones down the spine.
      for (let y = 6; y <= 18; y++) {
        const a = Math.round(6 + ((18 - y) * 12) / 12);
        for (const x of [a, a + 1]) set(x, y, 3, wound(x, y, 3, 8114));
        if (y % 3 !== 0) for (const x of [12, 13]) set(x, y, 2, bone(x, y, 2, 8115));
      }
      // A shaggy pelt over the shoulders.
      shoulderTop(set, 19, (x, y, z) => pelt(x, y, z, 8116));
      for (let x = 4; x <= 21; x++) for (const z of [3, 14]) {
        if (x > 8 && x < 17 && z === 14) continue;
        set(x, 18, z === 3 ? 3 : 15, pelt(x, 18, z, 8117));
        if (hash3(x, 0, z, 8118) > 0.45) set(x, 17, z === 3 ? 3 : 15, pelt(x, 17, z, 8119));
      }
      for (const x of [3, 22]) for (let z = 4; z <= 13; z++) set(x, 19, z, pelt(x, 19, z, 8120));
      // The kilt: strips of hide below the belt, front and back, a bone toggle at the foot of every other one.
      for (const z of [3, 15]) for (let x = 6; x <= 19; x++) {
        if (mod(x, 3) === 2) continue;
        const strip = Math.floor(x / 3);
        const len = 6 + Math.floor(hash3(strip, z, 0, 8121) * 4);
        for (let y = -1; y >= -len; y--) set(x, y, z, y === -len && strip % 2 === 0 ? bone(x, y, z, 8122) : strip % 2 ? patch(x, y, z, 8123) : wound(x, y, z, 8124));
      }
      for (const x of [3, 22]) for (let z = 5; z <= 12; z += 2) for (let y = -1; y >= -5; y--) set(x, y, z, wound(x, y, z, 8125));
    },
    paintArm(A, set) {
      limb(set, 6, 17, (x, y, z) => patch(x, y, z, 8130), 1, 12, 1, 12);
      // Bands of copper at wrist and elbow.
      for (const y of [7, 8, 16]) for (let x = 1; x <= 11; x++) for (let z = 1; z <= 11; z++) {
        if (x > 1 && x < 11 && z > 1 && z < 11) continue;
        set(x, y, z, y === 8 ? J(P.copperHi, x, y, z, 8131, 0.03) : copper(x, y, z, 8132));
      }
      box(set, 1, 1, 1, 12, 6, 12, (x, y, z) => wound(x, y, z, 8133));
      // A row of knucklebones over the fist.
      for (const x of [2, 5, 8]) for (const dx of [0, 1]) {
        for (const y of [3, 4, 5]) set(x + dx, y, 12, bone(x + dx, y, 12, 8134));
        set(x + dx, 4, 13, P.boneHi);
      }
      // The pauldron: three laps of hide over a rim of pelt, a tusk standing on it.
      for (let y = 18; y <= 28; y++) {
        const r = y < 22 ? 5 + (y - 18) * 0.75 : 8 - (y - 22) * 0.8;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          const d = Math.hypot(x - 6.5, z - 6.5);
          if (d > r || (d < r - 2 && y < 27)) continue;
          if (y === 18) { set(x, y, z, pelt(x, y, z, 8135)); continue; }
          const k = (y - 19) % 3;
          set(x, y, z, k === 0 ? J(P.hideDeep, x, y, z, 8136, 0.03) : k === 2 ? ((x + z) % 3 === 0 ? P.hidePale : J(P.hideHi, x, y, z, 8137, 0.03)) : J(P.hide, x, y, z, 8138, 0.04));
        }
      }
      hornCurve(set, [8, 26, 6.5], [13.5, 26, 6.5], [12.5, 29.4, 6.5], 1.9, tusk, 12);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => patch(x, y + 3, z, 8150), 1, 12, 1, 12);
        for (const y of [13, 23]) for (let x = 1; x <= 11; x++) for (let z = 1; z <= 11; z++) {
          if (x > 1 && x < 11 && z > 1 && z < 11) continue;
          set(x, y, z, copper(x, y, z, 8151));
        }
        // A shaggy band of pelt round the thigh, ragged along its foot.
        for (let x = 0; x <= 12; x++) for (let z = 0; z <= 12; z++) {
          if (x > 0 && x < 12 && z > 0 && z < 12) continue;
          for (const y of [20, 21, 22]) if (y > 20 || hash3(x, 0, z, 8149) > 0.4) set(x, y, z, pelt(x, y, z, 8148));
        }
        // A knucklebone for the knee cop: two lobes and a waist.
        for (let y = 13; y <= 17; y++) for (let x = 3; x <= 9; x++) {
          const d = Math.min(Math.hypot(x - 4.3, y - 15), Math.hypot(x - 7.7, y - 15));
          if (d > 2.1 && !(Math.abs(y - 15) < 1 && x > 4 && x < 8)) continue;
          set(x, y, 12, bone(x, y, 12, 8152));
          if (d < 1.2) set(x, y, 13, P.boneHi);
        }
      }
      if (flags.boots) {
        limb(set, 3, 11, (x, y, z) => wound(x, y, z, 8153), 1, 12, 1, 12);
        for (let x = 1; x <= 11; x++) for (let z = 1; z <= 11; z++) {
          if (x > 1 && x < 11 && z > 1 && z < 11) continue;
          set(x, 10, z, copper(x, 10, z, 8154));
          set(x, 11, z, pelt(x, 11, z, 8155));
        }
        box(set, 0, 0, 0, 13, 3, 14, (x, y, z) => (y === 0 ? J(P.hideDeep, x, y, z, 8156, 0.03) : wound(x, y + 1, z, 8157)));
        // Capped in bone at the toe.
        for (let x = 1; x <= 11; x++) for (let y = 0; y <= 3; y++) {
          if (y === 3 && (x < 3 || x > 9)) continue;
          for (const z of [13, 14]) set(x, y, z, y === 0 ? J(P.boneLo, x, y, z, 8158, 0.03) : bone(x, y, z, 8159));
        }
        for (let x = 3; x <= 9; x++) set(x, 1, 15, bone(x, 1, 15, 8160));
      }
    },
  };
}

/** The painter for the Herdking Hide set, given armorBeasts' shell helpers. */
export const giantArmor = (K) => ({
  cyclopsset: () => herdkingHide(K),
});

/** The set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const GIANT_COVER = {
  cyclopsset: {
    skin: (x, y, z) => patch(x, y, z, 8400),
    belt: (x, y, z, b) => (b ? ((x === 12 || x === 13) && (y === 2 || y === 3) ? P.eye : (x === 11 || x === 14) || y === 1 || y === 4 ? P.copperHi : P.copper) : y === 0 || y === 5 ? J(P.hideDeep, x, y, z, 8401, 0.03) : mod(x + z, 4) === 0 ? bone(x, y, z, 8402) : wound(x, y, z, 8403)),
  },
};
