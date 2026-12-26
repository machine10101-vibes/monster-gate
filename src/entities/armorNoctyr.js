import { hash3, jitter } from '../engine/voxel.js';
import { REAL } from './hunterReal.js';

/**
 * Regalia of the Sunless Court (noctyrset): the war dress of Prince Noctyr, the Dark Prince, dropped piece by piece.
 * Black plate of night-glass (black glass with almost no shine) over black velvet shot with violet, every edge
 * trimmed in pale silver, and cut slim and sharp as the dark elves wear it:
 *
 *   helm    a close helm with a beaked visor and a violet light behind the eye slit, a crown of silver spines
 *           rising from its brow band and the black sun, ringed in violet fire, set between the two tallest
 *   chest   a cuirass whose breast carries the black sun in its ring of violet fire, a plackart rising to a point
 *           under it, velvet at the waist and in a short skirt below a silver-edged belt
 *   arms    lapped pauldrons whose silver-edged top plate sweeps up to a point under a row of silver spines, over
 *           velvet sleeves, a pointed elbow cop and slim vambraces with a violet stone at the wrist
 *   legs    long pointed tassets before, behind and outside the thigh over velvet, a knee cop set with a violet
 *           stone and the collar of the greave under it
 *   boots   pointed sabatons with silver toe caps and a violet line along the sole, under the crested shin plate of
 *           the greave (the shin belongs to the boots on the hunter's leg canvas)
 *
 * The Prince's own model (sunlessPrinceForm.js) is the reference for the crown, the black sun and the lapped pauldrons.
 * Night-glass is almost black, so every plate carries a lit facet along one edge and silver along another.
 */
const J = (c, x, y, z, s = 0, a = 0.04) => jitter(c, a, hash3(x, y, z, s));
const mod = (n, m) => ((n % m) + m) % m;

const GLASS = [0x0f0d16, 0x15131d, 0x15131d, 0x1c1927];
const DEEP = 0x0a0910;
const FACET = 0x2a2738;
const FACET_HI = 0x3b3750;
const SILVER = [0x8c92a8, 0xa4aac0, 0xbcc2d6, 0xd6daea];
const TRIM = [0x5c6178, 0x6c7188];
const VIOLET = 0x9a5cff;
const EMBER = 0x6a3fb0;
const VELVET = 0x1a1626;
const VELVET_LO = 0x14111d;
const THREAD = 0x3a1f66;
const VOID = 0x050408;

/** Night-glass: broad dark facets, no shine. */
const glass = (x, y, z, s = 0) => J(GLASS[(hash3(x >> 1, y >> 1, z >> 1, s + 6100) * 4) | 0], x, y, z, s + 6101, 0.03);
/** The cool highlight along a plate's lit edge. */
const lit = (x, y, z, s = 0) => J(hash3(x, y, z, s + 6102) > 0.78 ? FACET_HI : FACET, x, y, z, s + 6103, 0.03);
/** Pale silver trim along a plate's edge, kept dull so the bright silver is left to the spines and toe caps. */
const trim = (x, y, z, s = 0) => J(TRIM[hash3(x, y, z, s + 6104) > 0.6 ? 1 : 0], x, y, z, s + 6105, 0.03);
/** Bright silver, for the toe caps. */
const silver = (x, y, z, s = 0) => J(SILVER[2 + ((hash3(x, y, z, s + 6109) * 2) | 0)], x, y, z, s + 6110, 0.025);
/** Black velvet shot with violet: a violet thread on every fifth diagonal, a brighter one here and there. */
const velvet = (x, y, z, s = 0) => {
  if (mod(x + z - y, 5) === 0) return J(hash3(x, y, z, s + 6106) > 0.88 ? EMBER : THREAD, x, y, z, s + 6107, 0.05);
  return J(mod(y + (x >> 1), 3) === 0 ? VELVET_LO : VELVET, x, y, z, s + 6108, 0.05);
};

function box(set, x0, y0, z0, x1, y1, z1, fn) {
  for (let z = z0; z <= z1; z++)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const c = fn(x, y, z);
        if (c !== null) set(x, y, z, c);
      }
}

/**
 * A silver spine of n voxels from (x, y, z) along (dx, 1, dz): dull at the root, bright at the point. Where its lean
 * carries it into the next column the step is filled in, so the spine stays in one piece.
 */
