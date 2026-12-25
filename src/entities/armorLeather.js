import { hash3, jitter, mix, shade } from '../engine/voxel.js';
import { CUT_LIST, HIDE_LIST, leatherSetId } from '../data/leather.js';

/**
 * What a leatherworker makes, worn (src/data/leather.js): seven hides, each cut two ways, on the hunter's canvases
 * (see armorBeasts.js for their layout), built with the shell helpers that file hands in as `K`.
 *
 *   Strider (rangers)  a peaked hood, a laced jerkin with a high collar and a split hem, a baldric with a buckle, long
 *                      laced bracers, knee pads and tall buckled boots
 *   Prowler (rogues)   a close cowl over a half mask, a dark-sided vest under two crossed belts with pouches, padded
 *                      gloves with a strapped forearm, a sheathed knife on each thigh and wrapped, split-toed treads
 *
 * The cut gives the shape and the beast gives the rest: spotted hair-on hide from the cow, a boar's bristles and tusks,
 * a wolf's ruff and ears, a crocodile's scutes, a rex's teeth and stripes, a giant's copper rings and war paint, a
 * demon's horns and embers.
 */

const J = (c, x, y, z, s = 0, a = 0.045) => jitter(c, a, hash3(x, y, z, s));

/** The grain of a leather at a point of its surface: { c, glow }. Shared with the leather a hunter carries (leatherModels.js). */
export function leatherGrain(h, a, b, seed = 0) {
  const L = h.look;
  const n = hash3(a, b, 0, seed + 11);
  if (h.id === 'croc') {
    // Square scales with a dark seam round each.
    const row = Math.floor(b / 3);
    const seam = ((b % 3) + 3) % 3 === 0 || (((a + (row & 1)) % 3) + 3) % 3 === 0;
    return { c: seam ? mix(L.lo, L.main, 0.25) : n > 0.7 ? shade(L.main, 1.16) : L.main };
  }
  if (h.id === 'rex') {
    const stripe = (((b + Math.round(Math.sin(a * 0.55 + seed) * 1.6)) % 7) + 7) % 7 < 2;
    return { c: stripe ? mix(L.trim, L.lo, 0.2) : n > 0.8 ? shade(L.main, 1.18) : n < 0.2 ? L.lo : L.main };
  }
  if (h.id === 'hell') {
    // Cracks with a coal behind them.
    const crack = Math.abs(((((a * 3 + b * 2 + Math.round(Math.sin(b * 0.9 + seed) * 2)) % 17) + 17) % 17) - 8) < 1 && n > 0.55;
    return crack ? { c: L.accent, glow: true } : { c: n > 0.75 ? shade(L.main, 1.25) : n < 0.25 ? L.lo : L.main };
  }
  if (h.id === 'boar') return { c: n > 0.88 ? mix(L.trim, L.main, 0.35) : n < 0.3 ? L.lo : L.main };
  if (h.id === 'wolf') return { c: n > 0.84 ? L.accent : n < 0.26 ? L.lo : L.main };
  if (h.id === 'giant') return { c: n > 0.9 ? shade(L.main, 1.2) : n < 0.16 ? L.lo : L.main };
  return { c: n > 0.82 ? shade(L.main, 1.14) : n < 0.2 ? mix(L.main, L.lo, 0.6) : L.main };
}

/** The materials of one hide, as voxel painters. */
function stuffOf(h, deep = 1) {
  const L = h.look;
  const seed = 2100 + HIDE_LIST.indexOf(h) * 40;
  const dark = shade(L.lo, 0.66);
  // Worn leather is deeper and quieter than the side it was cut from, but for a pattern the beast itself had.
  const calm = h.id === 'croc' || h.id === 'rex' || h.id === 'hell' ? 0.12 : 0.5;
  const worn = (c) => (c === L.accent && h.id === 'hell' ? shade(L.main, 1.2 * deep) : shade(mix(c, L.main, calm), 0.78 * deep));
  // Straps are the hide's own trim where that is a leather, and plain dark leather where it is paint or stripe.
  const strapC = h.id === 'cow' ? 0x4a2c18 : h.id === 'boar' ? 0x2c1a12 : h.id === 'wolf' ? 0x2b2320 : h.id === 'croc' ? 0x4a3018 : h.id === 'rex' ? 0x3a2417 : h.id === 'giant' ? 0x4a2a1a : 0x151113;
  const S = {
    L, seed, dark,
    hide: (x, y, z, s = 0) => J(worn(leatherGrain(h, x + z, y, s).c), x, y, z, seed + s),
    /** The same leather, darker: side panels, gussets and undersides. */
    under: (x, y, z, s = 1) => J(mix(worn(leatherGrain(h, x + z, y, s).c), dark, 0.5), x, y, z, seed + s),
    trim: (x, y, z, s = 2) => J(shade(L.trim, 0.8), x, y, z, seed + s, 0.035),
    trimLo: (x, y, z, s = 3) => J(shade(L.trim, 0.58), x, y, z, seed + s, 0.035),
    metal: (x, y, z, s = 4) => J(((x + y + z) & 3) === 0 ? L.metal : shade(L.metal, 0.82), x, y, z, seed + s, 0.03),
    metalHi: (x, y, z, s = 5) => J(shade(L.metal, 1.06), x, y, z, seed + s, 0.03),
    lining: (x, y, z, s = 6) => J(h.id === 'hell' ? 0x2a1416 : shade(L.accent, 0.72), x, y, z, seed + s, 0.04),
    strap: (x, y, z, s = 7) => J(shade(strapC, 0.68), x, y, z, seed + s, 0.05),
    strapHi: (x, y, z, s = 8) => J(shade(strapC, 1.12), x, y, z, seed + s, 0.05),
    thong: (x, y, z, s = 9) => J(h.id === 'hell' ? L.accent : h.id === 'rex' || h.id === 'giant' ? 0xd9c39a : shade(L.trim, 0.95), x, y, z, seed + s, 0.03),
    bone: (t) => (t > 0.7 ? 0xfff6de : t < 0.25 ? 0xb8a37c : 0xe8dcbc),
    /** Hair left on: the cow's spots, the boar's bristle, the wolf's coat. */
    fur: (x, y, z, s = 10) => {
      const n = hash3(x, y >> 1, z, seed + s);
      if (h.id === 'cow') return J(hash3(x >> 2, y >> 2, z >> 2, seed + 77) > 0.56 ? 0x35261f : shade(L.accent, 0.84), x, y, z, seed + s, 0.05);
      if (h.id === 'boar') return J(n > 0.6 ? L.trim : n < 0.3 ? 0x24160f : 0x4a2f20, x, y, z, seed + s, 0.06);
      return J(n > 0.7 ? shade(L.trim, 0.86) : n < 0.3 ? L.lo : L.accent, x, y, z, seed + s, 0.06);
    },
    ember: L.accent,
  };
  return S;
}

