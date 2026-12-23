import { hash3, jitter, shade } from '../engine/voxel.js';

/**
 * Plate of the Dark Dwarf King (blackrockset): the harness of Black Rock, laid over the same body frame as the
 * other found plate. Thick black iron, every plate edged in gold, set with heartcoals (cut coals banded in gold
 * that burn ember-orange and never burn down) and cut with runes that burn the same colour. It echoes the King's
 * own model (darkDwarfModel.js): his crown of points with a burning stone at the front, his gold nasal and brow,
 * his gold-rimmed black pauldrons and the runes of fire on his hammer.
 *
 *   helm   a squared great helm with a gold brow and nasal over a burning eye slit, under a crown of black iron
 *          points tipped and banded in gold, a heartcoal at the front of the crown and embers in its band
 *   chest  a breastplate rimmed in gold over belly plate, a studded girdle and a fauld of three tassets; the great
 *          heartcoal at the breast, runes down either side and a ridged backplate with a rune on each blade
 *   arms   broad squared pauldrons rimmed in gold with a heartcoal in the face of each, over bell-cuffed
 *          gauntlets with gold knuckles
 *   legs   thigh plates framed in gold with a burning rune, hip plates and a gold knee cop
 *   boots  shin plates over square-toed sabatons with gold toe caps and embers along the sole
 */
const IRON = [0x191b29, 0x24293a, 0x2d3449, 0x343e56];
const DEEP = 0x101014;
const EDGE = 0x626f87;
const GARNET = 0x87292c;
const OXBLOOD = 0x461923;
const GOLD = [0xda9d42, 0xeeb85e, 0xb06c31];
const GOLD_HI = 0xf4d26a;
const GOLD_LO = 0x844623;
const EMBER = 0xff7a1e;
const EMBER_HI = 0xffd27a;
const EMBER_DEEP = 0xc8401a;

const J = (c, x, y, z, s = 0, a = 0.04) => jitter(c, a, hash3(x, y, z, s));
/** Black iron plate, mottled in patches; `t` lifts or drops a whole plate so layers read against each other. */
const iron = (x, y, z, s = 0, t = 1) => shade(J(IRON[(hash3(x >> 1, y >> 1, z >> 1, s) * 4) | 0], x, y, z, s + 1, 0.03), t);
/** The cool grey a plate's edge catches. */
const edge = (x, y, z, s = 0) => J(EDGE, x, y, z, s, 0.03);
const deep = (x, y, z, s = 0) => J(DEEP, x, y, z, s, 0.03);
const gold = (x, y, z, s = 0) => J(GOLD[(hash3(x, y, z, s) * 3) | 0], x, y, z, s + 2, 0.03);
const goldHi = (x, y, z, s = 0) => J(GOLD_HI, x, y, z, s, 0.02);
const goldLo = (x, y, z, s = 0) => J(GOLD_LO, x, y, z, s, 0.03);

/** Fills a box, bounds included; `fn` may return null to leave a voxel alone. */
function box(set, x0, y0, z0, x1, y1, z1, fn) {
  for (let z = z0; z <= z1; z++)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const c = fn(x, y, z);
        if (c !== null && c !== undefined) set(x, y, z, c);
      }
}

/**
 * A heartcoal set in a plate facing z: a cut coal `w` voxels square, hot at its heart, in a band of gold. The low
 * corner of the coal is at (x0, y0).
 */
function heartcoal(set, x0, y0, z, w = 2) {
  for (let a = -1; a <= w; a++)
    for (let b = -1; b <= w; b++) {
      const ra = a < 0 || a >= w;
      const rb = b < 0 || b >= w;
      if (ra && rb) continue;
      const x = x0 + a;
      const y = y0 + b;
      if (ra || rb) {
        set(x, y, z, b < 0 ? goldLo(x, y, z, 1) : gold(x, y, z, 1));
        continue;
      }
      const rim = a === 0 || a === w - 1 || b === 0 || b === w - 1;
      const corner = (a === 0 || a === w - 1) && (b === 0 || b === w - 1);
      const hot = w > 2 ? !rim && (a + b) % 2 === 1 : a === 0 && b === 1;
      set(x, y, z, hot ? EMBER_HI : corner && (w > 2 || a === 1) ? EMBER_DEEP : EMBER, true);
    }
}

