/**
 * Prince Noctyr, the Dark Prince of the Sunless Court (src/data/sunlessCourt.js), and his dark elves: how large they stand,
 * and the Prince's attacks. Shared by the client (windups, solo brain) and the World 1 server, which runs him.
 */

/** How much larger than he is carved each of them stands. */
export const DARK_PRINCE_SCALE = 1.7;
export const DARK_BLADE_SCALE = 1.08;
export const DARK_HEXER_SCALE = 1.04;
export const SHADOWGUARD_SCALE = 1.42;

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