/** Lacing down a slit between two columns: the lining behind, the thong crossing over it. */
function laces(set, S, x0, x1, y0, y1, z) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const edge = x === x0 || x === x1;
    set(x, y, z, edge ? S.trimLo(x, y, z) : S.under(x, y, z, 6));
    const k = (y - y0) % 4;
    const w = x1 - x0;
    const u = (x - x0) / w;
    if (Math.abs(u - k / 3) < 0.34 / w * 2 || Math.abs(1 - u - k / 3) < 0.34 / w * 2) set(x, y, z + 1, S.thong(x, y, z + 1));
  }
}

/** A buckle on a front face: a square ring of metal round a dark tongue. */
function buckle(set, S, x0, y0, z, w = 4, hgt = 4) {
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
    const rim = !x || !y || x === w - 1 || y === hgt - 1;
    set(x0 + x, y0 + y, z, rim ? S.metalHi(x0 + x, y0 + y, z) : S.strap(x0 + x, y0 + y, z));
  }
  set(x0 + (w >> 1), y0 + (hgt >> 1), z, S.metal(x0, y0, z));
}

/** A ring of fur round the neck and over the shoulders. */
function ruff(set, S, y0, y1, inner = 0.42, thin = 0.1) {
  for (let y = y0; y <= y1; y++) for (let x = 3; x <= 22; x++) for (let z = 2; z <= 15; z++) {
    const d = ((x - 12.5) / 10) ** 2 + ((z - 8.5) / 7) ** 2;
    if (d < 1 && d > inner && hash3(x, y, z, S.seed + 60) > thin + (y - y0) * 0.09) set(x, y, z, S.fur(x, y, z, 11));
  }
}

/* ------------------------------------------------------------------ heads */

