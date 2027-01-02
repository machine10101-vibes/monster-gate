/**
 * Potion bottles, sculpted once and used everywhere a potion is drawn: in the hunter's hand (src/entities/humanoid.js),
 * as a carried or dropped good and its bag thumbnail (src/world/gatherModels.js), and on the market shelves.
 *
 * Each bottle is a glass vessel with a profile (radius by height), liquid filled to a level with a darker depth, a
 * lighter surface and rising bubbles, a neck with a lip, a cork, a cord or wax seal and, on the larger ones, a
 * label. Units are "bottle units"; `res` voxels make one unit, so the same bottle can be drawn fine or coarse.
 */
import * as THREE from 'three';
import { hash3, jitter, mix, shade } from '../engine/voxel.js';

const J = (c, x, y, z, s = 0, a = 0.07) => jitter(c, a, hash3(x, y, z, s));

/**
 * The bottles. `profile` is [height, outer radius] from the foot up to the lip; `square` bottles have four flat
 * sides; `fill` is the liquid level (height); `deep` the colour at the bottom of the liquid.
 *
 * A few are not plain glass: `metal` is a vessel you cannot see into but for a small window (and `dents` where it has
 * been knocked, `hoops` round it at those heights, `staves` if it is a cask, and `bloom` the frost or the green on it, thickest above a height), `split` holds a second brew on the right, `mark` is a line cut round it at the level, `tint` coloured
 * glass, `stars` lights that hang in the drink, and `marble` [height, radius, colour] one that is caught in the neck. `cup` is the
 * blue on the one that is no bottle at all.
 */