/** Dwarf runes, top row first: `#` is a stroke that burns. Three strokes wide, and two wide for a narrow plate. */
const RUNES = [
  ['# #', '###', '# #', '# #'],
  ['#  ', '## ', '# #', '#  '],
  [' # ', '###', ' # ', '# #'],
];
const NARROW_RUNES = [
  ['# ', '##', '# ', '##'],
  ['##', ' #', '##'],
];

/** Cuts a rune into a plate facing z, its top left stroke at (x0, yTop); `flip` mirrors it, `dim` burns it low. */
function rune(set, glyph, x0, yTop, z, { flip = false, dim = false } = {}) {
  glyph.forEach((line, j) => {
    for (let i = 0; i < line.length; i++) {
      if (line[flip ? line.length - 1 - i : i] !== '#') continue;
      set(x0 + i, yTop - j, z, dim || hash3(x0 + i, yTop - j, z, 7) > 0.7 ? EMBER_DEEP : EMBER, true);
    }
  });
}

function paintHelm(H, rowY) {
  const set = (x, r, z, c, g) => H.set(x, rowY(r), z, c, g);
  const ax = (x) => Math.abs(x - 9.5);
  // A square footprint about the head's middle, `half` across, with `cut` taken off each corner.
  const within = (x, z, half, cut) => ax(x) <= half && ax(z) <= half && ax(x) + ax(z) <= 2 * half - cut;
  const helm = (x, z) => within(x, z, 6.5, 2);
  // The shell takes in the corners of the head itself, so the barrel is eight-sided.
  const shell = (x, z) => helm(x, z) && !within(x, z, 5.5, 1);
  const ring = (x, z) => within(x, z, 7.5, 2) && !helm(x, z);
  // The four cut corners of the barrel, which catch the light.
  const facet = (x, z) => ax(x) === 5.5 && ax(z) === 5.5;

  // Nothing of the face shows: black behind the plate.
  for (let r = 0; r <= 11; r++) for (let x = 4; x <= 15; x++) set(x, r, 15, deep(x, r, 15, 13));
  // The barrel: a squared great helm closed over the whole head, a gold rim at its foot, the upper bowl lapped
  // over the lower at the level of the eyes, and the eye slit burning either side of the nasal.
  for (let r = 0; r <= 11; r++)
    for (let z = 3; z <= 16; z++)
      for (let x = 3; x <= 16; x++) {
        if (!shell(x, z)) continue;
        if (z === 16 && r === 5 && ax(x) > 1) set(x, r, z, ax(x) === 4.5 ? EMBER_DEEP : ax(x) === 2.5 ? EMBER_HI : EMBER, true);
        else set(x, r, z, r === 0 ? gold(x, r, z, 10) : r === 6 || facet(x, z) ? edge(x, r, z, 11) : iron(x, r, z, 12, r === 5 ? 0.8 : r > 6 ? 1.08 : 1));
      }
  // The gold brow over the slit and the nasal down from it, as the King wears them.
  for (let x = 5; x <= 14; x++) set(x, 6, 17, gold(x, 6, 17, 14));
  for (const x of [4, 15]) set(x, 6, 16, goldLo(x, 6, 16, 14));
  for (let r = 1; r <= 5; r++) for (const x of [9, 10]) set(x, r, 17, r === 1 ? goldLo(x, r, 17, 15) : gold(x, r, 17, 15));
  // Cheek plates either side of the nasal, up to the slit and riveted at the jaw.
  for (let r = 0; r <= 4; r++)
    for (let x = 5; x <= 14; x++) {
      if (ax(x) < 2) continue;
      const rivet = r === 2 && ax(x) === 3.5;
      set(x, r, 17, r === 0 ? gold(x, r, 17, 16) : rivet ? goldLo(x, r, 17, 17) : iron(x, r, 17, 19, r === 4 ? 1.2 : 1.1));
    }
  // A neck guard flares out behind.
  for (let z = 2; z <= 6; z++)
    for (let x = 2; x <= 17; x++) {
      if (!ring(x, z)) continue;
      set(x, 0, z, gold(x, 0, z, 20));
      set(x, 1, z, edge(x, 1, z, 21));
    }
  // The flat top of the helm inside the crown, and the gold comb the King's helm has, over the top and down
  // the back to the lap of the bowl.
  for (let z = 3; z <= 16; z++)
    for (let x = 3; x <= 16; x++) {
      if (helm(x, z)) set(x, 12, z, iron(x, 12, z, 22, 1.05));
      if (within(x, z, 5.5, 3)) set(x, 13, z, within(x, z, 4.5, 3) ? iron(x, 13, z, 23, 1.12) : edge(x, 13, z, 24));
    }
  for (const x of [9, 10]) {
    for (let z = 4; z <= 15; z++) set(x, 14, z, z === 4 || z === 15 ? goldLo(x, 14, z, 25) : gold(x, 14, z, 25));
    for (let r = 7; r <= 11; r++) set(x, r, 3, goldLo(x, r, 3, 26));
  }

  // The crown: a band of black iron footed in gold, and points standing from it. The tallest is at the front,
  // one stands at the back, at either side and on each corner, with low gold merlons between.
  const pointHeight = (x, z) => {
    const a = ax(x);
    const b = ax(z);
    if (a === 6.5 && b === 6.5) return 5;
    if (Math.max(a, b) === 6.5) return 2;
    const u = Math.min(a, b);
    if (u === 0.5) return z === 17 ? 7 : 4;
    if (u === 1.5) return 2;
    return u === 3.5 || u === 5.5 ? 1 : 0;
  };
  for (let z = 2; z <= 17; z++)
    for (let x = 2; x <= 17; x++) {
      if (!ring(x, z)) continue;
      set(x, 9, z, gold(x, 9, z, 30));
      set(x, 10, z, iron(x, 10, z, 31, 1.15));
      const h = pointHeight(x, z);
      for (let k = 0; k < h; k++) {
        const r = 11 + k;
        const tip = k === h - 1;
        set(x, r, z, h <= 2 ? (tip ? gold(x, r, z, 32) : goldLo(x, r, z, 32)) : tip ? goldHi(x, r, z, 33) : iron(x, r, z, 34, 1.2));
      }
    }
  // The crown is set with heartcoals: small ones in the band under the side and back points, and the great one
  // at the front, proud of the band.
  for (const k of [9, 10]) {
    set(k, 10, 2, k === 9 ? EMBER : EMBER_DEEP, true);
    for (const x of [2, 17]) set(x, 10, k, k === 9 ? EMBER_DEEP : EMBER, true);
  }
  for (let x = 8; x <= 11; x++) set(x, 8, 17, iron(x, 8, 17, 35));
  // Twin stepped wings sweep up and back like the temples of the King's crown.
  for (const side of [-1, 1]) {
    const col = (a) => (side < 0 ? 9 - a : 10 + a);
    for (let r = 8; r <= 19; r++) {
      const t = r - 8;
      const a = 6 + Math.floor(t / 3);
      const nose = 15 - Math.floor(t * 0.55);
      const span = 6 - Math.floor(t / 2);
      for (let z = nose - span; z <= nose; z++) {
        const tip = r >= 18;
        set(col(a), r, z, tip || z === nose ? GOLD_HI : z === nose - span ? GOLD_LO : iron(a, r, z, 36, 1.3));
        if (a < 9) set(col(a + 1), r, z, z === nose || z === nose - span ? GOLD_LO : gold(a, r, z, 37));
      }
    }
    // Swept cheeks frame the dark vents underneath the eye slit.
    for (let a = 2; a <= 5; a++) {
      const r = a - 1;
      set(col(a), r, 17, GOLD_LO);
      set(col(a), r + 1, 17, edge(a, r, 17, 38));
      if (a <= 3) set(col(a), r - 1, 17, DEEP);
      set(col(a), 6 + Math.floor(a / 2), 17, gold(a, 6, 17, 39));
    }
    for (let r = 1; r < 6; r++) for (let z = 6; z <= 12; z++)
      set(col(7), r, z, r === 1 ? GOLD_LO : r === 5 ? GOLD_HI : z % 2 ? DEEP : EDGE);
  }
  heartcoal(set, 9, 9, 18);
  for (const x of [9, 10]) {
    set(x, 12, 18, GOLD_HI);
    set(x, 13, 18, EMBER, true);
    set(x, 14, 18, GOLD_LO);
  }
}