/** What a beast leaves on the head it is worn on. */
function headSign(h, S, K, H, set, rowY, prowler) {
  const { hornCurve } = K;
  const L = S.L;
  if (h.id === 'cow') {
    // A yoke of spotted hide over the crown, a brass stud each side.
    for (let z = 5; z <= 14; z++) for (let x = 5; x <= 14; x++) for (let y = rowY(15) + 1; y >= rowY(11); y--) {
      if (!H.has(x, y, z)) continue;
      if (Math.hypot(x - 9.5, z - 9) < 4.6) set(x, y, z, S.fur(x, y, z, 12));
      break;
    }
    for (const x of [2, 17]) for (const y of [7, 8]) set(x, rowY(y), 12, S.metalHi(x, y, 12));
  } else if (h.id === 'boar') {
    // A crest of bristle front to back; flat for the rogue, stiff for the ranger.
    for (let z = 3; z <= 14; z++) {
      const tall = prowler ? 1 : 2 + (z % 2) + (z > 5 && z < 12 ? 1 : 0);
      for (const x of [9, 10]) {
        let y = rowY(15) + 2;
        while (y > rowY(8) && !H.has(x, y, z)) y--;
        for (let k = 1; k <= tall; k++) set(x, y + k, z - Math.floor(k / 2), J(k === tall ? L.trim : 0x24160f, x, k, z, S.seed + 13));
      }
    }
    for (const s of [-1, 1]) hornCurve(set, [s < 0 ? 3 : 16, rowY(prowler ? 2 : 7), 15], [s < 0 ? 1 : 18, rowY(prowler ? 2 : 7), 17], [s < 0 ? 2 : 17, rowY(prowler ? 5 : 11), 18], prowler ? 0.8 : 1, S.bone, 7);
  } else if (h.id === 'wolf') {
    // The ears still up, pink-grey inside, and the winter coat down the nape.
    for (const s of [0, 1]) for (let k = 0; k < (prowler ? 3 : 5); k++) {
      const w = prowler ? 2 - (k > 1 ? 1 : 0) : 3 - Math.floor(k / 2);
      const x0 = s ? 16 - w - (k > 2 ? 1 : 0) : 4 + (k > 2 ? 1 : 0);
      for (let x = x0; x < x0 + w; x++) for (const z of [9, 10, 11]) {
        const inside = z === 11 && k < 3 && x > x0 - s && x < x0 + w - s;
        set(x, rowY(13) + k, z, inside ? J(0xb59a90, x, k, z, S.seed + 14) : J(k > 2 ? L.lo : L.main, x, k, z, S.seed + 15));
      }
    }
    for (let y = rowY(0); y <= rowY(8); y++) for (let x = 3; x <= 16; x++) for (const z of [1, 2, 3]) if (hash3(x, y, z, S.seed + 16) > 0.2 + (z === 1 ? 0.35 : 0)) set(x, y, z, S.fur(x, y, z, 17));
    if (!prowler) for (let y = rowY(1); y <= rowY(9); y++) for (const x of [3, 4, 15, 16]) if (hash3(x, y, 1, S.seed + 18) > 0.15) set(x, y, 17, S.fur(x, y, 17, 18));
  } else if (h.id === 'croc') {
    // Two rows of scutes over the crown and down the back of the neck.
    for (let z = 2; z <= 14; z++) for (const x of [7, 8, 11, 12]) {
      let y = rowY(15) + 2;
      while (y > rowY(1) && !H.has(x, y, z)) y--;
      if (z % 3 === 2) continue;
      set(x, y + 1, z, J(shade(L.lo, 1.15), x, y, z, S.seed + 19));
      if (z % 3 === 0 && (x === 8 || x === 11)) set(x, y + 2, z, J(L.accent, x, y, z, S.seed + 20));
    }
    for (let y = rowY(2); y <= rowY(9); y += 3) for (const x of [7, 8, 11, 12]) for (let k = 0; k < 2; k++) set(x, y + k, 1, J(shade(L.lo, 1.15), x, y, 1, S.seed + 21));
  } else if (h.id === 'rex') {
    // Teeth along the brow, or along the mask.
    const r = prowler ? 5 : 10;
    for (let x = 5; x <= 14; x += 2) for (let k = 0; k < 2; k++) set(x, rowY(r) - (prowler ? 0 : k) + (prowler ? k : 0), 18, J(k ? 0xfff6de : 0xd8c79c, x, k, 18, S.seed + 22));
    for (const x of [4, 15]) for (let k = 0; k < 2; k++) set(x, rowY(12) + k, 13, J(0xc9b88e, x, k, 0, S.seed + 23));
  } else if (h.id === 'giant') {
    // One painted eye: on the brow to see with, or on the back of the head to be seen by.
    const z = prowler ? 1 : 18;
    for (let x = 6; x <= 13; x++) for (let r = 10; r <= 14; r++) {
      const d = Math.hypot((x - 9.5) / 4, (r - 12) / 2.3);
      if (d > 1) continue;
      const col = d < 0.32 ? 0x16282b : d < 0.62 ? 0xe9d48a : S.L.trim;
      let zz = z;
      if (!prowler) while (zz > 12 && !H.has(x, rowY(r), zz - 1)) zz--;
      else while (zz < 7 && !H.has(x, rowY(r), zz + 1)) zz++;
      set(x, rowY(r), zz, J(col, x, r, zz, S.seed + 24, 0.03));
    }
    for (const x of [1, 18]) for (let a = 0; a < 8; a++) set(x, rowY(6) + Math.round(Math.sin((a / 8) * 6.283) * 1.6), 10 + Math.round(Math.cos((a / 8) * 6.283) * 1.6), S.metalHi(x, a, 0));
  } else {
    // Horns: short and black. The ember sits at the brow of the hood, behind the slits of the mask.
    for (const s of [-1, 1]) hornCurve(set, [s < 0 ? 5 : 14, rowY(12), 12], [s < 0 ? 1 : 18, rowY(14), 12], [s < 0 ? 2 : 17, rowY(prowler ? 16 : 19), 11], prowler ? 1.1 : 1.5, (t) => (t > 0.75 ? 0x453c40 : t > 0.4 ? 0x2c2629 : 0x181416), 10);
    if (prowler) { for (const x of [6, 13]) set(x, rowY(3), 18, S.ember, true); }
    else for (const x of [9, 10]) for (const k of [0, 1]) set(x, rowY(11) + k, 18, S.ember, true);
  }
}

/* ------------------------------------------------------------------ Strider */

