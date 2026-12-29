import { VoxelModel, clamp, mix, shade } from '../engine/voxel.js';

/**
 * The token warhorses: the alpha stallion in barding that carries a payment token's colours, with the token's logo
 * on a round medallion at the centre of the chestplate. One for Dash, Solana, Klever and Cronos.
 *
 * Each look is a coat palette (C) and a tack palette (T) in the shape horseModels.js paints with, plus a few
 * optional painters the sculpt asks when they are there:
 *   T.trimAt(x, y, z, hi)        the plate's border colour at a point (a gradient instead of one gold)
 *   T.steelAt(tone, x, y, z)     the plate's own colour at a tone 0..1 (a gradient instead of blued steel)
 *   T.clothAt(x, y, z, L)        the caparison's colour
 *   T.motif(u, v)                the mark on each side of the crupper, u forward and v up in cm from its centre
 *   T.plume(u, n)                the head plume's colour, u 0..1 from root to tip and n a 0..1 hash per lock
 *   T.horn(t)                    the brow spike's colour from base (0) to tip (1); with it the spike is a longer horn
 *   T.fin                        the edge of the blades down the crinet
 *   T.shoe                       the horseshoes
 *   T.swept                      the grooves in the plates over its quarters run front to back
 *   C.dapple                     how strongly the coat is dappled
 *   C.strandAt(x, y, z)          the colour of the bright strands in the mane, tail and feathering
 *   C.streak                     how many strands are bright ones (the threshold of a 0..1 hash; 0.86 by default)
 *   C.forelock                   false: no forelock (the plume and the horn stand there instead)
 * A colour with GLOW set is drawn unlit, so it keeps its brightness at night.
 *
 * The logos are traced from the token logo files the pay buttons show (public/brand/*-logo.png), one cell per
 * voxel of the medallion.
 */

/** Flag on a painter's colour: draw this voxel unlit. */
export const GLOW = 0x1000000;

export const CREST_KINDS = ['dash', 'solana', 'klever', 'cronos'];

/** The medallion: its centre on the chest (cm, design space), radius, and how many logo cells cross it. */
export const CREST = { y: 109, r: 13.2, cells: 32 };

const band = (t, n) => Math.round(clamp(t, 0, 1) * n) / n;
/** A colour along a list of evenly spaced stops, t 0..1. */
function ramp(stops, t) {
  const f = clamp(t, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(f));
  return mix(stops[i], stops[i + 1], f - i);
}
/** 0 at the tail, 1 at the chest and beyond (the head and neck). */
const along = (z) => (z + 105) / 185;

/** Plate in one enamel colour, from deep shadow to a bright edge, in the steps blued steel takes. */
const enamel = (deep, mid, hi) => (tone) => {
  const q = Math.round(clamp(tone, 0, 1) * 5) / 5;
  return q < 0.5 ? mix(deep, mid, q * 2) : mix(mid, hi, (q - 0.5) * 2);
};

/* ------------------------------ Dash: a dappled grey in Dash blue ------------------------------ */

