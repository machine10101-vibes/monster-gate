import { hash3, jitter, mix } from '../engine/voxel.js';
import { SOBEK } from '../data/sobekar.js';

/**
 * Armour made from Sobekar, the River King, and the Sickleclaw Raptors of his gorge. Three bespoke sets on the
 * hunter's canvases (see armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`:
 *
 *   Riverking Plate (sobekarset)         banded slate scale plate over an ochre belly: a helm shaped like his long
 *                                        skull with a fang-lined snout for a visor and an amber eye on each cheek, a
 *                                        collar of fangs, a ridge of sail down the back, a hooked black claw over each
 *                                        fist and pauldrons of lapped scute
 *   Sickleclaw Leathers (sobekarleather) river hide laced over a pale belly panel under a mantle of russet quills
 *                                        barred in black: a cowl with a raptor's jaw for a brow and a raised crest of
 *                                        teal feathers, a sickle claw along each bracer and on each boot
 *   Sailweave Robes (sobekarcloth)       robes cut from the sail itself, orange flushing to blood red at the hem and
 *                                        barred in dark blue, pale eyespots down the front, a collar of teal crest
 *                                        feathers and a fang at the brow of the hood
 *
 * The three-dimensional pieces (the sail over the crown and down the back, the thumb claws, the quill fans) are
 * trophies worn over these (src/entities/monsterTrophies.js).
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const P = SOBEK;

const mod = (n, m) => ((n % m) + m) % m;

/**
 * Lapped river scale for the plate: rows of keeled scutes four wide and four tall, laid like brickwork. Each is
 * shadowed along its foot where the row below tucks under it, lit along its top edge and brightest down its keel,
 * and every fourth row is one of the dark saddle bands of his back.
 */
function plate(x, y, z, seed = 5000) {
  const row = Math.floor((y + 96) / 4);
  const v = mod(y + 96, 4);
  const u = mod(x + z + (row & 1) * 2, 4);
  const dark = mod(row, 4) === 0;
  const keel = u === 2;
  let c;
  if (v === 0) c = dark ? P.scuteLo : u === 0 ? P.band : P.hideLo;
  else if (u === 0) c = dark ? P.scuteLo : P.hideLo;
  else if (v === 3) c = dark ? (keel ? P.hide : P.scuteHi) : keel ? P.hidePale : P.hideHi;
  else if (v === 2) c = dark ? (keel ? P.scuteHi : P.scute) : keel ? P.hideHi : P.hideMid;
  else c = dark ? P.scute : keel ? P.hideMid : P.hide;
  return J(c, x, y, z, seed, 0.02);
}
/** One big lapped scute on a pauldron, cuff or tasset: k is the row within the lap (0 at its foot), n its height. */
function lap(k, n, x, y, z, seed = 5005) {
  const c = k <= 0 ? P.scuteLo : k >= n - 1 ? P.hideHi : k === n - 2 ? P.hideMid : mod(x + z, 5) === 0 ? P.hideLo : P.hide;
  return J(c, x, y, z, seed, 0.02);
}
/**
 * Supple river hide for the leathers: the same lapped scales as the plate but finer (three wide, three tall), paler
 * and soft-edged, with a dark saddle band every fourth row of them.
 */