function paintChest(T, ty) {
  const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
  // A plate `depth` proud of the breast (z 13) or the back (z 4), packed solid behind its face.
  const front = (x, y, depth, c, g) => {
    for (let k = 0; k < depth; k++) set(x, y, 13 + k, deep(x, y, 13 + k, 40));
    set(x, y, 13 + depth, c, g);
  };
  const back = (x, y, depth, c, g) => {
    for (let k = 0; k < depth; k++) set(x, y, 4 - k, deep(x, y, 4 - k, 41));
    set(x, y, 4 - depth, c, g);
  };
  // The breastplate ends in a gold lip that dips at the middle; the same line edges the backplate.
  const lip = (x) => (x >= 11 && x <= 14 ? 9 : 10);

  for (let x = 5; x <= 20; x++) {
    const side = x === 5 || x === 20;
    for (let y = -3; y <= 18; y++) {
      if (y >= lip(x)) {
        // Breastplate and backplate: edged in gold at the neck, the flanks and the lip.
        const neck = y === 18 && x >= 8 && x <= 17;
        const c = y === lip(x) || (y === 10 && lip(x) === 9) ? gold(x, y, 14, 42) : neck ? gold(x, y, 14, 43) : side ? goldLo(x, y, 14, 44) : y === 18 ? edge(x, y, 14, 45) : iron(x, y, 14, 46, 1.06);
        front(x, y, 1, c);
        back(x, y, 1, y === 10 ? gold(x, y, 3, 47) : neck ? gold(x, y, 3, 48) : side ? goldLo(x, y, 3, 49) : y === 18 ? edge(x, y, 3, 50) : iron(x, y, 3, 50, 1.04));
      } else if (y >= 5) {
        // Belly plate, shadowed under the lip, with a keel down the middle.
        const c = y === 9 || (y === 8 && lip(x) === 9) ? iron(x, y, 13, 51, 0.72) : x === 12 || x === 13 ? edge(x, y, 13, 52) : iron(x, y, 13, 53, 0.95);
        front(x, y, 0, c);
        back(x, y, 0, y === 9 ? iron(x, y, 4, 54, 0.72) : y === 7 ? edge(x, y, 4, 55) : iron(x, y, 4, 56, 0.95));
      } else if (y >= 1) {
        // The girdle: gold above and below, studded between.
        const stud = y === 3 && (x - 5) % 3 === 1;
        const c = y === 4 ? gold(x, y, 14, 57) : y === 1 ? goldLo(x, y, 14, 58) : stud ? goldHi(x, y, 14, 59) : iron(x, y, 14, 60, 0.85);
        front(x, y, 1, c);
        back(x, y, 1, y === 4 ? gold(x, y, 3, 61) : y === 1 ? goldLo(x, y, 3, 62) : stud ? goldHi(x, y, 3, 63) : iron(x, y, 3, 64, 0.85));
      } else {
        // The fauld: three tassets before and three behind, hemmed in gold.
        const gap = x === 10 || x === 15;
        if (side && y === -3) continue;
        const c = gap ? deep(x, y, 13, 65) : y === -3 || (side && y === -2) ? gold(x, y, 14, 66) : y === 0 ? edge(x, y, 14, 67) : iron(x, y, 14, 68);
        front(x, y, gap ? 0 : 1, c);
        back(x, y, gap ? 0 : 1, gap ? deep(x, y, 4, 69) : y === -3 || (side && y === -2) ? gold(x, y, 3, 70) : y === 0 ? edge(x, y, 3, 71) : iron(x, y, 3, 72));
      }
    }
  }
  // The flanks under the arms, banded as the front is.
  for (const x of [4, 21])
    for (let z = 5; z <= 12; z++)
      for (let y = -2; y <= 18; y++) set(x, y, z, y === 4 || y === 10 ? gold(x, y, z, 73) : y === 1 || y === -2 ? goldLo(x, y, z, 74) : y === 7 || y === 18 ? edge(x, y, z, 75) : iron(x, y, z, 76));
  // The shoulder deck, with a raised lip round the neck.
  for (let x = 4; x <= 21; x++)
    for (let z = 4; z <= 13; z++) {
      const neck = x >= 8 && x <= 17 && (x === 8 || x === 17 || z === 4 || z === 13);
      set(x, 19, z, neck ? edge(x, 19, z, 77) : iron(x, 19, z, 78, 1.1));
    }

  // The gold buckle of the girdle.
  for (let x = 11; x <= 14; x++)
    for (let y = 0; y <= 5; y++) {
      const frame = x === 11 || x === 14 || y === 0 || y === 5;
      front(x, y, 2, frame ? gold(x, y, 15, 79) : y === 2 || y === 3 ? goldLo(x, y, 15, 80) : deep(x, y, 15, 81));
    }
  // Faceted furnace door. Raised brass struts surround the coal, leaving a dark
  // channel between it and the rim. The same stepped V repeats down the spine.
  for (let x = 5; x <= 20; x++) {
    const d = Math.floor(Math.abs(x - 12.5));
    const rise = Math.floor(d * 0.65);
    for (const y of [5, 8]) {
      front(x, y + rise, 2, y === 8 ? gold(x, y, 15, 88) : EDGE);
      front(x, y + rise + 1, 1, DEEP);
      back(x, y + rise, 2, y === 8 ? GOLD_LO : EDGE);
    }
    const collar = 15 + Math.floor(d / 2);
    front(x, collar, 2, GOLD_HI);
    front(x, collar + 1, 2, d > 4 ? OXBLOOD : GARNET);
    back(x, collar, 2, d > 4 ? GARNET : GOLD_LO);
    for (let y = 9; y <= 18; y++) {
      const r = d + Math.abs(y - 13.5);
      if (r > 4.5) continue;
      if (r === 4.5) front(x, y, 3, y > 13 ? GOLD_HI : GOLD_LO);
      else if (r === 3.5) front(x, y, 3, DEEP);
      else front(x, y, 4, r < 1 ? EMBER_HI : x > 12 && y < 14 ? EMBER_DEEP : EMBER, true);
    }
    if (d < 2) for (let y = -3; y < 1; y++) front(x, y, 2, y === -3 ? GOLD_LO : d ? GARNET : OXBLOOD);
  }
  heartcoal(set, 12, 2, 16);
  // Runes burn down the plates either side of it: one on the breast, clear of the pauldrons, one on the belly.
  [[14, 14], [8, 13]].forEach(([top, z], k) => {
    rune(set, NARROW_RUNES[k], 6, top, z);
    rune(set, NARROW_RUNES[k], 18, top, z, { flip: true });
  });

  // Behind: a ridged spine studded in gold, and one dull rune on either shoulder blade.
  for (let y = 11; y <= 17; y++) for (const x of [12, 13]) back(x, y, 2, y === 12 || y === 16 ? gold(x, y, 2, 82) : edge(x, y, 2, 83));
  rune(set, RUNES[0], 6, 16, 3, { dim: true });
  rune(set, RUNES[2], 17, 16, 3, { dim: true, flip: true });
}