// (Deeper than the token's own blue: the light of the world lifts it to that.)
const DASH_PLATE = enamel(0x010f22, 0x004487, 0x0f77cc);
const DASH_C = {
  coat: 0x7f8996, coatHi: 0xb9c2cc, coatLo: 0x525c69, coatDeep: 0x2f3743,
  point: 0x2c343f, pointHi: 0x4a5564, pointLo: 0x181d24,
  white: 0xf6f7f9, whiteLo: 0xd3d8de, pink: 0xb9a3a4, pinkLo: 0x8e7d80,
  muzzle: 0x2f3038, muzzleHi: 0x4c4d57, nostril: 0x0a0a0d, lip: 0x1f2025,
  hoof: 0x2a2e35, hoofHi: 0x4b515b, hoofPale: 0x4b515b, hoofPaleLo: 0x363b43, sole: 0x33363d,
  eye: 0x04121d, iris: 0x008de4 | GLOW, irisHi: 0x7fd0ff, lid: 0x1f242b, glint: 0xffffff,
  earIn: 0xa8939a, chestnut: 0x5c636e, ergot: 0x535a65, mane: 0xb4bec9, maneHi: 0x0f6fc0,
  sheen: 0xe2e7ed, inner: 0x3a404a, streak: 0.8, forelock: false,
  // A grey, dappled.
  dapple: 0.19,
};
const DASH_T = {
  leather: 0x0a2036, leatherHi: 0x123454, leatherLo: 0x061423, leatherDeep: 0x030a13,
  stitch: 0xeaf6ff, brass: 0xb9cede, brassHi: 0xffffff, brassLo: 0x6c8398,
  steel: 0x004487, steelHi: 0x0f77cc, steelLo: 0x03305c, steelDeep: 0x010f22,
  cloth: 0x04386c, clothHi: 0x0b569b, clothLo: 0x021e3c, trim: 0xd6e4ef, trim2: 0xffffff,
  roll: 0x05233f, rollHi: 0x0a355c, rope: 0xffffff, bag: 0x0b2239, bagHi: 0x123456,
  gem: 0xffffff | GLOW, band: 0xffffff | GLOW, fin: 0xcdeaff | GLOW, shoe: 0x5cc2ff | GLOW,
  horn: (t) => (t > 0.72 ? 0xe6f6ff | GLOW : t > 0.4 ? 0x1c8fe6 | GLOW : t > 0.12 ? 0x005eb0 : 0xffffff),
  // Borders in white, lit on the outer layer so the harness keeps its lines at night.
  trimAt: (x, y, z, hi) => (hi ? 0xffffff | GLOW : 0xc4d6e4),
  // White horsehair dipped in Dash blue.
  plume: (u, n) => (u > 0.5 + n * 0.16 ? (n > 0.62 ? 0x3aa9f5 | GLOW : n > 0.3 ? 0x005eb0 : 0x003f7a) : n > 0.8 ? 0x8fc4ea : n > 0.4 ? 0xe6ecf1 : 0xb7c2cc),
  // The grooves in its plates run from front to back.
  swept: true,
  // Behind the mark on each quarter, four white dashes, as of something going by.
  steelAt(tone, x, y, z) {
    const row = Math.floor((y - 109.6) / 5.6);
    const from = z + 62 + (y - 120) * 0.3;
    if (Math.abs(x) > 14 && row >= 0 && row < 4 && y - 109.6 - row * 5.6 < 2.1 && from < 0 && from > -[13, 19, 24, 16][row]) return 0xffffff | GLOW;
    return DASH_PLATE(tone);
  },
  // The mark of the logo: two slanted strokes, the lower one set back, inside a white ring.
  motif(u, v) {
    const r = Math.hypot(u, v);
    if (r > 9.5) return null;
    if (r > 7.9) return 0xffffff;
    const s = u + v * 0.35; // lean of the strokes
    if (v > 0.9 && v < 4.3 && s > -4.6 && s < 5.6) return 0xffffff | GLOW;
    if (v < -0.9 && v > -4.3 && s > -5.6 && s < 3.4) return 0xffffff | GLOW;
    return 0x0064b4;
  },
};

/* ------------------------------ Solana: black on black, lit from violet to green ------------------------------ */

