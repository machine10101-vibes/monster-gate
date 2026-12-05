import { hash3, jitter, mix } from '../engine/voxel.js';
import { GRIM } from '../data/grimthresh.js';

/**
 * Armour made from Grimthresh, the Wicker Harvester, and his Strawlings. Three bespoke sets on the hunter's
 * canvases (see armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`:
 *
 *   Wickerheart Plate (grimthreshset)      woven wicker bound in rusted iron: a carved gourd great helm with flame in
 *                                          its eyes and grin, a wicker ribcage over a burning coal on the chest, a
 *                                          sickle along each forearm under a bound sheaf of straw for a pauldron
 *   Crowkeeper Leathers (grimthreshleather) a Strawling's sackcloth and the farmer's patched coat: a stitched sack
 *                                          hood with button eyes and a crow perched on the crown, a mantle of crow
 *                                          feathers, straw sticking out at every cuff
 *   Harvestfire Robes (grimthreshcloth)    robes of oiled coat-cloth smouldering to embers at the hem under a thatch
 *                                          of straw, and a broad straw hat with harvest candles in its band
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const G = GRIM;

/** Woven wicker: withies over and under in a basket weave, dark where they cross. */
function wicker(x, y, z, seed = 2700) {
  const u = x + z;
  const over = (((u >> 1) + (y >> 1)) & 1) === 0;
  const cross = (u & 1) === 0 && (y & 1) === 0;
  return J(cross ? G.wickerLo : over ? G.wickerHi : G.wicker, x, y, z, seed, 0.05);
}
const iron = (x, y, z, s = 2710) => {
  const h = hash3(x >> 1, y, z >> 1, s);
  return J(h > 0.7 ? G.rust : h < 0.2 ? G.rustLo : h > 0.55 ? G.ironMid : G.iron, x, y, z, s + 1, 0.05);
};
const straw = (x, y, z, s = 2720) => {
  const h = hash3(x, y >> 2, z, s);
  return J(h > 0.8 ? G.strawPale : h > 0.5 ? G.strawHi : h < 0.15 ? G.strawLo : G.straw, x, y, z, s + 1, 0.05);
};
const twine = (x, y, z, s = 2730) => J(((x + y + z) & 1) ? G.twine : G.twineLo, x, y, z, s, 0.04);
const sack = (x, y, z, s = 2740) => J(((x + (y >> 1)) & 3) === 0 ? G.sackLo : hash3(x, y, z, s) > 0.8 ? G.sackHi : G.sack, x, y, z, s + 1, 0.05);
const coat = (x, y, z, s = 2750) => {
  const h = hash3(x >> 2, y >> 2, z >> 2, s);
  if (h > 0.86) return J(G.patch, x, y, z, s + 1, 0.05);
  if (h < 0.1) return J(G.patchGreen, x, y, z, s + 2, 0.05);
  return J(((x + y) & 3) === 0 ? G.coatLo : h > 0.55 ? G.coatMid : G.coat, x, y, z, s + 3, 0.04);
};
const feather = (x, y, z, s = 2760) => J(((x + y) % 3) === 0 ? G.crowSheen : hash3(x, y, z, s) > 0.6 ? G.crowHi : G.crow, x, y, z, s + 1, 0.04);
const gourd = (x, y, z, s = 2770) => J(hash3(x, y, z, s) > 0.8 ? G.gourdHi : G.gourd, x, y, z, s + 1, 0.04);
const flame = (x, y, z) => (((x + y + z) & 1) ? G.flameHi : G.flame);
const ironCol = (t) => (t > 0.8 ? G.edge : t > 0.55 ? G.ironHi : t < 0.2 ? G.rust : G.iron);

/** A coat button: cream bone with a cross of stitching. */
function button(set, n, at, a0, b0) {
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      if (a && b) continue;
      const p = n === 0 ? [at, b0 + b, a0 + a] : [a0 + a, b0 + b, at];
      set(p[0], p[1], p[2], a === 0 && b === 0 ? G.stitch : J(G.button, ...p, 2780, 0.03));
    }
}

