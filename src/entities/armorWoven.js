/**
 * What a weaver makes, worn (src/data/weaving.js): six suits of cloth for mages and the fur hats and gloves.
 *
 * Each breed's cloth has its own weave, drawn right into the robe, trousers, gloves and slippers: plain homespun with a
 * green hem, highland checks, rows of frost, a storm's zigzag, crescents, a night sky. The robes keep a ruff of the raw
 * fleece at the collar, and the hats go from a farmer's broad brim to a tall crooked cone with stars on it.
 *
 * Same contract as every painter (armorSets.js): { paintHelm, paintChest, paintArm, paintLeg }.
 */
import { hash3, jitter, mix, shade } from '../engine/voxel.js';
import { FUR_LIST, SHEEP, SHEEP_LIST, furSetId, wovenSetId } from '../data/weaving.js';

const J = (c, x, y, z, s = 0, a = 0.04) => jitter(c, a, hash3(x, y, z, s));

function fill(set, x0, y0, z0, x1, y1, z1, fn) {
  for (let z = z0; z < z1; z++)
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const c = fn(x, y, z);
        if (c !== null && c !== undefined) set(x, y, z, c);
      }
}

/** The weave: a colour for a voxel of cloth. `a` runs along the thread, `b` up the garment. */
const WEAVES = {
  meadow: (L, a, b) => ((a + b) & 1 ? L.cloth : mix(L.cloth, L.clothLo, 0.45)),
  highland: (L, a, b) => {
    const u = ((a % 6) + 6) % 6 === 0;
    const v = ((b % 6) + 6) % 6 === 0;
    if (u && v) return shade(L.trim, 1.25);
    if (u || v) return (a + b) & 1 ? L.trim : mix(L.trim, L.cloth, 0.5);
    return ((a % 6) + 6) % 6 > 3 ? L.clothLo : L.cloth;
  },
  frostfleece: (L, a, b) => {
    const v = ((b % 7) + 7) % 7;
    if (v === 3) return ((a % 4) + 4) % 4 === 1 ? 0xffffff : L.trim;
    if (v === 2 || v === 4) return ((a % 4) + 4) % 4 === 1 ? L.trim : L.cloth;
    return (a + b) & 1 ? L.cloth : mix(L.cloth, L.clothLo, 0.4);
  },
  stormfleece: (L, a, b) => (((b + Math.abs((((a % 8) + 8) % 8) - 4)) % 7 + 7) % 7 === 0 ? L.wool : (a + b) & 1 ? L.cloth : L.clothLo),
  moonfleece: (L, a, b) => {
    const u = ((a % 7) + 7) % 7;
    const v = (((b + (Math.floor(a / 7) & 1) * 4) % 8) + 8) % 8;
    if ((u === 2 && v > 2 && v < 6) || (u === 3 && (v === 2 || v === 6))) return L.trim;
    return (a + b) & 1 ? L.cloth : mix(L.cloth, L.clothLo, 0.5);
  },
  starfleece: (L, a, b) => (hash3(a, b, 3, 71) > 0.93 ? L.trim : b & 1 ? L.cloth : mix(L.cloth, L.clothLo, 0.6)),
};

/** One voxel of a breed's cloth, for what else is cut from it (capes.js). */
export const clothColor = (breed, a, b) => (WEAVES[breed] || WEAVES.meadow)(SHEEP[breed].look, a, b);

/** Hats: how wide the brim, how tall and how bent the cone, and whether the brim droops. */
const HATS = {
  meadow: { brim: 9.6, tall: 4, wide: 6.6, bend: 0, taper: 0.35 },
  highland: { brim: 8.4, tall: 5, wide: 7.2, bend: 1.5, taper: 0.45 },
  frostfleece: { brim: 8.6, tall: 7, wide: 6.9, bend: 1, taper: 0.8, ruff: true },
  stormfleece: { brim: 9.6, tall: 9, wide: 6.6, bend: 2.5, taper: 0.92 },
  moonfleece: { brim: 9.6, tall: 10, wide: 6.6, bend: 4, taper: 0.95 },
  starfleece: { brim: 9.9, tall: 11, wide: 6.8, bend: 3, taper: 0.97 },
};

