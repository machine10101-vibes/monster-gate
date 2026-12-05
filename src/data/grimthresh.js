/**
 * Grimthresh, the Wicker Harvester: a towering colossus of woven wicker, straw and harvest twine, its ribcage a
 * hollow wicker cage with a fire burning inside it, a carved gourd for a head with flame for eyes, a farmer's coat
 * and hat gone to rags, crows nesting in it, sickles and pitchfork tines bristling from its arms and a great rusted
 * scythe in its hand. Its colours, and its attacks, shared by the solo brain (src/entities/grimthreshAI.js), the
 * World 1 server (which runs it there and hurts every hunter in the area) and the client's telegraphs, so all three
 * agree on where each attack lands.
 */
export const GRIM = {
  // Straw: old gold, bleached pale at the ends, brown where it has rotted.
  strawLo: 0x7a5a1c,
  straw: 0xc89a3a,
  strawMid: 0xdcb050,
  strawHi: 0xf0d478,
  strawPale: 0xf8e6a8,
  strawRot: 0x5e4a22,
  // Wicker: withies woven tight, dark where they cross.
  wickerLo: 0x3e2612,
  wicker: 0x6e4420,
  wickerMid: 0x8a5a2c,
  wickerHi: 0xb07c42,
  // Harvest twine.
  twineLo: 0x6e5432,
  twine: 0xa88456,
  twineHi: 0xcdb084,
  // The farmer's coat: oiled canvas gone grey-brown, patched in rust red and faded green.
  coatLo: 0x2a2420,
  coat: 0x463a2e,
  coatMid: 0x5a4a3a,
  coatHi: 0x786450,
  patch: 0x7a3a26,
  patchHi: 0x9a5236,
  patchGreen: 0x3e4c36,
  // The hat: felt, sun-rotted.
  hatLo: 0x241a12,
  hat: 0x3a2c1e,
  hatHi: 0x5a4632,
  // The gourd head: a carved pumpkin, ribbed, with a dried stalk.
  gourdLo: 0x7a3208,
  gourd: 0xc05a16,
  gourdMid: 0xd8701e,
  gourdHi: 0xf09234,
  gourdRind: 0xe8b060,
  stalk: 0x4e5a24,
  stalkHi: 0x7a7e3a,
  // The fire in its cage and its eyes.
  emberLo: 0xa82408,
  ember: 0xf2520e,
  flame: 0xff8a1e,
  flameHi: 0xffc04a,
  flameCore: 0xfff2c0,
  // Rusted iron: the scythe, the sickles, the pitchfork tines.
  ironLo: 0x2e2a28,
  iron: 0x4a4440,
  ironMid: 0x625a54,
  ironHi: 0x8a827a,
  edge: 0xd2cabc,
  rustLo: 0x5a2a12,
  rust: 0x7e3c18,
  rustHi: 0xac5c28,
  // Old ash wood: the snath of the scythe, the tool hafts.
  woodLo: 0x3a2818,
  wood: 0x5c4028,
  woodHi: 0x86643e,
  // Crows.
  crowLo: 0x0e0e16,
  crow: 0x1c1c28,
  crowHi: 0x3a3a52,
  crowSheen: 0x4a4a78,
  beak: 0x5a5248,
  crowEye: 0xff4a1a,
  // Char and ash.
  char: 0x1e1612,
  charHi: 0x3a2c22,
  ash: 0x6a625a,
  ashHi: 0x9a948a,
  // Grain and husk.
  grain: 0xd8b04a,
  grainHi: 0xf6dc80,
  husk: 0x9a7a3a,
  huskLo: 0x6a5228,
  // Sackcloth for the Strawlings.
  sackLo: 0x5e4c32,
  sack: 0x8a7452,
  sackHi: 0xb09a74,
  stitch: 0x3a2a1a,
  button: 0xe8dcc0,
  buttonLo: 0xa89878,
  // Harvest candles.
  wax: 0xf0e2b8,
  waxLo: 0xc8b48a,
};