const SOL_STOPS = [0x8f5cf5, 0x7a6cec, 0x5c86dc, 0x3fa3c6, 0x27c2ae, 0x1ce0a0];
const solAt = (z) => ramp(SOL_STOPS, band(along(z), 9));
const SOL_C = {
  coat: 0x1d1c22, coatHi: 0x3b3d49, coatLo: 0x0e0d11, coatDeep: 0x070709,
  point: 0x0f0e12, pointHi: 0x2c2c35, pointLo: 0x060607,
  white: 0xe8e4dc, whiteLo: 0xc9c2b6, pink: 0x4c4044, pinkLo: 0x34292d,
  muzzle: 0x18161a, muzzleHi: 0x2f2c36, nostril: 0x050405, lip: 0x100e11,
  hoof: 0x17161a, hoofHi: 0x302e36, hoofPale: 0x302e36, hoofPaleLo: 0x222026, sole: 0x242226,
  eye: 0x03100c, iris: 0x1ce0a0 | GLOW, irisHi: 0xa8ffe0, lid: 0x09090b, glint: 0xeafff7,
  earIn: 0x33323c, chestnut: 0x161518, ergot: 0x18171a, mane: 0x0c0b0f, maneHi: 0x5c86dc,
  sheen: 0x7d86a0, inner: 0x08080a, streak: 0.6, forelock: false,
  strandAt: (x, y, z) => solAt(z),
};
const SOL_T = {
  leather: 0x16141c, leatherHi: 0x292632, leatherLo: 0x0c0b10, leatherDeep: 0x060508,
  stitch: 0x3fa3c6, brass: 0x5c86dc, brassHi: 0x27c2ae, brassLo: 0x4b3f8c,
  steel: 0x1b1b26, steelHi: 0x41435a, steelLo: 0x101018, steelDeep: 0x08080d,
  cloth: 0x4a3a9c, clothHi: 0x6a5cc8, clothLo: 0x2c2260, trim: 0x5c86dc, trim2: 0x27c2ae,
  roll: 0x16141c, rollHi: 0x292632, rope: 0x27c2ae, bag: 0x0c0b10, bagHi: 0x16141c,
  gem: 0x1ce0a0 | GLOW, band: 0x5c86dc | GLOW, fin: 0x27c2ae | GLOW, shoe: 0x8f5cf5 | GLOW,
  horn: (t) => (t < 0.12 ? 0x27c2ae : ramp([0x16161f, 0x1ce0a0, 0x5c86dc, 0x8f5cf5], band(t, 6)) | (t > 0.3 ? GLOW : 0)),
  // Obsidian plate that takes a little of the gradient: teal-black at the chest, violet-black over the quarters.
  steelAt(tone, x, y, z) {
    const c = solAt(z);
    const q = Math.round(clamp(tone, 0, 1) * 5) / 5;
    return q < 0.5 ? mix(mix(0x07070b, c, 0.08), mix(0x16161f, c, 0.2), q * 2) : mix(mix(0x16161f, c, 0.2), mix(0x34364a, c, 0.42), (q - 0.5) * 2);
  },
  // The plume runs the whole gradient, green at the root to violet at the tip, and is lit.
  plume: (u, n) => (n < 0.22 ? 0x0c0b0f : ramp([0x1ce0a0, 0x27c2ae, 0x5c86dc, 0x8f5cf5], band(u, 6)) | (n > 0.5 ? GLOW : 0)),
  // Every border runs through the logo's gradient, tail to chest; the outer layer is lit.
  trimAt: (x, y, z, hi) => (hi ? solAt(z) | GLOW : shade(solAt(z), 0.8)),
  clothAt: (x, y, z, L) => shade(solAt(z), L ? 0.62 : 0.44),
  // The logo's three slanted bars, green over blue over violet.
  motif(u, v) {
    if (Math.hypot(u, v) > 9.8) return null;
    const row = v > 2.2 && v < 5.6 ? 0 : Math.abs(v) < 1.7 ? 1 : v < -2.2 && v > -5.6 ? 2 : -1;
    if (row < 0) return 0x0a0a10;
    const lean = (row === 1 ? -1 : 1) * (v - [3.9, 0, -3.9][row]) * 0.9;
    if (Math.abs(u - lean) > 6.4) return 0x0a0a10;
    return ramp([0x1ce0a0, 0x5c86dc, 0x8f5cf5], row / 2 + (-u / 6.4) * 0.12 + 0.06) | GLOW;
  },
};

