import { hash3, jitter, mix, shade } from '../engine/voxel.js';
import { GIANT as P } from './weaponsGiant.js';

/**
 * Herdking Hide (cyclopsset): the armour made from the cyclopes of the Titan's Fold, painted on the hunter's
 * canvases (see armorBeasts.js for their layout) with the shell helpers that file hands in as `K`.
 *
 * Four materials, each kept to its own places. Sun-browned hide in broad stitched slabs makes the body of it; dark
 * shaggy pelt hangs wherever a piece ends (the mantle over the shoulders and down the back, the fringe of each
 * pauldron, the hem of the kilt, the cuff of each boot); old bone caps the high points (the skull of the helm, the
 * domes on the shoulders, the knees and the toes); and hammered copper bands every joint between them.
 *
 * The helm is the crown of a cyclops's skull over a neck guard of doubled hide: one amber eye burns in a copper
 * socket in the middle of the brow, a tusk sweeps up from each temple and a mane of pelt runs over the crown and
 * down the nape. Two studded straps cross the breast at a second eye; the kilt is a tabard of hide between dark
 * strips hemmed in fur.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const mod = (n, m) => ((n % m) + m) % m;

/**
 * Stitched hide: broad slabs ten wide and nine tall, laid like brickwork, each its own shade of brown. Every slab is
 * lit along its top and shadowed along its foot, where the next laps under it; the upright joints are laced shut with
 * a ladder of pale sinew, and the odd slab carries an old scar.
 */
function patch(x, y, z, seed = 8000) {
  const row = Math.floor((y + 99) / 9);
  const v = mod(y + 99, 9);
  const h = x + z + (row & 1) * 5;
  const u = mod(h, 10);
  const col = Math.floor(h / 10);
  // The lap: a line of shadow under each row.
  if (v === 0) return J(P.hideDeep, x, y, z, seed + 1, 0.03);
  // The upright joint: dark, with a stitch across it every other voxel.
  if (u === 0) return v % 2 === 0 ? J(mix(P.hidePale, P.hide, 0.72), x, y, z, seed, 0.03) : J(P.hideDeep, x, y, z, seed + 1, 0.03);
  const tone = hash3(col, row, 0, seed + 2);
  const base = tone < 0.3 ? mix(P.hide, P.hideLo, 0.5) : tone > 0.72 ? mix(P.hide, P.hideHi, 0.6) : P.hide;
  // A scar across one slab in five.
  if (hash3(col, row, 1, seed + 6) < 0.2 && u - v === 1 && u > 2 && u < 8) return J(shade(base, 0.72), x, y, z, seed + 7, 0.02);
  const lit = v === 8 ? 1.16 : v === 7 ? 1.07 : v === 1 ? 0.78 : v === 2 ? 0.9 : 1;
  return J(shade(base, lit * (u === 1 ? 0.9 : u === 9 ? 1.06 : 1)), x, y, z, seed + 4, 0.02);
}
/** Doubled hide, darker, wound in sinew on the slant: each turn of the binding casts a line of shadow under it. */
const wound = (x, y, z, seed = 8010) => {
  const k = mod(x + z + y * 2, 8);
  if (k === 0) return J(mix(P.hidePale, P.hideLo, 0.72), x, y, z, seed, 0.03);
  if (k === 7) return J(P.hideDeep, x, y, z, seed + 1, 0.03);
  return J(k === 1 ? shade(P.hideLo, 1.14) : P.hideLo, x, y, z, seed + 2, 0.025);
};
/** Bone, worn pale on top and yellowed below: `lit` runs 0 in a hollow to 1 on a high side. */
const bone = (x, y, z, seed = 8020, lit = 0.5) => {
  const n = lit + (hash3(x, y, z, seed) - 0.5) * 0.3;
  return J(n < 0.2 ? P.boneDeep : n < 0.5 ? P.boneLo : n > 0.9 ? P.boneHi : P.bone, x, y, z, seed + 2, 0.02);
};
/** Hammered copper: bright along the top of a band (`lit` 1), dull under it (0), a rivet where `stud` says so. */
const copper = (x, y, z, seed = 8030, lit = 0.5, stud = false) => (stud ? J(P.copperHi, x, y, z, seed, 0.02) : J(lit > 0.7 ? P.copperHi : lit < 0.3 || hash3(x, y, z, seed) < 0.14 ? P.copperLo : P.copper, x, y, z, seed + 2, 0.03));
/** The pelt of the herd beasts: near black at the root, brown along the hair, a few strands bleached at the tips. */
const FUR = { deep: 0x2c1f17, mid: 0x46301f, hi: 0x624429, tip: 0xa8875a };
/** Shaggy pelt in strands two voxels long: `tip` runs 0 at the root of the hair to 1 at its ends. */
const pelt = (x, y, z, seed = 8040, tip = 0.5) => {
  const n = tip + (hash3(x, y >> 1, z, seed) - 0.5) * 0.4;
  return J(n < 0.3 ? FUR.deep : n < 0.7 ? FUR.mid : n < 1 ? FUR.hi : FUR.tip, x, y, z, seed + 2, 0.03);
};
/** A tusk along a curve: copper at the root with a bright lip, ivory with growth rings, bright at the point. */
const tusk = (t) => (t < 0.12 ? P.copper : t < 0.2 ? P.copperHi : t > 0.8 ? P.tuskHi : Math.floor(t * 12) % 3 === 0 ? P.tuskLo : P.tusk);