function paintArm(A, set) {
  // The gauntlet: a mailed fist with a plate on the back of the hand, and gold across the knuckles.
  box(set, 3, 3, 3, 9, 6, 10, (x, y, z) => iron(x, y, z, 90, y === 3 ? 0.85 : 1));
  box(set, 10, 4, 4, 10, 6, 9, (x, y, z) => (y === 5 ? gold(x, y, z, 92) : edge(x, y, z, 93)));
  box(set, 3, 5, 11, 9, 5, 11, (x, y, z) => (x % 2 ? gold(x, y, z, 91) : goldHi(x, y, z, 91)));
  // A heavy bell cuff over the forearm, rimmed in gold.
  box(set, 2, 7, 2, 10, 11, 11, (x, y, z) => (y === 11 ? gold(x, y, z, 94) : y === 7 ? edge(x, y, z, 95) : iron(x, y, z, 96, y === 10 ? 1.12 : 1)));
  box(set, 11, 9, 3, 11, 11, 10, (x, y, z) => (y === 11 ? gold(x, y, z, 97) : iron(x, y, z, 98, 1.12)));
  // The elbow, under a cop with a gold boss.
  box(set, 3, 12, 3, 9, 13, 10, (x, y, z) => iron(x, y, z, 99, 0.85));
  box(set, 10, 12, 4, 10, 14, 9, (x, y, z) => edge(x, y, z, 100));
  box(set, 9, 12, 5, 10, 14, 8, (x, y, z) => (y === 13 ? gold(x, y, z, 101) : EDGE));
  // Plate round the upper arm in two lames, run in under the pauldron to meet the chest.
  box(set, 2, 14, 3, 10, 19, 10, (x, y, z) => (x === 2 && y < 18 ? null : y === 16 ? edge(x, y, z, 102) : iron(x, y, z, 103, y === 17 ? 0.8 : 1)));

  // The pauldron: one broad squared block of plate, wider to the outside, rimmed in gold at its foot and round
  // its top, under a low stepped cap.
  box(set, 1, 20, 1, 13, 25, 12, (x, y, z) => {
    if (y === 20) return gold(x, y, z, 104);
    if (y === 25) return x === 1 || x === 13 || z === 1 || z === 12 ? gold(x, y, z, 105) : iron(x, y, z, 106);
    return y === 23 && z < 12 ? edge(x, y, z, 107) : iron(x, y, z, 108, y > 23 ? 1.08 : 1);
  });
  box(set, 2, 26, 2, 12, 26, 11, (x, y, z) => (x === 2 || x === 12 || z === 2 || z === 11 ? edge(x, y, z, 109) : iron(x, y, z, 110, 1.1)));
  box(set, 4, 27, 4, 10, 27, 9, (x, y, z) => iron(x, y, z, 111, 1.15));
  // A stepped forge crest on the outside of each shoulder. Split the cap
  // with channels of enamel, and carry the same motif around the back.
  for (let x = 5; x <= 13; x++) {
    const top = 26 + Math.floor((x - 4) / 3);
    for (let y = 25; y <= top; y++) for (let z = 3; z <= 10; z++) {
      const rib = z === 3 || z === 10;
      set(x, y, z, rib ? (y === top ? GOLD_HI : GOLD_LO) : y === top ? EDGE : DEEP);
    }
    for (const z of [0, 13]) {
      const y = 20 + Math.floor(Math.abs(x - 8) / 2);
      set(x, y, z, gold(x, y, z, 112));
      set(x, y + 1, z, x < 9 ? OXBLOOD : GARNET);
    }
  }
  for (let y = 20; y <= 26; y++) for (let z = 3; z <= 10; z++) {
    const d = Math.abs(y - 23) + Math.abs(z - 6.5);
    if (d <= 3.5) set(13, y, z, d > 2.5 ? GOLD_HI : d > 1.5 ? DEEP : EMBER, d < 2);
  }
  for (let x = 4; x <= 8; x++) {
    const y = 7 + Math.floor(Math.abs(x - 6) / 2);
    set(x, y, 11, GOLD_LO);
    set(x, y + 1, 11, EDGE);
    set(x, y + 2, 11, DEEP);
  }
  // A heartcoal is set in the face of it, in its gold band.
  heartcoal(set, 7, 22, 13);
  void A;
}