function hide(x, y, z, seed = 5010) {
  const row = Math.floor((y + 96) / 3);
  const v = mod(y + 96, 3);
  const u = mod(x + z + (row & 1) * 2, 3);
  const dark = mod(row, 4) === 0;
  let c;
  if (dark) c = v === 0 ? P.hideLo : v === 2 && u === 1 ? P.hideMid : P.hide;
  else if (v === 0) c = u === 0 ? P.hide : mix(P.hide, P.hideMid, 0.55);
  else if (v === 2) c = u === 1 ? mix(P.hideHi, P.hidePale, 0.5) : P.hideHi;
  else c = u === 0 ? mix(P.hide, P.hideMid, 0.55) : u === 1 ? P.hideHi : P.hideMid;
  return J(c, x, y, z, seed, 0.02);
}
/** Belly plates: broad bands three rows tall, lit at the top and shadowed where the next one laps. */
const belly = (x, y, z, seed = 5020) => {
  const v = mod(y + 96, 3);
  return J(v === 0 ? P.bellyLo : v === 2 ? P.bellyHi : mod(x, 4) === 0 ? P.bellyLo : P.belly, x, y, z, seed + 1, 0.022);
};
const bone = (x, y, z, seed = 5030) => J(hash3(x, y >> 1, z, seed) > 0.72 ? P.boneHi : hash3(x, y, z, seed + 1) < 0.2 ? P.boneLo : P.bone, x, y, z, seed + 2, 0.03);
/** Black back-scutes, lapped like the plate but smaller: three rows tall, a grey sheen along each top edge. */
const scute = (x, y, z, seed = 5040) => {
  const row = Math.floor((y + 96) / 3);
  const v = mod(y + 96, 3);
  const u = mod(x + z + (row & 1) * 2, 4);
  return J(v === 0 || u === 0 ? P.scuteLo : v === 2 ? (u === 2 ? P.hide : P.scuteHi) : P.scute, x, y, z, seed + 2, 0.02);
};
const tooth = (t) => (t > 0.6 ? P.toothHi : t < 0.2 ? P.toothLo : P.tooth);
const claw = (t) => (t > 0.8 ? P.clawHi : t < 0.15 ? P.boneLo : P.claw);
/** A quill: russet barred in black, cream at the tip; k runs along it. */
const quill = (k, n, seed = 0) => (k >= n - 1 ? P.quillTip : (k + seed) % 3 === 2 ? P.quillBar : (k + seed) & 1 ? P.quill : P.quillMid);
/**
 * A coat of raptor feathers in lapped tiers four rows deep: bright russet at the top of each tier with a paler shaft
 * down every feather, a black bar across near its foot, and a scalloped edge of cream tips over the tier below.
 */
function feathers(x, y, z, seed = 5045) {
  const shaft = mod(x + z, 2) === 0;
  const k = mod(y + 96, 4);
  if (k === 0) return J(shaft ? P.quillTip : P.quillBar, x, y, z, seed, 0.02);
  if (k === 1) return J(P.quillBar, x, y, z, seed, 0.02);
  return J(k === 2 ? (shaft ? P.quillMid : P.quill) : shaft ? P.quillHi : P.quillMid, x, y, z, seed + 1, 0.022);
}
/** Teal crest plumage: feathers two wide, a bright shaft and tip, deep teal between. */
const crest = (x, y, z, seed = 5050) => {
  const shaft = mod(x + z, 2) === 0;
  const k = mod(y + 96 + ((x + z) >> 1), 3);
  return J(k === 0 ? P.crestLo : shaft && k === 2 ? P.crestHi : P.crest, x, y, z, seed + 2, 0.025);
};

/**
 * Cloth cut from the sail: t runs 0 at the shoulder to 1 at the hem, flushing gold through orange to blood red. The
 * dark ribs of the spines run down it every sixth column, and between them sit his dark blue bars, one across each
 * panel with its shadow under it, staggered panel to panel as they are on the living sail.
 */
function sail(x, y, z, t, seed = 5060) {
  const u = Math.max(0, Math.min(1, t));
  const col = u < 0.35 ? mix(P.sailHi, P.sailMid, u / 0.35) : u < 0.75 ? mix(P.sailMid, P.sail, (u - 0.35) / 0.4) : mix(P.sail, P.sailRim, (u - 0.75) / 0.25);
  const h = x + z;
  const rib = mod(h, 6);
  if (rib === 0) return J(mix(col, P.sailLo, 0.75), x, y, z, seed, 0.02);
  const panel = Math.floor(h / 6);
  const by = mod(y + 96 + mod(panel, 2) * 5, 10);
  if (by === 0) return J(rib === 3 ? P.sailBarHi : P.sailBar, x, y, z, seed + 1, 0.02);
  if (by === 1 && rib >= 2 && rib <= 4) return J(mix(col, P.sailBar, 0.55), x, y, z, seed + 1, 0.02);
  // The membrane is lighter in the middle of each panel, where the light comes through it.
  return J(rib === 3 ? mix(col, P.sailHi, 0.22) : col, x, y, z, seed + 2, 0.022);
}
/** A pale eyespot ringed in dark blue on a face of constant x (n = 0) or constant z (n = 2). */
function eyespot(set, n, at, a0, b0, r = 1) {
  for (let a = -r - 1; a <= r + 1; a++)
    for (let b = -r - 1; b <= r + 1; b++) {
      const d = Math.hypot(a, b);
      if (d > r + 1.2) continue;
      const p = n === 0 ? [at, b0 + b, a0 + a] : [a0 + a, b0 + b, at];
      set(p[0], p[1], p[2], d <= r ? J(P.sailSpot, ...p, 5070, 0.02) : J(P.sailBar, ...p, 5071, 0.03));
    }
}

