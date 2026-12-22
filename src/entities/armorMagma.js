import { hash3, jitter, mix } from '../engine/voxel.js';
import { CINDER as P } from './weaponsMagma.js';

/**
 * Cindercrust Plate (magmaset): the armour made from the cinderkin of the Emberdeep, painted on the hunter's
 * canvases (see armorBeasts.js for their layout) with the shell helpers that file hands in as `K`.
 *
 * Four materials, each kept to its own places. Broad plates of black basalt, bevelled grey along every top edge,
 * make the body of it; molten rock shows only where the design opens the crust (the eyes and the grate of the helm,
 * the heart in the breast and the seam that runs down from it, the spine, the joint under each lame, the knees and
 * the soles); shards of black glass stand on the high points (the crest and horns of the helm, the pauldrons, the
 * spine); and gold wire rims the edges.
 *
 * The helm is a furnace mask: two slanted eyes of fire under a scowling brow, a grate of glowing vents over each
 * cheek, a fin of black glass along the crown and a horn of it sweeping back from each temple.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const mod = (n, m) => ((n % m) + m) % m;
const hot = (c) => ({ c, g: true });

/**
 * Lapped basalt: plates eight wide and six tall, laid like brickwork. Each plate is bevelled: a grey sheen along its
 * top edge, its face darkening toward its foot. The crust has closed almost everywhere; only the odd joint (about
 * one in ten) still shows the molten rock, and the rock either side of it is stained red by the heat.
 */