export const POTION_STYLES = {
  // Small health: a round-bellied flask.
  potion: {
    brew: 0xff3a5c, deep: 0x8c0c2a, fill: 6.6,
    profile: [[0, 2.2], [0.6, 3], [2, 3.5], [4, 3.6], [5.8, 3.2], [7.2, 2.2], [8.2, 1.25], [10.6, 1.15], [11, 1.6], [11.6, 1.6]],
    cork: 0x9a6a3a, cord: 0xd8c08a,
  },
  // Mana: a tall teardrop with a long neck.
  manapotion: {
    brew: 0x3fb8ff, deep: 0x0d3f8c, fill: 7.4,
    profile: [[0, 2], [0.6, 2.9], [2.2, 3.3], [4, 3.1], [6.4, 2.3], [8.6, 1.3], [9.4, 1.05], [12, 1.05], [12.4, 1.5], [13, 1.5]],
    cork: 0x6a4a2c, cord: 0x8fd0ff, wax: 0x2a5ab0,
  },
  // Medium health: a wide flask with a short neck.
  potion_medium: {
    brew: 0xff8a1e, deep: 0x9c3408, fill: 7,
    profile: [[0, 2.6], [0.6, 3.5], [2.4, 4], [4.6, 4], [6.4, 3.4], [7.6, 2.2], [8.4, 1.3], [10.4, 1.25], [10.8, 1.7], [11.4, 1.7]],
    cork: 0x9a6a3a, cord: 0xb84a2a,
  },
  // Large health: a square-shouldered apothecary bottle with a paper label.
  potion_large: {
    brew: 0xc848ff, deep: 0x4c0e8c, fill: 8.6, square: true,
    profile: [[0, 3], [0.5, 3.4], [8.4, 3.4], [9.4, 2.6], [10.2, 1.4], [12.2, 1.3], [12.6, 1.8], [13.2, 1.8]],
    cork: 0x7a4e2c, cord: 0xe8d8b0, label: 0xeadcb4, ink: 0x5a2a7a,
  },
  // Great health: a gilded round flask with a gold collar, a set gem and a wax-sealed stopper.
  potion_great: {
    brew: 0xffc21a, deep: 0xa85a00, fill: 8, sparkle: true,
    profile: [[0, 2.6], [0.6, 3.6], [2.6, 4.3], [5, 4.3], [7, 3.6], [8.4, 2.4], [9.2, 1.35], [11.6, 1.3], [12, 1.8], [12.6, 1.8]],
    cork: 0x6a3a1a, wax: 0xb0182a, collar: 0xe0b040, gem: 0x2ad0ff,
  },

  /* What the people of the Starfall Orrery and Castle Sangrave carried (GRAND_FLASKS in src/data/grandGear.js). */
  // Ilvane's milk bottle, a wide mouth and a collar of silver.
  moonmilk: {
    brew: 0xfaf4ff, deep: 0xb4b0ee, fill: 7.2, stars: 0xffe9a8,
    profile: [[0, 2.6], [0.5, 3.1], [3, 3.2], [6.6, 3.1], [8, 2.4], [9, 1.7], [10.6, 1.6], [11, 2.1], [11.7, 2.1]],
    cork: 0xd8d0e8, wax: 0x8fb4ff, collar: 0xb8c4e0, gem: 0xbfe0ff,
  },
  // Elven white: tall, slim, long in the neck, small lights hanging in it.
  starfallwine: {
    brew: 0xc8d4ff, deep: 0x343e9c, fill: 8.6, stars: 0xffffff,
    profile: [[0, 1.9], [0.4, 2.5], [5.6, 2.5], [8.4, 1.7], [10.2, 1], [14, 0.95], [14.4, 1.35], [15, 1.35]],
    cork: 0x9a7a50, wax: 0x26347c, collar: 0xc8d4f4,
  },
  // One drink in two halves, white and black, on one cord.
  twindraught: {
    brew: 0xfff6e0, deep: 0xd8b878, fill: 6, split: { brew: 0x3a3060, deep: 0x0e0a20 },
    profile: [[0, 2.2], [0.6, 3.3], [2.4, 3.8], [4.6, 3.3], [6, 2.4], [7.2, 1.5], [9.4, 1.4], [9.8, 1.8], [10.4, 1.8]],
    cork: 0x6a4a2c, cord: 0xe0b040,
  },
  // Square, sealed, and full exactly to the line.
  measureddram: {
    brew: 0x4a9ad8, deep: 0x143470, fill: 5.4, square: true, mark: 0xffe6a0,
    profile: [[0, 2.7], [0.4, 3], [6.2, 3], [7, 2.3], [7.6, 1.4], [9, 1.35], [9.4, 1.9], [10, 1.9]],
    cork: 0x7d899c, wax: 0xc8943c, cord: 0xb07c2c,
  },
  // An oil can, with a gauge in the side of it.
  wrightstonic: {
    brew: 0xa8e860, deep: 0x2c5a18, fill: 4.8, metal: 0xb07c2c, sheen: 0xeec878,
    profile: [[0, 3.6], [0.6, 4], [3, 4], [4, 3.4], [5.6, 2], [8, 1.3], [12.4, 0.8], [12.8, 1.2], [13.4, 1.2]],
    cork: 0x55360f, cord: 0x2a3e80,
  },
  // A knight's silver flask. He took a mouthful before every prayer.
  penitentscordial: {
    brew: 0xe02840, deep: 0x4a0a18, fill: 6.4, metal: 0x8b91a8, sheen: 0xd8dcec, dents: true,
    profile: [[0, 2.2], [0.5, 2.9], [3, 3.4], [6, 3.3], [7.6, 2.5], [8.6, 1.4], [10, 1.3], [10.4, 1.7], [11, 1.7]],
    cork: 0x3a3642, cord: 0x8c1628,
  },
  // A squat jar of something thick, a rose hip set in the front.
  rosehipsyrup: {
    brew: 0x8c1034, deep: 0x1a040c, fill: 5.2,
    profile: [[0, 3], [0.5, 3.9], [1.6, 4.2], [4.4, 3.9], [6, 2.9], [6.8, 2], [8, 1.9], [8.4, 2.4], [9, 2.4]],
    cork: 0x4a2e1c, cord: 0x5c7844, collar: 0x4c6a34, gem: 0xff5a4a,
  },
  // An onion bottle from the abbey press, labelled so that nobody need ask.
  abbeyred: {
    brew: 0xb8182c, deep: 0x3a040e, fill: 5.6, tint: 0xa8c8a4,
    profile: [[0, 3.2], [0.5, 4], [2.2, 4.4], [4.2, 3.9], [5.8, 2.4], [7.2, 1.3], [11.6, 1.05], [12, 1.5], [12.6, 1.5]],
    cork: 0x9a6a3a, wax: 0xf2ead8, label: 0xf4ecdc, ink: 0x8c1628,
  },
  // A pewter cup with a lid on it.
  lastmeal: {
    brew: 0xf08a30, deep: 0x6a2a0c, fill: 6.2, metal: 0x5e5a68, sheen: 0xa8a4b2,
    profile: [[0, 2.7], [0.6, 2.9], [1.3, 2.1], [2.4, 2.5], [7.2, 3.3], [7.8, 3.2], [8.2, 3.6], [8.8, 3.6]],
    cork: 0x3a2a22, wax: 0x211d28,
  },
  // Pale gold in a narrow bottle, foil on the cork and a ribbon round the neck.
  masquefizz: {
    brew: 0xffe490, deep: 0xc08a28, fill: 8.2, sparkle: true, tint: 0xe0ecb8,
    profile: [[0, 2.2], [0.5, 2.7], [6.4, 2.7], [8.4, 2], [10, 1.15], [13, 1.05], [13.4, 1.5], [14.2, 1.5]],
    cork: 0xc8a070, wax: 0xe8b84a, cord: 0xae1e32, collar: 0xe0b040,
  },
  // The last of the year: square shoulders, black wax and a black label.
  sangravevintage: {
    brew: 0xc80c2a, deep: 0x240208, fill: 7.4, tint: 0x5a7a5a,
    profile: [[0, 2.7], [0.4, 3.1], [7.2, 3.1], [8.4, 2.5], [9, 1.3], [12.8, 1.2], [13.2, 1.6], [14, 1.6]],
    cork: 0x2a1a14, wax: 0x141016, collar: 0xb8bccc, label: 0x1c1620, ink: 0xe0e4f0,
  },
  /* What the Rimewake and the Dry Cistern still had to drink (LOW_FLASKS in src/data/lowGear.js). */
  // The last of the longship's mead, in a cask no bigger than a fist, white with cold about the shoulders.
  jarlsmead: {
    brew: 0xd8861e, deep: 0x2c1206, fill: 7.4, metal: 0x5a3a20, sheen: 0x707c88, staves: true, hoops: [0.75, 2.25, 6.25, 7.75], bloom: [0xc4dbe6, 5],
    profile: [[0, 3.1], [0.3, 3.3], [4.1, 4.2], [7.9, 3.3], [8.2, 3.1], [8.7, 1.5], [10, 1.4], [10.3, 1.8], [11, 1.8]],
    cork: 0x8a6034, cord: 0x7a5aa0,
  },
  // A round copper flask, gone green about the seams, stoppered in the same.
  lastwater: {
    brew: 0x58c8f0, deep: 0x14507c, fill: 6.2, metal: 0x8a4a22, sheen: 0xd89a58, hoops: [4.25], bloom: [0x3c8070, 99, 0.7],
    profile: [[0, 2], [0.5, 2.8], [2, 3.8], [4.2, 4.2], [6.4, 3.7], [7.8, 2.4], [8.6, 1.4], [10.6, 1.2], [11, 1.8], [11.8, 1.8]],
    cork: 0xa8622e, wax: 0xd89a58, cord: 0x6a2450,
  },
  // A brown stone bottle, square in the shoulder, that has stood in a cellar until the moss found it.
  mossburyale: {
    brew: 0x8a4a1c, deep: 0x2a1408, fill: 6.8, metal: 0x6a4526, sheen: 0xa8824e, hoops: [0.5, 7.7], bloom: [0x56702a, 99, 0.74],
    profile: [[0, 3.3], [0.3, 3.7], [6.2, 3.8], [7.4, 3.3], [8.2, 1.7], [9.9, 1.3], [10.2, 1.9], [10.9, 1.9]],
    cork: 0x9a7444, collar: 0x6a4a2a, cord: 0x4a6c30,
  },
  // A copper flask, pot-bellied, riveted about the middle, with a tall cork and brass wire over it. It is pressing on the wire.
  fizzlewater: {
    brew: 0xffb43c, deep: 0x7a3408, fill: 7, metal: 0x8c4a24, sheen: 0xe0a468, hoops: [1.1, 4.3, 6.9], dents: true,
    profile: [[0, 2.4], [0.5, 3.4], [2.4, 4.1], [4.3, 4.3], [6.1, 3.7], [7.3, 2.2], [8.2, 1.3], [9.8, 1.2], [10.2, 1.8], [10.8, 1.7]],
    cork: 0xc09a62, wax: 0xd8b050, collar: 0xb07c28, cord: 0xd8b050,
  },
  // A penny bottle: straight sides, a pinched shoulder, and a glass marble rolling about in the neck of it. Always cold.
  midnightlemonade: {
    brew: 0xff7aa6, deep: 0xb02860, fill: 7.2, tint: 0xd6f0f6, marble: [9.6, 1.95, 0x2a7ac8],
    profile: [[0, 2.7], [0.4, 3.2], [1.2, 2.9], [6.6, 3], [7.4, 2.5], [8.1, 1.4], [8.6, 1.5], [9.6, 2.05], [10.6, 1.5], [11.1, 1.2], [12.6, 1.2], [13, 1.7], [13.7, 1.7]],
    cork: 0xa02a30, wax: 0xe0d0a8, cord: 0xc89438, label: 0xe4d6ae, ink: 0x8a1c26,
  },
  // Not a bottle: a china cup, its saucer turned over on top for a lid, and string round the pair of them, tied in a bow.
  coldtea: {
    brew: 0xd88a3a, deep: 0x4a200c, fill: 5.4, metal: 0xb4bac0, sheen: 0xd8dcde, cup: 0x22366e,
    profile: [[0, 1.9], [0.5, 2.1], [0.9, 1.6], [1.6, 2.5], [3, 3.3], [5, 3.8], [6.2, 4], [6.4, 4.9], [6.9, 4.9], [7.7, 2.5], [8.4, 2.3]],
    cork: 0x8a6a3c, cord: 0x8a6a3c,
  },
};

