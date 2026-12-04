/**
 * Bellwarden, the Drowned Belfry: a hermit crab the size of a chapel that has taken a sunken stone bell tower for
 * its shell. Its colours, and its attacks, shared by the solo brain (src/entities/bellwardenAI.js), the World 1
 * server (which runs it there and hurts every hunter in the area) and the client's telegraphs, so all three agree
 * on where each attack lands.
 */
export const BELL = {
  // Sea-worn masonry of the tower: grey-green ashlar, darker in the joints, pale where the tide scours it.
  stoneLo: 0x353f40,
  stone: 0x56625f,
  stoneMid: 0x6d7a74,
  stoneHi: 0x8c9a90,
  mortar: 0x2a3132,
  // Barnacles and the white crust of old salt.
  barnacle: 0xd2cab4,
  barnacleLo: 0x9a917c,
  barnacleHi: 0xf2ecdc,
  // Weed: green slime on the stone, kelp hanging from the eaves.
  moss: 0x3d6a3a,
  mossLo: 0x264a28,
  kelp: 0x5a7a2a,
  kelpLo: 0x34501c,
  kelpHi: 0x8aa23a,
  // The great bell: bronze gone to verdigris, with the old metal showing where it strikes.
  verdi: 0x3fa58c,
  verdiLo: 0x24685a,
  verdiHi: 0x86d8bc,
  bronze: 0xa8743a,
  bronzeHi: 0xdca85a,
  bronzeLo: 0x6a4422,
  // The sea-green light in the arched windows, and the brine it breathes.
  glow: 0x46f0c0,
  glowHi: 0xc8fff0,
  glowLo: 0x1a9a80,
  brine: 0x9fe8ff,
  foam: 0xe8fbff,
  // The crab: armoured legs in coral red and bone white.
  coralLo: 0x7a2418,
  coral: 0xb83a26,
  coralMid: 0xd2502e,
  coralHi: 0xee7a4a,
  boneLo: 0xa8987a,
  bone: 0xdccfb0,
  boneHi: 0xfaf0da,
  // Its stalked eyes: black, with a lantern-yellow glint.
  eye: 0x14181a,
  eyeHi: 0xffe27a,
  // What the sea has tangled on it: rope, net, anchors and chain, a starfish or two, gull feathers.
  rope: 0x8a7650,
  ropeLo: 0x5a4a30,
  iron: 0x3c3a38,
  rust: 0x8a4a2a,
  starfish: 0xe8743a,
  feather: 0xeeeee6,
};

/**
 *  - crush: it lifts the great crusher claw and brings it down. A short, wide line ahead of it.
 *  - sweep: it scythes the long cutting claw all the way round. A circle around it.
 *  - toll:  it rears and swings the bell. Rings of sound race out across the floor. The widest circle.
 *  - surge: a wall of brine lifts it and it lunges down a long line; the hardest to sidestep.
 *  - spray: it spits a volley of brine and barnacles down a wide band ahead of it.
 *
 * Below half health it is enraged: the windows blaze, the bell tolls between its attacks and geysers burst from
 * the flooded floor; shorter windups and almost no pause between attacks.
 */
export const BELLWARDEN_SKILLS = {
  crush: { shape: 'line', w: 6, l: 7.5, dmg: 17, knock: 15, wind: 0.85, strike: 0.5, range: 7 },
  sweep: { shape: 'circle', r: 7, dmg: 14, knock: 12, wind: 0.8, strike: 0.55, range: 6.5 },
  toll: { shape: 'circle', r: 11.5, dmg: 15, knock: 20, wind: 1.45, strike: 0.9, range: 10.5 },
  surge: { shape: 'line', w: 7, l: 19, dmg: 18, knock: 20, wind: 1.2, strike: 0.6, range: 18 },
  spray: { shape: 'line', w: 9, l: 15, dmg: 13, knock: 9, wind: 1.0, strike: 0.6, range: 14 },
};

/** Seconds between attacks, calm and enraged. */
export const BELLWARDEN_COOLDOWN = { calm: [1.9, 3.0], enraged: [0.8, 1.5] };
/** Windups are this much shorter when enraged. */
export const BELLWARDEN_RAGE = 1.35;
/** How far the strike carries it forward: the surge's lunge and the crush's short step. */
export const BELLWARDEN_LUNGE = { surge: 13, crush: 1.4 };

/** Every server/animation state the attacks use: `<skill>wind` while it winds up, `<skill>` as it lands. */
export const BELLWARDEN_STATES = new Set(Object.keys(BELLWARDEN_SKILLS).flatMap((k) => [k, `${k}wind`]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same
 * attack twice running when another would do.
 */
export function pickBellwardenSkill(dist, roll, last = null) {
  const ok = Object.entries(BELLWARDEN_SKILLS).filter(([, s]) => dist <= s.range).map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** True when a hunter at (px, pz) is caught by `skill` from Bellwarden at (x, z) facing `yaw`. */
export function bellwardenSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = BELLWARDEN_SKILLS[skill];
  if (!s) return false;
  const dx = px - x;
  const dz = pz - z;
  if (s.shape === 'circle') return Math.hypot(dx, dz) <= s.r + pad;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const along = dx * fx + dz * fz;
  const across = Math.abs(dx * fz - dz * fx);
  return along >= -1 && along <= s.l + pad && across <= s.w / 2 + pad;
}