/* ------------------------------ Klever: plum coat, plate from rose to violet ------------------------------ */

const KLV_STOPS = [0x8f3cee, 0xa742e0, 0xc244c8, 0xdc45ac, 0xf0468c];
const klvAt = (z) => ramp(KLV_STOPS, band(along(z), 8));
const KLV_C = {
  coat: 0x2c1d38, coatHi: 0x573a6d, coatLo: 0x190f20, coatDeep: 0x0c0710,
  point: 0x170e1d, pointHi: 0x3a2748, pointLo: 0x09050c,
  white: 0xf1e9f4, whiteLo: 0xd2c4d8, pink: 0x6a4a62, pinkLo: 0x4a3246,
  muzzle: 0x21151f, muzzleHi: 0x3c2a3c, nostril: 0x080407, lip: 0x150c14,
  hoof: 0x1e161f, hoofHi: 0x3a2e3d, hoofPale: 0x3a2e3d, hoofPaleLo: 0x2a212c, sole: 0x2b232c,
  eye: 0x12040c, iris: 0xf0468c | GLOW, irisHi: 0xffa6cf, lid: 0x0d070e, glint: 0xfff0f8,
  earIn: 0x4a3352, chestnut: 0x1b131c, ergot: 0x1d151e, mane: 0x8f3cee, maneHi: 0xf0468c,
  sheen: 0xa58cc0, inner: 0x0d0811, streak: 0.62, forelock: false,
  strandAt: (x, y, z) => klvAt(z + 40),
};
const KLV_T = {
  leather: 0x231430, leatherHi: 0x3b2450, leatherLo: 0x140b1c, leatherDeep: 0x0a050e,
  stitch: 0xffffff, brass: 0xe9dff0, brassHi: 0xffffff, brassLo: 0xa795b8,
  steel: 0xc244c8, steelHi: 0xf08ad8, steelLo: 0x8a2c96, steelDeep: 0x561a64,
  cloth: 0x4c2084, clothHi: 0x6c38ac, clothLo: 0x2f1254, trim: 0xece2f2, trim2: 0xffffff,
  roll: 0x231430, rollHi: 0x3b2450, rope: 0xffffff, bag: 0x140b1c, bagHi: 0x231430,
  gem: 0xffffff | GLOW, band: 0xffffff | GLOW, fin: 0xffd9ee | GLOW, shoe: 0xf0468c | GLOW,
  horn: (t) => (t < 0.12 ? 0xffffff : ramp([0x8f3cee, 0xdc45ac, 0xf0468c, 0xffd9ee], band(t, 6)) | (t > 0.55 ? GLOW : 0)),
  trimAt: (x, y, z, hi) => (hi ? 0xffffff | GLOW : 0xe4d6ee),
  // Rose at the root to violet at the tip, with a few white locks.
  plume: (u, n) => (n > 0.86 ? 0xffffff : ramp([0xf0468c, 0xdc45ac, 0xa742e0, 0x8f3cee], band(u, 6)) | (n > 0.55 ? GLOW : 0)),
  // The plate itself carries the mark's gradient: violet over the quarters, rose at the chest and head.
  steelAt(tone, x, y, z) {
    const c = klvAt(z);
    const q = Math.round(clamp(tone, 0, 1) * 5) / 5;
    return q < 0.5 ? mix(shade(c, 0.42), c, q * 2) : mix(c, mix(c, 0xffffff, 0.45), (q - 0.5) * 2);
  },
  // The mark: a tall wedge with a small one folded up at its heel, white on the plate.
  motif(u, v) {
    const r = Math.hypot(u, v);
    if (r > 9.5) return null;
    if (r > 8.1) return 0xffffff;
    const big = u > -5.6 && v > -5.2 && v < 5.6 && u < 5.6 && v - 5.6 < -(u + 5.6) * 0.96;
    const small = u > 2.0 && u < 5.6 && v > -5.2 && v < u - 3.4;
    if (small) return 0xffffff | GLOW;
    if (big) return 0xf4e6ff | GLOW;
    return 0x7a2bb6;
  },
};