/** Bottles that only appear as goods (a brew bottle for a forage sap). */
const EXTRA = {
  bloodthorn_sap: { ...POTION_STYLES.potion_medium, brew: 0xb0142a, deep: 0x4a040e, cord: 0x6a8a3a, label: 0xd8cca0, ink: 0x3a2a1a },
};

export function potionStyle(kind) {
  return POTION_STYLES[kind] || EXTRA[kind] || POTION_STYLES.potion;
}

/** Outer radius of a style at height h (0 outside the glass). */
export function radiusAt(style, h) {
  const p = style.profile;
  if (h < p[0][0] || h > p[p.length - 1][0]) return 0;
  for (let i = 1; i < p.length; i++) {
    if (h <= p[i][0]) {
      const [h0, r0] = p[i - 1];
      const [h1, r1] = p[i];
      return r0 + (r1 - r0) * ((h - h0) / Math.max(1e-6, h1 - h0));
    }
  }
  return p[p.length - 1][1];
}

/** Total height of the bottle with its stopper. */
export function bottleHeight(style) {
  return style.profile[style.profile.length - 1][0] + 2.2;
}

/** The cup that is not a bottle: blue willow on the china, a lamp seen through it as far up as the tea comes, a handle and a bow. */
function paintCup(put, st, res, seed) {
  const lipTop = st.profile[st.profile.length - 1][0], top = Math.ceil(bottleHeight(st) * res), span = Math.ceil(5 * res);
  for (let hv = 0; hv < top; hv++) for (let bv = -span; bv <= span; bv++) for (let av = -span; av <= span; av++) {
    const [a, b, h] = [(av + 0.5) / res, (bv + 0.5) / res, (hv + 0.5) / res], d = Math.hypot(a, b), R = radiusAt(st, h), tie = Math.min(Math.abs(a + 0.1), Math.abs(b)) < 0.34;
    const china = (c, k = 0.03) => put(av, bv, hv, J(c, av, bv, hv, seed, k));
    if (h > lipTop) {
      // The bow: two loops, two ends and the knot.
      const up = h - lipTop, loop = Math.abs(Math.hypot((Math.abs(a) - 1.3) / 1.2, (up - 1) / 0.85) - 0.8);
      if (up < 2 && ((Math.abs(b) < 0.55 && loop < 0.34) || Math.hypot(a, b, up - 0.5) < 0.75)) china(st.cord, 0.12);
      continue;
    }
    if (d > R) {
      // The handle, an ear of it, on the right.
      const ear = Math.hypot((a - 3.5) / 1.35, (h - 3.9) / 1.7);
      if (h < 6.2 && a > 2 && Math.abs(b) < 0.55 && ear < 1 && ear > 0.52) china(shade(st.sheen, h < 3.6 ? 0.8 : 0.98));
      continue;
    }
    if (d < R - 0.8 && h > 0.6 && h < lipTop - 0.7) continue;
    if (tie && h > 0.5 && d > R - 0.9) { china(st.cord, 0.12); continue; }
    const shadow = a * 0.8 + b * 0.35 > 0.55 * R ? 0.78 : 1;
    if (h > 6.3) {
      // The saucer, upside down: a blue line round the rim and another round the foot.
      const rim = d > 4.4;
      china(shade(rim ? st.cup : h > 7.8 ? st.sheen : st.metal, h < 6.6 ? 0.8 : shadow));
      continue;
    }
    const u = (Math.atan2(a, -b) * R) / 1.05;
    if (b < 0 && Math.hypot(u - 1.9, h - 4.3) < 0.85) { put(av, bv, hv, mix(st.brew, 0xffffff, 0.16), true); continue; }
    // Two hills, a bridge between them, a willow hanging over, and the lines at lip and foot.
    const w = ((u % 7.4) + 7.4) % 7.4 - 3.7, hill = h < 2.9 - Math.abs(Math.abs(w) - 2.7) * 0.8 && h > 1.4, bridge = Math.abs(h - 2.7 + w * w * 0.24) < 0.28 && Math.abs(w) < 2, tree = h > 3.1 && h < 5.3 && Math.abs(w + 2.3) < 1.1 && Math.abs(Math.sin(w * 4.2)) > 0.5;
    const line = h > 5.5 && h < 6 || (h > 0.9 && h < 1.4);
    china(shade(line || hill || bridge || tree ? (tree && h < 4 ? 0x4a68ac : st.cup) : st.metal, shadow));
  }
  return st;
}