function spine(set, x, y, z, n, dx = 0, dz = 0) {
  let px = Math.floor(x);
  let pz = Math.floor(z);
  for (let k = 0; k < n; k++) {
    const t = k / Math.max(1, n - 1);
    const c = t > 0.8 ? SILVER[3] : t > 0.45 ? SILVER[2] : k === 0 ? TRIM[1] : k & 1 ? SILVER[1] : SILVER[0];
    const cx = Math.floor(x + dx * k);
    const cz = Math.floor(z + dz * k);
    if (cx !== px && cz !== pz) set(cx, y + k - 1, pz, c);
    if (cx !== px || cz !== pz) set(cx, y + k - 1, cz, c);
    set(cx, y + k, cz, c);
    px = cx;
    pz = cz;
  }
}

/**
 * The hunter's torso is narrower than the canvas the cuirass is painted on: when the plate is carried across to it
 * (carryChest in hunterReal.js) some canvas columns are dropped. The cuirass is laid out in the body's own columns
 * (5..20, the breastbone between 12 and 13) and each is painted on every canvas column that feeds it, so no line or
 * emblem loses a voxel.
 */
const canvasCol = (nx) => Math.round(13 + (nx - 12.5) / REAL.chestSqueeze - 0.5);
const canvasCols = (nx) => (nx <= 12 ? [canvasCol(nx), canvasCol(nx + 1) - 1] : [canvasCol(nx - 1) + 1, canvasCol(nx)]);

function paintHelm(H, rowY) {
  const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
  const y0 = rowY(0);
  const round = (x, z, r, p) => r > 0 && Math.abs((x + 0.5 - 10) / r) ** p + Math.abs((z + 0.5 - 10) / r) ** p <= 1;
  // The close helm: night-glass over the whole head, straight-sided to the brow, then drawn up to a tall point.
  for (let y = y0; y <= y0 + 18; y++) {
    const up = Math.max(0, y - y0 + 0.5 - 9) / 11;
    const r = 7.1 * (1 - up ** 1.7);
    for (let z = 1; z <= 18; z++)
      for (let x = 1; x <= 18; x++) {
        const head = x >= 4 && x <= 15 && z >= 4 && z <= 15 && y <= y0 + 11;
        if (head && x > 4 && x < 15 && z > 4 && z < 15 && y > y0 && y < y0 + 11) continue;
        if (!head && !round(x, z, r, 3.2 - up * 0.8)) continue;
        set(x, y, z, glass(x, y, z, 1));
      }
  }
  // A neck guard flaring out behind, and a thin silver edge round the whole lower rim.
  for (let z = 1; z <= 18; z++)
    for (let x = 1; x <= 18; x++) {
      const flare = z <= 7 && round(x, z, 8, 2.6) && !H.has(x, y0, z);
      if (flare) set(x, y0 + 1, z, lit(x, y0 + 1, z, 2));
      if (flare || (H.has(x, y0, z) && !round(x, z, 6.05, 3.2))) set(x, y0, z, trim(x, y0, z, 3));
    }
  // A silver line swept from the nape up to the temples, where the visor meets the skull.
  for (let z = 2; z <= 15; z++)
    for (let x = 1; x <= 18; x++) {
      const y = y0 + Math.round(3 + Math.max(0, z - 4) * 0.45);
      const outer = !H.has(x - 1, y, z) || !H.has(x + 1, y, z) || !H.has(x, y, z - 1);
      if (H.has(x, y, z) && outer) set(x, y, z, trim(x, y, z, 4));
    }
  // The visor: a silver brow slanting down to the nose with the violet light of the eye slit under it, a keel down
  // the face drawn out to a beak, and breaths cut in the cheeks.
  for (const x of [5, 6, 7, 8, 11, 12, 13, 14]) {
    const y = y0 + (x <= 6 || x >= 13 ? 8 : 7);
    set(x, y, 17, trim(x, y, 17, 5));
    set(x, y - 1, 16, VIOLET, true);
  }
  for (let y = y0 + 1; y <= y0 + 7; y++) for (const x of [9, 10]) {
    set(x, y, 17, y >= y0 + 6 ? lit(x, y, 17, 6) : glass(x, y, 17, 6));
    if (y >= y0 + 2 && y <= y0 + 4) set(x, y, 18, y === y0 + 4 ? lit(x, y, 18, 7) : glass(x, y, 18, 7));
  }
  for (const x of [6, 8, 11, 13]) for (const y of [y0 + 2, y0 + 3]) set(x, y, 16, VOID);
  for (let y = y0 + 1; y <= y0 + 5; y++) for (const x of [4, 15]) set(x, y, 15, lit(x, y, 15, 7));
  // A low comb of night-glass over the crown, run on as a keel down the back of the skull.
  for (let y = y0 + 4; y <= y0 + 9; y++) for (const x of [9, 10]) set(x, y, 3, lit(x, y, 3, 8));
  for (let z = 6; z <= 13; z++) for (const x of [9, 10]) {
    let top = y0 + 19;
    while (top > y0 && !H.has(x, top, z)) top--;
    set(x, top + 1, z, lit(x, top + 1, z, 8));
  }
  // The crown: a brow band of night-glass on a silver edge, and nine silver spines rising from it, the two tallest
  // either side of the brow and the rest shorter round to the back.
  for (const [y, fn] of [[y0 + 10, trim], [y0 + 11, glass]])
    for (let z = 1; z <= 18; z++) for (let x = 1; x <= 18; x++) if (round(x, z, 8, 2.6) && !H.has(x, y, z)) set(x, y, z, fn(x, y, z, 9));
  for (const [deg, n] of [[24, 12], [-24, 12], [66, 9], [-66, 9], [108, 7], [-108, 7], [146, 6], [-146, 6], [180, 5]]) {
    const a = (deg * Math.PI) / 180;
    spine(set, 10 + Math.sin(a) * 7.5, y0 + 11, 10 + Math.cos(a) * 7.5, n, Math.sin(a) * 0.1, Math.cos(a) * 0.1);
  }
  // The black sun on the brow, between the tallest spines: a shineless disc in a ring of violet fire.
  for (let y = y0 + 9; y <= y0 + 12; y++)
    for (let x = 8; x <= 11; x++) {
      const edgeX = x === 8 || x === 11;
      const edgeY = y === y0 + 9 || y === y0 + 12;
      if (!edgeX && !edgeY) set(x, y, 17, VOID);
      else set(x, y, 17, edgeX && edgeY ? EMBER : VIOLET, true);
    }
}