/**
 *  - reap:    the scythe sweeps all the way round him at the height of a hunter's knees: a circle round him.
 *  - slam:    the scythe goes up over his hat in both hands and comes down ahead of him, splitting the ground: a long,
 *             narrow line. It carries him a step forward.
 *  - flail:   the burning straw flail in his other hand whirls over his head and lashes the ground ahead, left,
 *             right and left again: a wide band ahead of him.
 *  - crows:   he throws his head back and the murder that nests in him pours out and dives down a lane toward the
 *             hunter: a long band that pecks and slows. Only at hunters some way off.
 *  - bale:    he tears a blazing hay bale from his back and hurls it: a circle where it lands, `at` ahead of him.
 *             Only at hunters some way off.
 *  - sheaves: he drives the snath into the ground and stalks of grain spear up in a ring round him, from `r0` out
 *             to `r`: the ground right at his feet is safe. Snares and slows.
 *  - pyre:    enraged only. The fire in his cage roars out through the wicker in a ring of flame all round him.
 *
 * Below half health he is enraged: the cage fire roars, embers rain round him, windups are shorter, he barely pauses
 * between attacks and the reap goes round twice.
 */
export const GRIMTHRESH_SKILLS = {
  reap: { shape: 'circle', r: 7.5, dmg: 17, knock: 13, wind: 0.95, strike: 0.75, range: 6.5 },
  slam: { shape: 'line', w: 3.6, l: 14, dmg: 22, knock: 15, wind: 1.15, strike: 0.6, range: 12.5, lunge: 2.5 },
  flail: { shape: 'line', w: 9, l: 9.5, dmg: 14, knock: 8, wind: 0.85, strike: 0.9, range: 8.5 },
  crows: { shape: 'line', w: 4.6, l: 24, dmg: 12, knock: 5, wind: 1.1, strike: 1.1, range: 22, min: 6, slow: 2.6 },
  bale: { shape: 'lob', r: 4.8, at: 11.5, dmg: 18, knock: 14, wind: 1.0, strike: 0.9, range: 16.5, min: 6.5 },
  sheaves: { shape: 'ring', r0: 4.5, r: 12.5, dmg: 16, knock: 11, wind: 1.2, strike: 0.7, range: 12, min: 4.5, slow: 1.8 },
  pyre: { shape: 'circle', r: 11, dmg: 23, knock: 16, wind: 1.35, strike: 0.8, range: 9, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const GRIMTHRESH_COOLDOWN = { calm: [1.7, 2.6], enraged: [0.75, 1.3] };
/** Windups are this much shorter when enraged. */
export const GRIMTHRESH_RAGE = 1.45;

/** Every server/animation state the attacks use: `<skill>wind` while he winds up, `<skill>` as it lands. */
export const GRIMTHRESH_STATES = new Set(Object.keys(GRIMTHRESH_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** How far each strike carries him forward (the slam), for the World 1 server. */
export const GRIMTHRESH_LUNGE = Object.fromEntries(Object.entries(GRIMTHRESH_SKILLS).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same
 * attack twice running when another would do; `pyre` only once he is enraged.
 */
export function pickGrimthreshSkill(dist, roll, last = null, rage = false) {
  const ok = Object.entries(GRIMTHRESH_SKILLS)
    .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
    .map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** Where the hurled bale comes down from Grimthresh at (x, z) facing `yaw`. */
export function grimthreshBaleAt(x, z, yaw) {
  const d = GRIMTHRESH_SKILLS.bale.at;
  return { x: x + Math.sin(yaw) * d, z: z + Math.cos(yaw) * d };
}

/** True when a hunter at (px, pz) is caught by `skill` from Grimthresh at (x, z) facing `yaw`. */
export function grimthreshSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = GRIMTHRESH_SKILLS[skill];
  if (!s) return false;
  if (s.shape === 'lob') {
    const at = grimthreshBaleAt(x, z, yaw);
    return Math.hypot(px - at.x, pz - at.z) <= s.r + pad;
  }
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