/**
 * Paints a bottle through `put(a, b, h, color, glow)`: `a` and `b` are the two sideways voxel offsets from the
 * bottle's axis (b < 0 faces the viewer), `h` the voxel height from the foot. `res` voxels per bottle unit.
 * `glass`: 'shell' leaves the glass to a see-through mesh (potionGlass) and paints only what is inside it and on it;
 * 'voxel' also paints the glass as pale, brew-tinted voxels so a voxel-only model still reads as a bottle.
 */
export function paintPotion(put, kind, { res = 2, glass = 'shell', seed = 7 } = {}) {
  const st = potionStyle(kind);
  const lipTop = st.profile[st.profile.length - 1][0];
  const neckR = st.profile[st.profile.length - 3][1];
  const top = Math.ceil(bottleHeight(st) * res);
  const span = Math.ceil(5 * res);
  const wall = 0.55;
  if (st.cup) return paintCup(put, st, res, seed);
  const dist = (a, b) => (st.square ? Math.max(Math.abs(a), Math.abs(b)) : Math.hypot(a, b));
  const surface = st.fill;
  for (let hv = 0; hv < top; hv++) {
    const h = (hv + 0.5) / res;
    const R = radiusAt(st, h);
    for (let bv = -span; bv <= span; bv++) {
      for (let av = -span; av <= span; av++) {
        const a = (av + 0.5) / res;
        const b = (bv + 0.5) / res;
        const d = dist(a, b);
        if (h <= lipTop) {
          if (R <= 0 || d > R) continue;
          const inner = R - wall;
          const inGlass = d > inner;
          if (st.marble && Math.hypot(d, h - st.marble[0]) < st.marble[1]) {
            const twist = Math.sin(h * 2.4 + Math.atan2(b, a) * 2), shine = b < 0 && Math.hypot(a + 0.6, h - st.marble[0] - 0.6) < 0.5;
            put(av, bv, hv, shine ? 0xffffff : twist > 0.5 ? 0xf4e8d0 : J(st.marble[2], av, bv, hv, seed + 16, 0.06), true);
            continue;
          }
          if (st.metal && h <= lipTop - 0.7) {
            // Beaten metal: a bright side, a dark side, knocks in it, and one round window on what is inside.
            if (!inGlass || (st.cord && h > lipTop - 2.2 && h < lipTop - 1.4)) {
              if (inGlass) put(av, bv, hv, J(st.cord, av, bv, hv, seed + 3, 0.1));
              continue;
            }
            const pane = b < 0 ? Math.hypot(a, h - Math.min(2.6, surface * 0.46)) : 9;
            if (pane < 1.15) { put(av, bv, hv, mix(st.brew, 0xffffff, a < -0.2 && h > 2.4 ? 0.6 : 0.05), true); continue; }
            // A knock: its upper lip in shadow, its lower lip catching the light.
            const [kx, ky, kr] = st.dents ? (a > 0 ? [1.5, 5.2, 1.3] : [-1.5, 6, 1]) : [0, 0, 0];
            const knock = kr && b < 0 ? Math.hypot(a - kx, h - ky) / kr : 9;
            const side = (a * 0.8 + b * 0.35) / R;
            const seam = pane < 1.6 || (st.hoops ? st.hoops.some((at) => Math.abs(h - at) < 0.3) : !st.dents && Math.abs(h - 1.3) < 0.3);
            if (st.bloom && pane > 1.6) {
              // Frost lies on what faces up, thinning downward; verdigris grows wherever it likes.
              const patch = hash3(Math.floor(av / 2), Math.floor(bv / 2), Math.floor(hv / 2), seed + 14) * 0.7 + hash3(av, bv, hv, seed + 15) * 0.3;
              if (patch > (h - st.bloom[1] > 0 ? 0.86 - (h - st.bloom[1]) * 0.13 : st.bloom[2] ?? 0.9)) { put(av, bv, hv, J(st.bloom[0], av, bv, hv, seed + 2, 0.05)); continue; }
            }
            if (st.staves && !seam && knock >= 1) {
              const stave = ((Math.atan2(b, a) / Math.PI) * 7 + 14.5) % 1;
              put(av, bv, hv, J(shade(st.metal, (stave < 0.16 ? 0.5 : 1 + (hash3(Math.floor((Math.atan2(b, a) / Math.PI) * 7 + 14.5), Math.floor(h * 0.5), 0, seed) - 0.5) * 0.3) * (side > 0.45 ? 0.75 : 1)), av, bv, hv, seed + 2, 0.05));
              continue;
            }
            put(av, bv, hv, J(seam ? st.sheen : knock < 1 ? (h > ky - 0.2 ? shade(st.metal, 0.6) : st.sheen) : side < -0.5 && side > -0.8 ? st.sheen : shade(st.metal, side > 0.45 ? 0.72 : side > 0 ? 0.9 : 1.06), av, bv, hv, seed + 2, 0.03));
            continue;
          }
          if (st.mark && inGlass && Math.abs(h - st.fill) < 0.6 / res + 0.02) {
            put(av, bv, hv, st.mark, true);
            continue;
          }
          // Lip ring: thick glass at the mouth.
          if (h > lipTop - 0.7) {
            if (d > neckR - 0.35) put(av, bv, hv, J(st.metal ? st.sheen : mix(st.tint ? mix(st.tint, 0xffffff, 0.45) : 0xe8f6ff, st.brew, 0.08), av, bv, hv, seed, 0.04));
            continue;
          }
          // Wax over the cork's top edge or a cord tied round the neck.
          const neckBand = st.cord && h > lipTop - 2.2 && h < lipTop - 1.4 && d > R - 0.6;
          if (neckBand) {
            put(av, bv, hv, J(st.cord, av, bv, hv, seed + 3, 0.1));
            continue;
          }
          if (st.collar && h > lipTop - 3.6 && h < lipTop - 2.2 && d > R - 0.6) {
            const stud = (av + bv + hv) % 3 === 0;
            put(av, bv, hv, J(stud ? 0xfff0a0 : st.collar, av, bv, hv, seed + 4, 0.06), stud);
            continue;
          }
          if (h < surface && !inGlass) {
            // The brew: dark at the foot and at the edges, bright near the top, with rising bubbles.
            const depth = Math.min(1, h / surface);
            const edge = Math.min(1, d / Math.max(0.5, inner));
            const other = st.split && a > 0;
            if (st.split && Math.abs(a) < 0.3) { put(av, bv, hv, 0xe8f6ff); continue; }
            const brew = other ? st.split.brew : st.brew;
            let c = mix(other ? st.split.deep : st.deep, brew, 0.5 + depth * 0.5);
            c = shade(c, 1.05 - edge * 0.25);
            if (h > surface - 0.6) c = mix(c, 0xffffff, 0.35);
            const bub = hash3(av, bv, hv, seed + 11);
            if (bub > 0.965 && d < inner - 0.5) c = mix(brew, 0xffffff, 0.7);
            if (st.sparkle && bub < 0.02) c = 0xfff6c0;
            if (st.stars && bub < 0.05 && d > inner - 1) c = st.stars;
            put(av, bv, hv, J(c, av, bv, hv, seed + 1, 0.05), true);
            continue;
          }
          if (inGlass) {
            // The glass itself, and its highlight: a bright streak down the front-left of the body.
            const streak = !st.square ? (a < -0.4 * R && b < -0.55 * R && a > -0.66 * R) : (b < -R + 0.6 && a < -R * 0.55 && a > -R * 0.78);
            const lit = streak && h > 1 && h < lipTop - 3;
            if (lit) {
              put(av, bv, hv, 0xffffff, true);
              continue;
            }
            // A label wrapped round the front of the large bottles.
            if (st.label && h > 2 && h < Math.min(6.4, surface - 0.4) && b < -0.4 * R && Math.abs(a) < R * 0.78) {
              const ink = st.ink && (Math.abs(a) < R * 0.5) && (Math.abs(h - 4.2) < 0.35 || (Math.abs(h - 3.2) < 0.25 && Math.abs(a) < R * 0.3));
              put(av, bv, hv, J(ink ? st.ink : st.label, av, bv, hv, seed + 5, 0.06));
              continue;
            }
            // A set gem on the front of the great flask.
            if (st.gem && b < -R + 0.8 && Math.abs(a) < 0.9 && Math.abs(h - 4) < 0.9) {
              put(av, bv, hv, Math.abs(a) < 0.45 && Math.abs(h - 4.2) < 0.45 ? 0xd8fbff : st.gem, true);
              continue;
            }
            if (st.gem && b < -R + 0.8 && Math.abs(a) < 1.4 && Math.abs(h - 4) < 1.4) {
              put(av, bv, hv, J(st.collar, av, bv, hv, seed + 6, 0.06));
              continue;
            }
            if (glass === 'voxel') {
              const liquid = h < surface;
              // Brew seen through the glass: lit, darker toward the foot, paler at the rim of the glass.
              const half = st.split && a > 0 ? st.split : st;
              const clear = st.split && Math.abs(a) < 0.3 ? 0xe8f6ff : st.tint || 0xd4ecf6;
              const tint = liquid && !(st.split && Math.abs(a) < 0.3) ? mix(mix(half.deep, half.brew, 0.45 + 0.55 * Math.min(1, h / surface)), st.tint || 0xffffff, st.tint ? 0.2 : 0.12) : clear;
              if (st.stars && liquid && hash3(av, bv, hv, seed + 12) < 0.05) { put(av, bv, hv, st.stars, true); continue; }
              put(av, bv, hv, J(tint, av, bv, hv, seed + 2, 0.04));
            }
            // With a shell, a thin ring of pale glass at the foot keeps the base solid-looking.
            else if (h < 0.6) put(av, bv, hv, 0xbcd8e4);
          }
        } else {
          // The stopper: a cork sitting in the mouth, or a wax-sealed one.
          const rise = h - lipTop;
          const corkR = neckR - 0.1 + (rise > 0.5 ? 0.18 : 0);
          if (d > corkR || rise > 2.1) continue;
          let c = J(st.cork, av, bv, hv, seed + 8, 0.12);
          if (rise > 1.6) c = shade(c, 1.2);
          if (st.wax && (rise > 1.2 || (rise > 0.3 && d > corkR - 0.45 && hash3(av, bv, 1, seed) > 0.4))) c = J(st.wax, av, bv, hv, seed + 9, 0.08);
          put(av, bv, hv, c);
        }
      }
    }
  }
  return st;
}