function riverkingPlate(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => plate(x, y, z, 5100), { crown: 2.8, low: 2 });
      // The snout: his upper jaw jutting out over the brow for a visor, narrowing to a bulb at its end.
      for (let z = 14; z <= 19; z++) {
        const half = z === 19 ? 3.4 : 5.6 - (z - 14) * 0.75;
        for (let x = 3; x <= 16; x++) {
          if (Math.abs(x + 0.5 - 10) > half) continue;
          for (const r of [10, 11, 12]) {
            if (r === 12 && z > 17) continue;
            set(x, rowY(r), z, r === 12 ? scute(x, r, z, 5101) : plate(x, r + 3, z, 5102));
          }
          // Fangs hang from the edge of the jaw, long and short by turns.
          const edge = Math.abs(x + 0.5 - 10) > half - 1 || z === 19;
          if (edge && (x + z) % 2 === 0) {
            set(x, rowY(9), z, P.tooth);
            if ((x + z) % 4 === 0) set(x, rowY(8), z, P.toothHi);
          }
        }
      }
      for (const x of [8, 11]) set(x, rowY(12), 19, P.pupil);
      // Cheek plates down to the jaw, an amber eye burning on each, and a tusk of the lower jaw standing up in front.
      for (const x of [2, 17]) {
        for (let r = 3; r <= 11; r++) for (let z = 9; z <= 14; z++) {
          if (r < 5 && z < 11) continue;
          set(x, rowY(r), z, r === 3 ? bone(x, r, z, 5103) : plate(x, r, z, 5104));
        }
        for (const [r, z] of [[9, 13], [9, 12], [10, 13], [10, 12]]) set(x, rowY(r), z, r === 9 && z === 13 ? P.eyeHi : P.eye, true);
        set(x, rowY(10), 11, P.pupil);
        const jx = x < 10 ? 4 : 15;
        for (let z = 14; z <= 16; z++) set(jx, rowY(3), z, bone(jx, 3, z, 5105));
        for (const r of [4, 5]) set(jx, rowY(r), 16, r === 5 ? P.toothHi : P.tooth);
      }
      // A ridge of black scutes over the crown, under the sail.
      for (let z = 4; z <= 15; z++) for (const x of [9, 10]) {
        const top = rowY(12) + Math.round(2.8 * (1 - (((z + 0.5 - 10) / 8.1) ** 2) * 0.95));
        set(x, top + 1, z, scute(x, top, z, 5106));
        if (z % 3 === 0) set(x, top + 2, z, J(P.scuteHi, x, top, z, 5107));
      }
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      // Scale plate over the back and flanks, the pale belly plates down the front.
      bodyShell(set, 5, 18, (x, y, z) => (z >= 13 && x >= 9 && x <= 16 && y <= 16 ? belly(x, y, z, 5110) : plate(x, y, z, 5111)), 14);
      for (let y = 5; y <= 16; y++) for (const x of [8, 17]) set(x, y, 15, scute(x, y, 15, 5112));
      // A collar of fangs round the throat, points down.
      for (let x = 6; x <= 19; x++) {
        set(x, 18, 15, bone(x, 18, 15, 5113));
        if (x % 2 === 0) { set(x, 17, 15, P.tooth); set(x, 16, 16, P.toothHi); }
      }
      // An amber eye in a socket of scute at the breastbone.
      for (let y = 10; y <= 14; y++) for (let x = 10; x <= 15; x++) {
        const d = Math.hypot(x - 12.5, (y - 12) * 1.2);
        if (d > 2.9) continue;
        if (d > 1.9) set(x, y, 15, scute(x, y, 15, 5114));
        else set(x, y, 16, Math.abs(x - 12.5) < 1 ? P.pupil : d < 1 ? P.eyeHi : P.eye, Math.abs(x - 12.5) >= 1);
      }
      // The root of the sail down the back between two rows of black scutes.
      for (let y = 5; y <= 19; y++) {
        const t = (y - 5) / 14;
        for (const x of [12, 13]) {
          set(x, y, 3, J(P.sailRoot, x, y, 3, 5115));
          for (const z of [2, 1]) set(x, y, z, y % 4 === 0 ? bone(x, y, z, 5116) : sail(x, y * 2 + z, z, 0.2 + (3 - z) * 0.2 + Math.sin(t * Math.PI) * 0.1, 5117));
        }
        if (y % 2 === 0) for (const x of [9, 10, 15, 16]) set(x, y, 3, scute(x, y, 3, 5118));
      }
      // Tassets: two lapped rows of scute below the belt, front and back, each hung with fangs along its foot.
      for (const z of [3, 15]) for (let x = 6; x <= 19; x++) {
        if (z === 15 && x >= 11 && x <= 14) continue;
        for (let y = -6; y <= -1; y++) {
          const k = (y + 6) % 3;
          if (y < -3 && (x < 8 || x > 17)) continue;
          set(x, y, z, lap(k, 3, x, y, z, 5119));
        }
        if (x % 2 === 0 && x >= 8 && x <= 17) set(x, -7, z, x % 4 === 0 ? P.toothHi : P.tooth);
      }
      // A tongue of the sail hangs between the tassets: gold flushing to red, one dark bar, an eyespot, a fang at its point.
      for (let y = -11; y <= -1; y++) {
        const half = y < -9 ? (y + 12) * 0.5 : 2;
        for (let x = 11; x <= 14; x++) {
          if (Math.abs(x - 12.5) > half) continue;
          const t = (-1 - y) / 10;
          const c = y === -4 ? (x === 12 || x === 13 ? P.sailBarHi : P.sailBar) : mix(P.sailHi, P.sailRim, t * t);
          set(x, y, 16, J(x === 11 || x === 14 ? mix(c, P.sailLo, 0.45) : c, x, y, 16, 5121, 0.02));
        }
      }
      for (const x of [12, 13]) { set(x, -7, 17, P.sailSpot); set(x, -12, 16, P.toothHi); }
      // The tail of the back sail runs on below the belt between the rear tassets.
      for (let y = -9; y <= -1; y++) for (const x of [12, 13]) for (const z of [2, 1]) {
        if (z === 1 && y < -6) continue;
        set(x, y, z, y % 4 === 0 ? bone(x, y, z, 5123) : sail(x, y * 2 + z, z, 0.45 + (-1 - y) * 0.06, 5124));
      }
      // Ribs of spine bone curve round the flanks from the back plate to the belly.
      for (const y of [8, 11, 14]) for (const x of [4, 21]) for (let z = 6; z <= 12; z++) set(x === 4 ? 3 : 22, y + (z > 10 ? -1 : 0), z, bone(x, y, z, 5122));
      shoulderTop(set, 19, (x, y, z) => scute(x, y, z, 5120));
    },
    paintArm(A, set) {
      limb(set, 6, 17, (x, y, z) => (y === 16 ? scute(x, 2, z, 5130) : plate(x, y, z, 5131)), 1, 12, 1, 12);
      // The wrist: a cuff of black scute with a row of fangs standing up out of it along the forearm.
      for (let x = 1; x <= 11; x++) for (let z = 1; z <= 11; z++) {
        if (x > 1 && x < 11 && z > 1 && z < 11) continue;
        set(x, 6, z, scute(x, 1, z, 5129));
        if (x === 11 && z % 3 === 0) set(12, 7, z, P.tooth);
      }
      box(set, 1, 1, 1, 12, 6, 12, (x, y, z) => (y === 5 ? scute(x, y, z, 5132) : J(P.hideLo, x, y, z, 5133)));
      // The thumb claw: hooked out and down over the fist.
      hornCurve(set, [6.5, 7, 12.5], [6.5, 4, 16], [6.5, -1, 13.5], 1.5, claw, 10);
      // A fin of scute along the outside of the forearm.
      for (let y = 8; y <= 15; y++) set(12, y, 6, y % 2 ? scute(12, y, 6, 5134) : J(P.scuteHi, 12, y, 6, 5135));
      // The pauldron: lapped scutes in three rows, a bone rim, and a small fin of sail standing on it.
      for (let y = 18; y <= 28; y++) {
        const r = y < 22 ? 5 + (y - 18) * 0.75 : 8 - (y - 22) * 0.75;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          const d = Math.hypot(x - 6.5, z - 6.5);
          if (d > r || (d < r - 2 && y < 27)) continue;
          // Three lapped rows of scute, each lit along its top edge, over a rim of bone.
          if (y === 18) { set(x, y, z, bone(x, y, z, 5136)); continue; }
          set(x, y, z, lap((y - 19) % 3, 3, x, y, z, 5137));
        }
      }
      for (let x = 3; x <= 10; x++) {
        const h = Math.round(1 + 2.2 * Math.sin(((x - 3) / 7) * Math.PI));
        for (let k = 0; k < h; k++) set(x, 28 + k, 6, (x - 3) % 3 === 0 ? bone(x, 28 + k, 6, 5140) : sail(x, 28 + k, 6, 0.3 + k * 0.25, 5141));
      }
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => (y === 12 || y === 23 ? scute(x, y === 12 ? 1 : 2, z, 5150) : plate(x, y + 2, z, 5151)), 1, 12, 1, 12);
        // The knee cop: a boss of black scute ringed in fangs, for the eye that rides on it (see the trophies).
        for (let y = 11; y <= 16; y++) for (let x = 3; x <= 9; x++) {
          const d = Math.hypot(x - 6, y - 13.5);
          if (d > 3.2) continue;
          set(x, y, 12, d > 2.2 ? ((x + y) % 2 === 0 ? P.tooth : P.boneLo) : J(P.scuteLo, x, y, 12, 5152, 0.02));
        }
      }
      if (flags.boots) {
        limb(set, 3, 11, (x, y, z) => (y === 10 ? scute(x, 2, z, 5153) : plate(x, y + 5, z, 5154)), 1, 12, 1, 12);
        // A row of fangs hangs from the top of the greave down its front.
        for (let x = 3; x <= 9; x += 3) { set(x, 9, 12, P.tooth); set(x, 8, 12, P.toothLo); }
        box(set, 0, 0, 0, 13, 3, 14, (x, y, z) => (y === 0 ? J(P.hideLo, x, y, z, 5155) : plate(x, y, z, 5156)));
        // Three toes; their black claws are sculpted over them (see the trophies).
        for (const x of [1, 6, 11]) {
          for (let z = 14; z <= 15; z++) for (const xx of [x, x + 1]) set(xx, 1, z, scute(xx, 1, z, 5157));
        }
        // A fin of sail at the heel.
        for (let y = 2; y <= 8; y++) for (const x of [6, 7]) set(x, y, 0, y % 3 === 0 ? bone(x, y, 0, 5158) : sail(x, y, 0, 0.5, 5159));
      }
    },
  };
}