/* ------------------------------ Cronos: slate roan under navy and silver ------------------------------ */

const CRO_C = {
  coat: 0x4c5665, coatHi: 0x808c9d, coatLo: 0x2c333e, coatDeep: 0x161a21,
  point: 0x14171c, pointHi: 0x333a45, pointLo: 0x08090c,
  white: 0xe6ebf0, whiteLo: 0xc3ccd6, pink: 0x5b5560, pinkLo: 0x3e3a44,
  muzzle: 0x1c1e24, muzzleHi: 0x353942, nostril: 0x060607, lip: 0x111216,
  hoof: 0x1b1d22, hoofHi: 0x363a42, hoofPale: 0x363a42, hoofPaleLo: 0x26292f, sole: 0x282a30,
  eye: 0x030a14, iris: 0x4aa8f0 | GLOW, irisHi: 0xb6dcff, lid: 0x0b0c10, glint: 0xf2f8ff,
  earIn: 0x545c6a, chestnut: 0x1a1c21, ergot: 0x1c1e23, mane: 0x0f131a, maneHi: 0x5a82b0,
  sheen: 0xa9b8cc, inner: 0x12151b, streak: 0.84, forelock: false,
};
const CRO_T = {
  leather: 0x0d1b33, leatherHi: 0x1a3156, leatherLo: 0x081122, leatherDeep: 0x040914,
  stitch: 0xd2dbe3, brass: 0xb9c8d4, brassHi: 0xf4f7fb, brassLo: 0x7b8a99,
  steel: 0x033470, steelHi: 0x1a6cae, steelLo: 0x022554, steelDeep: 0x011636,
  cloth: 0xd9e0e8, clothHi: 0xf4f7fb, clothLo: 0xb4c1cd, trim: 0xcfd9e2, trim2: 0xf4f7fb,
  roll: 0x0d1b33, rollHi: 0x1a3156, rope: 0xd2dbe3, bag: 0x081122, bagHi: 0x0d1b33,
  gem: 0x9fd4ff | GLOW,
  fringe: 0x033470, fringe2: 0x1a6cae, fin: 0x9fd4ff | GLOW, shoe: 0x4aa8f0 | GLOW, band: 0x9fd4ff | GLOW,
  horn: (t) => (t > 0.7 ? 0x9fd4ff | GLOW : t > 0.14 ? (t > 0.42 ? 0x1a6cae : 0x033470) : 0xf4f7fb),
  // Borders in silver-white, lit on the outer layer so the harness keeps its lines at night.
  trimAt: (x, y, z, hi) => (hi ? 0xeaf3fb | GLOW : 0xc3ced8),
  // Silver-white horsehair tipped in navy, with a few bright blue locks.
  plume: (u, n) => (u > 0.7 ? (n > 0.6 ? 0x1a6cae : 0x033470) : n > 0.85 ? 0x4aa8f0 | GLOW : n > 0.4 ? 0xf4f7fb : 0xcfd9e2),
  // Navy plate etched with the logo's honeycomb: a faint lighter line along each hexagon's edge.
  steelAt(tone, x, y, z) {
    const base = enamel(0x011636, 0x033470, 0x1a6cae)(tone);
    return hexEdge(z * 0.5 + Math.abs(x) * 0.25, y * 0.5, 5.2) ? mix(base, 0x4f9bd6, 0.5) : base;
  },
  // A hexagon ring round a smaller hexagon, as in the logo.
  motif(u, v) {
    const h = hexDist(u, v);
    if (h > 9.6) return null;
    if (h > 7.6) return 0xf4f7fb;
    if (h > 5.4) return 0x033470;
    if (h > 3.4) return 0xf4f7fb | GLOW;
    return 0x1a6cae;
  },
};