function robes(sheep) {
  const L = sheep.look;
  const glow = sheep.glow ? L.horn || L.trim : null;
  const seed = 31 + SHEEP_LIST.indexOf(sheep) * 9;
  const weave = WEAVES[sheep.id] || WEAVES.meadow;
  const cloth = (a, b, x, y, z, s = 0) => J(weave(L, a, b), x, y, z, seed + s, 0.03);
  const trim = (x, y, z, s = 0) => J(L.trim, x, y, z, seed + s, 0.03);
  const wool = (x, y, z, s = 0) => J(hash3(x, y, z, seed + s) > 0.45 ? L.wool : L.woolLo, x, y, z, seed + s, 0.05);
  const dark = shade(L.clothLo, 0.7);

  const paintHelm = (H, rowY) => {
    const h = HATS[sheep.id] || HATS.meadow;
    const base = rowY(10);
    // The crown sits down over the hair; the brim runs right round, dipping a little at front and back.
    for (let z = 0; z < 20; z++)
      for (let x = 0; x < 20; x++) {
        const dx = x + 0.5 - 10;
        const dz = z + 0.5 - 10;
        const d = Math.hypot(dx, dz);
        if (d <= h.brim && d > 5.6) {
          const y = base + (d > h.brim - 1.4 && Math.abs(dz) > Math.abs(dx) ? 0 : 1);
          H.set(x, y, z, d > h.brim - 1.1 ? (h.ruff ? wool(x, y, z, 1) : trim(x, y, z, 1)) : cloth(x, z, x, y, z, 2));
          if (h.ruff && d > 6.6) for (let k = 1; k < 3; k++) if (hash3(x, k, z, seed) > 0.25 * k) H.set(x, y + k, z, wool(x, y + k, z, 3));
        }
      }
    for (let k = 0; k <= h.tall; k++) {
      const u = k / h.tall;
      const r = Math.max(0.9, h.wide * (1 - u * h.taper));
      const back = Math.round(h.bend * u * u);
      const side = Math.round(h.bend * 0.6 * Math.max(0, u - 0.6) * 2.5);
      const y = base + 1 + k;
      if (y > 23) break;
      for (let z = 0; z < 20; z++)
        for (let x = 0; x < 20; x++) {
          const d = Math.hypot(x + 0.5 - 10 - side, z + 0.5 - 10 + back);
          if (d > r) continue;
          const band = k === 1 || (k === 2 && h.tall > 6);
          H.set(x, y, z, band ? trim(x, y, z, 4) : cloth(Math.round(Math.atan2(z - 10, x - 10) * 5), y, x, y, z, 5));
        }
      // The very tip of a tall hat hangs a tuft of its own fleece.
      if (k === h.tall && h.tall > 6) for (const [a, b] of [[0, 0], [1, 0], [0, -1], [1, -1]]) H.set(9 + side + a, Math.min(23, y), 9 - back + b, glow ? L.horn : wool(a, y, b, 6), !!glow);
    }
    // The front of the band: what the breed is known for.
    const f = 16;
    const put = (x, r, c, g = false) => H.set(x, rowY(r), f, c, g);
    if (sheep.id === 'meadow') {
      for (const [x, r, c] of [[12, 12, 0xf6f2e4], [13, 13, 0xf6f2e4], [12, 14, 0xf6f2e4], [11, 13, 0xf6f2e4], [12, 13, 0xf2c23a], [14, 12, L.trim], [10, 12, L.trim]]) put(x, r, c);
    } else if (sheep.id === 'highland') {
      // A hen's feather tucked in the band.
      for (let k = 0; k < 7; k++) H.set(15, Math.min(23, rowY(11) + k), 11 - Math.floor(k / 2), k > 4 ? 0x5a3a24 : 0xf0e6d0);
    } else if (sheep.id === 'frostfleece') {
      for (const [x, r] of [[9, 13], [10, 13], [9, 14], [10, 14]]) put(x, r, 0xeaf8ff, true);
    } else if (sheep.id === 'stormfleece') {
      for (const [x, r] of [[11, 15], [10, 14], [9, 13], [10, 13], [9, 12]]) put(x, r, L.horn, true);
    } else if (sheep.id === 'moonfleece') {
      for (const [x, r] of [[10, 15], [9, 14], [9, 13], [10, 12], [11, 12]]) put(x, r, 0xfffbe0, true);
    } else {
      for (const [x, r] of [[9, 15], [10, 15], [8, 13], [9, 14], [10, 14], [11, 13], [9, 13], [10, 13]]) put(x, r, L.horn, true);
      for (let k = 0; k < 9; k++) H.set(Math.round(10 + Math.cos(k * 2.4) * 5.6), rowY(12) + (k % 5), Math.round(10 + Math.sin(k * 2.4) * 5.6), 0xfff3c0, true);
    }
  };

  const paintChest = (T, ty) => {
    const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
    for (let y = 5; y <= 18; y++) {
      for (let x = 5; x <= 20; x++) {
        set(x, y, 13, cloth(x, y, x, y, 13, 11));
        set(x, y, 14, cloth(x, y, x, y, 14, 12));
        set(x, y, 4, cloth(x, y, x, y, 4, 13));
      }
      for (const x of [4, 21]) for (let z = 5; z <= 12; z++) set(x, y, z, cloth(z, y, x, y, z, 14));
    }
    // It wraps across the front, one side over the other, with the hem in the trim's colour.
    for (let k = 0; k < 11; k++) {
      const y = 18 - k;
      const x = 8 + Math.round(k * 0.75);
      for (const a of [0, 1]) set(x + a, y, 15, a ? trim(x, y, 15, 15) : J(shade(L.trim, 0.72), x, y, 15, seed + 16));
      if (k < 6) for (const a of [0, 1]) set(18 - k - a, y, 15, a ? J(shade(L.trim, 0.72), x, y, 15, seed + 17) : trim(x, y, 15, 18));
    }
    // A sash, knotted at the hip, its two ends hanging.
    for (let y = 5; y <= 7; y++) {
      for (let x = 4; x <= 21; x++) {
        const c = y === 6 ? J(shade(L.trim, 1.12), x, y, 15, seed + 19) : J(shade(L.trim, 0.82), x, y, 15, seed + 20);
        set(x, y, 15, c);
        set(x, y, 3, c);
      }
      for (const x of [3, 22]) for (let z = 4; z <= 14; z++) set(x, y, z, J(shade(L.trim, y === 6 ? 1.12 : 0.82), x, y, z, seed + 21));
    }
    for (let x = 16; x <= 18; x++) for (let y = 5; y <= 7; y++) set(x, y, 16, trim(x, y, 16, 22));
    for (let y = -4; y <= 4; y++) {
      set(16, y, 15, y === -4 ? dark : trim(16, y, 15, 23));
      if (y > -2) set(18, y, 15, y === -1 ? dark : trim(18, y, 15, 24));
    }
    // The skirt, front and back, open at the sides so the legs swing free.
    for (let y = -11; y <= 4; y++) {
      for (let x = 6; x <= 19; x++) {
        const hem = y <= -10;
        const c = hem ? trim(x, y, 14, 25) : cloth(x, y, x, y, 14, 26);
        if (!(x === 16 && y > -5) && !(x === 18 && y > -2)) set(x, y, 14, c);
        set(x, y, 3, hem ? trim(x, y, 3, 27) : cloth(x, y, x, y, 3, 28));
      }
    }
    // Shoulders, and the ruff of raw fleece round the collar.
    for (let x = 4; x <= 21; x++) for (let z = 4; z <= 13; z++) if (x <= 7 || x >= 18) set(x, 19, z, cloth(x, z, x, 19, z, 29));
    for (let x = 6; x <= 19; x++) for (let z = 3; z <= 15; z++) {
      const d = Math.hypot((x + 0.5 - 13) / 7, (z + 0.5 - 9) / 6.4);
      if (d > 1 || d < 0.6) continue;
      set(x, 19, z, wool(x, 19, z, 30));
      if (d < 0.9 && hash3(x, 20, z, seed) > 0.2) set(x, 20, z, wool(x, 20, z, 31));
    }
    // The clasp at the throat.
    for (const [x, y] of [[12, 17], [13, 17], [12, 18], [13, 18]]) set(x, y, 16, glow || J(shade(L.trim, 1.2), x, y, 16, seed + 32), !!glow);
    if (sheep.id === 'stormfleece') for (const [x, y] of [[15, 14], [14, 13], [13, 12], [14, 12], [13, 11], [12, 10]]) set(x + 4, y, 15, L.horn, true);
    if (sheep.id === 'starfleece') for (let i = 0; i < 12; i++) set(6 + Math.floor(hash3(i, 1, 0, seed) * 14), -8 + Math.floor(hash3(i, 2, 0, seed) * 24), i % 3 ? 15 : 2, 0xfff3c0, true);
    if (sheep.id === 'moonfleece') for (const [x, y] of [[8, -6], [7, -7], [7, -8], [8, -9]]) set(x, y, 15, 0xfffbe0, true);
  };

  const paintArm = (A, set) => {
    // A soft glove, a turned cuff of fleece and a bell sleeve gathered at the elbow.
    fill(set, 3, 3, 3, 10, 7, 11, (x, y, z) => J(y === 3 ? dark : mix(L.clothLo, L.trim, 0.12), x, y, z, seed + 41));
    fill(set, 4, 5, 10, 9, 6, 12, (x, y, z) => trim(x, y, z, 42));
    fill(set, 2, 7, 2, 11, 9, 12, (x, y, z) => wool(x, y, z, 43));
    fill(set, 2, 9, 2, 11, 12, 12, (x, y, z) => (y === 9 ? trim(x, y, z, 44) : cloth(x + z, y, x, y, z, 45)));
    fill(set, 3, 12, 3, 10, 21, 11, (x, y, z) => cloth(x + z, y, x, y, z, 46));
    fill(set, 2, 15, 2, 11, 16, 12, (x, y, z) => trim(x, y, z, 47));
    fill(set, 10, 20, 2, 13, 26, 12, (x, y, z) => (y === 20 ? trim(x, y, z, 50) : x === 12 && (y === 25 || z < 3 || z > 10) ? null : cloth(x + z, y, x, y, z, 51)));
    fill(set, 2, 21, 2, 11, 27, 12, (x, y, z) => (y === 21 ? trim(x, y, z, 48) : cloth(x + z, y, x, y, z, 49)));
    if (glow) for (const z of [4, 7, 10]) set(2, 15, z, glow, true);
  };

  const paintLeg = (set, flags) => {
    if (flags.legs) {
      fill(set, 2, 11, 2, 11, 23, 11, (x, y, z) => cloth(x + z, y, x, y, z, 61));
      fill(set, 2, 10, 2, 11, 12, 11, (x, y, z) => trim(x, y, z, 62));
      fill(set, 2, 23, 2, 11, 24, 11, (x, y, z) => trim(x, y, z, 63));
      // A side seam in the trim, buttoned.
      for (let y = 13; y <= 22; y++) set(10, y, 6, y % 3 === 0 ? (glow || J(shade(L.trim, 1.2), 10, y, 6, seed + 64)) : trim(10, y, 6, 65), y % 3 === 0 && !!glow);
    }
    if (flags.boots) {
      // Felt slippers: a fleece-lined ankle and a toe that curls up.
      fill(set, 3, 1, 3, 10, 6, 10, (x, y, z) => cloth(x + z, y, x, y, z, 70));
      fill(set, 2, 6, 2, 11, 11, 11, (x, y, z) => (y > 9 && flags.legs ? null : wool(x, y, z, 71)));
      fill(set, 3, 4, 10, 10, 6, 12, (x, y, z) => cloth(x, y + z, x, y, z, 78));
      fill(set, 2, 0, 3, 11, 1, 13, (x, y, z) => J(dark, x, y, z, seed + 72));
      fill(set, 2, 1, 3, 11, 4, 13, (x, y, z) => (y === 3 ? trim(x, y, z, 73) : J(L.clothLo, x, y, z, seed + 74)));
      fill(set, 4, 2, 13, 9, 4, 14, (x, y, z) => J(L.clothLo, x, y, z, seed + 75));
      fill(set, 5, 3, 14, 8, 6, 15, (x, y, z) => J(L.cloth, x, y, z, seed + 76));
      for (const x of [6, 7]) set(x, 6, 14, glow || J(shade(L.trim, 1.2), x, 6, 14, seed + 77), !!glow);
    }
  };

  return { paintHelm, paintChest, paintArm, paintLeg };
}