function paintChest(T, ty) {
  // Laid out in the body's columns; see canvasCols.
  const set = (nx, y, z, c, g) => {
    const [a, b] = canvasCols(nx);
    for (let x = a; x <= b; x++) T.set(x, ty(y), z, c, g);
  };
  // The shell: night-glass over the chest down to a silver edge, black velvet at the waist.
  for (let y = 4; y <= 18; y++) {
    const lo = y <= 12 ? 6 : 5;
    const hi = 25 - lo;
    for (let x = lo; x <= hi; x++)
      for (let z = 4; z <= 13; z++) {
        const ex = x === lo || x === hi;
        const ez = z === 4 || z === 13;
        if ((ex && ez) || (x > lo + 1 && x < hi - 1 && z > 5 && z < 12)) continue;
        set(x, y, z, y <= 9 ? velvet(x, y, z, 20) : y === 10 ? trim(x, y, z, 21) : glass(x, y, z, 22));
      }
  }
  // The breastplate stands proud of it, stepped in to a point at its foot, its edges catching the light.
  for (let y = 10; y <= 18; y++) {
    const hw = Math.min(6, y - 7);
    for (let x = 13 - hw; x < 13 + hw; x++) {
      const rim = x === 13 - hw || x === 13 + hw - 1 || y === 18;
      set(x, y, 14, rim ? lit(x, y, 14, 24) : glass(x, y, 14, 25));
    }
  }
  // The black sun on the breast: a shineless disc in a ring of violet fire and its tongues.
  for (let y = 10; y <= 17; y++)
    for (let x = 9; x <= 16; x++) {
      const dx = x + 0.5 - 13;
      const dy = y + 0.5 - 14;
      const d = Math.hypot(dx, dy);
      if (d < 1.6) set(x, y, 15, VOID);
      else if (d < 2.75) set(x, y, 15, VIOLET, true);
      else if (d > 3.4 && d < 3.6) set(x, y, 15, EMBER, true);
    }
  // The plackart: a plate over the velvet of the waist, rising to a point under the sun, edged in silver.
  for (let y = 4; y <= 9; y++) {
    const hw = 10 - y;
    for (let x = 13 - hw; x < 13 + hw; x++) {
      const k = hw - Math.abs(x + 0.5 - 13);
      set(x, y, 14, k < 1 ? trim(x, y, 14, 27) : k > 2 && k < 3 ? lit(x, y, 14, 28) : glass(x, y, 14, 29));
    }
  }
  // The backplate: a silver-edged plate drawn down to a point, a ridge down the spine with a violet stone in it,
  // and a lame over the small of the back.
  for (let y = 9; y <= 18; y++) {
    const hw = Math.min(6, y - 8);
    for (let x = 13 - hw; x < 13 + hw; x++) {
      const k = hw - Math.abs(x + 0.5 - 13);
      set(x, y, 3, k < 1 && y <= 14 ? trim(x, y, 3, 30) : y === 18 ? lit(x, y, 3, 30) : glass(x, y, 3, 31));
    }
  }
  for (let y = 11; y <= 17; y++) for (const x of [12, 13]) set(x, y, 2, y === 15 ? VIOLET : lit(x, y, 2, 32), y === 15);
  for (let y = 4; y <= 6; y++) for (let x = 8; x <= 17; x++) set(x, y, 3, y === 6 ? lit(x, y, 3, 33) : glass(x, y, 3, 34));
  // The yoke across the shoulders and a silver collar round the throat.
  for (let x = 5; x <= 20; x++)
    for (let z = 4; z <= 13; z++) {
      if (x >= 10 && x <= 15 && z >= 6 && z <= 11) continue;
      const rim = x === 5 || x === 20 || z === 4 || z === 13;
      set(x, 19, z, rim ? lit(x, 19, z, 35) : glass(x, 19, z, 36));
      if (x >= 9 && x <= 16 && z >= 5 && z <= 12) set(x, 20, z, trim(x, 20, z, 37));
    }
  // The belt: night-glass under a silver edge, clasped with a violet stone in a silver frame.
  for (let y = 1; y <= 3; y++)
    for (let x = 5; x <= 20; x++)
      for (let z = 4; z <= 13; z++) {
        if ((x === 5 || x === 20) && (z === 4 || z === 13)) continue;
        set(x, y, z, y === 3 ? trim(x, y, z, 38) : glass(x, y, z, 39));
      }
  for (let y = 0; y <= 4; y++)
    for (let x = 11; x <= 14; x++) {
      const edgeX = x === 11 || x === 14;
      const edgeY = y === 0 || y === 4;
      if (edgeX && edgeY) set(x, y, 14, DEEP);
      else if (edgeX || edgeY) set(x, y, 14, trim(x, y, 14, 40));
      else if (y === 2) set(x, y, 14, VIOLET, true);
      else set(x, y, 14, VOID);
    }
  // A short skirt of velvet below the belt, split at the front, with a silver thread along its hem.
  for (let y = -3; y <= 0; y++)
    for (let x = 6; x <= 19; x++)
      for (let z = 5; z <= 12; z++) {
        if ((x === 6 || x === 19) && (z === 5 || z === 12)) continue;
        if (y < 0 && z > 9 && (x === 12 || x === 13)) continue;
        const outer = x === 6 || x === 19 || z === 5 || z === 12;
        set(x, y, z, y === -3 && outer && (x + z) % 2 === 0 ? TRIM[0] : velvet(x, y, z, 41));
      }
}