function sickleclawLeather(K) {
  const { box, capShell, hornCurve, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      capShell(set, rowY, (x, y, z) => hide(x, y, z, 5200), { crown: 2.6, low: 1 });
      // A raptor's upper jaw for a brow: a short beak of bone over the eyes with small teeth under it.
      for (let z = 15; z <= 18; z++) {
        const half = 4.6 - (z - 15) * 1.1;
        for (let x = 4; x <= 15; x++) {
          if (Math.abs(x + 0.5 - 10) > half) continue;
          set(x, rowY(11), z, bone(x, 11, z, 5201));
          if (z < 18) set(x, rowY(12), z, bone(x, 12, z, 5202));
          if ((x + z) % 2 === 0 && Math.abs(x + 0.5 - 10) > half - 1.2) set(x, rowY(10), z, P.toothHi);
        }
      }
      for (const x of [6, 13]) set(x, rowY(12), 16, P.rapEye, true);
      // The crest: teal feathers raised along the crown, tallest at the front.
      for (let z = 3; z <= 15; z++) {
        const top = rowY(12) + Math.round(2.6 * (1 - (((z + 0.5 - 10) / 8.1) ** 2) * 0.95));
        const h = 1 + Math.round(((z - 3) / 12) * 3 + ((z & 1) ? 1 : 0));
        for (let k = 1; k <= h; k++) for (const x of [9, 10]) set(x, top + k, z, k === h ? J(P.crestHi, x, k, z, 5203) : crest(x, k, z, 5204));
      }
      // Barred quills swept back behind each ear.
      for (const x of [2, 17]) for (let q = 0; q < 3; q++) for (let k = 0; k < 7; k++) set(x, rowY(9 - q * 2) + Math.round(k * 0.4), 9 - k, quill(k, 7, q));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => (z >= 13 && x >= 10 && x <= 15 && y <= 15 ? belly(x, y, z, 5210) : hide(x, y, z, 5211)), 14);
      // The belly panel laced down both sides with sinew.
      for (let y = 5; y <= 15; y++) for (const x of [9, 16]) set(x, y, 15, y & 1 ? P.toothLo : J(P.hideLo, x, y, 15, 5212));
      // The harness: a strap of raptor skin from each shoulder down to the belt, studded with fangs.
      for (let y = 5; y <= 13; y++) for (const s of [-1, 1]) {
        const x = Math.round(12.5 + s * (5.5 - (13 - y) * 0.2) - 0.5);
        for (const xx of [x, x - s]) set(xx, y, 15, J(xx === x ? P.rapSkin : P.rapSkinLo, xx, y, 15, 5216, 0.02));
        if (y % 3 === 0) set(x, y, 16, y % 6 === 0 ? P.toothHi : P.tooth);
      }
      // A mantle of russet feathers barred in black over the shoulders, longer down the back.
      for (let y = 13; y <= 21; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 1; z <= 16; z++) {
            const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 8) ** 2;
            const low = z < 6 ? 13 : 16;
            if (y < low || d > 1 || d < 0.55 - (y - 17) * 0.05) continue;
            if (y < 18 && ((x + z) % 3) === 0) continue;
            set(x, y, z, y === low ? J(P.quillTip, x, y, z, 5213, 0.02) : feathers(x, y, z, 5213));
          }
      // A kilt of barred feathers hangs from the belt in two tiers, parted at the front, cream tips along its hem.
      for (let y = -9; y <= -1; y++) {
        const paint = (x, z) => set(x, y, z, y === -9 ? ((x + z) % 2 === 0 ? J(P.quillTip, x, y, z, 5217, 0.02) : null) : feathers(x, y + 1, z, 5217));
        for (let x = 5; x <= 20; x++) {
          if (!(x >= 11 && x <= 14)) paint(x, 15);
          paint(x, 3);
        }
        for (const x of [4, 21]) for (let z = 4; z <= 14; z++) paint(x, z);
      }
      // A sickle claw for a clasp at the throat, and a few teal feathers either side of it.
      hornCurve(set, [10, 17, 16], [13, 15, 17], [15, 18, 16], 1.1, (t) => (t > 0.7 ? P.sickleHi : P.sickle), 8);
      for (const x of [8, 9, 16, 17]) for (const y of [15, 16]) set(x, y, 16, crest(x, y, 16, 5214));
      shoulderTop(set, 19, (x, y, z) => hide(x, y, z, 5215));
    },
    paintArm(A, set) {
      box(set, 1, 4, 1, 12, 21, 12, (x, y, z) => (y === 4 || y === 12 ? J(P.hideLo, x, y, z, 5220) : hide(x, y, z, 5221)));
      box(set, 2, 1, 2, 11, 4, 11, (x, y, z) => J(P.rapSkinLo, x, y, z, 5222));
      // A bracer of raptor skin over the forearm, banded top and bottom and laced with sinew down the inside.
      box(set, 1, 5, 1, 12, 12, 12, (x, y, z) => J(y === 5 || y === 11 ? P.rapSkinLo : mod(x + z, 4) === 0 ? mix(P.rapSkin, P.rapSkinLo, 0.5) : P.rapSkin, x, y, z, 5224, 0.02));
      for (let y = 6; y <= 10; y += 2) for (const z of [5, 7]) set(1, y, z, P.toothLo);
      // A sickle claw bound along the outside of the bracer.
      hornCurve(set, [12.5, 5, 6.5], [14, 11, 6.5], [12, 16, 8.5], 1.2, (t) => (t > 0.7 ? P.sickleHi : P.sickle), 10);
      for (const y of [6, 10]) for (let z = 5; z <= 8; z++) set(12, y, z, P.toothLo);
      // A fan of barred quills at the elbow.
      for (let q = 0; q < 4; q++) for (let k = 0; k < 6; k++) set(12 + (k > 2 ? 1 : 0), 13 + q + Math.round(k * 0.3), 4 - k + q, quill(k, 6, q));
      // A pauldron of layered quills.
      for (let y = 21; y <= 27; y++) {
        const r = 7.2 - (y - 21) * 0.7;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) {
          if (Math.hypot(x - 6.5, z - 6.5) > r) continue;
          set(x, y, z, feathers(x, y, z, 5223));
        }
      }
      for (let a = 0; a < 12; a++) set(6.5 + Math.cos((a / 12) * Math.PI * 2) * 7.3, 20, 6.5 + Math.sin((a / 12) * Math.PI * 2) * 7.3, P.quillTip);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 24, (x, y, z) => hide(x, y, z, 5230));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 13, z, J(P.rapSkinLo, x, 13, z, 5231));
        // A row of fangs down the outside seam.
        for (let y = 15; y <= 23; y += 2) set(11, y, 6, y % 4 === 3 ? P.toothHi : P.tooth);
      }
      if (flags.boots) {
        limb(set, 2, 11, (x, y, z) => (y === 10 ? J((x + z) % 3 === 0 ? P.rapSkin : P.rapSkinLo, x, y, z, 5232, 0.02) : hide(x, y + 3, z, 5233)), 1, 12, 1, 12);
        box(set, 2, 0, 2, 11, 3, 14, (x, y, z) => (y === 0 ? J(P.hideLo, x, y, z, 5234, 0.02) : J(y === 2 ? P.rapSkin : (x + z) % 4 === 0 ? P.rapSkinLo : mix(P.rapSkin, P.rapSkinLo, 0.4), x, y, z, 5235, 0.02)));
        // The raised sickle claw on the inner toe, and a cuff of quills.
        hornCurve(set, [3.5, 2.5, 13], [3.5, 6, 15.5], [3.5, 2, 17], 1.2, (t) => (t > 0.7 ? P.sickleHi : P.sickle), 8);
        for (let x = 1; x <= 11; x += 2) for (const z of [1, 11]) { set(x, 11, z, P.quill); set(x, 12, z + (z > 5 ? 1 : -1), P.quillBar); }
      }
    },
  };
}

