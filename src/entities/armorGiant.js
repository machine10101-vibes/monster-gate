import { hash3, jitter, mix, shade } from '../engine/voxel.js';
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
 * Stitched hide: slabs eight wide and seven tall, laid like brickwork, each its own shade of brown. Every slab is lit
 * along its top and shadowed along its foot, where the next laps under it; the upright joints are laced shut with a
 * ladder of pale sinew, and the odd slab carries an old scar.
 */
function patch(x, y, z, seed = 8000) {
  const row = Math.floor((y + 98) / 7);
  const v = mod(y + 98, 7);
  const h = x + z + (row & 1) * 4;
  const u = mod(h, 8);
  const col = Math.floor(h / 8);
  // The lap: a line of shadow under each row.
  if (v === 0) return J(P.hideDeep, x, y, z, seed + 1, 0.03);
  // The upright joint: dark, with a stitch across it every other voxel.
  if (u === 0) return v === 2 || v === 4 ? J(mix(P.hidePale, P.hide, 0.6), x, y, z, seed, 0.03) : J(P.hideDeep, x, y, z, seed + 1, 0.03);
  const tone = hash3(col, row, 0, seed + 2);
  const base = tone < 0.3 ? P.hideLo : tone > 0.7 ? P.hideHi : P.hide;
  if ((u === 1 || u === 7) && (v === 2 || v === 4)) return J(shade(base, 0.8), x, y, z, seed + 5, 0.02);
  // A scar across one slab in six.
  if (hash3(col, row, 1, seed + 6) < 0.17 && u - v === 1 && u > 1 && u < 7) return J(shade(base, 0.7), x, y, z, seed + 7, 0.02);
  const lit = v === 6 ? 1.14 : v === 5 ? 1.05 : v === 1 ? 0.82 : v === 2 ? 0.93 : 1;
  return J(shade(base, lit * (u === 1 ? 0.92 : u === 7 ? 1.05 : 1)), x, y, z, seed + 4, 0.022);
}
/** Doubled hide, darker, wound in sinew on the slant: each turn of the binding casts a line of shadow under it. */
const wound = (x, y, z, seed = 8010) => {
  const k = mod(x + z + y * 2, 8);
  if (k === 0) return J(mix(P.hidePale, P.hide, 0.35), x, y, z, seed, 0.03);
  if (k === 6 || k === 7) return J(P.hideDeep, x, y, z, seed + 1, 0.03);
  return J(k === 1 ? shade(P.hideLo, 1.12) : P.hideLo, x, y, z, seed + 2, 0.03);
};
/** Bone, worn pale on top and yellowed below: `lit` runs 0 in a hollow to 1 on a high side. */
const bone = (x, y, z, seed = 8020, lit = 0.5) => {
  const n = lit + (hash3(x, y, z, seed) - 0.5) * 0.5;
  return J(n < 0.22 ? P.boneDeep : n < 0.56 ? P.boneLo : n > 0.92 ? P.boneHi : P.bone, x, y, z, seed + 2, 0.02);
};
/** Hammered copper: bright along the top of a band (`lit` 1), dull under it (0), a rivet where `stud` says so. */
const copper = (x, y, z, seed = 8030, lit = 0.5, stud = false) => (stud ? J(P.copperHi, x, y, z, seed, 0.02) : J(lit > 0.7 ? P.copperHi : lit < 0.3 || hash3(x, y, z, seed) < 0.18 ? P.copperLo : P.copper, x, y, z, seed + 2, 0.03));
/** Shaggy pelt for the collar and the rims: dark at the root, paler at the tips of the hair. */
const pelt = (x, y, z, seed = 8040, tip = 0.5) => {
  const n = tip + (hash3(x, y >> 1, z, seed) - 0.5) * 0.7;
  return J(n < 0.3 ? P.hideDeep : n > 0.72 ? P.peltHi : P.pelt, x, y, z, seed + 2, 0.05);
};
/** A tusk along a curve: copper at the root with a bright lip, ivory with growth rings, bright at the point. */
const tusk = (t) => (t < 0.12 ? P.copper : t < 0.2 ? P.copperHi : t > 0.8 ? P.tuskHi : Math.floor(t * 12) % 3 === 0 ? P.tuskLo : P.tusk);
/** Ochre paint, as the cyclopes daub it on bone and hide. It does not glow. */
const ochre = (x, y, z, seed = 8050) => J(hash3(x, y, z, seed) < 0.3 ? P.copperLo : P.eyeDeep, x, y, z, seed + 1, 0.03);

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
      capShell(set, rowY, (x, y, z) => patch(x, y, z, 8100), { crown: 3.4, low: 2 });
      // A heavy brow of bone across the forehead, jutting over the face: pale along its crest, yellowed under the lip.
      for (let x = 4; x <= 15; x++) {
        const zf = Math.abs(x - 9.5) < 4 ? 17 : Math.abs(x - 9.5) < 5.5 ? 16 : 15;
        for (const r of [9, 10, 11, 12, 13]) {
          if ((r === 13 || r === 9) && Math.abs(x - 9.5) > 4) continue;
          // Two strokes of ochre fan out from the eye on each side, like lashes.
          const lash = (r === 11 && (x === 6 || x === 13)) || (r === 12 && (x === 5 || x === 14)) || (r === 10 && (x === 5 || x === 14));
          set(x, rowY(r), zf, lash ? ochre(x, r, zf, 8109) : bone(x, r, zf, 8101, (r - 8) / 5));
        }
        set(x, rowY(9), zf + 1, J(P.boneLo, x, 9, zf, 8102, 0.03));
        // A crack or two in the old bone.
        if (x === 7 || x === 12) set(x, rowY(x === 7 ? 12 : 10), zf, J(P.boneDeep, x, 12, zf, 8102, 0.02));
      }
      // The one eye, burning in a socket rimmed in copper in the middle of it.
      for (const x of [8, 9, 10, 11]) for (const r of [10, 11, 12]) {
        const mid = (x === 9 || x === 10);
        set(x, rowY(r), 18, mid && r !== 12 ? (r === 11 ? P.eyeHi : P.eye) : mid ? P.eyeDeep : copper(x, r, 18, 8103, r === 12 ? 0.9 : 0.4), mid);
      }
      for (const x of [9, 10]) { set(x, rowY(13), 18, copper(x, 13, 18, 8103, 0.9)); set(x, rowY(9), 18, copper(x, 9, 18, 8103, 0.1)); }
      for (const x of [9, 10]) set(x, rowY(11), 19, x === 9 ? P.pupil : P.eye, x !== 9);
      // A band of copper round the cap at the brow line, riveted, bright along its top.
      for (let z = 4; z <= 14; z++) for (const x of [2, 17]) {
        set(x, rowY(10), z, copper(x, 10, z, 8121, 0.9, z % 3 === 0));
        set(x, rowY(9), z, copper(x, 9, z, 8122, 0.2));
      }
      for (let x = 4; x <= 15; x++) { set(x, rowY(10), 2, copper(x, 10, 2, 8123, 0.9, x % 3 === 0)); set(x, rowY(9), 2, copper(x, 9, 2, 8124, 0.2)); }
      // Cheek flaps of doubled hide, edged and studded in copper, and a tusk curving up from each.
      for (const x of [2, 17]) {
        for (let r = 3; r <= 8; r++) for (let z = 8; z <= 14; z++) {
          if (r < 5 && z < 10) continue;
          const edge = r === 3 || z === 14 || (r === 4 && z === 10);
          set(x, rowY(r), z, edge ? J(P.hideDeep, x, r, z, 8104, 0.03) : (r === 6 && z % 3 === 0) ? P.copperHi : wound(x, r, z, 8104));
        }
        const s = x < 10 ? -1 : 1;
        hornCurve(set, [x + s * 0.3, rowY(4), 13], [x + s * 2.2, rowY(5), 19.5], [x + s * 1.4, rowY(12), 18.5], 1.7, tusk, 14);
      }
      // A crest of knucklebones laced along the seam over the crown, tallest at the brow.
      for (let z = 4; z <= 14; z++) {
        const top = rowY(12) + Math.round(3.4 * (1 - (((z + 0.5 - 10) / 8.1) ** 2) * 0.95));
        const k = mod(z, 3);
        for (const x of [9, 10]) {
          if (k === 0) { set(x, top + 1, z, x === 9 ? P.sinew : J(P.hideDeep, x, top, z, 8105, 0.03)); continue; }
          set(x, top + 1, z, bone(x, top, z, 8105, 0.35));
          set(x, top + 2, z, bone(x, top, z, 8105, 0.8));
          if (z >= 10 && k === 1) set(x, top + 3, z, bone(x, top, z, 8105, 0.95));
        }
      }
      // A row of knucklebones strung round the back of the cap, under the band.
      for (let x = 4; x <= 15; x += 3) for (const dx of [0, 1]) { set(x + dx, rowY(7), 2, bone(x + dx, 7, 2, 8106, 0.3)); set(x + dx, rowY(8), 2, bone(x + dx, 8, 2, 8107, 0.8)); }
      for (let x = 6; x <= 15; x += 3) set(x, rowY(8), 2, J(P.hideDeep, x, 8, 2, 8107, 0.03));
      for (const x of [1, 18]) for (let z = 5; z <= 7; z++) set(x, rowY(7), z, bone(x, 7, z, 8108, z === 6 ? 0.9 : 0.4));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => patch(x, y, z, 8110), 14);
      // Two straps of doubled hide cross on the breast: dark along both edges, studded in copper down the middle, and
      // buckled where they come over the ribs.
      for (let y = 6; y <= 18; y++) {
        const a = Math.round(5 + ((18 - y) * 13) / 12);
        for (const [x0, flip] of [[a, false], [25 - a - 2, true]]) for (let k = 0; k < 3; k++) {
          const x = x0 + k;
          if (x < 5 || x > 20) continue;
          const mid = k === 1;
          const buckle = !flip && (y === 8 || y === 9);
          set(x, y, 15, buckle ? copper(x, y, 15, 8111, y === 9 ? 0.9 : 0.4, mid && y === 9) : mid ? (y % 3 === 0 ? P.copperHi : J(P.hideLo, x, y, 15, 8111, 0.03)) : J(P.hideDeep, x, y, 15, 8111, 0.03));
        }
      }
      // They meet at the eye: amber, slit-pupilled, in a socket of bone inside a ring of hammered copper.
      for (let y = 7; y <= 17; y++) for (let x = 7; x <= 18; x++) {
        const d = Math.hypot(x - 12.5, y - 12);
        if (d > 4.7) continue;
        if (d > 3.6) set(x, y, 15, copper(x, y, 15, 8113, (y - 7) / 10, mod(Math.round(Math.atan2(y - 12, x - 12.5) * 4), 4) === 0));
        else if (d > 2.2) set(x, y, 16, bone(x, y, 16, 8112, (y - 8) / 8));
        else if (x === 12 && Math.abs(y - 12) <= 1) set(x, y, 16, P.pupil);
        else set(x, y, 16, d < 1.2 ? P.eyeHi : P.eye, true);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        set(Math.round(12.5 + Math.cos(a) * 3.2 - 0.5), Math.round(12 + Math.sin(a) * 3.2), 17, bone(i, 0, 17, 8112, 0.85));
      }
      // Both straps cross again over the back, and a row of knucklebones runs down the spine between them.
      for (let y = 6; y <= 18; y++) {
        const a = Math.round(5 + ((18 - y) * 13) / 12);
        for (const x0 of [a, 25 - a - 2]) for (let k = 0; k < 3; k++) {
          const x = x0 + k;
          if (x < 5 || x > 20) continue;
          set(x, y, 3, k === 1 ? (y % 3 === 0 ? P.copperHi : J(P.hideLo, x, y, 3, 8114, 0.03)) : J(P.hideDeep, x, y, 3, 8114, 0.03));
        }
        if (y % 3 !== 0) for (const x of [12, 13]) set(x, y, 2, bone(x, y, 2, 8115, y % 3 === 2 ? 0.85 : 0.35));
      }
      // The flanks are laced shut with a thong, criss-cross, from the belt to the arm.
      for (const x of [3, 22]) for (let y = 6; y <= 16; y++) {
        const k = mod(y, 4);
        const thong = J(k === 0 ? P.hidePale : P.hideDeep, x, y, 8, 8126, 0.03);
        set(x, y, 7 + (k < 3 ? k : 1), thong);
        set(x, y, 10 - (k < 3 ? k : 1), thong);
      }
      // A shaggy pelt over the shoulders, its hair hanging ragged over the breast and the back.
      shoulderTop(set, 19, (x, y, z) => pelt(x, y, z, 8116, 0.75));
      for (let x = 4; x <= 21; x++) for (const z of [3, 14]) {
        if (x > 8 && x < 17 && z === 14) continue;
        set(x, 18, z === 3 ? 3 : 15, pelt(x, 18, z, 8117, 0.5));
        if (hash3(x, 0, z, 8118) > 0.45) set(x, 17, z === 3 ? 3 : 15, pelt(x, 17, z, 8119, 0.2));
      }
      for (const x of [3, 22]) for (let z = 4; z <= 13; z++) { set(x, 19, z, pelt(x, 19, z, 8120, 0.8)); if (z % 2) set(x, 18, z, pelt(x, 18, z, 8120, 0.3)); }
      // The kilt: strips of hide below the belt, front and back, each hung from a copper rivet, lit down one edge,
      // and every other one weighted with a knucklebone.
      for (const z of [3, 15]) for (let x = 6; x <= 19; x++) {
        if (mod(x, 3) === 2) continue;
        const strip = Math.floor(x / 3);
        const len = 6 + Math.floor(hash3(strip, z, 0, 8121) * 4);
        const lead = mod(x, 3) === 0;
        for (let y = -1; y >= -len; y--) {
          let c;
          if (y === -1) c = lead ? P.copperHi : P.copper;
          else if (y === -len && strip % 2 === 0) c = bone(x, y, z, 8122, 0.6);
          else if (y === -len) c = J(P.hideDeep, x, y, z, 8123, 0.03);
          else c = strip % 2 ? J(shade(lead ? P.hideHi : P.hide, 1 - (-y / len) * 0.18), x, y, z, 8123, 0.03) : wound(x, y, z, 8124);
          set(x, y, z, c);
        }
      }
      for (const x of [3, 22]) for (let z = 5; z <= 12; z += 2) for (let y = -1; y >= -5; y--) set(x, y, z, y === -1 ? P.copper : y === -5 ? J(P.hideDeep, x, y, z, 8125, 0.03) : wound(x, y, z, 8125));
    },
    paintArm(A, set) {
      limb(set, 6, 17, (x, y, z) => patch(x, y, z, 8130), 1, 12, 1, 12);
      // Bands of copper at wrist and elbow: riveted, bright along the top, dull beneath.
      ringRow(set, 8, 1, 11, (x, z) => copper(x, 8, z, 8131, 0.9));
      ringRow(set, 7, 1, 11, (x, z) => copper(x, 7, z, 8132, 0.3, (x + z) % 4 === 0));
      ringRow(set, 16, 1, 11, (x, z) => copper(x, 16, z, 8132, 0.6, (x + z) % 4 === 0));
      // A bracer of three bone splints lashed down the forearm with sinew.
      for (const x of [3, 6, 9]) for (let y = 9; y <= 15; y++) {
        const tie = y === 11 || y === 14;
        for (const dx of [0, 1]) set(x + dx - (x === 9 ? 1 : 0), y, 12, tie ? J(P.hideDeep, x, y, 12, 8139, 0.03) : bone(x + dx, y, 12, 8139, dx ? 0.2 : y === 15 ? 0.9 : 0.55));
      }
      box(set, 1, 1, 1, 12, 6, 12, (x, y, z) => wound(x, y, z, 8133));
      // A row of knucklebones over the fist, each rounded and worn pale on top.
      for (const x of [2, 5, 8]) for (const dx of [0, 1]) {
        for (const y of [3, 4, 5]) set(x + dx, y, 12, bone(x + dx, y, 12, 8134, (y - 2.5) / 3));
        set(x + dx, 4, 13, bone(x + dx, 4, 13, 8134, 0.8));
      }
      // The pauldron: three laps of hide, each lit along its lip and studded in copper, over a rim of pelt, a
      // copper-rooted tusk standing on it.
      for (let y = 18; y <= 28; y++) {
        const k = (y - 19) % 3;
        const r = (y < 22 ? 5 + (y - 18) * 0.75 : 8 - (y - 22) * 0.8) + (y > 18 && k === 2 ? 0.5 : 0);
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          const d = Math.hypot(x - 6.5, z - 6.5);
          if (d > r || (d < r - 2 && y < 27)) continue;
          if (y === 18) { set(x, y, z, pelt(x, y, z, 8135, 0.3)); continue; }
          const tone = hash3(Math.floor((Math.atan2(z - 6.5, x - 6.5) + 4) * 1.6), Math.floor((y - 19) / 3), 0, 8136);
          const base = tone < 0.35 ? P.hideLo : tone > 0.7 ? P.hideHi : P.hide;
          const stud = k === 1 && d > r - 1.1 && mod(Math.round(Math.atan2(z - 6.5, x - 6.5) * 2.6), 3) === 0;
          set(x, y, z, k === 0 ? J(P.hideDeep, x, y, z, 8136, 0.03) : stud ? P.copperHi : k === 2 ? J(shade(base, 1.14), x, y, z, 8137, 0.03) : J(base, x, y, z, 8138, 0.03));
        }
      }
      hornCurve(set, [8, 26, 6.5], [13.5, 26, 6.5], [12.5, 29.4, 6.5], 1.9, tusk, 12);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => patch(x, y + 3, z, 8150), 1, 12, 1, 12);
        ringRow(set, 13, 1, 11, (x, z) => copper(x, 13, z, 8151, 0.4, (x + z) % 4 === 0));
        ringRow(set, 23, 1, 11, (x, z) => copper(x, 23, z, 8151, 0.8, (x + z) % 4 === 0));
        // A shaggy band of pelt round the thigh, ragged along its foot, pale at the tips.
        for (const y of [19, 20, 21, 22]) ringRow(set, y, 0, 12, (x, z) => (y > 20 || (y === 20 && hash3(x, 0, z, 8149) > 0.3) || (y === 19 && hash3(x, 1, z, 8149) > 0.72) ? pelt(x, y, z, 8148, (y - 18.5) / 4) : null));
        // A knucklebone for the knee cop: two lobes and a waist, seated in a plate of doubled hide with a copper rivet
        // at each corner.
        for (let y = 12; y <= 18; y++) for (let x = 2; x <= 10; x++) {
          const corner = (y === 12 || y === 18) && (x === 2 || x === 10);
          if (y === 12 || y === 18 || x === 2 || x === 10) { set(x, y, 12, corner ? P.copperHi : J(P.hideDeep, x, y, 12, 8153, 0.03)); continue; }
          const d = Math.min(Math.hypot(x - 4.3, y - 15), Math.hypot(x - 7.7, y - 15));
          if (d > 2.1 && !(Math.abs(y - 15) < 1 && x > 4 && x < 8)) { set(x, y, 12, J(P.hideLo, x, y, 12, 8153, 0.03)); continue; }
          set(x, y, 12, bone(x, y, 12, 8152, 0.3));
          set(x, y, 13, bone(x, y, 13, 8152, (y - 12.5) / 5));
          if (d < 1.2) set(x, y, 14, bone(x, y, 14, 8152, 0.9));
        }
      }
      if (flags.boots) {
        limb(set, 3, 11, (x, y, z) => wound(x, y, z, 8153), 1, 12, 1, 12);
        ringRow(set, 10, 1, 11, (x, z) => copper(x, 10, z, 8154, 0.6, (x + z) % 4 === 0));
        ringRow(set, 11, 0, 12, (x, z) => pelt(x, 11, z, 8155, 0.8));
        ringRow(set, 10, 0, 12, (x, z) => (hash3(x, 2, z, 8155) > 0.6 ? pelt(x, 10, z, 8155, 0.2) : null));
        // A splint of bone down the shin, laced on.
        for (let y = 4; y <= 9; y++) for (const x of [6, 7]) set(x, y, 12, y === 6 ? J(P.hideDeep, x, y, 12, 8161, 0.03) : bone(x, y, 12, 8161, x === 6 ? 0.6 : 0.2));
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
    belt: (x, y, z, b) => (b ? ((x === 12 || x === 13) && (y === 2 || y === 3) ? P.eye : (x === 11 || x === 14) || y === 1 || y === 4 ? P.copperHi : P.copper) : y === 0 || y === 5 ? J(P.hideDeep, x, y, z, 8401, 0.03) : mod(x + z, 4) === 0 ? bone(x, y, z, 8402, y / 5) : y === 4 ? J(P.hide, x, y, z, 8403, 0.03) : wound(x, y, z, 8403)),
  },
};
