/**
 * Captain Blacktide, the Pirate King of Blacktide Cove (src/data/pirateCove.js), and his crew: palettes and the
 * King's attacks. Shared by the client (models, windups, solo brain) and the World 1 server, which runs him.
 */

/** How much larger than a common pirate each of them stands. */
export const PIRATE_KING_SCALE = 1.75;
export const CORSAIR_SCALE = 1.08;
export const DROWNED_SCALE = 1.1;
export const GUNNER_SCALE = 1.04;
export const FIRST_MATE_SCALE = 1.42;

/** The King: a crimson greatcoat faced in black and heavy with gold, over a pirate's rig (src/data/pirates.js PAL). */
export const PAL_KING = {
  navy: [0x5a0e16, 0x6e121c, 0x831823, 0x981f2b, 0xab2834],
  navyDark: [0x16090c, 0x1e0c10, 0x281016],
  gold: [0xa87a1c, 0xc4962a, 0xdcb23c, 0xf0cc58],
  goldDark: [0x7a5814, 0x8e681a],
  leather: [0x1c1512, 0x261c18, 0x30241e, 0x3a2c24],
  leatherDark: [0x0e0a08, 0x16100c],
  pants: [0x14110f, 0x1b1714, 0x221d19, 0x2a241f],
  boot: [0x15100d, 0x1d1612, 0x261d17, 0x30251d],
  skin: [0x9c6442, 0xa8704c, 0xb47c56, 0xc08860],
  skinShade: [0x7e4e32, 0x8c583a],
  hair: [0x08070a, 0x0e0c10, 0x16131a],
  shirt: [0xd8d0bc, 0xe2dcc8, 0xece6d6, 0xc0b8a4],
  red: [0x10151c, 0x161c26, 0x1c2430, 0x242e3c],
  hat: [0x0c0a0c, 0x141114, 0x1c181c, 0x262026],
  steel: [0x8a8c96, 0xa0a2ac, 0xb6b8c2, 0xd0d2dc],
};

/** Blacktide Corsairs: black coats, blood-red sashes, tarnished brass. */
export const PAL_CORSAIR = {
  navy: [0x16161a, 0x1c1c22, 0x24242c, 0x2c2c36, 0x363642],
  navyDark: [0x0c0c0f, 0x111115, 0x17171c],
  gold: [0x6e5a30, 0x826a38, 0x967a42, 0xaa8c4e],
  goldDark: [0x4e3f22, 0x5c4a28],
  pants: [0x3a1418, 0x46181d, 0x521d22, 0x5e2328],
  red: [0x8e1218, 0xa8181f, 0xc21f27, 0xd82a32],
  hat: [0x1a1214, 0x22181a, 0x2c1f22, 0x36272a],
  shirt: [0xa89e8a, 0xb6ac98, 0xc4baa6, 0x968c78],
};

/** The Blacktide Gunner: a powder-grey coat, a mustard sash and a brace of pistols. */
export const PAL_GUNNER = {
  navy: [0x3a3c42, 0x44464e, 0x4e515a, 0x595c66, 0x646872],
  navyDark: [0x1c1d21, 0x232429, 0x2a2c32],
  gold: [0x7a6226, 0x90742e, 0xa88838, 0xbe9c44],
  goldDark: [0x574619, 0x66521e],
  pants: [0x2a2622, 0x332e29, 0x3c3630, 0x463f38],
  red: [0xa8801a, 0xc49620, 0xdcae2c, 0xf0c440],
  hat: [0x1a1a1e, 0x212126, 0x2a2a30, 0x34343c],
  shirt: [0xb0a690, 0xbeb49e, 0xcabfa8, 0x9c927c],
};

/** First Mate Ironjaw: a sea-blue greatcoat faced in black, steel where a pirate wears brass, and a white sash. */
export const PAL_MATE = {
  navy: [0x12283e, 0x17324c, 0x1d3d5c, 0x24496c, 0x2c567e],
  navyDark: [0x0a1420, 0x0e1a2a, 0x122234],
  gold: [0x7e8690, 0x929aa4, 0xa8b0ba, 0xc0c8d2],
  goldDark: [0x565c64, 0x646a74],
  leather: [0x18161a, 0x211e23, 0x2b272d, 0x353037],
  leatherDark: [0x0c0b0d, 0x131114],
  pants: [0x18181c, 0x1f1f24, 0x26262c, 0x2e2e36],
  red: [0xc8c8cc, 0xd8d8dc, 0xe6e6ea, 0xf2f2f6],
  hat: [0x0e1218, 0x141a22, 0x1a222c, 0x222c38],
};

