/**
 * Prince Noctyr, the Dark Prince of the Sunless Court (src/data/sunlessCourt.js), and his dark elves: palettes and
 * the Prince's attacks. Shared by the client (models, windups, solo brain) and the World 1 server, which runs him.
 */

/** How much larger than a common pirate (whose rig they are built on) each of them stands. */
export const DARK_PRINCE_SCALE = 1.7;
export const DARK_BLADE_SCALE = 1.08;
export const DARK_HEXER_SCALE = 1.04;
export const SHADOWGUARD_SCALE = 1.42;

const SILVER = [0x8c92a8, 0xa4aac0, 0xbcc2d6, 0xd6daea];
const SILVER_DARK = [0x5c6178, 0x6c7188];
const ASHEN = [0x7a7090, 0x867c9c, 0x9288a8, 0x9e94b4];
const ASHEN_SHADE = [0x5e5672, 0x6a6280];
const WHITE_HAIR = [0xd0d0e0, 0xdedeec, 0xececf6];

/** A Sunless Blade: an indigo coat faced in black, silver where a pirate wears brass, a violet sash and headband. */
export const PAL_DARK_BLADE = {
  navy: [0x1c1630, 0x221b3a, 0x2a2246, 0x322952, 0x3b3160],
  navyDark: [0x100c1c, 0x151024, 0x1a142c],
  gold: SILVER,
  goldDark: SILVER_DARK,
  leather: [0x16131c, 0x1e1a26, 0x262130, 0x2e283a],
  leatherDark: [0x0c0a10, 0x121018],
  pants: [0x14111c, 0x1a1624, 0x211c2c, 0x282236],
  boot: [0x100e16, 0x17141e, 0x1e1a28, 0x262132],
  skin: ASHEN,
  skinShade: ASHEN_SHADE,
  hair: WHITE_HAIR,
  shirt: [0x3a2a5a, 0x443266, 0x4e3a72, 0x322450],
  red: [0x5a1e9a, 0x6c28b4, 0x7e34cc, 0x9244e0],
  hat: [0x100c1c, 0x151024, 0x1a142c, 0x201a36],
  steel: [0x9aa0b8, 0xb0b6cc, 0xc6cce0, 0xdce0f0],
  // The coil at the belt is a fine silver chain, not a pirate's hemp.
  rope: [0x565a6e, 0x8a90a6, 0xc0c6da],
};

/** A Sunless Hexer: plum robes under a deep hood, a silver sash, a knot of shadow in the left hand. */
export const PAL_DARK_HEXER = {
  ...PAL_DARK_BLADE,
  navy: [0x2e1244, 0x381650, 0x421c5e, 0x4c226c, 0x58287c],
  navyDark: [0x180a26, 0x1e0c30, 0x26103a],
  pants: [0x1c0e2a, 0x241234, 0x2c163e, 0x341a48],
  red: [0xa4aac0, 0xb8bed2, 0xccd0e2, 0xe0e4f0],
  shirt: [0x1c1228, 0x241832, 0x2c1e3c, 0x161020],
};

/** The Shadowguard: black plate-cloth edged in dull silver, a pale sash, a crested helm. */
export const PAL_SHADOWGUARD = {
  ...PAL_DARK_BLADE,
  navy: [0x121018, 0x17151e, 0x1d1a26, 0x24202e, 0x2b2638],
  navyDark: [0x08070c, 0x0c0b12, 0x111018],
  gold: [0x6e7488, 0x828898, 0x989eb0, 0xb0b6c8],
  goldDark: [0x484c5c, 0x565a6a],
  red: [0xb8b8c8, 0xc8c8d8, 0xd8d8e6, 0xe8e8f2],
  pants: [0x0e0d14, 0x13121a, 0x191722, 0x1f1d2a],
};

