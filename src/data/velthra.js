/**
 * Velthra, the Briar Queen: a towering mantis-queen grown out of living bramble and an ancient elm, crowned in
 * crimson blooms that drip amber sap. Her colours, and her attacks, shared by the solo brain
 * (src/entities/velthraAI.js), the World 1 server (which runs her there and hurts every hunter in the area) and
 * the client's telegraphs, so all three agree on where each attack lands.
 */
export const VEL = {
  // Elm bark plates: grey-brown, darker in the fissures, a silver sheen on the crowns of the plates.
  barkLo: 0x2a1d14,
  bark: 0x4a3423,
  barkMid: 0x5f452e,
  barkHi: 0x80684a,
  barkSilver: 0x9c9078,
  // Moss and leaf.
  mossLo: 0x2c4a1c,
  moss: 0x4a7a2a,
  mossHi: 0x7aa83a,
  leafLo: 0x1e3c1a,
  leaf: 0x34662a,
  leafHi: 0x5e9a3c,
  // Polished blackthorn (her scythes, her thorns) with rose-red serrations.
  thornLo: 0x140b0e,
  thorn: 0x26161b,
  thornHi: 0x48303a,
  rose: 0xc21e3a,
  roseHi: 0xff5068,
  roseLo: 0x6e0c1e,
  // Her crown of blooms: crimson petals, pale at the lip, and the blood red they turn when she rages.
  petalLo: 0x7a1024,
  petal: 0xc4243e,
  petalHi: 0xee5a6c,
  petalLip: 0xf8a4b0,
  blood: 0x8c0012,
  bloodHi: 0xd01020,
  // Amber sap that glows in her seams and wells in the hearts of her flowers.
  sapLo: 0xc65e10,
  sap: 0xffa424,
  sapHi: 0xffe28c,
  // Translucent leaf-wings veined in gold.
  wingLo: 0x6a9a48,
  wing: 0x9cc870,
  wingHi: 0xcfe8a0,
  vein: 0xe0b440,
  veinHi: 0xfff0a0,
  // Her great compound eyes: amber, lit from inside.
  eye: 0xe88a18,
  eyeHi: 0xfff0b0,
  eyeLo: 0x8a4a08,
  // Pollen that drifts round her.
  pollen: 0xf8e070,
  // Pale root tips.
  root: 0x8a6a48,
  rootHi: 0xc8a878,
};

/**
 *  - flurry: both scythes cut in a blur, three times (five when she rages). A short, wide band ahead of her.
 *  - impale: she rears, then lunges and drives one scythe through whatever is in front of her. A long, narrow line.
 *  - thorns: she plunges both scythes into the ground and briars burst up in a line that runs at the hunter.
 *  - pollen: her crown flares and she exhales a choking storm of pollen ahead of her: a wide band that slows.
 *  - leap:   her leaf-wings flare and one wing-beat carries her up and down onto a new spot ahead: a circle where
 *            she lands (`velthraLeapTo`). Only at hunters some way off.
 *  - bloom:  enraged only. Every flower on her opens at once and thorns erupt in a wide ring all round her.
 *
 * Below half health she is enraged: her flowers burst into full, blood-red bloom, windups are shorter and she
 * barely pauses between attacks.
 */
export const VELTHRA_SKILLS = {
  flurry: { shape: 'line', w: 6.5, l: 6.5, dmg: 14, knock: 9, wind: 0.65, strike: 0.75, range: 5.5 },
  impale: { shape: 'line', w: 2.8, l: 12, dmg: 19, knock: 16, wind: 0.95, strike: 0.45, range: 11, lunge: 7 },
  thorns: { shape: 'line', w: 4.4, l: 20, dmg: 16, knock: 11, wind: 1.15, strike: 0.8, range: 19, min: 5 },
  pollen: { shape: 'line', w: 8, l: 11, dmg: 9, knock: 4, wind: 1.0, strike: 1.0, range: 10, slow: 2.8 },
  leap: { shape: 'leap', r: 6, dmg: 15, knock: 14, wind: 0.95, strike: 0.8, range: 16, min: 7, lunge: 10 },
  bloom: { shape: 'circle', r: 9.5, dmg: 20, knock: 15, wind: 1.3, strike: 0.6, range: 8, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const VELTHRA_COOLDOWN = { calm: [1.8, 2.8], enraged: [0.8, 1.4] };
/** Windups are this much shorter when enraged. */
export const VELTHRA_RAGE = 1.4;

/** Every server/animation state the attacks use: `<skill>wind` while she winds up, `<skill>` as it lands. */
export const VELTHRA_STATES = new Set(Object.keys(VELTHRA_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** How far each strike carries her forward (the impale's lunge, the leap), for the World 1 server. */
export const VELTHRA_LUNGE = Object.fromEntries(Object.entries(VELTHRA_SKILLS).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same
 * attack twice running when another would do; `bloom` only once she is enraged.
 */
export function pickVelthraSkill(dist, roll, last = null, rage = false) {
  const ok = Object.entries(VELTHRA_SKILLS)
    .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
    .map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/**
 * Where a leap from (x, z) facing `yaw` lands: as far ahead as `VELTHRA_SKILLS.leap.lunge`, pulled back in
 * half-unit steps until it stays `ring.r - 2` from the ring's middle (the same rule the World 1 server uses for
 * every forward lunge). With no ring the full distance.
 */
export function velthraLeapTo(x, z, yaw, ring = null) {
  const reach = VELTHRA_SKILLS.leap.lunge;
  const sx = Math.sin(yaw);
  const sz = Math.cos(yaw);
  if (!ring) return { x: x + sx * reach, z: z + sz * reach };
  for (let d = reach; d > 0; d -= 0.5) {
    const lx = x + sx * d;
    const lz = z + sz * d;
    if (Math.hypot(lx - ring.x, lz - ring.z) > ring.r - 2) continue;
    return { x: lx, z: lz };
  }
  return { x, z };
}

/**
 * True when a hunter at (px, pz) is caught by `skill` from Velthra at (x, z) facing `yaw`. The leap is judged
 * where she lands (inside `ring`, the ground she keeps to).
 */
export function velthraSkillHits(skill, x, z, yaw, px, pz, pad = 0.4, ring = null) {
  const s = VELTHRA_SKILLS[skill];
  if (!s) return false;
  if (s.shape === 'leap') {
    const at = velthraLeapTo(x, z, yaw, ring);
    return Math.hypot(px - at.x, pz - at.z) <= s.r + pad;
  }
  const dx = px - x;
  const dz = pz - z;
  if (s.shape === 'circle') return Math.hypot(dx, dz) <= s.r + pad;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const along = dx * fx + dz * fz;
  const across = Math.abs(dx * fz - dz * fx);
  return along >= -1 && along <= s.l + pad && across <= s.w / 2 + pad;
}