function wickerheartPlate(K) {
  const { box, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      // A carved gourd over the whole head: ribbed rind, a face cut through it with flame behind the cuts.
      const cy = rowY(7.5);
      for (let y = rowY(-1); y <= rowY(16); y++)
        for (let z = 1; z <= 18; z++)
          for (let x = 1; x <= 18; x++) {
            const dx = x + 0.5 - 10;
            const dz = z + 0.5 - 10;
            const dy = y + 0.5 - cy;
            const a = Math.atan2(dz, dx);
            const rib = 1 - Math.abs(Math.cos(a * 4)) * 0.07;
            const e = Math.hypot(dx / (8.9 * rib), dy / 8.6, dz / (8.9 * rib));
            if (e > 1 || e < 0.8) continue;
            // Open underneath for the neck.
            if (dy < -6.4 && Math.hypot(dx, dz) < 5.5) continue;
            if (z >= 15) {
              const r = y - rowY(0);
              const sx = Math.abs(dx);
              const eyeHole = r >= 8 && r <= 11 && sx >= 1.5 && sx <= 5.5 && r - 8 <= 3 - Math.abs(sx - 3.5) * 1.2;
              const nose = r >= 6 && r <= 7 && sx < 1.2;
              const grin = r >= 2 && r <= 4 && sx < 6 && !(r === 4 && Math.round(sx) % 3 === 1) && !(r === 2 && sx > 4.5);
              if (eyeHole || nose || grin) { set(x, y, z, e > 0.9 ? G.flame : G.flameHi, true); continue; }
            }
            const groove = Math.abs(Math.cos(a * 4)) > 0.92;
            set(x, y, z, groove ? J(G.gourdLo, x, y, z, 2800) : e > 0.94 && hash3(x, y, z, 2801) > 0.7 ? J(G.gourdRind, x, y, z, 2802) : gourd(x, y, z, 2803));
          }
      // A rusted iron crown round the brow, set with three pitchfork tines.
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        set(10 + Math.cos(a) * 9.2, rowY(12), 10 + Math.sin(a) * 9.2, iron(i, 12, 0));
      }
      for (const [x, z] of [[4, 15], [10, 18.6], [16, 15]]) hornCurve(set, [x, rowY(12), z], [x, rowY(15), z + 0.4], [x * 0.9 + 1, rowY(18), z - 0.6], 0.9, ironCol, 6);
      // The dried stalk and two curling tendrils on the crown.
      for (let r = 16; r <= 19; r++) for (const [x, z] of [[9, 9], [10, 9], [9, 10], [10, 10]]) set(x + (r > 18 ? 1 : 0), rowY(r), z, J(r > 18 ? G.stalkHi : G.stalk, x, r, z, 2804));
      for (const s of [-1, 1]) hornCurve(set, [9.5 + s, rowY(16), 10], [9.5 + s * 5, rowY(18), 9], [9.5 + s * 6, rowY(16), 6], 0.6, (t) => (t > 0.6 ? G.stalkHi : G.stalk), 8);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => (y === 5 || y === 12 || y === 18 ? iron(x, y, z, 2810) : wicker(x, y, z, 2811)), 14);
      // The ribcage: wicker ribs arching across the chest, a coal burning behind them.
      for (let y = 8; y <= 17; y++) for (let x = 8; x <= 17; x++) {
        const core = Math.hypot((x - 12.5) / 4.6, (y - 12.5) / 4.6);
        if (core < 1) set(x, y, 15, core < 0.5 ? G.flameCore : flame(x, y, 15), true);
      }
      for (const y of [8, 11, 14, 17]) for (let x = 6; x <= 19; x++) {
        const bow = Math.round(Math.cos(((x - 12.5) / 7) * 1.3) * 1.6);
        set(x, y, 15 + bow, wicker(x, y, 16, 2812));
        if (bow > 0) set(x, y, 15, wicker(x, y, 15, 2813));
      }
      for (let y = 7; y <= 18; y++) for (const x of [12, 13]) set(x, y, 17, iron(x, y, 17, 2814));
      // A skirt of straw under an iron belt, front and back.
      for (const z of [3, 15]) for (let x = 5; x <= 20; x++) for (let y = -6; y <= -1; y++) {
        if (y < -4 && hash3(x, 0, z, 2815) > 0.6) continue;
        set(x, y, z, straw(x, y, z, 2816));
      }
      // A bound sheaf of straw on the back, a sickle thrust through its binding.
      for (let y = 6; y <= 20; y++) for (let x = 8; x <= 17; x++) {
        const w = 4.6 - Math.abs(y - 11) * 0.12;
        if (Math.abs(x - 12.5) > w) continue;
        set(x, y, 2, y === 10 || y === 11 ? twine(x, y, 2) : straw(x, y, 2, 2817));
        if (y > 17) set(x, y, 1, straw(x, y + 3, 1, 2818));
      }
      hornCurve(set, [6, 4, 1], [12, 14, 0], [20, 20, 1], 1, ironCol, 14);
      shoulderTop(set, 19, (x, y, z) => wicker(x, y, z, 2819));
    },
    paintArm(A, set) {
      limb(set, 6, 17, (x, y, z) => (y === 6 || y === 11 || y === 16 ? iron(x, y, z, 2820) : wicker(x, y, z, 2821)), 1, 12, 1, 12);
      box(set, 1, 1, 1, 12, 6, 12, (x, y, z) => (y === 5 ? iron(x, y, z, 2822) : J(G.wickerLo, x, y, z, 2823)));
      // A sickle bound along the outside of the forearm, its hook past the elbow.
      hornCurve(set, [12.5, 5, 6.5], [14, 13, 6.5], [11.5, 19, 9], 1.2, ironCol, 12);
      // The pauldron: a bound sheaf of straw, ears of grain at its crown and an iron cap.
      for (let y = 18; y <= 29; y++) {
        const r = y < 22 ? 4.2 + (y - 18) * 0.9 : 7.8 - (y - 22) * 0.55;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          const d = Math.hypot(x - 6.5, z - 6.5);
          if (d > r || (d < r - 2 && y < 27)) continue;
          set(x, y, z, y === 23 || y === 24 ? twine(x, y, z) : y >= 28 ? iron(x, y, z, 2824) : straw(x, y, z, 2825));
        }
      }
      for (const [x, z] of [[3, 3], [10, 4], [5, 11], [11, 10]]) for (let y = 17; y <= 19; y++) set(x, y, z, J(G.grain, x, y, z, 2826));
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => (y === 12 || y === 18 || y === 23 ? iron(x, y, z, 2830) : wicker(x, y + 1, z, 2831)), 1, 12, 1, 12);
        // A knee cop of iron with a coal set in it.
        for (let y = 12; y <= 15; y++) for (let x = 4; x <= 8; x++) set(x, y, 12, y === 13 && (x === 6 || x === 7) ? G.flameHi : iron(x, y, 12, 2832), y === 13 && (x === 6 || x === 7));
      }
      if (flags.boots) {
        limb(set, 3, 11, (x, y, z) => (y === 10 ? iron(x, y, z, 2833) : wicker(x, y + 2, z, 2834)), 1, 12, 1, 12);
        box(set, 0, 0, 0, 13, 3, 14, (x, y, z) => (y === 0 || z > 11 ? iron(x, y, z, 2835) : wicker(x, y, z, 2836)));
        // Straw poking out over the boot tops.
        for (let x = 1; x <= 11; x += 2) for (const z of [1, 11]) { set(x, 11, z, straw(x, 11, z)); set(x, 12, z + (z > 5 ? 1 : -1), straw(x, 12, z, 2837)); }
      }
    },
  };
}