function paintArm(A, set) {
  // A gauntlet of night-glass over the fist, silver across the knuckles.
  box(set, 4, 3, 4, 8, 6, 9, (x, y, z) => (y === 6 ? lit(x, y, z, 50) : glass(x, y, z, 51)));
  for (let z = 5; z <= 8; z++) set(8, 3, z, trim(8, 3, z, 52));
  // The vambrace: slim, with a ridge along the outside and a violet stone in a silver setting at its foot.
  box(set, 3, 7, 3, 9, 11, 10, (x, y, z) => (y === 7 || y === 11 ? lit(x, y, z, 53) : glass(x, y, z, 54)));
  for (const z of [6, 7]) {
    set(10, 7, z, trim(10, 7, z, 55));
    set(10, 8, z, VIOLET, true);
    for (let y = 9; y <= 11; y++) set(10, y, z, lit(10, y, z, 56));
  }
  for (const z of [5, 8]) set(10, 8, z, trim(10, 8, z, 57));
  // The velvet sleeve of the upper arm, and an elbow cop above the joint drawn back to a silver point.
  box(set, 4, 12, 4, 9, 16, 9, (x, y, z) => velvet(x, y, z, 58));
  box(set, 3, 13, 3, 10, 14, 10, (x, y, z) => (y === 14 ? lit(x, y, z, 59) : glass(x, y, z, 60)));
  for (const x of [6, 7]) {
    for (const y of [13, 14]) set(x, y, 2, glass(x, y, 2, 61));
    set(x, 14, 1, trim(x, 14, 1, 62));
    set(x, 15, 1, SILVER[2]);
  }
  // The pauldron. Two lames of night-glass hug the shoulder, the lower drawn down to a silver point over the sleeve.
  box(set, 3, 17, 3, 10, 22, 10, (x, y, z) => (y === 17 && (x === 10 || z === 3 || z === 10) ? lit(x, y, z, 63) : glass(x, y, z, 64)));
  box(set, 2, 18, 4, 2, 23, 9, (x, y, z) => glass(x, y, z, 65));
  for (let z = 5; z <= 8; z++) set(10, 16, z, z === 5 || z === 8 ? trim(10, 16, z, 66) : glass(10, 16, z, 67));
  for (const z of [6, 7]) set(10, 15, z, trim(10, 15, z, 68));
  box(set, 2, 19, 3, 11, 20, 10, (x, y, z) => (y === 19 && (x === 11 || z === 3 || z === 10) ? lit(x, y, z, 69) : glass(x, y, z, 70)));
  // Over them lies the top plate, edged in silver: broad over the shoulder, then narrowing as its outer end sweeps
  // up to a point.
  const rise = (x) => Math.max(0, x - 9);
  for (let x = 2; x <= 13; x++) {
    const inset = Math.max(0, x - 9);
    for (let z = 2 + inset; z <= 11 - inset; z++) {
      const rim = x === 2 || x === 13 || z === 2 + inset || z === 11 - inset;
      set(x, 21 + rise(x), z, rim ? trim(x, 21, z, 71) : glass(x, 21, z, 72));
      set(x, 22 + rise(x), z, x === 13 ? SILVER[2] : rim ? lit(x, 22, z, 73) : glass(x, 22, z, 74));
    }
  }
  box(set, 2, 23, 3, 9, 23, 10, (x, y, z) => (x === 9 || z === 3 || z === 10 ? lit(x, y, z, 75) : glass(x, y, z, 76)));
  // A row of silver spines along the top plate, taller toward its swept end and leaning out from the shoulder.
  for (const [x, y, z, n] of [[6, 24, 8, 3], [8, 24, 5, 4], [10, 24, 8, 5], [12, 26, 5, 4]]) spine(set, x + 0.5, y, z + 0.5, n, 0.22, 0);
  void A;
}