/** Drowned Deckhands: sea-rotted green cloth, verdigris, weed-stained bone and a cold blue glow. */
export const PAL_DROWNED = {
  navy: [0x14302e, 0x1a3c39, 0x214844, 0x285650, 0x30645c],
  navyDark: [0x0c1e1d, 0x102624, 0x152e2c],
  gold: [0x2e6a58, 0x3a7e68, 0x489278, 0x5aa88a],
  goldDark: [0x1e4a3e, 0x265848],
  leather: [0x1c2420, 0x242e28, 0x2e3a32, 0x38463c],
  leatherDark: [0x101612, 0x161e18],
  pants: [0x18221f, 0x1f2b27, 0x26342f, 0x2e3e38],
  boot: [0x1a2220, 0x222c28, 0x2a3632, 0x34423c],
  shirt: [0x4e6258, 0x5c7266, 0x6a8274, 0x40524a],
  red: [0x3a2a14, 0x4a3619, 0x5a421e, 0x6a4e24],
  hat: [0x141c1a, 0x1a2422, 0x222e2a, 0x2a3834],
  hatTrim: [0x2e6a58, 0x3a7e68, 0x489278],
  steel: [0x4e6660, 0x5c766e, 0x6a867c, 0x7a988c],
  rust: [0x2a4a3a, 0x345a46, 0x3e6a52],
  bone: [0x8a9c8c, 0x98aa9a, 0xa6b8a8, 0xb6c8b8],
  boneDark: [0x5c6e60, 0x6a7c6e],
  blood: [0x0e3a3e, 0x124a50, 0x185c64],
  ghost: [0x6ae8ff, 0xb8f4ff, 0x3ab8d8],
};

/** Colours for the King's effects: powder flash, smoke and the black tide he calls up once he is enraged. */
export const KING = {
  flash: 0xffd070,
  flashHi: 0xfff4c8,
  fire: 0xff7a2a,
  smoke: 0x4a4650,
  smokeHi: 0x7a7684,
  gold: 0xf0cc58,
  coat: 0x831823,
  tide: 0x1a2a3a,
  tideHi: 0x3a6a8a,
  tideFoam: 0x9ad8e8,
  spark: 0xfff2c0,
};

/**
 *  - cleave:  the great cutlass goes up over his head and comes straight down on the line ahead of him. It carries
 *             him a step forward.
 *  - sweep:   he winds the cutlass right back and whirls it all the way round him: a full circle.
 *  - shot:    he levels the blunderbuss in his left hand and fires down a long narrow lane. Only at hunters some
 *             way off.
 *  - board:   he drops his shoulder and rushes the length of a line behind the point of the cutlass. Only at
 *             hunters some way off; it carries him forward (never off his deck).
 *  - powder:  he scatters lit grenadoes round his feet and they burst in a ring from `r0` to `r`. Right beside him
 *             is safe.
 *  - tide:    enraged only. He drives the cutlass into the deck and the black tide bursts out all round him.
 *
 * Below half health he is enraged: windups are shorter and he barely pauses between attacks.
 */
export const PIRATE_KING_SKILLS = {
  cleave: { shape: 'line', w: 4.2, l: 7, dmg: 12, knock: 10, wind: 0.75, strike: 0.5, range: 6, lunge: 1.5 },
  sweep: { shape: 'circle', r: 6.2, dmg: 11, knock: 13, wind: 0.9, strike: 0.7, range: 5.4 },
  shot: { shape: 'line', w: 2.6, l: 24, dmg: 10, knock: 9, wind: 1.0, strike: 0.5, range: 22, min: 6.5 },
  board: { shape: 'line', w: 3.6, l: 13, dmg: 14, knock: 15, wind: 0.95, strike: 0.6, range: 12, min: 6.5, lunge: 9 },
  powder: { shape: 'ring', r0: 3.4, r: 9.5, dmg: 11, knock: 12, wind: 1.2, strike: 0.7, range: 9, min: 3 },
  tide: { shape: 'circle', r: 8.5, dmg: 16, knock: 16, wind: 1.3, strike: 0.9, range: 7.5, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const PIRATE_KING_COOLDOWN = { calm: [1.5, 2.4], enraged: [0.7, 1.2] };
/** Windups are this much shorter when enraged. */
export const PIRATE_KING_RAGE = 1.35;

/** Every server/animation state the attacks use: `<skill>wind` while he winds up, `<skill>` as it lands. */
export const PIRATE_KING_STATES = new Set(Object.keys(PIRATE_KING_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** How far each strike carries him forward (the cleave and the boarding rush), for the World 1 server. */
export const PIRATE_KING_LUNGE = Object.fromEntries(Object.entries(PIRATE_KING_SKILLS).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same attack
 * twice running when another would do; `tide` only once he is enraged.
 */
export function pickPirateKingSkill(dist, roll, last = null, rage = false) {
  const ok = Object.entries(PIRATE_KING_SKILLS)
    .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
    .map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** True when a hunter at (px, pz) is caught by `skill` from the King at (x, z) facing `yaw`. */
export function pirateKingSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = PIRATE_KING_SKILLS[skill];
  if (!s) return false;
  const dx = px - x;
  const dz = pz - z;
  const d = Math.hypot(dx, dz);
  if (s.shape === 'circle') return d <= s.r + pad;
  if (s.shape === 'ring') return d <= s.r + pad && d >= s.r0 - pad;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const along = dx * fx + dz * fz;
  const across = Math.abs(dx * fz - dz * fx);
  return along >= -1 && along <= s.l + pad && across <= s.w / 2 + pad;
}

/**
 * The Blacktide Gunner's pistol. World 1 runs it on the fel bolt's clock (src/data/orcWarband.js: the reach, the
 * wind-up, the ball's speed and the width of its path), so the server's one ranged brain serves both; these are the
 * marks a screen draws for it.
 */
export const GUNNER_SHOT = { markWidth: 1.2, markLength: 10 };