function crowkeeperLeather(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => sack(x, y, z), { crown: 2.4, low: 1 });
      // A sackcloth mask over the face: two button eyes and a stitched grin.
      for (let r = 2; r <= 11; r++) for (let x = 4; x <= 15; x++) {
        if (r < 4 && (x < 6 || x > 13)) continue;
        set(x, rowY(r), 17, r === 5 && x > 5 && x < 14 && (x & 1) ? G.stitch : sack(x, r, 17, 2840));
      }
      button(set, 2, 18, 7, rowY(8));
      button(set, 2, 18, 12, rowY(8));
      for (let x = 6; x <= 13; x++) if (x & 1) set(x, rowY(4), 18, G.stitch);
      // The neck of the sack gathered with twine, straw poking out under it.
      for (let x = 3; x <= 16; x++) for (const z of [3, 16]) set(x, rowY(1), z, twine(x, 1, z));
      for (let x = 3; x <= 16; x += 2) for (const z of [2, 17]) set(x, rowY(0), z, straw(x, 0, z, 2841));
      // A crow perched on the crown, beak toward the face, tail fanned behind.
      const top = rowY(15) + 2;
      box(set, 7, top, 7, 13, top + 4, 13, (x, y, z) => (y === top ? J(G.crowLo, x, y, z, 2842) : feather(x, y, z, 2843)));
      box(set, 8, top + 4, 11, 12, top + 7, 15, (x, y, z) => feather(x, y, z, 2844));
      for (const x of [8, 11]) set(x, top + 6, 15, G.crowEye, true);
      for (let z = 15; z <= 17; z++) for (const x of [9, 10]) set(x, top + 5, z, G.beak);
      for (let z = 1; z <= 6; z++) for (let x = Math.round(7 - (6 - z) * 0.4); x <= Math.round(12 + (6 - z) * 0.4); x++) set(x, top + 2 + Math.round((6 - z) * 0.3), z, feather(x, z, z, 2845));
      for (const s of [-1, 1]) hornCurve(set, [9.5 + s * 3, top + 2, 10], [9.5 + s * 6, top + 3, 9], [9.5 + s * 7, top + 1, 6], 1, () => G.crowHi, 6);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => coat(x, y, z), 14);
      // Lapels, a row of bone buttons and a twine belt.
      for (let y = 9; y <= 18; y++) for (const [x, s] of [[11, -1], [14, 1]]) for (let k = 0; k < 3; k++) {
        const xx = x + s * k + s * Math.round((18 - y) * 0.25);
        if (xx < 5 || xx > 20) continue;
        set(xx, y, 15, J(G.coatHi, xx, y, 15, 2850));
      }
      for (const y of [8, 11, 14]) button(set, 2, 16, 12, y);
      for (let x = 4; x <= 21; x++) for (const y of [5, 6]) set(x, y, 15, twine(x, y, 15));
      // Patches stitched on, in rust and faded green.
      for (const [x0, y0, col] of [[6, 9, G.patch], [17, 13, G.patchGreen]]) for (let x = x0; x <= x0 + 2; x++) for (let y = y0; y <= y0 + 3; y++) set(x, y, 15, x === x0 || y === y0 + 3 ? G.stitch : J(col, x, y, 15, 2851));
      // A mantle of crow feathers over the shoulders, longer down the back.
      for (let y = 14; y <= 21; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 1; z <= 16; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 8) ** 2;
            const low = z < 6 ? 14 : 17;
            if (y < low || d > 1 || d < 0.55 - (y - 17) * 0.05) continue;
            if (y < 19 && ((x + z) % 3) === 0) continue;
            set(x, y, z, feather(x, y, z, 2852));
          }
      shoulderTop(set, 19, (x, y, z) => coat(x, y, z, 2853));
    },
    paintArm(A, set) {
      box(set, 1, 4, 1, 12, 21, 12, (x, y, z) => (y === 4 ? twine(x, y, z) : coat(x, y, z, 2860)));
      box(set, 2, 1, 2, 11, 4, 11, (x, y, z) => sack(x, y, z, 2861));
      // An elbow patch and straw sticking out of the cuff.
      for (let y = 12; y <= 15; y++) for (let z = 4; z <= 8; z++) set(12, y, z, y === 12 || z === 4 ? G.stitch : J(G.patch, 12, y, z, 2862));
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const x = 6.5 + Math.cos(a) * 6.4;
        const z = 6.5 + Math.sin(a) * 6.4;
        set(x, 5, z, straw(k, 5, 0, 2863));
        set(6.5 + Math.cos(a) * 7.4, 4, 6.5 + Math.sin(a) * 7.4, J(G.strawPale, k, 4, 0, 2864));
      }
      // A pauldron of layered crow feathers.
      for (let y = 21; y <= 27; y++) {
        const r = 7.2 - (y - 21) * 0.7;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          if (Math.hypot(x - 6.5, z - 6.5) > r) continue;
          set(x, y, z, (y - 21) % 2 === 0 ? J(G.crowLo, x, y, z, 2865) : feather(x, y, z, 2866));
        }
      }
      for (let k = 0; k < 4; k++) hornCurve(set, [12, 25 - k, 3 + k * 2.5], [14, 23 - k, 3 + k * 2.5], [14.5, 19 - k, 2.5 + k * 2.5], 0.9, () => G.crow, 6);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => coat(x, y, z, 2870));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 13, z, twine(x, 13, z));
        for (let y = 16; y <= 19; y++) for (let x = 4; x <= 7; x++) set(x, y, 11, y === 16 || x === 4 ? G.stitch : J(G.patchGreen, x, y, 11, 2871));
      }
      if (flags.boots) {
        limb(set, 2, 11, (x, y, z) => (y === 6 || y === 9 ? twine(x, y, z) : sack(x, y, z, 2872)), 1, 12, 1, 12);
        box(set, 2, 0, 2, 11, 3, 14, (x, y, z) => (y === 0 ? J(G.wood, x, y, z, 2873) : sack(x, y, z, 2874)));
        for (const x of [3, 6, 9]) set(x, 11, 1, straw(x, 11, 1, 2875));
      }
    },
  };
}

