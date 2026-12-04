/**
 * Varkarn the Unbreakable (the Living Fortress, the Chitin Colossus, "the Ironhide"): a Primordial, part
 * mammoth and part beetle-lord, fused in a living crystal vein. Its colours, and its attacks, shared by the
 * solo brain (src/entities/varkarnAI.js), the World 1 server (which runs it there and hurts every hunter in
 * the area) and the client's telegraphs, so all three agree on where each attack lands.
 */
export const VARK = {
  // Chitin plate: deep maroon, darker in the seams, a red sheen on the crowns of the plates.
  plateLo: 0x2e1416,
  plate: 0x5a1f22,
  plateMid: 0x7a2a2c,
  plateHi: 0x9a3a36,
  // Old gold banding that edges every plate.
  goldLo: 0x7a5c22,
  gold: 0xb8923a,
  goldHi: 0xd8b85a,
  // Mammoth tusk and the horn spikes along the back.
  tuskLo: 0xb89a5e,
  tusk: 0xd8c08a,
  tuskHi: 0xf0e0b0,
  // Shaggy mammoth fur under the plates, and the bare hide of the trunk and soles.
  furLo: 0x7a6842,
  fur: 0xb09a6a,
  furHi: 0xd0bc8a,
  hide: 0x3a2a22,
  hideLo: 0x241a16,
  // Beetle compound eyes: dark ruby facets with a hot glint.
  eye: 0x8a1020,
  eyeHi: 0xff3048,
  // The living crystal vein it was born in.
  crystal: 0xffb040,
  crystalHi: 0xffe6a0,
  crystalLo: 0xc86a18,
};

/**
 *  - gore:   it drops its head and drives its tusks forward. A line ahead of it.
 *  - trunk:  it whips its armoured trunk all the way round. A circle around it.
 *  - charge: it lowers its head and thunders forward. A long, wide line; the hardest to sidestep.
 *  - quake:  it rears and comes down on its forefeet so the whole hollow shakes. A wide circle, the hardest hit.
 *
 * Below half health it is enraged: shorter windups and almost no pause between attacks.
 */
export const VARKARN_SKILLS = {
  gore: { shape: 'line', w: 5, l: 8, dmg: 15, knock: 14, wind: 0.8, strike: 0.45, range: 7 },
  trunk: { shape: 'circle', r: 6.5, dmg: 13, knock: 12, wind: 0.9, strike: 0.5, range: 6 },
  charge: { shape: 'line', w: 6, l: 18, dmg: 17, knock: 20, wind: 1.25, strike: 0.6, range: 17 },
  quake: { shape: 'circle', r: 9.5, dmg: 20, knock: 14, wind: 1.4, strike: 0.5, range: 9 },
};

/** Seconds between attacks, calm and enraged. */
export const VARKARN_COOLDOWN = { calm: [2.0, 3.2], enraged: [0.9, 1.6] };
/** Windups are this much shorter when enraged. */
export const VARKARN_RAGE = 1.35;
/** Its plates regrow: this share of its health a second once nobody has hurt it for `after` seconds. */
export const VARKARN_REGROW = { after: 8, perSecond: 0.012 };

/** Every server/animation state the attacks use: `<skill>wind` while it winds up, `<skill>` as it lands. */
export const VARKARN_STATES = new Set(Object.keys(VARKARN_SKILLS).flatMap((k) => [k, `${k}wind`]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same
 * attack twice running when another would do.
 */
export function pickVarkarnSkill(dist, roll, last = null) {
  const ok = Object.entries(VARKARN_SKILLS).filter(([, s]) => dist <= s.range).map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** True when a hunter at (px, pz) is caught by `skill` from Varkarn at (x, z) facing `yaw`. */
export function varkarnSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = VARKARN_SKILLS[skill];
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
