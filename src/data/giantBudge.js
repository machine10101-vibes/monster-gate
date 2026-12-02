/**
 * The Giant Budge Dragon's attacks. Every one of them hits everyone in its area at once, not just the
 * hunter it is facing. Shared by the solo brain (src/entities/giantBudgeAI.js), the World 1 server (which
 * runs the dragon there and hurts every hunter in the area) and the client's telegraphs, so all three
 * agree on where each attack lands.
 *
 *  - sweep: it spins and sweeps its tail all the way round. A circle around it.
 *  - gust:  it rears and beats its wings, blasting a line of wind ahead of it that throws hunters back.
 *  - slam:  it rears up and slams down so the whole nest shakes. A wider circle, the hardest hit.
 *
 * Below half health it is enraged: shorter windups and almost no pause between attacks.
 */
export const GIANT_BUDGE_SKILLS = {
  sweep: { shape: 'circle', r: 5.5, dmg: 7, knock: 10, wind: 0.85, strike: 0.45, range: 5 },
  gust: { shape: 'line', w: 5, l: 10, dmg: 5, knock: 16, wind: 1.0, strike: 0.5, range: 9.5 },
  slam: { shape: 'circle', r: 7.5, dmg: 9, knock: 12, wind: 1.25, strike: 0.5, range: 7 },
};

/** Seconds between attacks, calm and enraged. */
export const GIANT_BUDGE_COOLDOWN = { calm: [2.2, 3.4], enraged: [1.0, 1.8] };
/** Windups are this much shorter when enraged. */
export const GIANT_BUDGE_RAGE = 1.35;

/** Every server/animation state the attacks use: `<skill>wind` while it winds up, `<skill>` as it lands. */
export const GIANT_BUDGE_STATES = new Set(Object.keys(GIANT_BUDGE_SKILLS).flatMap((k) => [k, `${k}wind`]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. A hunter up
 * close usually gets the tail sweep; a little further the slam; furthest the wing gust. Never the same
 * attack twice running when another would do.
 */
export function pickGiantSkill(dist, roll, last = null) {
  const ok = Object.entries(GIANT_BUDGE_SKILLS).filter(([, s]) => dist <= s.range).map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** True when a hunter at (px, pz) is caught by `skill` from a dragon at (x, z) facing `yaw`. */
export function giantSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = GIANT_BUDGE_SKILLS[skill];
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