/** The Dark Prince: black velvet shot with royal violet, bright silver, a violet sash, skin paler than his court's. */
export const PAL_DARK_PRINCE = {
  ...PAL_DARK_BLADE,
  navy: [0x1a0e30, 0x22123e, 0x2a164c, 0x341c5c, 0x3e226c],
  navyDark: [0x0c0618, 0x100820, 0x150b28],
  gold: [0xa8aec4, 0xc0c6da, 0xd8dcec, 0xf0f2fc],
  goldDark: [0x70768c, 0x848aa0],
  red: [0x8a3ae0, 0x9c4cf0, 0xb060ff, 0xc47cff],
  skin: [0x8e86a6, 0x9a92b2, 0xa69ebe, 0xb2aaca],
  skinShade: [0x6e6688, 0x7a7294],
  hair: [0xdcdcea, 0xe8e8f4, 0xf6f6fc],
  shirt: [0x12101a, 0x181522, 0x1e1a2a, 0x0e0c14],
};

/** Colours for the dark elves' effects: shadow, the violet light in it, and the silver of their blades. */
export const NOCT = {
  violet: 0xb06aff,
  violetHi: 0xe2c4ff,
  violetDeep: 0x6a2ad8,
  shadow: 0x140a24,
  shadowHi: 0x3a2060,
  silver: 0xd6daea,
  spark: 0xf0e4ff,
  coat: 0x2a164c,
};

/**
 *  - rend:       the long sabre goes up and comes straight down on the line ahead of him. It carries him a step
 *                forward.
 *  - crescent:   he turns once on his heel with the blade held out: a full circle of shadow.
 *  - lance:      he levels his left hand and a lance of shadow runs down a long narrow lane. Only at hunters some
 *                way off.
 *  - shadowstep: he goes to shadow and crosses the floor down a line, cutting as he comes. Only at hunters some way
 *                off; it carries him forward (never out of the ground he keeps to).
 *  - eclipse:    he lifts a black sun over his head and its fire falls in a ring from `r0` to `r`. Right beside
 *                him is safe.
 *  - nightfall:  enraged only. He drives the sabre into the floor and the dark comes up all round him.
 *
 * Below half health he is enraged: windups are shorter and he barely pauses between attacks.
 */
export const DARK_PRINCE_SKILLS = {
  rend: { shape: 'line', w: 4, l: 7.5, dmg: 13, knock: 10, wind: 0.7, strike: 0.5, range: 6.2, lunge: 1.6 },
  crescent: { shape: 'circle', r: 6.4, dmg: 12, knock: 13, wind: 0.85, strike: 0.7, range: 5.6 },
  lance: { shape: 'line', w: 2.4, l: 26, dmg: 11, knock: 8, wind: 0.95, strike: 0.5, range: 24, min: 7 },
  shadowstep: { shape: 'line', w: 3.4, l: 14, dmg: 15, knock: 14, wind: 0.9, strike: 0.55, range: 13, min: 7, lunge: 10 },
  eclipse: { shape: 'ring', r0: 3.6, r: 10, dmg: 12, knock: 12, wind: 1.2, strike: 0.7, range: 9.5, min: 3 },
  nightfall: { shape: 'circle', r: 9, dmg: 17, knock: 16, wind: 1.3, strike: 0.9, range: 8, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const DARK_PRINCE_COOLDOWN = { calm: [1.4, 2.2], enraged: [0.6, 1.1] };
/** Windups are this much shorter when enraged. */
export const DARK_PRINCE_RAGE = 1.35;

/** Every server/animation state the attacks use: `<skill>wind` while he winds up, `<skill>` as it lands. */
export const DARK_PRINCE_STATES = new Set(Object.keys(DARK_PRINCE_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** How far each strike carries him forward (the rend and the shadowstep), for the World 1 server. */
export const DARK_PRINCE_LUNGE = Object.fromEntries(Object.entries(DARK_PRINCE_SKILLS).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same attack
 * twice running when another would do; `nightfall` only once he is enraged.
 */
export function pickDarkPrinceSkill(dist, roll, last = null, rage = false) {
  const ok = Object.entries(DARK_PRINCE_SKILLS)
    .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
    .map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** True when a hunter at (px, pz) is caught by `skill` from the Prince at (x, z) facing `yaw`. */
export function darkPrinceSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = DARK_PRINCE_SKILLS[skill];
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
 * The Sunless Hexer's bolt of shadow. World 1 runs it on the fel bolt's clock (src/data/orcWarband.js: the reach, the
 * wind-up, the bolt's speed and the width of its path), so the server's one ranged brain serves it too; these are
 * the marks a screen draws for it.
 */
export const HEX_BOLT = { markWidth: 1.3, markLength: 10 };