/** Wraps a setter so a painter may return `{ c, g }` for a glowing voxel as well as a bare colour. */
const lit = (set) => (x, y, z, c) => (typeof c === 'object' ? set(x, y, z, c.c, c.g) : set(x, y, z, c));

function harvestfireCloth(K) {
  const { box, hoodShell, bodyShell, shoulderTop, skirt, limb } = K;
  // Coat-cloth going from rusty brown at the shoulders to smouldering ember at the hem.
  const robe = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (y + 10) / 28));
    return J(mix(G.rust, ((x + y) & 3) === 0 ? G.coatLo : G.coat, t), x, y, z, 2880, 0.04);
  };
  const hot = (x, y, z) => Math.abs(Math.sin(x * 0.9 + z * 0.7) * 1.8 + Math.sin(y * 0.6)) < 0.22;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => robe(x, y + 12, z), { r: 8.2, crown: 2 });
      // A broad straw hat over the hood: a wide plaited brim and a tall crown with a twine band.
      const brim = rowY(13);
      for (let z = 0; z <= 19; z++) for (let x = 0; x <= 19; x++) {
        const d = Math.hypot(x + 0.5 - 10, z + 0.5 - 10);
        if (d > 10) continue;
        const droop = d > 8.4 ? -1 : 0;
        set(x, brim + droop, z, ((Math.round(d * 1.3) + Math.round(Math.atan2(z - 10, x - 10) * 4)) & 1) ? straw(x, 13, z, 2881) : J(G.strawMid, x, 13, z, 2882));
      }
      for (let y = brim + 1; y <= brim + 5; y++) for (let z = 3; z <= 16; z++) for (let x = 3; x <= 16; x++) {
        const d = Math.hypot(x + 0.5 - 10, z + 0.5 - 10);
        const r = 6.2 - (y - brim) * 0.35;
        if (d > r || (d < r - 1.2 && y < brim + 5)) continue;
        set(x, y, z, y === brim + 1 || y === brim + 2 ? twine(x, y, z) : straw(x, y, z, 2883));
      }
      // Harvest candles stuck in the band, burning.
      for (const a of [0.4, 1.6, 2.8, 4.2, 5.4]) {
        const x = Math.round(10 + Math.cos(a) * 6.4);
        const z = Math.round(10 + Math.sin(a) * 6.4);
        for (let y = brim + 2; y <= brim + 4; y++) set(x, y, z, J(G.wax, x, y, z, 2884, 0.03));
        set(x, brim + 5, z, G.flameHi, true);
      }
      // Embers glowing along the hem of the hood.
      for (let x = 3; x <= 16; x++) for (const z of [3, 16]) if (H.has(x, rowY(0), z) && (x % 3) !== 0) set(x, rowY(0), z, G.ember, true);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, robe);
      // The skirt and box helpers pass a bare colour; `lit` lets the burning hem glow.
      skirt(lit(set), 4, -10, (x, y, z) => (y <= -9 ? { c: ((x + z) & 1) ? G.ember : G.flame, g: true } : y === -8 ? J(G.char, x, y, z, 2885) : robe(x, y, z)), 0.2);
      for (let y = -7; y <= 17; y++) for (let x = 4; x <= 21; x++) for (const z of [3, 4, 13, 14]) if (T.has(x, ty(y), z) && hot(x, y, z) && y < 6) set(x, y, z, hash3(x, y, z, 2886) > 0.6 ? G.flameHi : G.ember, true);
      for (let x = 5; x <= 20; x++) for (const z of [13, 14]) set(x, 6, z, twine(x, 6, z));
      // A corn dolly tied at the breast.
      for (let y = 9; y <= 15; y++) for (let x = 11; x <= 14; x++) {
        const w = y > 13 ? 1 : 2;
        if (Math.abs(x - 12.5) > w) continue;
        set(x, y, 15, y === 13 ? twine(x, y, 15) : straw(x, y, 15, 2887));
      }
      // A thatch of straw over the shoulders, hanging in a ragged fringe.
      shoulderTop(set, 19, (x, y, z) => straw(x, y, z, 2888));
      for (let y = 14; y <= 21; y++)
        for (let x = 2; x <= 23; x++)
          for (let z = 1; z <= 16; z++) {
            const d = ((x - 12.5) / 10.6) ** 2 + ((z - 8.5) / 7.8) ** 2;
            const fringe = 14 + Math.round(hash3(x, 0, z, 2889) * 3);
            if (d > 1 || d < 0.52 || y < fringe) continue;
            set(x, y, z, straw(x, y, z, 2890));
          }
    },
    paintArm(A, set) {
      limb(set, 10, 21, (x, y, z) => robe(x, y, z), 3, 10, 3, 10);
      // Wide sleeves smouldering at the cuff.
      box(lit(set), 1, 5, 1, 12, 11, 12, (x, y, z) => (y === 5 ? { c: (x + z) & 1 ? G.ember : G.flame, g: true } : y === 6 ? J(G.char, x, y, z, 2891) : robe(x, y + 6, z)));
      box(set, 2, 1, 2, 11, 5, 11, (x, y, z) => J(G.coatLo, x, y, z, 2892));
      // A shoulder of thatch.
      for (let y = 20; y <= 26; y++) {
        const r = 7.4 - (y - 20) * 0.8;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) if (Math.hypot(x - 6.5, z - 6.5) <= r) set(x, y, z, y === 22 ? twine(x, y, z) : straw(x, y, z, 2893));
      }
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        set(6.5 + Math.cos(a) * 7.6, 19, 6.5 + Math.sin(a) * 7.6, straw(k, 19, 0, 2894));
      }
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 23, (x, y, z) => robe(x, y - 6, z));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 12, z, twine(x, 12, z));
      }
      if (flags.boots) {
        box(set, 2, 0, 3, 11, 5, 13, (x, y, z) => (y === 4 ? twine(x, y, z) : straw(x, y, z, 2895)));
        set(6, 1, 2, G.ember, true);
        for (const x of [5, 7]) set(x, 2, 13, straw(x, 2, 13, 2896));
      }
    },
  };
}

/** Painters for the three Grimthresh sets, given armorBeasts' shell helpers. */
export const grimArmor = (K) => ({
  grimthreshset: () => wickerheartPlate(K),
  grimthreshleather: () => crowkeeperLeather(K),
  grimthreshcloth: () => harvestfireCloth(K),
});

/** Each set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const GRIM_COVER = {
  grimthreshset: { skin: (x, y, z) => wicker(x, y, z, 2897), belt: (x, y, z, b) => (b ? flame(x, y, z) : iron(x, y, z, 2898)) },
  grimthreshleather: { skin: (x, y, z) => coat(x, y, z, 2899), belt: (x, y, z, b) => (b ? J(G.button, x, y, z, 2900) : twine(x, y, z)) },
  grimthreshcloth: { skin: (x, y, z) => J(((x + y) & 3) === 0 ? G.coatLo : G.coat, x, y, z, 2901), belt: (x, y, z, b) => (b ? G.ember : twine(x, y, z)) },
};