function sailweaveCloth(K) {
  const { box, hoodShell, bodyShell, shoulderTop, skirt, limb } = K;
  // The robe runs from the shoulder (row 19) to the hem (row -10).
  const robe = (x, y, z) => sail(x, y, z, (19 - y) / 29, 5300);
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => sail(x, y, z, 0.15 + (rowY(15) - y) / 30, 5301), { r: 8.3, crown: 3 });
      // A fang at the brow and a band of bone under it.
      for (let x = 6; x <= 13; x++) set(x, rowY(11), 17, bone(x, 11, 17, 5302));
      for (const [r, c] of [[11, P.toothLo], [10, P.tooth], [9, P.toothHi]]) for (const x of [9, 10]) { if (r === 9 && x === 10) continue; set(x, rowY(r), 18, c); }
      // A pale eyespot on each side of the hood.
      for (const x of [1, 18]) if (H.has(x === 1 ? 2 : 17, rowY(9), 9)) eyespot(set, 0, x === 1 ? 2 : 17, 9, rowY(9), 1);
      // A fin of spines over the crown.
      for (let z = 4; z <= 15; z++) {
        const top = rowY(12) + Math.round(3 * (1 - (((z + 0.5 - 10) / 8.3) ** 2) * 0.9));
        const h = 1 + Math.round(2.4 * Math.sin(((z - 4) / 11) * Math.PI));
        for (let k = 1; k <= h; k++) for (const x of [9, 10]) set(x, top + k, z, (z - 4) % 3 === 0 ? bone(x, k, z, 5303) : k === h ? J(P.sailRim, x, k, z, 5304) : J(P.sailMid, x, k, z, 5305));
      }
      // The hem of the hood rimmed in red.
      for (let x = 2; x <= 17; x++) for (let z = 2; z <= 17; z++) if (H.has(x, rowY(0), z)) set(x, rowY(0), z, J(P.sailRim, x, 0, z, 5306));
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, robe);
      skirt(set, 4, -10, (x, y, z) => (y <= -9 ? J(P.sailRim, x, y, z, 5310) : robe(x, y, z)), 0.2);
      // A sash of slate hide with a fang for a toggle.
      for (let x = 5; x <= 20; x++) for (const z of [13, 14]) set(x, 6, z, J(((x >> 1) & 1) ? P.hide : P.hideLo, x, 6, z, 5311));
      for (const y of [4, 5, 6]) set(15, y, 15, y === 4 ? P.toothHi : P.tooth);
      // Eyespots down the front of the robe, as down the sail.
      for (const [x, y] of [[12, 13], [12, 0], [12, -6]]) if (T.has(x, ty(y), 14)) eyespot(set, 2, 14, x, y, 1);
      eyespot(set, 2, 14, 12, 13, 1);
      // A collar of teal crest feathers, and a ruff of them down onto the breast.
      shoulderTop(set, 19, (x, y, z) => crest(x, y, z, 5312));
      for (let y = 16; y <= 20; y++)
        for (let x = 3; x <= 22; x++)
          for (let z = 2; z <= 16; z++) {
            const d = ((x - 12.5) / 10.2) ** 2 + ((z - 8.5) / 7.6) ** 2;
            const fringe = 16 + Math.round(hash3(x, 0, z, 5313) * 2.4);
            if (d > 1 || d < 0.56 || y < fringe) continue;
            set(x, y, z, y === fringe ? J(P.crestHi, x, y, z, 5314) : crest(x, y, z, 5315));
          }
    },
    paintArm(A, set) {
      limb(set, 10, 21, (x, y, z) => sail(x, y, z, 0.2 + (21 - y) / 24, 5320), 3, 10, 3, 10);
      // Wide sleeves with a red hem over a dark blue cuff.
      box(set, 1, 5, 1, 12, 11, 12, (x, y, z) => (y === 5 ? J(P.sailBar, x, y, z, 5321, 0.02) : y === 6 ? J(P.sailRim, x, y, z, 5322, 0.02) : sail(x, y, z, 0.6, 5323)));
      box(set, 2, 1, 2, 11, 5, 11, (x, y, z) => J(P.hideLo, x, y, z, 5324));
      // A shoulder of teal feathers with a barred quill standing from it.
      for (let y = 20; y <= 25; y++) {
        const r = 7.2 - (y - 20) * 0.85;
        for (let z = 0; z <= 13; z++) for (let x = 0; x <= 13; x++) if (Math.hypot(x - 6.5, z - 6.5) <= r) set(x, y, z, y === 20 ? J(P.crestHi, x, y, z, 5325) : crest(x, y, z, 5326));
      }
      for (let k = 0; k < 6; k++) for (const x of [6, 7]) set(x, 25 + k * 0.8, 5 - k * 0.5, quill(k, 6, x));
      // A row of fangs hangs from each cuff, and a small sail fin runs down the back of the sleeve.
      for (let k = 2; k <= 11; k += 3) for (const [x, z] of [[k, 1], [k, 12], [1, k], [12, k]]) set(x, 4, z, J(P.tooth, x, 4, z, 5327, 0.02));
      for (let y = 7; y <= 16; y++) {
        const w = y < 9 || y > 14 ? 1 : 2;
        for (let x = 7 - w; x <= 6 + w; x++) set(x, y, 13, sail(x, y, 13, (16 - y) / 10, 5328));
      }
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 12, 23, (x, y, z) => ((((y + 70) % 6) + 6) % 6 === 0 ? J(P.sailBarHi, x, y, z, 5330) : J(((x + z) & 3) === 0 ? P.hideLo : P.hide, x, y, z, 5331)));
        for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, 12, z, J(P.toothLo, x, 12, z, 5332));
      }
      if (flags.boots) {
        box(set, 2, 0, 3, 11, 5, 13, (x, y, z) => (y === 4 ? J(P.sailRim, x, y, z, 5333) : J(((x + z) & 1) ? P.hide : P.hideMid, x, y, z, 5334)));
        for (const y of [1, 2]) set(6, y, 13, y === 2 ? P.tooth : P.toothHi);
        set(6, 1, 14, P.toothHi);
      }
    },
  };
}

