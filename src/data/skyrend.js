/**
 * Skyrend, the Tempest Gryphon: a colossal storm gryphon, eagle before and lion behind, slate-blue and white,
 * maned in storm-cloud feathers, with lightning crawling along its pinions, gold talons and beak, and a crest
 * of copper lightning-rod quills that glow before it strikes. Its colours, and its attacks, shared by the solo
 * brain (src/entities/skyrendAI.js), the World 1 server (which runs it there and hurts every hunter in the area)
 * and the client's telegraphs, so all three agree on where each attack lands.
 */
export const SKY = {
  // Slate-blue plumage: the mantle, the wing coverts, the eagle's back.
  slateLo: 0x26344a,
  slate: 0x3c5170,
  slateMid: 0x52698c,
  slateHi: 0x7890b0,
  // White breast, face and the pale bars on its flight feathers.
  whiteLo: 0xa8b4c4,
  white: 0xd8e0ea,
  whiteHi: 0xf4f8fc,
  // Storm-cloud mane: bruised grey-violet, darker underneath.
  cloudLo: 0x2c2c3c,
  cloud: 0x4a4a62,
  cloudMid: 0x64647e,
  cloudHi: 0x8c8ca8,
  // Lion hindquarters: silver-grey fur dappled with slate.
  furLo: 0x5a5e68,
  fur: 0x80848e,
  furHi: 0xa8acb4,
  // Gold beak and talons.
  goldLo: 0x8a5e14,
  gold: 0xd09a28,
  goldHi: 0xffd860,
  // Copper lightning-rod quills of its crest, verdigris at the roots.
  copperLo: 0x6e3414,
  copper: 0xb0602a,
  copperHi: 0xe8945a,
  verdigris: 0x4a8a78,
  // Lightning: the blue-white that crawls on its pinions and burns in its eyes.
  boltLo: 0x3a7cff,
  bolt: 0x8ac8ff,
  boltHi: 0xeaf6ff,
  // Its eyes: storm-gold, lit from inside.
  eye: 0xffc828,
  eyeHi: 0xfff6c0,
  // Rain-dark underside and the pads of its paws.
  pad: 0x2a2630,
};

/**
 *  - rake:    its talons rake ahead of it three times (five when it rages), the last a lash of its tail. A short,
 *             wide band ahead of it.
 *  - pounce:  it crouches, wings half-open, and dives onto a spot ahead of it: a circle where it lands
 *             (`skyrendLeapTo`). Only at hunters some way off.
 *  - gale:    it rears and buffets the air with both wings: a long, wide cone of wind that hurls hunters away.
 *  - storm:   its crest blazes and lightning forks down onto a scatter of marked circles ahead of it (`skyrendMarks`),
 *             numbing whoever it catches.
 *  - clap:    it screams and claps its wings over its back: a thunderclap ring all round it.
 *  - tempest: enraged only. It rises on its hind legs and the sky answers: lightning lands on two rings of marks
 *             round it.
 *
 * Below half health it is enraged: storm clouds wrap it, stray lightning falls round the hunter, windups are
 * shorter and it barely pauses between attacks.
 */
export const SKYREND_SKILLS = {
  rake: { shape: 'line', w: 7, l: 7, dmg: 15, knock: 9, wind: 0.6, strike: 0.8, range: 6 },
  pounce: { shape: 'leap', r: 6, dmg: 17, knock: 15, wind: 1.0, strike: 0.9, range: 17, min: 7, lunge: 11 },
  gale: { shape: 'line', w: 9, l: 14, dmg: 10, knock: 26, wind: 0.95, strike: 0.85, range: 13, slow: 1.2 },
  storm: { shape: 'marks', r: 2.6, dmg: 16, knock: 8, wind: 1.25, strike: 0.7, range: 16, min: 4, slow: 1.6 },
  clap: { shape: 'circle', r: 8.5, dmg: 16, knock: 18, wind: 1.05, strike: 0.55, range: 7 },
  tempest: { shape: 'marks', r: 2.8, dmg: 20, knock: 14, wind: 1.4, strike: 0.9, range: 9, rage: true, slow: 1.2 },
};

/**
 * Where the lightning of `storm` and `tempest` lands, as [along, across] offsets in Skyrend's own frame
 * (along: ahead of it; across: to its right). Fixed, so the server and every client agree without sharing a
 * random seed.
 */
export const SKYREND_MARKS = {
  storm: [
    [6, 0],
    [8.5, -3.6],
    [8.5, 3.6],
    [11.5, 0],
    [13, -6.2],
    [13, 6.2],
    [15.5, -2.6],
    [15.5, 2.6],
  ],
  tempest: [
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return [Math.cos(a) * 5.2, Math.sin(a) * 5.2];
    }),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      return [Math.cos(a) * 9.6, Math.sin(a) * 9.6];
    }),
  ],
};

/** Seconds between attacks, calm and enraged. */
export const SKYREND_COOLDOWN = { calm: [1.8, 2.7], enraged: [0.8, 1.3] };
/** Windups are this much shorter when enraged. */
export const SKYREND_RAGE = 1.4;

/** Every server/animation state the attacks use: `<skill>wind` while it winds up, `<skill>` as it lands. */
export const SKYREND_STATES = new Set(Object.keys(SKYREND_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** How far each strike carries it forward (the pounce), for the World 1 server. */
export const SKYREND_LUNGE = Object.fromEntries(Object.entries(SKYREND_SKILLS).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same
 * attack twice running when another would do; `tempest` only once it is enraged.
 */
export function pickSkyrendSkill(dist, roll, last = null, rage = false) {
  const ok = Object.entries(SKYREND_SKILLS)
    .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
    .map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/**
 * Where a pounce from (x, z) facing `yaw` lands: as far ahead as `SKYREND_SKILLS.pounce.lunge`, pulled back in
 * half-unit steps until it stays `ring.r - 2` from the ring's middle (the same rule the World 1 server uses for
 * every forward lunge). With no ring the full distance.
 */
export function skyrendLeapTo(x, z, yaw, ring = null) {
  const reach = SKYREND_SKILLS.pounce.lunge;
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

/** The world spots `storm` or `tempest` strikes from Skyrend at (x, z) facing `yaw`: [{x, z}]. */
export function skyrendMarks(skill, x, z, yaw) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  // Its right, seen from above, facing +z with yaw 0, is -x.
  const rx = -fz;
  const rz = fx;
  return (SKYREND_MARKS[skill] || []).map(([a, c]) => ({ x: x + fx * a + rx * c, z: z + fz * a + rz * c }));
}

/**
 * True when a hunter at (px, pz) is caught by `skill` from Skyrend at (x, z) facing `yaw`. The pounce is judged
 * where it lands (inside `ring`, the ground it keeps to); lightning by its marks.
 */
export function skyrendSkillHits(skill, x, z, yaw, px, pz, pad = 0.4, ring = null) {
  const s = SKYREND_SKILLS[skill];
  if (!s) return false;
  if (s.shape === 'leap') {
    const at = skyrendLeapTo(x, z, yaw, ring);
    return Math.hypot(px - at.x, pz - at.z) <= s.r + pad;
  }
  if (s.shape === 'marks') return skyrendMarks(skill, x, z, yaw).some((m) => Math.hypot(px - m.x, pz - m.z) <= s.r + pad);
  const dx = px - x;
  const dz = pz - z;
  if (s.shape === 'circle') return Math.hypot(dx, dz) <= s.r + pad;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const along = dx * fx + dz * fz;
  const across = Math.abs(dx * fz - dz * fx);
  return along >= -1 && along <= s.l + pad && across <= s.w / 2 + pad;
}