/** Distance from the centre to a point in a pointy-top hexagon's own measure (its apothem at the edge). */
function hexDist(u, v) {
  const a = Math.abs(u);
  const b = Math.abs(v);
  return Math.max(a, a * 0.5 + b * 0.8660254);
}
/** True on the edges of a honeycomb of cells `size` across. */
function hexEdge(u, v, size) {
  const row = Math.round(v / (size * 0.8660254));
  const cu = (Math.round(u / size - (row & 1) * 0.5) + (row & 1) * 0.5) * size;
  const cv = row * size * 0.8660254;
  return hexDist(u - cu, v - cv) > size * 0.5 - 0.42;
}

export const CREST_LOOKS = {
  dash: { C: DASH_C, T: DASH_T },
  solana: { C: SOL_C, T: SOL_T },
  klever: { C: KLV_C, T: KLV_T },
  cronos: { C: CRO_C, T: CRO_T },
};

/** The logos: a palette and one letter per cell ('.' is outside the disc), top row first. */
const LOGOS = {
  dash: {
    pal: [0xeef8ff, 0x008de4, 0x008de4],
    rows: [
      '............bbbccbbb............',
      '.........bbccccccccccbb.........',
      '.......bbccccccccccccccbb.......',
      '......bccccccccccccccccccb......',
      '.....bccccccccccccccccccccb.....',
      '....bccccccccccccccccccccccb....',
      '...bccccccccccccccccccccccccb...',
      '..bccccccccaaaaaaaaaaaabcccccb..',
      '..bccccccccaaaaaaaaaaaaaabcccb..',
      '.bccccccccbaaaaaaaaaaaaaaabcccb.',
      '.bccccccccbaaaaaaaaaaaaaaaacccb.',
      '.cccccccccccccccccccbaaaaaacccc.',
      'bccccccccccccccccccccbaaaaaccccb',
      'bcccccccccccccccccccccaaaaaccccb',
      'bccccbaaaaaaaaaabcccccaaaaaccccb',
      'cccccbaaaaaaaaaaccccccaaaaaccccc',
      'cccccaaaaaaaaaaaccccccaaaaaccccc',
      'bccccaaaaaaaaaabcccccbaaaaaccccb',
      'bccccccccccccccccccccaaaaabccccb',
      'bcccccccccccccccccccbaaaaacccccb',
      '.cccccccccccccccccbaaaaaabccccc.',
      '.bccccccbaaaaaaaaaaaaaaaacccccb.',
      '.bccccccbaaaaaaaaaaaaaaabcccccb.',
      '..bcccccaaaaaaaaaaaaaaabcccccb..',
      '..bcccccaaaaaaaaaaaaabcccccccb..',
      '...bccccccccccccccccccccccccb...',
      '....bccccccccccccccccccccccb....',
      '.....bccccccccccccccccccccb.....',
      '......bccccccccccccccccccb......',
      '.......bbccccccccccccccbb.......',
      '.........bbccccccccccbb.........',
      '............bbbccbbb............',
    ],
  },
  solana: {
    pal: [0x23aea6, 0x3d96ba, 0x5880ce, 0x6574d8, 0x3e82ad, 0x6b5fd2, 0x1d4a59, 0x171b32, 0x070910, 0x000000],
    rows: [
      '............jjjjjjjj............',
      '.........jjjjjjjjjjjjjj.........',
      '.......jjjjjjjjjjjjjjjjjj.......',
      '......jjjjjjjjjjjjjjjjjjjj......',
      '.....jjjjjjjjjjjjjjjjjjjjjj.....',
      '....jjjjjjjjjjjjjjjjjjjjjjjj....',
      '...jjjjjjjjjjjjjjjjjjjjjjjjjj...',
      '..jjjjjjjigggggggggggggggijjjj..',
      '..jjjjjjjebbbbbaaaaaaaaaaijjjj..',
      '.jjjjjjjgcbbbbbbaaaaaaaaijjjjjj.',
      '.jjjjjjgcccbbbbbbaaaaaaijjjjjjj.',
      '.jjjjjheeeeeeeeeeeeaaahjjjjjjjj.',
      'jjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjj',
      'jjjjjjjiiiiiiiiiiiiiiijjjjjjjjjj',
      'jjjjjjhdddcccccbbbbbbagjjjjjjjjj',
      'jjjjjjjhdddcccccbbbbbbagjjjjjjjj',
      'jjjjjjjjgdddcccccbbbbbbahjjjjjjj',
      'jjjjjjjjjgdddcccccbbbbbbaijjjjjj',
      'jjjjjjjjjjiiiiiiiiiiiiiiijjjjjjj',
      'jjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjj',
      '.jjjjjjjjhffffeeeeeeeeeeehjjjjj.',
      '.jjjjjjjhffffddddcccccbbgjjjjjj.',
      '.jjjjjjiffffffddddcccccgjjjjjjj.',
      '..jjjjiffffffffddddcccejjjjjjj..',
      '..jjjjigggggggggggggggijjjjjjj..',
      '...jjjjjjjjjjjjjjjjjjjjjjjjjj...',
      '....jjjjjjjjjjjjjjjjjjjjjjjj....',
      '.....jjjjjjjjjjjjjjjjjjjjjj.....',
      '......jjjjjjjjjjjjjjjjjjjj......',
      '.......jjjjjjjjjjjjjjjjjj.......',
      '.........jjjjjjjjjjjjjj.........',
      '............jjjjjjjj............',
    ],
  },
  klever: {
    pal: [0xffffff, 0xf4d5f0, 0xce8feb, 0xde61bb, 0xda45ad, 0xcb45be, 0xbd45cf, 0xae43dc, 0x9e44f1],
    rows: [
      '............aaaaaaaa............',
      '.........aaaaaaaaaaaaaa.........',
      '.......aaaaaaaaaaaaaaaaaa.......',
      '......aaaaaaaaaaaaaaaaaaaa......',
      '.....aaaaaaaaaaaaaaaaaaaaaa.....',
      '....aaaaaaaaaaaaaaaaaaaaaaaa....',
      '...aaaaaaaaaaaaaaaaaaaaaaaaaa...',
      '..aaaaaaaaaaaaaaaaaaaaaaaaaaaa..',
      '..aaaaadbaaaaaaaaaaaaaaaaaaaaa..',
      '.aaaaaadebaaaaaaaaaaaaaaaaaaaaa.',
      '.aaaaaadeebaaaaaaaaaaaaaaaaaaaa.',
      '.aaaaaadeeebaaaaaaaaaaaaaaaaaaa.',
      'aaaaaaadeeeebaaaaaaaaaaaaaaaaaaa',
      'aaaaaaadeeeeebaaaaaaaaaaaaaaaaaa',
      'aaaaaaadeeeeefbaaaaaaaaaaaaaaaaa',
      'aaaaaaadeeeefffbaaaaaaaaaaaaaaaa',
      'aaaaaaadeeeffffgbaaaaaaaaaaaaaaa',
      'aaaaaaadeeffffgggbaaaaaacbaaaaaa',
      'aaaaaaadeffffggghhbaaaacebaaaaaa',
      'aaaaaaadffffggghhhhbaaceebaaaaaa',
      '.aaaaaadfffggghhhhiibceeebaaaaa.',
      '.aaaaaadffggghhhhiiiigfffbaaaaa.',
      '.aaaaaacfggghhhhiiiiiigggbaaaaa.',
      '..aaaaacggghhhhiiiiiiiihhbaaaa..',
      '..aaaaacgghhhhiiiiiiiiiihbaaaa..',
      '...aaaaccccccccccccccccccbaaa...',
      '....aaaaaaaaaaaaaaaaaaaaaaaa....',
      '.....aaaaaaaaaaaaaaaaaaaaaa.....',
      '......aaaaaaaaaaaaaaaaaaaa......',
      '.......aaaaaaaaaaaaaaaaaa.......',
      '.........aaaaaaaaaaaaaa.........',
      '............aaaaaaaa............',
    ],
  },
  cronos: {
    pal: [0xebeff4, 0xe6ebf0, 0xd4dce4, 0x87a1b9, 0x0e629e, 0x073b78],
    rows: [
      '............abdecaaa............',
      '.........aaadeeeedaaaaa.........',
      '.......aaaceeeeeeeecaaabb.......',
      '......aaadeeeeeeeeeedbaabb......',
      '.....aadeeeeeeefeeeeeecabbb.....',
      '....acdeeeeeeedcdfeeeeedbbbb....',
      '...adeeeeeeeecaaadfeeeeeecbbc...',
      '..beeeeeeeedaaaaaabdfeeeffdccc..',
      '..ceeeeeeecaaacedbaacffefffebc..',
      '.acfeeeedaaabdeeeecaabdfffffbcc.',
      '.acfeeedaaaceeeeeeedcabcffffccc.',
      '.abfeeedaadeeeeefeeeedabdfffccc.',
      'aabfeeedabfeeeeddfeefecbdfffcccc',
      'aabfeeedaafeedbaacefdbbbdfffdccc',
      'aabfeeedabfeedaaaabcbbbbcfffdccc',
      'abbeeeedabfeedaaaaaabbbbcfffdccc',
      'bbbeeeeebbeeedaaabbbbbbbcfffdccc',
      'bbbefffebbeffdbbbbbbbbbbcfffeccc',
      'bbbefffebbefffdbbbdedcbbcfffeccc',
      'bbbdfffebbeffffeddffffdccffffccc',
      '.bcdffffbbcdffffffffffcccefffcc.',
      '.ccdffffecccdfffffffdccccffffcc.',
      '.ccdffffffdcccdffffdcccdfffffcc.',
      '..cdfffffffeccccedcccceffffffc..',
      '..ccdffffffffdccccccdfffffffdc..',
      '...cccdffffffffdcccdfffffffcc...',
      '....ccccefffffffedfffffffdcc....',
      '.....ccccdffffffffffffffdcc.....',
      '......cccccdffffffffffeccc......',
      '.......cccccdffffffffdccc.......',
      '.........cccccdfffffdcc.........',
      '............cccdefec............',
    ],
  },
};