function paintLeg(set, flags) {
  if (flags.legs) {
    // Plate round the thigh in two lames, hemmed in gold above the knee.
    box(set, 2, 12, 2, 10, 23, 10, (x, y, z) => (y === 14 ? goldLo(x, y, z, 119) : y === 19 ? edge(x, y, z, 120) : iron(x, y, z, 121, y === 20 ? 0.8 : 1)));
    // The thigh plate, framed in gold, with its rune.
    box(set, 3, 13, 11, 9, 22, 11, (x, y, z) => {
      if (y === 13) return iron(x, y, z, 122, 0.75);
      if (y === 22) return gold(x, y, z, 123);
      if (y === 14) return gold(x, y, z, 124);
      return x === 3 || x === 9 ? goldLo(x, y, z, 125) : iron(x, y, z, 126, 1.08);
    });
    rune(set, RUNES[1], 5, 20, 11);
    // Overlapping poleyn and an enamelled guard outside the thigh.
    for (let x = 2; x <= 10; x++) {
      const d = Math.abs(x - 6);
      const y = 14 + Math.floor(d * 0.7);
      set(x, y, 12, d === 4 ? GOLD_LO : GOLD_HI);
      set(x, y - 1, 12, EDGE);
    }
    for (let y = 15; y <= 22; y++) for (let z = 4; z <= 8; z++)
      set(12, y, z, y === 15 || y === 22 ? GOLD_LO : z === 6 ? GARNET : OXBLOOD);
    // A plate behind the thigh, and a hip plate hanging on the outside.
    box(set, 4, 15, 1, 8, 21, 1, (x, y, z) => (y === 15 ? goldLo(x, y, z, 136) : y === 21 ? edge(x, y, z, 137) : iron(x, y, z, 138, 1.08)));
    box(set, 11, 14, 3, 11, 23, 9, (x, y, z) => (y === 14 ? gold(x, y, z, 127) : y === 19 ? edge(x, y, z, 128) : iron(x, y, z, 129, 1.06)));
    // The knee, under a gold cop with a wing to the outside.
    box(set, 2, 10, 2, 10, 11, 10, (x, y, z) => iron(x, y, z, 130, 0.85));
    box(set, 3, 10, 11, 9, 12, 11, (x, y, z) => goldLo(x, y, z, 131));
    box(set, 4, 10, 12, 8, 12, 12, (x, y, z) => ((x === 4 || x === 8) && y !== 11 ? null : x === 6 && y === 11 ? goldHi(x, y, z, 132) : gold(x, y, z, 133)));
    box(set, 11, 10, 5, 11, 12, 8, (x, y, z) => (y === 11 ? gold(x, y, z, 134) : goldLo(x, y, z, 135)));
  }
  if (flags.boots) {
    // The shin: plate all round under a gold band, a ridged plate down the front of it and one over the calf.
    box(set, 2, 4, 2, 10, 9, 10, (x, y, z) => (y === 9 ? edge(x, y, z, 140) : y === 8 ? goldLo(x, y, z, 139) : iron(x, y, z, 141)));
    box(set, 4, 4, 11, 8, 8, 11, (x, y, z) => (y === 8 ? gold(x, y, z, 142) : x === 6 ? edge(x, y, z, 143) : iron(x, y, z, 144, 1.1)));
    box(set, 4, 5, 1, 8, 7, 1, (x, y, z) => (y === 7 ? edge(x, y, z, 152) : iron(x, y, z, 153, 1.08)));
    // The sabaton: a heavy block of a foot on a black sole, square at the toe.
    box(set, 2, 0, 2, 11, 0, 13, (x, y, z) => deep(x, y, z, 145));
    box(set, 2, 1, 2, 11, 3, 13, (x, y, z) => (y === 3 ? iron(x, y, z, 146, 1.12) : iron(x, y, z, 147)));
    box(set, 3, 4, 9, 10, 4, 11, (x, y, z) => edge(x, y, z, 148));
    // Chevron greave with a heated central ridge.
    for (let x = 3; x <= 9; x++) {
      const d = Math.abs(x - 6);
      for (let y = 4; y <= 8; y++) {
        const rim = y === 5 + d;
        set(x, y, 12, rim ? GOLD_HI : d === 0 && y > 5 ? EMBER : d < 2 ? DEEP : EDGE, !d && y > 5);
      }
    }
    // The gold toe cap.
    box(set, 2, 1, 12, 11, 3, 13, (x, y, z) => (y === 3 && z === 13 ? goldHi(x, y, z, 149) : y === 1 ? goldLo(x, y, z, 150) : gold(x, y, z, 151)));
    for (let x = 2; x <= 11; x++) {
      const d = Math.abs(x - 6.5);
      if (d > 3) continue;
      set(x, 2, 14, d < 1 ? GOLD_HI : GOLD_LO);
      set(x, 3, 14, d < 1 ? EDGE : DEEP);
      set(x, 4, 13, d < 1 ? GOLD_HI : EDGE);
    }
    // Embers along the sole: down both sides and round the heel.
    for (let z = 3; z <= 11; z++) for (const x of [2, 3, 11]) set(x, 1, z, z % 3 === 0 ? EMBER_DEEP : EMBER, true);
    for (let x = 4; x <= 9; x++) set(x, 1, 2, x % 3 === 0 ? EMBER_DEEP : EMBER, true);
  }
}

export const blackrockPlate = { paintHelm, paintChest, paintArm, paintLeg };