function paintLeg(set, flags) {
  /** Where a tasset ends: drawn down to a point in the middle of its face, two rows shorter with each step out. */
  const foot = (a) => 15 + 2 * Math.abs(a - 6);
  if (flags.legs) {
    // Black velvet on the thigh.
    box(set, 3, 12, 3, 9, 23, 9, (x, y, z) => velvet(x, y, z, 80));
    // The collar of the greave under the knee.
    box(set, 3, 10, 3, 9, 11, 9, (x, y, z) => glass(x, y, z, 81));
    for (let a = 4; a <= 8; a++)
      for (const y of [10, 11]) {
        set(a, y, 10, y === 10 ? lit(a, y, 10, 82) : glass(a, y, 10, 82));
        set(a, y, 2, y === 10 ? lit(a, y, 2, 83) : glass(a, y, 2, 83));
        set(10, y, a, y === 10 ? lit(10, y, a, 84) : glass(10, y, a, 84));
      }
    // The knee cop: a plate of night-glass with a boss on it drawn to a point above and below, a violet stone set
    // in the boss, and a wing guarding the outside of the knee.
    box(set, 3, 11, 10, 9, 14, 10, (x, y, z) => ((x === 3 || x === 9) && (y === 11 || y === 14) ? null : y === 14 ? lit(x, y, z, 87) : glass(x, y, z, 88)));
    for (let y = 11; y <= 14; y++)
      for (let x = 5; x <= 7; x++) {
        if (x !== 6 && (y === 11 || y === 14)) continue;
        set(x, y, 11, x === 6 ? glass(x, y, 11, 89) : trim(x, y, 11, 90));
      }
    for (const y of [12, 13]) set(6, y, 12, VIOLET, true);
    for (let z = 5; z <= 8; z++) for (let y = 11; y <= 13; y++) set(10, y, z, y === 13 ? lit(10, y, z, 91) : glass(10, y, z, 91));
    // Tassets hung from the belt before, behind and outside the thigh: long leaves of night-glass over the velvet,
    // each drawn down to a point and edged in silver, with a lit ridge down the middle.
    for (let a = 3; a <= 9; a++)
      for (let y = foot(a); y <= 23; y++) {
        const edge = y <= foot(a) + 1;
        const ridge = a === 6;
        set(a, y, 10, edge ? trim(a, y, 10, 92) : ridge ? lit(a, y, 10, 93) : glass(a, y, 10, 94));
        set(a, y, 2, edge ? trim(a, y, 2, 95) : ridge ? lit(a, y, 2, 96) : glass(a, y, 2, 97));
        set(10, y, a, edge ? trim(10, y, a, 98) : ridge ? lit(10, y, a, 99) : glass(10, y, a, 100));
      }
  }
  if (flags.boots) {
    // The shin: night-glass to a silver rim under the knee, a crested plate down the front.
    box(set, 3, 1, 3, 9, 9, 9, (x, y, z) => (y === 8 ? trim(x, y, z, 110) : y === 4 ? lit(x, y, z, 111) : glass(x, y, z, 112)));
    box(set, 4, 5, 10, 8, 9, 10, (x, y, z) => (y === 8 ? trim(x, y, z, 113) : x === 6 ? lit(x, y, z, 114) : glass(x, y, z, 115)));
    for (let y = 5; y <= 7; y++) set(6, y, 11, lit(6, y, 11, 116));
    for (let y = 5; y <= 7; y++) set(6, y, 3, lit(6, y, 3, 116));
    // The sabaton: lames over the instep and a long toe drawn out to a point under a silver cap.
    box(set, 3, 0, 3, 9, 0, 12, () => DEEP);
    box(set, 3, 1, 10, 9, 2, 12, (x, y, z) => (z === 12 ? lit(x, y, z, 117) : glass(x, y, z, 117)));
    box(set, 3, 3, 10, 9, 3, 11, (x, y, z) => lit(x, y, z, 118));
    box(set, 4, 4, 10, 8, 4, 10, (x, y, z) => glass(x, y, z, 119));
    for (let z = 13; z <= 15; z++)
      for (let x = 3; x <= 9; x++) {
        const a = Math.abs(x - 6);
        if (z <= 14 && a <= 15 - z) set(x, 0, z, DEEP);
        if (a <= 15 - z) set(x, 1, z, z === 15 ? SILVER[3] : silver(x, 1, z, 121));
        if (a <= 14 - z) set(x, 2, z, z === 14 ? SILVER[3] : silver(x, 2, z, 122));
      }
    // A heel cup with a silver point.
    for (let x = 5; x <= 7; x++) for (const y of [2, 3]) set(x, y, 2, y === 3 ? lit(x, y, 2, 123) : glass(x, y, 2, 123));
    set(6, 3, 1, SILVER[2]);
    // The violet line along the sole.
    for (let z = 3; z <= 10; z++) for (const x of [3, 9]) set(x, 1, z, VIOLET, true);
    for (let x = 4; x <= 8; x++) set(x, 1, 3, VIOLET, true);
  }
}

/** Painter for the Regalia of the Sunless Court. */
export const noctyrPlate = { paintHelm, paintChest, paintArm, paintLeg };