function plate(x, y, z, seed = 9000) {
  const row = Math.floor((y + 96) / 6);
  const v = mod(y + 96, 6);
  const h = x + z + (row & 1) * 4;
  const u = mod(h, 8);
  const col = Math.floor(h / 8);
  const openH = hash3(col, row, 0, seed) < 0.1;
  const openV = (k) => hash3(k, row, 1, seed) < 0.06;
  if (v === 0) return openH && u > 1 && u < 7 ? hot(u === 4 ? P.fireHi : P.fire) : J(P.crustLo, x, y, z, seed + 1, 0.03);
  if (u === 0) return openV(col) && v > 1 && v < 5 ? hot(v === 3 ? P.fireHi : P.fire) : J(P.crustLo, x, y, z, seed + 2, 0.03);
  const tone = hash3(col, row, 2, seed);
  // Heat stain beside an open joint.
  if ((v === 1 && openH && u > 1 && u < 7) || (u === 1 && openV(col) && v > 1 && v < 5)) return J(mix(P.fireDeep, P.crust, 0.6), x, y, z, seed + 6, 0.03);
  if (v === 5) return J(tone > 0.45 ? P.ash : P.crustHi, x, y, z, seed + 3, 0.03);
  if (v === 1 || u === 7) return J(P.crustLo, x, y, z, seed + 5, 0.03);
  if (v === 4) return J(u === 1 ? P.crustHi : mix(P.crust, P.crustHi, 0.35), x, y, z, seed + 5, 0.025);
  return J(tone < 0.25 && v === 2 ? P.crustLo : P.crust, x, y, z, seed + 5, 0.025);
}
/** Dead crust with no fire in it, for rims and soles. */
const crust = (x, y, z, seed = 9010) => J(hash3(x >> 1, y >> 1, z >> 1, seed) < 0.3 ? P.crustLo : P.crust, x, y, z, seed + 2, 0.03);
/** The grey bevel along the top edge of a plate. */
const bevel = (x, y, z, seed = 9015) => J(hash3(x >> 1, y, z >> 1, seed) < 0.6 ? P.ash : P.crustHi, x, y, z, seed + 1, 0.03);
/** Gold wire let into the rock: bright on a high side. */
const gold = (x, y, z, hi = false) => J(hi ? P.goldHi : hash3(x, y, z, 9020) < 0.25 ? P.goldLo : P.gold, x, y, z, 9021, 0.03);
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
      // The face plate, closed to the chin: a furnace mask.
      for (let x = 4; x <= 15; x++) {
        const far = Math.abs(x - 9.5);
        const zf = far < 4 ? 17 : far < 5.5 ? 16 : 15;
        const nasal = far < 1;
        for (let r = 1; r <= 12; r++) {
          // Two eyes of fire, slanted down toward the nose: white-hot at the middle of each.
          const eye = !nasal && far < 5 && (r === 7 || (r === 8 && far > 2));
          // A grate of three vents over each cheek, hot at the top and dull red at the foot.
          const vent = r >= 3 && r <= 5 && (x === 5 || x === 7 || x === 12 || x === 14);
          let c;
          if (eye) c = hot(far > 2 && far < 4 && r === 7 ? P.white : r === 8 ? P.fire : P.fireHi);
          else if (vent) c = hot(r === 5 ? P.fireHi : r === 4 ? P.fire : P.fireDeep);
          else if (r === 11 && !nasal) c = gold(x, r, zf, x % 2 === 0);
          else if (r === 12) c = bevel(x, r, zf, 9101);
          else if (r === 6 || r === 2) c = J(P.crustHi, x, r, zf, 9102, 0.03);
          else c = crust(x, r, zf, 9103);
          set(x, rowY(r), zf, c);
        }
        // The brow: a heavy ridge that scowls, lower over the nose than at the temples.
        const b = far > 2 ? 9 : 8;
        if (!nasal) { set(x, rowY(b + 1), zf + 1, bevel(x, b + 1, zf, 9104)); set(x, rowY(b), zf + 1, J(P.crustLo, x, b, zf, 9104, 0.03)); }
        // The chin stands proud, a gold line along it.
        if (far < 3) { set(x, rowY(1), zf + 1, crust(x, 1, zf, 9105)); set(x, rowY(2), zf + 1, gold(x, 2, zf, x % 2 === 1)); }
      }
      // The nasal: a ridge from the crown to the lip, with a gold lozenge on the forehead where the crest is rooted.
      for (let r = 3; r <= 12; r++) for (const x of [9, 10]) set(x, rowY(r), 18, r >= 11 ? gold(x, r, 18, r === 12) : r === 10 || r === 6 ? bevel(x, r, 18, 9106) : J(r < 6 ? P.crust : P.crustHi, x, r, 18, 9106, 0.03));
      // A fin of black glass along the crown in three blades, the tallest over the brow, a line of fire at its root.
      const FIN = { 15: 4, 14: 6, 13: 5, 12: 2, 11: 4, 10: 3, 9: 1, 8: 3, 7: 2, 6: 1, 5: 2, 4: 1 };
      for (let z = 4; z <= 15; z++) {
        const d2 = ((z + 0.5 - 10) / 8.1) ** 2;
        const top = rowY(12) + Math.round(2.6 * (1 - d2 * 0.95) * (1 - d2 * 0.3));
        const h = FIN[z];
        for (const x of [9, 10]) for (let k = 1; k <= h; k++) set(x, top + k, z, J(k === h ? P.glassEdge : k >= h - 1 && h > 2 ? P.glassHi : P.glass, x, top + k, z, 9107, 0.02));
        for (const x of [8, 11]) set(x, top, z, z % 3 === 1 ? hot(P.fire) : J(P.crustHi, x, top, z, 9107, 0.03));
      }
      // A horn of black glass sweeps up and back from each temple.
      for (const s of [-1, 1]) {
        const X = (x) => (s < 0 ? x : 19 - x);
        hornCurve(set, [X(3), rowY(11), 10], [X(-0.4), rowY(14), 9], [X(0.8), rowY(19), 4.5], 1.8, glass, 14);
      }
      // Cheek plates standing proud of the helm, rimmed in gold wire.
      for (const x of [2, 17]) for (let r = 2; r <= 8; r++) for (let z = 8; z <= 13; z++) {
        if (r < 4 && z < 10) continue;
        const rim = z === 13 || r === 2 || (r === 3 && z === 10) || z === 8;
        set(x, rowY(r), z, r === 8 ? gold(x, r, z, z % 2 === 0) : rim ? J(P.crustHi, x, r, z, 9108, 0.03) : crust(x, r, z, 9108));
      }
      // Behind, a lame guards the neck; the joint above it has not closed.
      for (let x = 5; x <= 14; x++) {
        for (let r = 1; r <= 4; r++) set(x, rowY(r), 2, r === 4 ? bevel(x, r, 2, 9109) : r === 1 ? (x % 3 === 0 ? gold(x, r, 2, true) : J(P.crustLo, x, r, 2, 9109, 0.03)) : crust(x, r, 2, 9109));
        if (x > 5 && x < 14) set(x, rowY(5), 3, hot(x % 3 === 0 ? P.fireHi : P.fire));
      }
    },
    paintChest(T, ty) {
      const set = glowing((x, y, z, c, g) => T.set(x, ty(y), z, c, g));
      bodyShell(set, 5, 18, (x, y, z) => plate(x, y, z, 9110), 14);
      // The breast has cracked open on the molten heart behind it; three cracks run out from it.
      for (let y = 7; y <= 17; y++) for (let x = 7; x <= 18; x++) {
        const dx = x - 12.5, dy = y - 12.5;
        const d = Math.hypot(dx, dy * 0.9);
        const ang = Math.atan2(dy, dx);
        if (d < 2.7) set(x, y, 15, molten(d / 2.7));
        else if (d < 3.8) set(x, y, 16, dy > 2 ? bevel(x, y, 16, 9111) : crust(x, y, 16, 9111));
        else if (d < 5.6 && Math.abs(Math.sin(ang * 1.5 + 0.8)) < 0.17) set(x, y, 15, hot(d < 4.7 ? P.fireHi : P.fire));
      }
      // Claws of black glass close over the heart from four sides.
      for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) hornCurve(set, [12.5 + sx * 4.6, 12.5 + sy * 4.6, 16], [12.5 + sx * 3.6, 12.5 + sy * 3.6, 18], [12.5 + sx * 1.6, 12.5 + sy * 1.6, 17.4], 1.2, glass, 7);
      // A breast plate laps over the ribs either side of it, bevelled along its top and wired in gold along its
      // foot, and a gorget of crust wired in gold closes the throat.
      for (const s of [-1, 1]) for (let k = 5; k <= 8; k++) {
        const x = s < 0 ? 12 - k : 13 + k;
        const foot = 13 + (8 - k);
        for (let y = foot; y <= 18; y++) set(x, y, 15, y === 18 ? bevel(x, y, 15, 9117) : y === foot ? gold(x, y, 15, k % 2 === 0) : crust(x, y, 15, 9118));
      }
      for (let x = 9; x <= 16; x++) { set(x, 18, 15, gold(x, 18, 15, x % 3 === 0)); set(x, 19, 15, crust(x, 19, 15, 9119)); }
      // Two lames over the belly, each lapping the one below, and between them the heart's fire runs down to the belt.
      for (let y = 5; y <= 8; y++) for (let x = 6; x <= 19; x++) {
        if (x === 12 || x === 13) { set(x, y, 15, hot(y % 2 ? P.fireHi : P.fire)); continue; }
        if (y >= 7 && (x < 7 || x > 18)) continue;
        set(x, y, 15, y === 6 || y === 8 ? bevel(x, y, 15, 9120) : x === 11 || x === 14 ? J(mix(P.fireDeep, P.crust, 0.6), x, y, 15, 9120, 0.03) : crust(x, y, 15, 9120));
      }
      // The back: a plate over each shoulder blade, bevelled along its top, the heat showing under its foot.
      for (const s of [-1, 1]) for (let k = 3; k <= 7; k++) {
        const x = s < 0 ? 12 - k : 13 + k;
        const foot = k === 3 || k === 7 ? 12 : 11;
        for (let y = foot; y <= 18; y++) set(x, y, 3, y === 18 ? bevel(x, y, 3, 9121) : y === foot ? J(mix(P.fireDeep, P.crust, 0.55), x, y, 3, 9121, 0.03) : k === 7 && y < 18 ? J(P.crustHi, x, y, 3, 9121, 0.03) : crust(x, y, 3, 9122));
        if (k > 3 && k < 7) set(x, 10, 4, hot(k === 5 ? P.fireHi : P.fire));
        for (const y of [6, 8]) set(x, y, 3, bevel(x, y, 3, 9123));
        for (const y of [5, 7]) set(x, y, 3, crust(x, y, 3, 9123));
      }
      // The spine: a seam of fire between two ridges of crust, barred at every vertebra, three shards of black glass
      // standing out of it.
      for (let y = 5; y <= 18; y++) {
        const bar = y % 4 === 2;
        for (const x of [12, 13]) set(x, y, 3, bar ? bevel(x, y, 3, 9112) : hot(y % 4 === 0 ? P.fireHi : P.fire));
        for (const x of [11, 14]) set(x, y, 3, bar ? J(P.crustHi, x, y, 3, 9112, 0.03) : crust(x, y, 3, 9112));
      }
      for (const [y, h] of [[15, 4], [11, 3.2], [7, 2.4]]) hornCurve(set, [12.5, y, 3], [12.5, y + h * 0.3, 1.2], [12.5, y + h, 0.2], 1.25, glass, 7);
      // A collar of crust stands round the back of the neck.
      shoulderTop(set, 19, (x, y, z) => (z === 3 || z === 14 || x === 4 || x === 21 ? bevel(x, y, z, 9113) : crust(x, y, z, 9113)));
      for (let x = 7; x <= 18; x++) for (let z = 4; z <= 9; z++) {
        if (x > 7 && x < 18 && z > 4) continue;
        set(x, 20, z, crust(x, 20, z, 9113));
        if (z <= 7) set(x, 21, z, (x + z) % 3 === 0 ? gold(x, 21, z, true) : bevel(x, 21, z, 9113));
      }
      // Tassets below the belt: two lames each, the joint between them still glowing, wired in gold along the foot.
      const tasset = (x, y, z, inner, outer) => {
        if (y === -8 && (inner || outer)) return null;
        if (y === -8 || (y === -7 && (inner || outer))) return gold(x, y, z, x % 2 === 0);
        if (y === -5) return hot(x % 3 ? P.fire : P.fireHi);
        if (y === -2 || y === -6) return bevel(x, y, z, 9114);
        if (y === -4) return J(mix(P.fireDeep, P.crust, 0.6), x, y, z, 9115, 0.03);
        return y === -1 ? J(P.crustLo, x, y, z, 9115, 0.03) : crust(x, y, z, 9115);
      };
      for (let y = -8; y <= -1; y++) {
        for (let x = 5; x <= 20; x++) {
          const mid = x >= 11 && x <= 14;
          if (!mid) set(x, y, 15, tasset(x, y, 15, x === 10 || x === 15, x === 5 || x === 20));
          if (x >= 6 && x <= 19) set(x, y, 3, tasset(x, y, 3, false, x === 6 || x === 19));
        }
        for (const x of [3, 22]) if (y >= -5) for (let z = 5; z <= 12; z++) set(x, y, z, y === -5 ? gold(x, y, z, z % 2 === 0) : y === -2 ? bevel(x, y, z, 9116) : crust(x, y, z, 9116));
      }
      // Between the front tassets hangs a tongue of crust with a lozenge of black glass on it.
      for (let y = -9; y <= -1; y++) for (let x = 11; x <= 14; x++) {
        if (y === -9 && (x === 11 || x === 14)) continue;
        const edge = x === 11 || x === 14 || y === -9;
        const gem = (x === 12 || x === 13) && y <= -3 && y >= -6;
        set(x, y, 16, gem ? J(y === -3 ? P.glassEdge : y === -4 ? P.glassHi : P.glass, x, y, 16, 9124, 0.02) : y <= -8 ? gold(x, y, 16, y === -8) : edge ? J(P.crustHi, x, y, 16, 9124, 0.03) : crust(x, y, 16, 9124));
      }
    },
    paintArm(A, rawSet) {
      const set = glowing(rawSet);
      limb(set, 6, 17, (x, y, z) => plate(x, y + 3, z, 9130), 1, 12, 1, 12);
      // A flared cuff of crust at the wrist, wired in gold.
      for (let x = 0; x <= 12; x++) for (let z = 0; z <= 12; z++) {
        if (x > 0 && x < 12 && z > 0 && z < 12) continue;
        set(x, 7, z, crust(x, 7, z, 9132));
        set(x, 8, z, (x + z) % 3 === 0 ? gold(x, 8, z, true) : bevel(x, 8, z, 9131));
      }
      box(set, 1, 1, 1, 12, 6, 12, (x, y, z) => crust(x, y, z, 9133));
      // Molten knuckles.
      for (const x of [2, 5, 8]) for (const dx of [0, 1]) {
        set(x + dx, 5, 12, hot(P.fire));
        set(x + dx, 4, 12, hot(P.fireHi));
        set(x + dx, 3, 12, hot(P.fire));
      }
      // A ridge of black glass down the back of the forearm, ending in a spur at the elbow.
      for (let y = 10; y <= 16; y++) for (const x of [6, 7]) set(x, y, 0, y === 16 ? J(P.glassEdge, x, y, 0, 9138, 0.02) : J(y % 2 ? P.glassHi : P.glass, x, y, 0, 9138, 0.03));
      // The pauldron: three lames of crust, each flaring over the one below with a grey bevel along its lip. The
      // joint under each lame has not closed and glows all the way round. Three shards of black glass fan out of it.
      for (let y = 18; y <= 28; y++) {
        const k = y < 21 ? y - 18 : y < 25 ? y - 21 : y - 25; // row within its lame
        const joint = y === 21 || y === 25;
        const r = (y < 21 ? 6 + (y - 18) * 0.85 : 8.4 - (y - 21) * 0.8) - (joint ? 1 : 0);
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          const d = Math.hypot(x - 6.5, z - 6.5);
          if (d > r || (d < r - 2.4 && y < 27)) continue;
          const seg = Math.round((Math.atan2(z - 6.5, x - 6.5) + 4) * 3);
          if (joint) { set(x, y, z, hot(seg % 3 === 0 ? P.fireHi : P.fire)); continue; }
          const top = y === 20 || y === 24 || y === 28;
          set(x, y, z, top ? bevel(x, y, z, 9136) : y === 18 ? (seg % 2 ? gold(x, y, z, true) : J(P.crustLo, x, y, z, 9137, 0.03)) : k === 0 || (k === 1 && y > 21) ? J(mix(P.fireDeep, P.crust, k === 0 ? 0.5 : 0.8), x, y, z, 9137, 0.03) : crust(x, y, z, 9137));
        }
      }
      hornCurve(set, [7, 26.5, 6.5], [11, 27.5, 6.5], [13, 29.6, 6.2], 1.9, glass, 10);
      hornCurve(set, [8, 26, 3.5], [10.5, 26.8, 2.2], [12.4, 28.6, 1.2], 1.3, glass, 7);
      hornCurve(set, [8, 26, 9.5], [10.5, 26.8, 10.8], [12.4, 28.6, 11.8], 1.3, glass, 7);
      void A;
    },
    paintLeg(rawSet, flags) {
      const set = glowing(rawSet);
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => plate(x, y + 2, z, 9150), 1, 12, 1, 12);
        // A seam of fire down the front of the thigh, between two bevelled plates.
        for (let y = 19; y <= 23; y++) {
          for (const x of [6, 7]) set(x, y, 12, hot(y % 2 ? P.fire : P.fireHi));
          for (const x of [5, 8]) set(x, y, 12, J(P.crustHi, x, y, 12, 9149, 0.03));
        }
        // The knee cop: a ring of crust wired in gold, a living ember caged inside it, a spur of black glass above.
        for (let y = 12; y <= 18; y++) for (let x = 2; x <= 11; x++) {
          const d = Math.hypot(x - 6.5, y - 15);
          if (d > 3.6) continue;
          if (d > 2.2) { set(x, y, 12, crust(x, y, 12, 9151)); set(x, y, 13, y >= 17 ? bevel(x, y, 13, 9151) : y <= 13 ? J(P.crustLo, x, y, 13, 9151, 0.03) : J(P.crustHi, x, y, 13, 9151, 0.03)); }
          else set(x, y, 12, (x === 6 || x === 7) && Math.abs(y - 15) > 0.5 ? crust(x, y, 12, 9152) : molten(d / 2.2));
        }
        for (const x of [6, 7]) { set(x, 19, 13, J(P.glass, x, 19, 13, 9149, 0.03)); set(x, 20, 13, J(P.glassHi, x, 20, 13, 9149, 0.03)); set(x, 19, 14, J(P.glassHi, x, 19, 14, 9149, 0.03)); }
        set(6, 21, 13, J(P.glassEdge, 6, 21, 13, 9149, 0.02));
      }
      if (flags.boots) {
        limb(set, 3, 11, (x, y, z) => plate(x, y + 7, z, 9154), 1, 12, 1, 12);
        // A flared lip at the top of the greave, and a wire of gold at the ankle.
        for (let x = 0; x <= 12; x++) for (let z = 0; z <= 12; z++) {
          if (x > 0 && x < 12 && z > 0 && z < 12) continue;
          set(x, 11, z, bevel(x, 11, z, 9155));
          set(x, 10, z, crust(x, 10, z, 9155));
        }
        for (let x = 1; x <= 11; x++) for (const z of [1, 11]) if (x % 2) set(x, 4, z === 1 ? 1 : 12, gold(x, 4, z, x === 5 || x === 7));
        // A ridge of black glass down the shin, an ember at its foot.
        for (let y = 5; y <= 9; y++) {
          set(6, y, 13, y === 5 ? hot(P.fireHi) : J(y === 9 ? P.glassEdge : y === 8 ? P.glassHi : P.glass, 6, y, 13, 9161, 0.02));
          for (const x of [5, 7]) set(x, y, 12, y === 9 ? bevel(x, y, 12, 9161) : y === 5 ? hot(P.fire) : J(P.crustHi, x, y, 12, 9161, 0.03));
          set(6, y, 12, crust(6, y, 12, 9162));
        }
        // Broad sabatons, glowing at the sole as if they had just stepped out of the flow.
        box(set, 0, 0, 0, 13, 4, 15, (x, y, z) => {
          const rim = x === 0 || x === 12 || z === 0 || z === 14;
          if (y === 0) return rim ? hot((x + z) % 3 ? P.fire : P.fireHi) : crust(x, y, z, 9156);
          if (y === 1 && rim) return J(mix(P.fireDeep, P.crust, 0.5), x, y, z, 9157, 0.03);
          return y === 3 ? bevel(x, y, z, 9158) : crust(x, y, z, 9159);
        });
        for (const x of [2, 6, 10]) { set(x, 2, 15, J(P.glassHi, x, 2, 15, 9160, 0.03)); set(x, 1, 15, J(P.glass, x, 1, 15, 9160, 0.03)); set(x, 1, 16, J(P.glassEdge, x, 1, 16, 9160, 0.02)); }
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
    belt: (x, y, z, b) => (b ? ((x === 12 || x === 13) && (y === 2 || y === 3) ? P.fireHi : y === 4 ? P.goldHi : P.gold) : y === 0 ? J(P.crustLo, x, y, z, 9401, 0.03) : y === 5 ? J(P.ash, x, y, z, 9401, 0.03) : mod(x + z, 4) === 0 && (y === 2 || y === 3) ? P.gold : crust(x, y, z, 9402)),
  },
};