/** Fur hats with ear flaps and thick fur gloves. There is no fur chest, leg or boot, so those paint nothing. */
function furs(fur) {
  const L = fur.look;
  const seed = 90 + FUR_LIST.indexOf(fur) * 7;
  // Tufts: the fur is lit at its tips and dark at the roots, combed downward. A tiger keeps its stripes.
  const pelt = (a, b, x, y, z) => {
    if (fur.id === 'tiger' && ((b * 2 + Math.round(Math.sin(a * 0.9) * 2)) % 7 + 7) % 7 < 2) return J(L.lo, x, y, z, seed, 0.05);
    const n = hash3(a, b >> 1, 0, seed + 1);
    return J(n > 0.82 ? L.tip : n > 0.3 ? L.main : mix(L.main, L.lo, 0.55), x, y, z, seed + 2, 0.06);
  };
  const tip = (x, y, z) => J(hash3(x, y, z, seed + 3) > 0.35 ? L.tip : mix(L.tip, L.main, 0.4), x, y, z, seed + 4, 0.05);

  const paintHelm = (H, rowY) => {
    for (let y = rowY(2); y <= rowY(15); y++)
      for (let z = 1; z < 19; z++)
        for (let x = 1; x < 19; x++) {
          const dx = x + 0.5 - 10;
          const dz = z + 0.5 - 10;
          const d = Math.hypot(dx, dz);
          const upper = y >= rowY(9);
          const shag = (hash3(x, y, z, seed + 5) - 0.5) * 0.7;
          if (upper) {
            const t = Math.max(0, (y - rowY(11)) / 4.4);
            if (d > 7.9 * Math.sqrt(Math.max(0, 1 - t * t)) + shag) continue;
            H.set(x, y, z, pelt(Math.round(Math.atan2(dz, dx) * 5), y, x, y, z));
          } else if (z <= 13 && d > 5.9 && d < 8.1 + shag && (Math.abs(dx) > 5 || z <= 5) && !(Math.abs(dx) <= 5 && y < rowY(4))) {
            // The flaps down over the ears and the nape.
            H.set(x, y, z, y <= rowY(3) ? tip(x, y, z) : pelt(Math.round(Math.atan2(dz, dx) * 5), y, x, y, z));
          }
        }
    // The brow is turned up to show the pale underside.
    for (let y = rowY(9); y <= rowY(12); y++) for (let x = 3; x < 17; x++) for (let z = 15; z < 19; z++) {
      if (Math.hypot(x + 0.5 - 10, z + 0.5 - 10) > 9 || Math.hypot(x + 0.5 - 10, z + 0.5 - 10) < 6.8) continue;
      H.set(x, y, z, tip(x, y, z));
    }
    // The beast's ears, where it had them, and what it wore on its brow.
    if (fur.id !== 'colossus') {
      for (const x0 of [4, 13]) for (let k = 0; k < 3; k++) for (let x = x0 + (k > 1 ? 1 : 0); x < x0 + 3; x++) for (const z of [9, 10]) H.set(x, rowY(14) + k, z, z === 10 && k < 2 && x === x0 + 1 ? J(L.lining, x, k, z, seed + 6) : J(k === 2 ? L.lo : L.main, x, k, z, seed + 7));
    } else {
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) for (const z of [11, 12]) H.set(Math.round(10 + s * (7.6 + Math.min(1, k * 0.4)) - (s > 0 ? 1 : 0)), rowY(11) + k, z, J(k > 3 ? 0xfff2d2 : 0xe2cfa0, k, 0, z, seed + 8));
      for (const x of [9, 10]) H.set(x, rowY(11), 18, 0xffb84a, true);
    }
  };

  const paintArm = (A, set) => {
    // Thick mitts: fur outside, a turned cuff showing the lining, laced at the wrist.
    fill(set, 3, 2, 3, 10, 7, 11, (x, y, z) => (y === 2 ? J(L.lining, x, y, z, seed + 20) : pelt(x + z, y, x, y, z)));
    fill(set, 2, 4, 3, 3, 7, 7, (x, y, z) => pelt(x + z, y, x, y, z));
    const corner = (x, z) => (x === 2 || x === 10) && (z === 2 || z === 11);
    fill(set, 2, 7, 2, 11, 8, 12, (x, y, z) => (corner(x, z) ? null : J(L.lining, x, y, z, seed + 21)));
    fill(set, 2, 8, 2, 11, 12, 12, (x, y, z) => (y > 9 ? tip(x, y, z) : pelt(x + z, y, x, y, z)));
    fill(set, 3, 12, 3, 10, 13, 11, (x, y, z) => (hash3(x, y, z, seed) > 0.4 ? tip(x, y, z) : null));
    for (const x of [5, 7]) set(x, 7, 12, 0xd8b26a);
  };

  return { paintHelm, paintChest: () => {}, paintArm, paintLeg: () => {} };
}

export const WOVEN_ARMOR = {
  ...Object.fromEntries(SHEEP_LIST.map((s) => [wovenSetId(s.id), () => robes(s)])),
  ...Object.fromEntries(FUR_LIST.map((f) => [furSetId(f.id), () => furs(f)])),
};