function strider(h, K) {
  const S = stuffOf(h);
  const { box, hoodShell, bodyShell, shoulderTop, hornCurve, limb } = K;
  const { hide, under, trim, trimLo, metal, strap, strapHi } = S;
  const furry = h.id === 'wolf' || h.id === 'boar' || h.id === 'cow';
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z) => ((x === 9 || x === 10) && z < 13 ? trimLo(x, y, z) : hide(x, y, z)), { r: 8.6, crown: 3.8 });
      // The opening is bound, and a stitched peak juts over the eyes to keep the sun off a long shot.
      for (let r = 1; r <= 10; r++) for (const x of [4, 15]) set(x, rowY(r), 17, trim(x, r, 17));
      for (let x = 4; x <= 15; x++) {
        const mid = Math.abs(x - 9.5);
        const long = mid < 2 ? 3 : mid < 4 ? 2 : 1;
        for (let k = 0; k < long; k++) set(x, rowY(10) + (k === 0 ? 1 : 0), 17 + k, k === long - 1 ? trim(x, 10, 17 + k) : hide(x, 10, 17 + k, 3));
        set(x, rowY(11), 17, x % 2 ? S.thong(x, 11, 17) : hide(x, 11, 17, 3));
      }
      // The crown runs back to a soft point, and the liripipe hangs from it.
      for (let k = 0; k < 6; k++) { const w = 3 - (k >> 1); for (let x = 10 - w; x < 10 + w; x++) for (let a = 0; a < 3; a++) set(x, rowY(15) - k - a, Math.max(0, 4 - k), a === 0 ? trimLo(x, k, a) : hide(x, rowY(15) - k - a, 1, 4)); }
      for (let k = 0; k < 9; k++) for (let x = 8 + (k > 5 ? 1 : 0); x <= 11 - (k > 5 ? 1 : 0); x++) set(x, rowY(9) - k, 1 - (k > 1 && k < 5 ? 0 : 0), k === 8 ? trim(x, k, 1) : hide(x, rowY(9) - k, 1, 4));
      headSign(h, S, K, H, set, rowY, false);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => (z >= 5 && z <= 12 ? under(x, y, z) : hide(x, y, z)));
      // Yoke seams, front and back.
      for (let x = 5; x <= 20; x++) for (const z of [14, 4]) if (x < 10 || x > 15 || z === 4) set(x, 14, z, x % 2 ? S.thong(x, 14, z) : trimLo(x, 14, z));
      laces(set, S, 11, 14, 7, 16, 15);
      // The hem: four tassets, split at the front and the sides, each bound in the trim.
      for (let y = -9; y <= 2; y++) for (const [z, behind] of [[15, 14], [2, 3]]) for (let x = 4; x <= 21; x++) {
        const mid = Math.abs(x - 12.5);
        const gap = y > 0 ? 0 : 1 + (y < -4 ? 1 : 0);
        if (mid < gap) continue;
        const foot = -9 + (mid > 6 ? 2 : mid > 4 ? 1 : 0);
        if (y < foot) continue;
        const edge = y === foot || (gap && mid < gap + 1) || x === 4 || x === 21;
        const seam = Math.floor(mid) === 5 && y < 1;
        set(x, y, z, edge ? trimLo(x, y, z) : seam ? under(x, y, z, 5) : hide(x, y, z, 5));
        if (y > -3) set(x, y, behind, under(x, y, behind, 5));
      }
      for (let y = -2; y <= 2; y++) for (const x of [3, 22]) for (let z = 4; z <= 13; z++) set(x, y, z, y === -2 ? trimLo(x, y, z) : hide(x, y, z, 5));
      for (let x = 4; x <= 21; x++) for (const z of [16, 1]) for (const y of [3, 4]) set(x, y, z, strap(x, y, z));
      buckle(set, S, 11, 2, 17, 4, 4);
      // The baldric: over the left shoulder to the right hip, front and back, its buckle on the breast.
      for (let k = 0; k <= 13; k++) {
        const y = 18 - k;
        for (const a of [0, 1, 2]) {
          const x = 7 + k + a - 1;
          if (x > 20) continue;
          set(x, y, 16, a === 1 ? strapHi(x, y, 16) : strap(x, y, 16));
          set(25 - x, y, 2, a === 1 ? strapHi(x, y, 2) : strap(x, y, 2));
        }
      }
      buckle(set, S, 9, 13, 17, 3, 3);
      shoulderTop(set, 19, (x, y, z) => hide(x, y, z, 6));
      // A high collar, turned out to show the lining.
      for (let y = 19; y <= 21; y++) for (let x = 6; x <= 19; x++) for (let z = 3; z <= 15; z++) {
        const d = ((x - 12.5) / 6.6) ** 2 + ((z - 9) / 6) ** 2;
        if (d > 1 || d < 0.6 || (z > 13 && Math.abs(x - 12.5) < 3)) continue;
        set(x, y, z, y === 21 ? trim(x, y, z) : d > 0.8 ? hide(x, y, z, 7) : S.lining(x, y, z));
      }
      // The mantle of the hood, over both shoulders.
      for (let y = 17; y <= 20; y++) for (let x = 2; x <= 23; x++) for (let z = 1; z <= 16; z++) {
        const d = ((x - 12.5) / (11.2 - (y - 17) * 1.1)) ** 2 + ((z - 8.5) / (7.6 - (y - 17) * 0.5)) ** 2;
        if (d > 1 || d < 0.62 || (z > 12 && Math.abs(x - 12.5) < 3.5)) continue;
        set(x, y, z, y === 17 ? trimLo(x, y, z) : hide(x, y, z, 8));
      }
      if (h.id === 'wolf') ruff(set, S, 18, 22, 0.4, 0.08);
      else if (h.id === 'cow') {
        for (let y = 16; y <= 20; y++) for (let x = 4; x <= 21; x++) for (const z of [3, 4, 13, 14, 15]) if (y >= 19 ? z < 6 || z > 12 : y + Math.abs(((x + 1) % 4) - 1.5) > 17 && (x < 10 || x > 15 || z < 5)) set(x, y, z, S.fur(x, y, z, 30));
      } else if (h.id === 'boar') {
        // Bristle along the shoulders, a pair of tusks for a clasp.
        for (let x = 4; x <= 21; x++) if (x < 9 || x > 16) for (let k = 0; k < 2 + (x % 2); k++) for (const z of [7, 8]) set(x, 20 + k, z, J(k > 1 ? S.L.trim : 0x24160f, x, k, z, S.seed + 31));
        for (const s of [-1, 1]) hornCurve(set, [12.5 + s * 1, 17, 17], [12.5 + s * 4, 16, 18], [12.5 + s * 4.5, 19, 17.5], 0.9, S.bone, 7);
      } else if (h.id === 'croc') {
        for (const x of [5, 6, 7, 18, 19, 20]) for (let z = 3; z <= 14; z++) if (z % 3) set(x, 20, z, z % 3 === 1 && x % 2 ? J(S.L.accent, x, 20, z, S.seed + 32) : J(shade(S.L.lo, 1.2), x, 20, z, S.seed + 33));
        for (let y = 7; y <= 18; y += 3) for (const x of [9, 10, 15, 16]) for (const k of [0, 1]) set(x, y + k, 1, J(shade(S.L.lo, k ? 1.4 : 1.1), x, y + k, 1, S.seed + 34));
      } else if (h.id === 'rex') {
        // Dark scutes down the back; rex teeth for toggles across the lacing.
        for (let y = 6; y <= 18; y += 2) for (let x = 11; x <= 14; x++) set(x, y, 1, J(y % 4 ? 0x1e2d1a : 0x33492d, x, y, 1, S.seed + 35));
        for (const y of [8, 11, 14]) for (let k = 0; k < 6; k++) set(10 + k, y - (k > 4 ? 1 : 0), 17, J(k > 3 ? 0xfff6de : k ? 0xe8dcbc : 0xb8a37c, k, y, 17, S.seed + 36));
      } else if (h.id === 'giant') {
        // War marks in teal, and copper rings where the leather would take a seam.
        for (const [x0, x1] of [[5, 9], [16, 20]]) for (const y of [8, 11]) for (let x = x0; x <= x1; x++) set(x, y + Math.abs(x - (x0 + 2)) - 1, 15, J(S.L.trim, x, y, 15, S.seed + 37));
        for (const x of [6, 19]) for (const y of [16, 17]) for (const a of [0, 1]) set(x + a - (x > 12 ? 1 : 0), y, 15, S.metalHi(x, y, a));
        for (let a = 0; a < 26; a++) set(Math.round(12.5 + Math.cos((a / 26) * 6.283) * 4.4), Math.round(12 + Math.sin((a / 26) * 6.283) * 4.4), 1, J(S.L.trim, a, 0, 1, S.seed + 38));
        for (const [x, y] of [[12, 11], [13, 11], [12, 12], [13, 12]]) set(x, y, 1, J(0xe9d48a, x, y, 1, S.seed + 39));
      } else {
        // Embers in the stitching, a horn at each shoulder.
        for (let x = 5; x <= 20; x += 3) for (const z of [15, 3]) if (x < 10 || x > 15 || z === 3) set(x, 14, z, S.ember, true);
        for (let y = 7; y <= 16; y += 3) for (const x of [11, 14]) set(x, y, 16, S.ember, true);
        for (const s of [-1, 1]) hornCurve(set, [s < 0 ? 5 : 20, 19, 8.5], [s < 0 ? 2 : 23, 21, 8.5], [s < 0 ? 2 : 23, 25, 7], 1.5, (t) => (t > 0.75 ? 0x453c40 : 0x1d181a), 9);
      }
    },
    paintArm(A, set) {
      // A short sleeve, bound at its hem, and a small lapped cap on the shoulder.
      box(set, 3, 14, 3, 10, 22, 11, (x, y, z) => under(x, y, z, 40));
      box(set, 2, 16, 2, 11, 22, 12, (x, y, z) => (y === 16 ? trimLo(x, y, z) : hide(x, y, z, 40)));
      box(set, 2, 21, 2, 12, 26, 12, (x, y, z) => (y === 21 ? trim(x, y, z) : y === 23 ? trimLo(x, y, z) : hide(x, y, z, 41)));
      if (furry) box(set, 1, 20, 1, 13, 22, 13, (x, y, z) => ((x < 2 || x > 11 || z < 2 || z > 11) && hash3(x, y, z, S.seed + 42) > 0.3 ? S.fur(x, y, z, 43) : null));
      // The long bracer: laced up the inside, three straps, a stiff plate of hide on the outside.
      box(set, 2, 6, 2, 11, 14, 12, (x, y, z) => (y === 13 || y === 6 ? trimLo(x, y, z) : y === 8 || y === 11 ? strap(x, y, z) : hide(x, y, z, 44)));
      for (let y = 7; y <= 13; y++) for (let z = 4; z <= 9; z++) {
        const edge = y === 7 || y === 13 || z === 4 || z === 9;
        set(11, y, z, edge ? trimLo(11, y, z) : hide(z, y, 11, 45));
      }
      for (const y of [8, 11]) for (let z = 4; z <= 9; z++) set(12, y, z, z === 6 ? S.metalHi(12, y, z) : strap(12, y, z));
      for (let y = 7; y <= 13; y += 2) for (let z = 4; z <= 8; z++) if ((z + (y >> 1)) % 2) set(2, y, z, S.thong(2, y, z));
      // A shooting glove: fingertips bare but for the string hand's tab.
      box(set, 3, 3, 3, 10, 6, 11, (x, y, z) => under(x, y, z, 46));
      if (h.id === 'croc' || h.id === 'rex') for (const y of [7, 9, 10, 12, 13]) set(12, y, 4 + (y % 3) * 2, J(h.id === 'rex' ? 0xd8ccac : shade(S.L.lo, 1.3), 12, y, 0, S.seed + 47));
      if (h.id === 'giant') for (const y of [7, 12]) box(set, 2, y, 2, 11, y + 1, 12, (x, yy, z) => metal(x, yy, z));
      if (h.id === 'hell') for (const y of [7, 9, 12]) set(12, y, 6, S.ember, true);
      if (h.id === 'boar') hornCurve(set, [11, 14, 3], [13, 16, 2], [12.5, 18, 1], 1, S.bone, 6);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 11, 24, (x, y, z) => (x <= 3 ? under(x, y, z, 50) : hide(x, y, z, 51)));
        // Laced down the outside, a thigh strap, and a padded knee to kneel on.
        for (let y = 14; y <= 23; y++) set(11, y, 6, y % 2 ? S.thong(11, y, 6) : trimLo(11, y, 6));
        box(set, 2, 20, 2, 11, 22, 12, (x, y, z) => ((x > 2 && x < 10 && z > 2 && z < 10) ? null : z === 11 ? strap(x, y, z) : strap(x, y, z)));
        for (let y = 12; y <= 17; y++) for (let x = 3; x <= 9; x++) {
          const edge = y === 12 || y === 17 || x === 3 || x === 9;
          if ((y === 12 || y === 17) && (x === 3 || x === 9)) continue;
          set(x, y, 11, edge ? trimLo(x, y, 11) : hide(x, y, 11, 52));
          if (!edge) set(x, y, 12, h.id === 'croc' ? J(shade(S.L.lo, x % 2 ? 1.4 : 1.1), x, y, 12, S.seed + 53) : hide(x, y, 12, 54));
        }
        for (const z of [3, 5, 8]) { set(2, 14, z, strap(2, 14, z)); set(10, 14, z, strap(10, 14, z)); }
        if (h.id === 'hell') for (const x of [5, 7]) set(x, 15, 13, S.ember, true);
        if (h.id === 'giant') for (const x of [5, 6, 7]) set(x, 14 + (x === 6 ? 1 : 0), 13, J(S.L.trim, x, 14, 13, S.seed + 55));
        if (h.id === 'rex') for (const x of [4, 6, 8]) set(x, 12, 12, J(0xfff6de, x, 12, 12, S.seed + 56));
      }
      if (flags.boots) {
        limb(set, 1, 11, (x, y, z) => hide(x, y, z, 57));
        // A turned cuff, two buckles up the shin and a stacked sole.
        box(set, 2, 9, 2, 11, 12, 12, (x, y, z) => (y === 9 ? trimLo(x, y, z) : furry ? S.fur(x, y, z, 58) : y === 11 ? trimLo(x, y, z) : under(x, y, z, 58)));
        box(set, 2, 1, 2, 11, 5, 14, (x, y, z) => (z > 11 && y > 3 ? null : z > 11 ? under(x, y, z, 59) : hide(x, y, z, 57)));
        for (const y of [4, 7]) {
          box(set, 2, y, 2, 11, y + 1, 12, (x, yy, z) => (x === 2 || x === 10 || z === 2 || z === 11 ? strap(x, yy, z) : null));
          set(10, y, 11, S.metalHi(10, y, 11));
          set(9, y, 12, S.metalHi(9, y, 12));
        }
        box(set, 2, 0, 2, 11, 1, 14, (x, y, z) => J(shade(S.dark, 0.8), x, y, z, S.seed + 60));
        if (h.id === 'rex' || h.id === 'hell') for (const x of [3, 6, 9]) set(x, 1, 14, J(h.id === 'rex' ? 0xe8dcbc : 0x1d181a, x, 1, 14, S.seed + 61));
        if (h.id === 'giant') for (const x of [3, 4, 5, 6, 7, 8, 9]) set(x, 3, 13, metal(x, 3, 13));
      }
    },
  };
}