/** Which palette entries of a logo are lit (the mark itself; the field behind it takes the light). */
const LIT = {
  dash: (c) => c === 0xeef8ff,
  solana: (c) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255) > 150,
  klever: (c) => c !== 0xffffff,
  cronos: () => false,
};

const crests = {};

/**
 * The medallion's face as geometry: { solid, glow, cell, tris }. One voxel per logo cell, two cells deep, centred
 * on its own origin and facing +z, `cell` metres to a cell (so the disc is CREST.r * 2 cm across at scale `s`).
 */
export function crestGeometry(kind, s = 0.01) {
  if (crests[kind]) return crests[kind];
  const logo = LOGOS[kind];
  if (!logo) return null;
  const n = logo.rows.length;
  const M = new VoxelModel(n, n, 2);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const ch = logo.rows[r][c];
      if (ch === '.') continue;
      const col = logo.pal[ch.charCodeAt(0) - 97];
      const lit = LIT[kind](col);
      M.set(c, n - 1 - r, 1, col, lit);
      M.set(c, n - 1 - r, 0, lit ? shade(col, 0.6) : col);
    }
  const cell = (CREST.r * 2 * s) / n;
  const g = M.build(cell, n / 2, n / 2, 1, 0.35);
  let tris = 0;
  for (const k of ['solid', 'glow']) if (g[k]) tris += g[k].index.count / 3;
  crests[kind] = { solid: g.solid || null, glow: g.glow || null, cell, tris };
  return crests[kind];
}
