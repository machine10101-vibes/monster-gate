/**
 * Morrowgaunt, the Barrow Stag: a colossal undead stag risen from the grave mounds of Wyndmere Moor. Its
 * colours, and its attacks, shared by the solo brain (src/entities/morrowgauntAI.js), the World 1 server
 * (which runs it there and hurts every hunter in the area) and the client's telegraphs, so all three agree
 * on where each attack lands.
 */
export const MORROW = {
  // Peat-black hide stretched over the bones, greying where it has worn thin.
  hideLo: 0x14110f,
  hide: 0x221d1a,
  hideMid: 0x302925,
  hideHi: 0x463c35,
  // Old bone: ribs, skull and the crown of antlers.
  boneLo: 0x8a8068,
  bone: 0xbcb294,
  boneHi: 0xe0d8bc,
  // Cracked bronze hooves, chain links and lantern frames, green with verdigris.
  bronzeLo: 0x5a3e1e,
  bronze: 0x8c6230,
  bronzeHi: 0xc08a48,
  verdigris: 0x4e8a72,
  // Burial chain: dark iron.
  iron: 0x3a3c40,
  ironHi: 0x6a6e74,
  // Funeral shrouds: grey linen, rotting at the hem.
  shroud: 0x8e8a80,
  shroudLo: 0x5e5a52,
  shroudHi: 0xb4b0a4,
  // Moss and lichen on the antlers.
  moss: 0x3e5a2a,
  mossHi: 0x5e7e3a,
  // Grave-green spirit fire: in the ribcage, the eye sockets and the lanterns.
  fire: 0x3cff8a,
  fireHi: 0xc8ffd8,
  fireLo: 0x14a85a,
  fireDeep: 0x0a5a32,
  // The mist that pours off it.
  mist: 0x9ad8bc,
};

/**
 *  - sweep:  it swings its vast crown of antlers across the ground in front of it. A wide band ahead.
 *  - stamp:  it rears and brings both bronze hooves down, and a ring of grave-fire runs out across the ground.
 *            A wide circle around it, the hardest hit.
 *  - charge: it lowers its antlers and bursts into terrifying speed, leaving a trail of ghost stags. A long
 *            line; the hardest to sidestep.
 *  - toll:   it shakes the grave lanterns in its antlers, and grasping hands of green fire tear up out of the
 *            ground some way ahead of it. A circle well in front of it: stand close, or well clear.
 *  - bellow: a mournful bellow that throws a cone of fear down a long, narrow band ahead.
 *
 * Below half health it is enraged: the fire in its ribs flares, its antlers ignite, its windups shorten and it
 * barely pauses between attacks.
 */
export const MORROW_SKILLS = {
  sweep: { shape: 'line', w: 11, l: 7, dmg: 16, knock: 15, wind: 0.8, strike: 0.5, range: 6.5 },
  stamp: { shape: 'circle', r: 10, dmg: 21, knock: 15, wind: 1.35, strike: 0.6, range: 9 },
  charge: { shape: 'line', w: 6, l: 20, dmg: 18, knock: 20, wind: 1.2, strike: 0.65, range: 19 },
  toll: { shape: 'ahead', at: 9, r: 5.5, dmg: 15, knock: 10, wind: 1.5, strike: 0.7, range: 15, min: 4 },
  bellow: { shape: 'line', w: 8, l: 14, dmg: 12, knock: 22, wind: 1.0, strike: 0.6, range: 13 },
};

/** Seconds between attacks, calm and enraged. */
export const MORROW_COOLDOWN = { calm: [1.9, 3.0], enraged: [0.8, 1.4] };
/** Windups are this much shorter when enraged. */
export const MORROW_RAGE = 1.4;
/** How far the charge and the sweep carry it forward as they land (solo and World 1 agree). */
export const MORROW_LUNGE = { charge: 13, sweep: 1.4 };

/** Every server/animation state the attacks use: `<skill>wind` while it winds up, `<skill>` as it lands. */
export const MORROW_STATES = new Set(Object.keys(MORROW_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** Where the toll's hands burst out of the ground, for Morrowgaunt at (x, z) facing `yaw`. */
export function tollCentre(x, z, yaw) {
  const s = MORROW_SKILLS.toll;
  return { x: x + Math.sin(yaw) * s.at, z: z + Math.cos(yaw) * s.at };
}

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same
 * attack twice running when another would do.
 */
export function pickMorrowSkill(dist, roll, last = null) {
  const ok = Object.entries(MORROW_SKILLS).filter(([, s]) => dist <= s.range && dist >= (s.min || 0)).map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** True when a hunter at (px, pz) is caught by `skill` from Morrowgaunt at (x, z) facing `yaw`. */
export function morrowSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = MORROW_SKILLS[skill];
  if (!s) return false;
  if (s.shape === 'circle') return Math.hypot(px - x, pz - z) <= s.r + pad;
  if (s.shape === 'ahead') {
    const c = tollCentre(x, z, yaw);
    return Math.hypot(px - c.x, pz - c.z) <= s.r + pad;
  }
  const dx = px - x;
  const dz = pz - z;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const along = dx * fx + dz * fz;
  const across = Math.abs(dx * fz - dz * fx);
  return along >= -1 && along <= s.l + pad && across <= s.w / 2 + pad;
}