/** Painters for the three Sobekar sets, given armorBeasts' shell helpers. */
export const sobekArmor = (K) => ({
  sobekarset: () => riverkingPlate(K),
  sobekarleather: () => sickleclawLeather(K),
  sobekarcloth: () => sailweaveCloth(K),
});

/** Each set's own upper-arm and thigh material and belt, painted under the pieces (see COVER in armorBeasts.js). */
export const SOBEK_COVER = {
  sobekarset: { skin: (x, y, z) => plate(x, y, z, 5400), belt: (x, y, z, b) => (b ? ((x === 11 || x === 14) && (y === 1 || y === 4) ? P.bone : x === 12 || x === 13 ? (y === 1 || y === 4 ? P.eye : P.pupil) : y === 2 || y === 3 ? P.eyeHi : P.eye) : y === 0 || y === 5 ? J(P.boneLo, x, y, z, 5401, 0.02) : scute(x, y - 1, z, 5401)) },
  sobekarleather: { skin: (x, y, z) => hide(x, y, z, 5402), belt: (x, y, z, b) => (b ? ((x === 11 || x === 14) && (y === 1 || y === 4) ? P.tooth : x === 12 || x === 13 ? (y === 1 || y === 4 ? P.rapEye : P.pupil) : P.rapEye) : y === 0 || y === 5 ? J(P.rapSkinLo, x, y, z, 5404, 0.02) : J(mod(x + z, 4) === 0 ? P.rapSkinLo : P.rapSkin, x, y, z, 5404, 0.02)) },
  sobekarcloth: { skin: (x, y, z) => sail(x, y, z, 0.35, 5405), belt: (x, y, z, b) => (b ? ((x === 12 || x === 13) && (y === 2 || y === 3) ? P.sailSpot : P.sailBar) : y === 0 || y === 5 ? J(P.scuteLo, x, y, z, 5406, 0.02) : hide(x, y, z, 5406)) },
};