/** A band round a limb at row y (the shell's outer ring from a to b): fn(x, z) colours it. */
function ringRow(set, y, a, b, fn) {
  for (let x = a; x <= b; x++) for (let z = a; z <= b; z++) {
    if (x > a && x < b && z > a && z < b) continue;
    const c = fn(x, z);
    if (c != null) set(x, y, z, c);
  }
}

function herdkingHide(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      const R0 = rowY(0);
      // The crown of a cyclops's skull over a neck guard of doubled hide, a band of riveted copper between them and a
      // roll of pelt along the foot.
      capShell(set, rowY, (x, y, z) => {
        const r = y - R0;
        if (r >= 10) {
          // Sutures wander across the old bone; it is paler toward the crown.
          const suture = z === 8 + (x & 1) || (z < 8 && (x === 6 || x === 13) && r < 13);
          return suture ? J(P.boneDeep, x, y, z, 8100, 0.02) : bone(x, y, z, 8101, 0.3 + (r - 10) / 7);
        }
        if (r === 9) return copper(x, y, z, 8121, 0.9, mod(x + z, 3) === 0);
        if (r === 8) return copper(x, y, z, 8122, 0.2);
        if (r <= 2) return pelt(x, y, z, 8108, 0.7);
        return wound(x, y, z, 8104);
      }, { crown: 3.4, low: 2 });
      for (let x = 5; x <= 14; x++) for (const r of [2, 3]) set(x, rowY(r), 2, pelt(x, r, 2, 8108, r === 2 ? 0.85 : 0.4));
      // A heavy brow of bone across the forehead, jutting over the face: pale along its crest, yellowed under the lip.
      for (let x = 4; x <= 15; x++) {
        const far = Math.abs(x - 9.5);
        const zf = far < 4 ? 17 : far < 5.5 ? 16 : 15;
        for (const r of [10, 11, 12, 13]) {
          if (r === 13 && far > 4) continue;
          set(x, rowY(r), zf, bone(x, r, zf, 8101, (r - 9.5) / 4));
        }
        // The ridge over the eyes of the one who wears it, shadowed beneath.
        set(x, rowY(10), zf + 1, bone(x, 10, zf, 8102, 0.75));
        set(x, rowY(9), zf + 1, J(P.boneLo, x, 9, zf, 8102, 0.03));
        set(x, rowY(9), zf, J(P.boneDeep, x, 9, zf, 8102, 0.03));
        // A crack or two in the old bone.
        if (x === 5 || x === 13) set(x, rowY(x === 5 ? 12 : 11), zf, J(P.boneDeep, x, 12, zf, 8102, 0.02));
      }
      // The one eye, burning in a socket ringed in copper in the middle of it: the focal point of the whole set.
      for (let x = 7; x <= 12; x++) for (let r = 9; r <= 14; r++) {
        const dx = x - 9.5, dy = r - 11.5;
        const d = Math.hypot(dx, dy);
        if (d > 3.3) continue;
        if (d < 1) set(x, rowY(r), 18, P.pupil);
        else if (d < 2) set(x, rowY(r), 18, dy > 1 ? P.eyeHi : dy < -1 ? P.eyeDeep : P.eye, true);
        else set(x, rowY(r), 18, copper(x, r, 18, 8103, dy > 1 ? 0.9 : dy < -1 ? 0.1 : 0.5));
      }
      // Cheek guards of doubled hide, edged in copper down the front, a copper boss on each.
      for (const x of [2, 17]) {
        for (let r = 2; r <= 7; r++) for (let z = 8; z <= 14; z++) {
          if (r < 4 && z < 11 - (r - 2)) continue;
          const c = z === 14 ? copper(x, r, z, 8105, r === 7 ? 0.9 : 0.45) : r === 2 || (r === 3 && z === 10) ? J(P.hideDeep, x, r, z, 8104, 0.03) : wound(x, r, z, 8104);
          set(x, rowY(r), z, c);
        }
        const o = x < 10 ? x - 1 : x + 1;
        for (const [r, z] of [[5, 11], [6, 11], [5, 10], [6, 10]]) set(o, rowY(r), z, r === 6 ? P.copperHi : P.copper);
      }
      // A tusk sweeps up from each temple, rooted in a copper socket.
      for (const s of [-1, 1]) {
        const X = (x) => (s < 0 ? x : 19 - x);
        hornCurve(set, [X(2.6), rowY(9), 9.5], [X(-1.6), rowY(11), 10.5], [X(0.9), rowY(17), 13.5], 2.6, tusk, 14);
      }
      // A mane of pelt along the seam over the crown, tallest at the top of the skull, falling down the nape.
      for (let z = 3; z <= 14; z++) {
        const d2 = ((z + 0.5 - 10) / 8.1) ** 2;
        const top = rowY(12) + Math.round(3.4 * (1 - d2 * 0.95) * (1 - d2 * 0.3));
        const h = z >= 13 ? 1 : z >= 11 || z <= 4 ? 2 : 3;
        for (const x of [9, 10]) for (let k = 1; k <= h; k++) set(x, top + k, z, pelt(x, top + k, z, 8106, k === h ? 0.95 : 0.3));
        if (z < 13) for (const x of [8, 11]) set(x, top + (z > 4 && z < 11 ? 1 : 0), z, pelt(x, top, z, 8106, 0.25));
      }
      for (let r = 4; r <= 13; r++) for (const x of [9, 10]) {
        set(x, rowY(r), 2, pelt(x, r, 2, 8107, r < 6 ? 0.9 : 0.4));
        if (r >= 6 && r <= 11) set(x, rowY(r), 1, pelt(x, r, 1, 8107, 0.6));
      }
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => patch(x, y, z, 8110), 14);
      // Two straps of doubled hide cross on the breast: dark along both edges, studded in copper down the middle, and
      // buckled where they come over the ribs.
      for (let y = 6; y <= 17; y++) {
        const a = Math.round(5 + ((18 - y) * 13) / 12);
        for (const x0 of [a, 25 - a - 2]) for (let k = 0; k < 3; k++) {
          const x = x0 + k;
          if (x < 5 || x > 20) continue;
          const mid = k === 1;
          const buckle = y === 7 || y === 8;
          set(x, y, 15, buckle ? copper(x, y, 15, 8111, y === 8 ? 0.9 : 0.3, mid && y === 8) : mid ? (y % 4 === 2 ? P.copperHi : J(P.hideLo, x, y, 15, 8111, 0.03)) : J(P.hideDeep, x, y, 15, 8111, 0.03));
        }
      }
      // They meet at the eye: amber, slit-pupilled, in a socket of bone inside a ring of hammered copper.
      for (let y = 7; y <= 17; y++) for (let x = 7; x <= 18; x++) {
        const d = Math.hypot(x - 12.5, y - 12);
        if (d > 4.7) continue;
        if (d > 3.6) set(x, y, 15, copper(x, y, 15, 8113, (y - 7) / 10, mod(Math.round(Math.atan2(y - 12, x - 12.5) * 4), 4) === 0));
        else if (d > 2.2) set(x, y, 16, bone(x, y, 16, 8112, (y - 8) / 8));
        else if (x === 12 && Math.abs(y - 12) <= 1) set(x, y, 16, P.pupil);
        else set(x, y, 16, d < 1.2 ? P.eyeHi : y < 11 ? P.eyeDeep : P.eye, true);
      }
      // The flanks are laced shut with a thong, criss-cross, from the belt to the arm.
      for (const x of [3, 22]) for (let y = 6; y <= 14; y++) {
        const k = mod(y, 4);
        const thong = J(k === 0 ? P.hidePale : P.hideDeep, x, y, 8, 8126, 0.03);
        set(x, y, 7 + (k < 3 ? k : 1), thong);
        set(x, y, 10 - (k < 3 ? k : 1), thong);
      }
      // A mantle of shaggy pelt over the shoulders. In front it is a collar four rows deep, ragged along its foot...
      shoulderTop(set, 19, (x, y, z) => pelt(x, y, z, 8116, 0.35));
      for (let x = 4; x <= 21; x++) {
        const far = Math.abs(x - 12.5);
        const foot = 16 - (far > 5 ? 1 : 0) - (hash3(x, 0, 15, 8118) > 0.5 ? 1 : 0);
        for (let y = 18; y >= foot; y--) set(x, y, 15, pelt(x, y, 15, 8117, y === foot ? 0.95 : y === 18 ? 0.2 : 0.5));
      }
      for (const x of [3, 22]) for (let z = 4; z <= 13; z++) for (let y = 19; y >= 16 - (z % 2); y--) set(x, y, z, pelt(x, y, z, 8120, y < 17 ? 0.9 : 0.4));
      // ...and behind it falls to a point between the shoulder blades, a darker stripe down the spine of the beast it
      // was cut from.
      for (let x = 4; x <= 21; x++) {
        const far = Math.abs(x - 12.5) / 8.5;
        const foot = 18 - Math.round(4 + 6.5 * (1 - far ** 1.4)) + (hash3(x, 0, 3, 8119) > 0.6 ? 1 : 0);
        for (let y = 18; y >= foot; y--) {
          const stripe = Math.abs(x - 12.5) < 1.5;
          const c = pelt(x, y, 3, 8119, y <= foot + 1 ? 0.95 : stripe ? 0.05 : 0.2 + (18 - y) * 0.04);
          set(x, y, 3, c);
          if (y >= 18 || (stripe && y > foot + 1)) set(x, y, 2, pelt(x, y, 2, 8119, stripe ? 0.15 : 0.5));
        }
      }
      // Below the pelt a strap runs round the small of the back through a ring of copper.
      for (let x = 5; x <= 20; x++) for (const y of [6, 7]) set(x, y, 3, x % 4 === 1 && y === 7 ? P.copperHi : y === 7 ? J(P.hideLo, x, y, 3, 8114, 0.03) : J(P.hideDeep, x, y, 3, 8114, 0.03));
      for (let x = 11; x <= 14; x++) for (let y = 5; y <= 8; y++) {
        if ((x === 11 || x === 14) && (y === 5 || y === 8)) continue;
        const rim = x === 11 || x === 14 || y === 5 || y === 8;
        set(x, y, 2, rim ? copper(x, y, 2, 8115, y === 8 ? 0.9 : y === 5 ? 0.1 : 0.5) : bone(x, y, 2, 8115, y === 7 ? 0.8 : 0.4));
      }
      // The kilt, front and back: a tabard of hide hung from copper rivets, bound along its edges and weighted with a
      // knucklebone, between strips of doubled hide hemmed in fur.
      for (const z of [3, 15]) {
        for (let x = 9; x <= 16; x++) for (let y = -1; y >= -10; y--) {
          if ((y === -10 && (x < 11 || x > 14)) || (y === -9 && (x === 9 || x === 16))) continue;
          const side = x === 9 || x === 16 || y === -10 || (y === -9 && (x === 10 || x === 15)) || (y === -8 && (x === 9 || x === 16));
          let c;
          if (y === -1) c = copper(x, y, z, 8121, 0.9, x % 2 === 0);
          else if (side) c = J(P.hideDeep, x, y, z, 8123, 0.03);
          else if ((x === 10 || x === 15) && mod(y, 3) === 0) c = P.copperHi;
          else c = J(shade(mix(P.hide, P.hideHi, 0.5), y === -2 ? 1.12 : 1 + y * 0.022), x, y, z, 8123, 0.025);
          set(x, y, z, c);
        }
        for (const x of [12, 13]) { set(x, -10, z === 3 ? 2 : 16, bone(x, -10, z, 8122, 0.9)); set(x, -11, z === 3 ? 2 : 16, bone(x, -11, z, 8122, 0.3)); }
        for (const x of [5, 6, 7, 18, 19, 20]) {
          const len = x === 5 || x === 20 ? 6 : 7;
          for (let y = -1; y >= -len - 1; y--) {
            if (y < -len && hash3(x, 0, z, 8124) < 0.4) continue;
            set(x, y, z, y === -1 ? (x === 6 || x === 19 ? P.copperHi : P.copper) : y <= -len + 1 ? pelt(x, y, z, 8125, y < -len ? 0.95 : 0.5) : wound(x, y, z, 8124));
          }
        }
      }
      for (const x of [3, 22]) for (let z = 5; z <= 12; z++) for (let y = -1; y >= -6; y--) {
        if (y === -6 && z % 2) continue;
        set(x, y, z, y === -1 ? (z % 3 === 0 ? P.copperHi : P.copper) : y <= -5 ? pelt(x, y, z, 8125, y === -6 ? 0.95 : 0.5) : wound(x, y, z, 8125));
      }
    },
    paintArm(A, set) {
      // A bracer of doubled hide, banded in copper at wrist and elbow: riveted, bright along the top, dull beneath.
      limb(set, 6, 17, (x, y, z) => wound(x, y, z, 8130), 1, 12, 1, 12);
      ringRow(set, 8, 1, 11, (x, z) => copper(x, 8, z, 8131, 0.9));
      ringRow(set, 7, 1, 11, (x, z) => copper(x, 7, z, 8132, 0.2, (x + z) % 4 === 0));
      ringRow(set, 16, 1, 11, (x, z) => copper(x, 16, z, 8132, 0.9, (x + z) % 4 === 0));
      ringRow(set, 15, 1, 11, (x, z) => copper(x, 15, z, 8132, 0.15));
      // A plate of bone over the forearm, riveted at its corners, a groove worn down the middle of it.
      for (let y = 10; y <= 14; y++) for (let x = 3; x <= 9; x++) {
        const corner = (y === 10 || y === 14) && (x === 3 || x === 9);
        set(x, y, 12, corner ? P.copperHi : x === 6 && y > 10 && y < 14 ? J(P.boneDeep, x, y, 12, 8139, 0.02) : bone(x, y, 12, 8139, y === 14 ? 0.6 : y === 10 ? 0.1 : 0.36));
      }
      box(set, 1, 1, 1, 12, 6, 12, (x, y, z) => wound(x, y, z, 8133));
      // A row of knucklebones over the fist, each rounded and worn pale on top.
      for (const x of [2, 5, 8]) for (const dx of [0, 1]) {
        for (const y of [3, 4, 5]) set(x + dx, y, 12, bone(x + dx, y, 12, 8134, (y - 2.5) / 5));
        set(x + dx, 4, 13, bone(x + dx, 4, 13, 8134, 0.6));
      }
      // The pauldron: a dome of bone (the cap of a giant's knee) seated on a band of copper over a fringe of pelt,
      // a copper-rooted tusk standing on it.
      for (let y = 18; y <= 28; y++) {
        const r = y <= 20 ? 6.6 + (y - 18) * 0.25 : y <= 22 ? 7.5 : 7.3 * Math.sqrt(1 - ((y - 22) / 6.6) ** 2);
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          const d = Math.hypot(x - 6.5, z - 6.5);
          if (d > r || (d < r - 2.3 && y < 27)) continue;
          const ang = Math.atan2(z - 6.5, x - 6.5);
          if (y <= 20) {
            if (y === 18 && hash3(x, 0, z, 8135) < 0.45) continue;
            set(x, y, z, pelt(x, y, z, 8135, y === 18 ? 0.95 : y === 19 ? 0.6 : 0.2));
          } else if (y <= 22) set(x, y, z, copper(x, y, z, 8136, y === 22 ? 0.9 : 0.15, y === 21 && d > r - 1.1 && mod(Math.round(ang * 3.2), 3) === 0));
          else {
            // Grooves run down the dome from its crown, and its lip is yellowed where it meets the copper.
            const groove = y < 27 && d > r - 1.3 && mod(Math.round((ang + 4) * 2.55), 4) === 0;
            set(x, y, z, groove ? J(P.boneDeep, x, y, z, 8137, 0.02) : bone(x, y, z, 8138, y === 23 ? 0.2 : 0.3 + (y - 23) * 0.11));
          }
        }
      }
      hornCurve(set, [9.5, 25, 6.5], [13.6, 25.5, 6.5], [12.8, 29.6, 6.5], 2, (t) => (t < 0.3 ? P.copper : t < 0.4 ? P.copperHi : tusk(t)), 12);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => patch(x, y + 3, z, 8150), 1, 12, 1, 12);
        ringRow(set, 13, 1, 11, (x, z) => copper(x, 13, z, 8151, 0.9, (x + z) % 4 === 0));
        ringRow(set, 12, 1, 11, (x, z) => copper(x, 12, z, 8151, 0.15));
        // A knucklebone for the knee cop: two lobes and a waist, seated in a plate of doubled hide bound in copper.
        for (let y = 13; y <= 19; y++) for (let x = 2; x <= 10; x++) {
          const corner = (y === 13 || y === 19) && (x === 2 || x === 10);
          if (corner) continue;
          if (y === 13 || y === 19 || x === 2 || x === 10) { set(x, y, 12, copper(x, y, 12, 8153, y === 19 ? 0.9 : y === 13 ? 0.1 : 0.5)); continue; }
          const d = Math.min(Math.hypot(x - 4.3, y - 16), Math.hypot(x - 7.7, y - 16));
          if (d > 2.1 && !(Math.abs(y - 16) < 1 && x > 4 && x < 8)) { set(x, y, 12, J(P.hideDeep, x, y, 12, 8153, 0.03)); continue; }
          set(x, y, 12, bone(x, y, 12, 8152, 0.3));
          set(x, y, 13, bone(x, y, 13, 8152, (y - 13.5) / 5));
          if (d < 1.2) set(x, y, 14, bone(x, y, 14, 8152, 0.95));
        }
      }
      if (flags.boots) {
        limb(set, 3, 11, (x, y, z) => wound(x, y, z, 8153), 1, 12, 1, 12);
        ringRow(set, 4, 1, 11, (x, z) => copper(x, 4, z, 8154, 0.7, (x + z) % 4 === 0));
        // A deep cuff of pelt at the top of the boot, ragged along its foot.
        for (const y of [8, 9, 10, 11]) ringRow(set, y, 0, 12, (x, z) => (y === 8 && hash3(x, 2, z, 8155) < 0.5 ? null : pelt(x, y, z, 8155, y === 8 ? 0.95 : y === 9 ? 0.6 : 0.25)));
        // A splint of bone down the shin, laced on.
        for (let y = 5; y <= 8; y++) for (const x of [5, 6, 7]) set(x, y, 12, y === 6 && x !== 6 ? J(P.hideDeep, x, y, 12, 8161, 0.03) : bone(x, y, 12, 8161, x === 6 ? 0.85 : 0.3));
        box(set, 0, 0, 0, 13, 3, 14, (x, y, z) => (y === 0 ? J(P.hideDeep, x, y, z, 8156, 0.03) : wound(x, y + 1, z, 8157)));
        // Capped in bone at the toe, three stubs of tusk for claws.
        for (let x = 1; x <= 11; x++) for (let y = 0; y <= 3; y++) {
          if (y === 3 && (x < 3 || x > 9)) continue;
          for (const z of [13, 14]) set(x, y, z, y === 0 ? J(P.boneDeep, x, y, z, 8158, 0.03) : bone(x, y, z, 8159, y / 3));
        }
        for (let x = 3; x <= 9; x++) set(x, 1, 15, x % 3 === 0 ? P.tuskHi : bone(x, 1, 15, 8160, 0.4));
        for (const x of [3, 6, 9]) set(x, 0, 15, J(P.tuskLo, x, 0, 15, 8160, 0.02));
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
    // A broad belt of doubled hide, studded in copper, clasped with a knucklebone in a copper frame.
    belt: (x, y, z, b) => (b ? ((x === 12 || x === 13) && (y === 2 || y === 3) ? (y === 3 ? P.boneHi : P.boneLo) : y === 4 ? P.copperHi : y === 1 ? P.copperLo : P.copper) : y === 0 || y === 5 ? J(P.hideDeep, x, y, z, 8401, 0.03) : y === 3 && mod(x + z, 3) === 0 ? P.copperHi : y === 4 ? J(shade(P.hideLo, 1.15), x, y, z, 8403, 0.03) : J(P.hideLo, x, y, z, 8403, 0.03)),
  },
};