/** Shared see-through glass for every bottle shell of one colour. */
const glassMats = new Map();
function glassMaterial(tint = 0xdff2ff) {
  if (!glassMats.has(tint)) {
    glassMats.set(tint, new THREE.MeshPhongMaterial({
      color: tint,
      specular: 0xffffff,
      shininess: 140,
      transparent: true,
      opacity: tint === 0xdff2ff ? 0.22 : 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
  }
  return glassMats.get(tint);
}

/**
 * The glass of a bottle as a smooth see-through mesh, `unit` metres per bottle unit, standing on y = 0.
 * Square bottles get four flat sides. Marked `noShadow` so it does not darken the ground.
 */
export function potionGlass(kind, unit) {
  const st = potionStyle(kind);
  const pts = st.profile.map(([h, r]) => new THREE.Vector2((r + 0.05) * unit, h * unit));
  pts.unshift(new THREE.Vector2(0, 0));
  const geo = new THREE.LatheGeometry(pts, st.square ? 4 : 18);
  const mesh = new THREE.Mesh(geo, glassMaterial(st.tint));
  if (st.square) {
    mesh.rotation.y = Math.PI / 4;
    // A lathe of four sides reaches the radius at its corners; widen it so the flat faces sit at the radius.
    mesh.scale.set(Math.SQRT2, 1, Math.SQRT2);
  }
  mesh.name = 'potionGlass';
  mesh.castShadow = false;
  mesh.renderOrder = 2;
  mesh.userData.noShadow = true;
  return mesh;
}

const SHELF_BREWS = ['potion', 'manapotion', 'potion_large', 'potion_medium', 'potion_great'];

/**
 * One cell of a market shelf of potions (shelf top at y = base - 1): rows of little corked bottles, two voxels
 * square, with a dark foot of brew, a bright middle, a pale glass shoulder, a neck and a cork. `x`, `z` the cell,
 * `x0`, `z0` where the shelf begins. Returns false for a cell that holds no bottle.
 */
export function shelfPotionCell(M, x, z, x0, z0, base = 12) {
  const col = (x - x0) % 4;
  const row = (z - z0) % 3;
  if (col === 0 || col === 3 || row === 2) return false;
  const slot = Math.floor((x - x0) / 4) + Math.floor((z - z0) / 3) * 3;
  const st = potionStyle(SHELF_BREWS[slot % SHELF_BREWS.length]);
  const tall = st.square || slot % SHELF_BREWS.length === 1 ? 1 : 0;
  M.set(x, base, z, J(st.deep, x, base, z, 41, 0.06), true);
  for (let y = base + 1; y <= base + 1 + tall; y++) M.set(x, y, z, col === 1 && row === 0 ? mix(st.brew, 0xffffff, 0.45) : J(st.brew, x, y, z, 42, 0.05), true);
  M.set(x, base + 2 + tall, z, J(mix(0xdff2ff, st.brew, 0.18), x, base, z, 43, 0.03));
  if (col === 1 && row === 0) {
    M.set(x, base + 3 + tall, z, 0xe4f2fa);
    M.set(x, base + 4 + tall, z, J(st.wax || st.cork, x, base, z, 44, 0.1));
  }
  return true;
}