/* ------------------------------------------------------------------ Prowler */

function prowler(h, K) {
  // The same leathers, dyed darker for the dark.
  const S = stuffOf(h, 0.74);
  const { box, hoodShell, bodyShell, shoulderTop, hornCurve, limb } = K;
  const { hide, under, trim, trimLo, metal, strap, strapHi } = S;
  return {
    paintHelm(H, rowY) {
      const set = (x, y, z, c, g) => H.set(x, y, z, c, g);
      hoodShell(set, rowY, (x, y, z, up) => (up && (z + (Math.abs(x - 9.5) > 4 ? 1 : 0)) % 6 === 0 ? trimLo(x, y, z) : z < 5 ? under(x, y, z) : hide(x, y, z)), { r: 8.3, crown: 2.8 });
      // Drawn close about the brow and temples.
      for (let x = 4; x <= 15; x++) set(x, rowY(10), 17, x % 3 === 0 ? metal(x, 10, 17) : strap(x, 10, 17));
      for (let r = 5; r <= 9; r++) for (const x of [4, 15]) set(x, rowY(r), 17, strap(x, r, 17));
      // The half mask, from the bridge of the nose down over the chin.
      for (let r = 0; r <= 5; r++) for (let x = 4; x <= 15; x++) {
        const mid = Math.abs(x - 9.5);
        if (r === 5 && mid > 2.6 && mid < 4.6) continue;
        const z = mid < 2 ? 18 : mid < 4.6 ? 17 : 16;
        const seam = r === 0 || (r === 5 && mid < 2.6) || (r === 4 && mid >= 4.6);
        const c = seam ? trimLo(x, r, z) : under(x, rowY(r), z, 5);
        set(x, rowY(r), z, c);
        set(x, rowY(r), z - 1, under(x, rowY(r), z - 1, 5));
        if (z > 16) set(x, rowY(r), 16, under(x, r, 16, 5));
      }
      for (const x of [8, 11]) for (const r of [2, 3]) set(x, rowY(r), 18, h.id === 'hell' ? S.ember : J(S.dark, x, r, 18, S.seed + 6), h.id === 'hell');
      // The kerchief's knot and two tails behind.
      for (let k = 0; k < 6; k++) for (const x of [6, 7, 12, 13]) set(x + (x < 10 ? -1 : 1) * (k >> 2), rowY(4) - k, 1, k === 5 ? trim(x, k, 1) : under(x, k, 1, 7));
      headSign(h, S, K, H, set, rowY, true);
    },
    paintChest(T, ty) {
      const set = (x, y, z, c, g) => T.set(x, ty(y), z, c, g);
      bodyShell(set, 5, 18, (x, y, z) => (z >= 5 && z <= 12 ? strap(x, y, z) : Math.abs(x - 12.5) > 5 ? under(x, y, z) : hide(x, y, z)));
      // Ribbed quilting at the flanks, the front edge overlapped and studded.
      for (let y = 5; y <= 18; y++) {
        if (y % 3 === 0) for (const x of [4, 21]) for (let z = 5; z <= 12; z++) set(x, y, z, under(x, y, z, 11));
        for (const x of [14, 15]) set(x, y, 15, x === 15 ? trimLo(x, y, 15) : hide(x, y, 15, 12));
        if (y % 3 === 1) set(15, y, 16, S.metalHi(15, y, 16));
      }
      // The short hem comes to a point at each hip.
      for (let y = -6; y <= 4; y++) for (const z of [15, 2]) for (let x = 4; x <= 21; x++) {
        const mid = Math.abs(x - 12.5);
        const foot = 1 - Math.floor(mid * 0.8);
        if (y < foot) continue;
        set(x, y, z, y === foot ? trimLo(x, y, z) : mid > 5 ? under(x, y, z, 13) : hide(x, y, z, 13));
      }
      // Two belts crossed on the hips, one over the other, pouches on both.
      for (let x = 3; x <= 22; x++) for (const z of [16, 1]) {
        const a = Math.round((x - 12.5) * 0.22);
        for (const k of [0, 1]) {
          set(x, 5 + a + k, z, strap(x, k, z));
          set(x, 5 - a + k, z, k ? strapHi(x, k, z) : strap(x, k, z, 14));
        }
      }
      for (let z = 3; z <= 14; z++) for (const x of [3, 22]) for (let y = 3; y <= 8; y++) if (y !== 5) set(x, y, z, strap(x, y, z));
      buckle(set, S, 11, 4, 17, 4, 3);
      for (const [x0, y0] of [[5, 2], [17, 2]]) for (let x = 0; x < 4; x++) for (let y = 0; y < 5; y++) for (const z of [16, 17]) {
        const flap = y >= 3;
        set(x0 + x, y0 + y, z, flap ? strapHi(x0 + x, y, z) : hide(x0 + x, y0 + y, z, 15));
        if (z === 17 && y === 2 && x === 1) set(x0 + x, y0 + y, 18, metal(x, y, 18));
      }
      // Crossed straps on the chest and back, a throwing knife under one of them.
      for (let k = 0; k <= 10; k++) for (const a of [0, 1]) {
        const y = 18 - k;
        set(6 + k + a, y, 16, a ? strapHi(k, y, 16) : strap(k, y, 16));
        set(19 - k - a, y, 16, a ? strapHi(k, y, 17) : strap(k, y, 17));
        set(6 + k + a, y, 2, strap(k, y, 2));
        set(19 - k - a, y, 2, strapHi(k, y, 2));
      }
      for (const x of [12, 13]) for (const y of [12, 13]) set(x, y, 17, S.metalHi(x, y, 17));
      for (let k = 0; k < 7; k++) set(8, 9 + k, 17, k < 4 ? J(0x98a2ac, k, 0, 17, S.seed + 16, 0.03) : k === 4 ? metal(8, k, 17) : strap(8, k, 17));
      shoulderTop(set, 19, (x, y, z) => under(x, y, z, 17));
      // A low collar, and the kerchief bunched inside it.
      for (let y = 19; y <= 20; y++) for (let x = 6; x <= 19; x++) for (let z = 3; z <= 15; z++) {
        const d = ((x - 12.5) / 6.4) ** 2 + ((z - 9) / 6) ** 2;
        if (d > 1 || d < 0.55) continue;
        set(x, y, z, y === 20 && d > 0.75 ? trimLo(x, y, z) : (x + z) % 3 ? under(x, y, z, 18) : strap(x, y, z));
      }
      if (h.id === 'wolf') {
        for (let y = 17; y <= 22; y++) for (let x = 5; x <= 20; x++) for (let z = 1; z <= 7; z++) {
          const d = ((x - 12.5) / 8.4) ** 2 + ((z - 7) / 6) ** 2;
          if (d < 1 && d > 0.45 && hash3(x, y, z, S.seed + 19) > 0.1 + (y - 17) * 0.08) set(x, y, z, S.fur(x, y, z, 20));
        }
        for (let y = 8; y <= 17; y += 3) for (const x of [6, 19]) set(x, y, 15, S.metalHi(x, y, 15));
      } else if (h.id === 'cow') {
        for (let y = 7; y <= 17; y++) for (let x = 7; x <= 18; x++) if (hash3((x + 1) >> 2, y >> 2, 0, S.seed + 21) > 0.5) set(x, y, 3, S.fur(x, y, 3, 22));
      } else if (h.id === 'boar') {
        for (const s of [-1, 1]) hornCurve(set, [12.5 + s * 5, 20, 15], [12.5 + s * 6, 17, 17], [12.5 + s * 4.5, 15, 17.5], 0.9, S.bone, 7);
        for (let y = 7; y <= 18; y++) for (const x of [12, 13]) set(x, y, 1, J(y % 2 ? 0x24160f : S.L.trim, x, y, 1, S.seed + 23));
      } else if (h.id === 'croc') {
        for (let y = 7; y <= 18; y += 3) for (const x of [10, 11, 14, 15]) for (const k of [0, 1]) set(x, y + k, 1, J(shade(S.L.lo, k ? 1.4 : 1.1), x, y + k, 1, S.seed + 24));
      } else if (h.id === 'rex') {
        // Two long teeth crossed at the breastbone.
        for (const s of [-1, 1]) hornCurve(set, [12.5 + s * 3.5, 16, 18], [12.5, 13.5, 18.5], [12.5 - s * 3.5, 9, 18], 0.9, S.bone, 10);
      } else if (h.id === 'giant') {
        // A teal hand over the heart; copper where the straps meet.
        for (let x = 16; x <= 19; x++) for (let y = 10; y <= 12; y++) set(x, y, 15, J(S.L.trim, x, y, 15, S.seed + 25));
        for (const [x, n] of [[16, 2], [17, 3], [18, 3], [19, 2]]) for (let k = 0; k < n; k++) set(x, 13 + k, 15, J(S.L.trim, x, k, 15, S.seed + 26));
        set(20, 12, 15, J(S.L.trim, 20, 12, 15, S.seed + 27));
        for (const x of [6, 19]) for (const y of [17, 18]) set(x, y, 17, S.metalHi(x, y, 17));
      } else {
        // A coal under every strap.
        for (let k = 1; k <= 10; k += 2) { set(5 + k, 18 - k, 15, S.ember, true); set(20 - k, 18 - k, 15, S.ember, true); set(5 + k, 18 - k, 3, S.ember, true); }
      }
    },
    paintArm(A, set) {
      // A close dark sleeve under three lapped straps at the shoulder.
      box(set, 3, 13, 3, 10, 22, 11, (x, y, z) => (y % 4 === 0 ? strap(x, y, z) : under(x, y, z, 30)));
      box(set, 2, 20, 2, 11, 26, 12, (x, y, z) => (y === 20 || y === 22 || y === 24 ? trimLo(x, y, z) : hide(x, y, z, 31)));
      for (const y of [21, 23]) for (const z of [4, 9]) set(11, y, z, S.metalHi(11, y, z));
      // The glove: thin to the wrist, padded over the knuckles, its cuff strapped twice round the forearm.
      box(set, 3, 2, 3, 10, 6, 11, (x, y, z) => (y === 2 ? under(x, y, z, 32) : hide(x, y, z, 33)));
      for (const x of [4, 6, 8]) set(x, 3, 11, h.id === 'hell' ? S.ember : h.id === 'rex' ? J(0xd8ccac, x, 3, 11, S.seed + 34) : metal(x, 3, 11), h.id === 'hell');
      box(set, 2, 6, 2, 11, 13, 12, (x, y, z) => (y === 6 || y === 12 ? trimLo(x, y, z) : y === 8 || y === 10 ? strap(x, y, z) : hide(x, y, z, 35)));
      // A knife sheathed along the outside of the forearm, hilt to the elbow.
      for (let y = 6; y <= 14; y++) for (const z of [6, 7]) set(11, y, z, y < 11 ? strapHi(11, y, z) : y === 11 ? S.metalHi(11, y, z) : y === 14 ? metal(11, y, z) : J(0x4a3020, 11, y, z, S.seed + 36));
      for (const y of [8, 10]) for (let z = 5; z <= 8; z++) set(12, y, z, z === 5 ? S.metalHi(12, y, z) : strap(12, y, z));
      if (h.id === 'wolf') box(set, 1, 12, 1, 12, 14, 13, (x, y, z) => ((x < 2 || x > 10 || z < 2 || z > 11) && hash3(x, y, z, S.seed + 37) > 0.3 ? S.fur(x, y, z, 38) : null));
      if (h.id === 'giant') box(set, 2, 7, 2, 11, 8, 12, (x, y, z) => metal(x, y, z));
      if (h.id === 'croc') for (const y of [15, 17, 19]) for (const z of [4, 6, 8]) set(10, y, z, J(shade(S.L.lo, 1.35), 10, y, z, S.seed + 39));
      if (h.id === 'boar') for (const z of [4, 6, 8]) for (let k = 0; k < 2; k++) set(11 + k, 25 + k, z, J(k ? S.L.trim : 0x24160f, k, 0, z, S.seed + 40));
      if (h.id === 'hell') hornCurve(set, [10, 24, 6.5], [13, 25, 6.5], [12.5, 28, 6], 1.1, (t) => (t > 0.7 ? 0x453c40 : 0x1d181a), 7);
      void A;
    },
    paintLeg(set, flags) {
      if (flags.legs) {
        limb(set, 11, 24, (x, y, z) => (y % 4 === 2 && z > 8 ? trimLo(x, y, z) : z < 5 ? under(x, y, z, 41) : hide(x, y, z, 42)));
        // Two thigh straps holding a sheath with its knife.
        for (const y of [17, 21]) box(set, 2, y, 2, 11, y + 1, 12, (x, yy, z) => (x === 2 || x === 10 || z === 2 || z === 11 ? strap(x, yy, z) : null));
        for (let y = 14; y <= 21; y++) for (const z of [5, 6, 7]) set(11, y, z, y === 14 ? metal(11, y, z) : z === 6 ? strapHi(11, y, z) : strap(11, y, z));
        for (let y = 22; y <= 25; y++) for (const z of [5, 6, 7]) {
          if (y > 22 && z !== 6) continue;
          set(11, y, z, y === 22 ? S.metalHi(11, y, z) : y === 25 ? S.metalHi(11, y, z) : J(0x6e4424, 11, y, z, S.seed + 43));
        }
        for (let x = 3; x <= 9; x++) for (let y = 12; y <= 15; y++) set(x, y, 11, y === 12 || y === 15 ? trimLo(x, y, 11) : under(x, y, 11, 44));
        if (h.id === 'hell') for (const x of [4, 8]) set(x, 13, 12, S.ember, true);
        if (h.id === 'giant') for (const x of [5, 6, 7]) set(x, 18, 11, J(S.L.trim, x, 18, 11, S.seed + 45));
      }
      if (flags.boots) {
        // Soft treads: cloth wraps to the calf, a split toe and a sole of the plainest hide.
        limb(set, 1, 12, (x, y, z) => ((y + ((x + z) >> 2)) % 3 === 0 ? strap(x, y, z) : under(x, y, z, 46)));
        box(set, 2, 10, 2, 11, 12, 11, (x, y, z) => (y === 11 ? trimLo(x, y, z) : hide(x, y, z, 47)));
        if (h.id === 'wolf' || h.id === 'cow' || h.id === 'boar') box(set, 2, 10, 2, 11, 12, 12, (x, y, z) => (hash3(x, y, z, S.seed + 48) > 0.25 ? S.fur(x, y, z, 49) : null));
        box(set, 2, 1, 2, 11, 4, 14, (x, y, z) => (z > 10 && (x === 7 || (x === 2 && z === 13) || (x === 10 && z === 13)) ? (y < 2 ? under(x, y, z, 50) : null) : hide(x, y, z, 51)));
        for (let x = 2; x <= 10; x++) set(x, 4, 10, strapHi(x, 4, 10));
        box(set, 2, 0, 2, 11, 1, 13, (x, y, z) => J(shade(S.dark, 0.75), x, y, z, S.seed + 52));
        if (h.id === 'rex' || h.id === 'croc') for (const x of [3, 5, 9]) set(x, 1, 14, J(0xe8dcbc, x, 1, 14, S.seed + 53));
        if (h.id === 'hell') for (const y of [3, 6, 9]) set(10, y, 8, S.ember, true);
      }
    },
  };
}

const CUT_BUILD = { strider, prowler };
const each = (fn) => Object.fromEntries(HIDE_LIST.flatMap((h) => CUT_LIST.map((c) => [leatherSetId(h.id, c.id), fn(h, c)])));

/** Painters for the fourteen leather sets, given armorBeasts' shell helpers. */
export const leatherArmor = (K) => each((h, c) => () => CUT_BUILD[c.id](h, K));

/** The hide's own sleeves, belt and legs under each set, so no plain tunic shows through. */
export const LEATHER_COVER = each((h) => {
  const S = stuffOf(h);
  return { skin: (x, y, z) => S.under(x, y, z, 70), belt: (x, y, z, b) => (b ? S.metal(x, y, z) : S.strap(x, y, z, 71)) };
});
