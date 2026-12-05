/**
 * Quagmaw, the Mire Hydra: a three-headed bog hydra of peat, reed and moss-slick hide that lies in the drowned mire
 * under Saltmarch Hollow. One long neck ends in a snapping gator-maw, one in a bulging-eyed toad-mouth that spits,
 * one in a lantern-jawed eel head lit with marsh-gas light. Her colours, and her attacks, are shared by the solo
 * brain (src/entities/quagmawAI.js), the World 1 server (which runs her there and hurts every hunter in the area) and
 * the client's telegraphs, so all three agree on where each attack lands.
 */
export const QUAG = {
  // Peat: the black-brown body of the bog itself, packed in layers.
  peatLo: 0x15100b,
  peat: 0x2a2016,
  peatMid: 0x3b2e1f,
  peatHi: 0x55432c,
  // Moss-slick hide: dark olive, a wet sheen on the crowns of the scales.
  hideLo: 0x1a2416,
  hide: 0x2b3b22,
  hideMid: 0x3b512c,
  hideHi: 0x56703c,
  slick: 0x86a862,
  belly: 0x6a6442,
  bellyHi: 0x8c8656,
  bellyLo: 0x4a4630,
  // Moss and weed hanging off her.
  mossLo: 0x263a16,
  moss: 0x40642a,
  mossHi: 0x6e9a3a,
  weed: 0x2e5a3a,
  // Reeds and grave reeds growing out of her back: green-gold stems, brown cattail heads.
  reedLo: 0x4e5426,
  reed: 0x7e8a3e,
  reedHi: 0xb4b064,
  cattail: 0x5a3a1c,
  cattailHi: 0x7a5228,
  // Will-o'-wisp marsh gas that vents from her gills and lights the eel's jaw.
  wispLo: 0x1e7a6c,
  wisp: 0x4af0c4,
  wispHi: 0xc4fff0,
  // The same gas once it catches fire, when she rages.
  flameLo: 0xb8400e,
  flame: 0xff8a26,
  flameHi: 0xffe08a,
  // Drowned lanterns: rusted iron, old brass, a candle that will not go out.
  iron: 0x2e2a26,
  ironHi: 0x4e4840,
  rust: 0x6a3a1c,
  rustHi: 0x8e5426,
  brass: 0x7a6430,
  brassHi: 0xb0904a,
  lantern: 0xffcc5a,
  lanternHi: 0xfff2c0,
  // Teeth, old and yellowed, and the grave bone caught in her.
  toothLo: 0x9a8a5e,
  tooth: 0xd6caa0,
  toothHi: 0xf4ecd0,
  bone: 0xc8bc98,
  // Mouths and tongues.
  mouthLo: 0x3a0e10,
  mouth: 0x6a1c1c,
  tongue: 0xb04848,
  // Eyes: the gator's slit gold, the toad's bulging yellow, the eel's pale wisp-green.
  gatorEye: 0xffb82a,
  toadEye: 0xe8dc3a,
  eelEye: 0x9affe6,
  pupil: 0x140c06,
  // Broken eel-traps of rotten wicker.
  wicker: 0x6e5030,
  wickerHi: 0x9a7444,
  wickerLo: 0x46301c,
  // Barnacles and snail shells from the drowned posts.
  barnacle: 0x8c887a,
  barnacleHi: 0xc2bca8,
  // Bog muck, and the toxic spit she lobs: acid green with a pale froth.
  muck: 0x1a1d12,
  muckHi: 0x2c3620,
  toxicLo: 0x46761a,
  toxic: 0x8ed636,
  toxicHi: 0xd6ff7a,
};

/**
 *  - bite:     the three heads snap in turn across the water ahead of her (all three at once when she rages).
 *              A short, wide band ahead.
 *  - spit:     the toad head lobs three gobbets of toxic bog onto marked pools ahead of her. Each pool hits as it
 *              lands, and lingers (QUAGMAW_MIRE): standing in it burns and slows.
 *  - sweep:    she swings all three necks round her like a scythe through reeds: a circle round her.
 *  - submerge: she sinks into the mire and surges up under the hunter: a circle where she comes up
 *              (`quagmawEruptAt`), ahead of where she sank. Only at hunters some way off.
 *  - gas:      the eel head breathes a cone of glowing marsh gas that chokes and slows.
 *  - ignite:   enraged only. Every gill vent on her catches at once and a ring of marsh-fire bursts round her.
 *
 * Below half health she is enraged: a severed-looking head tears back out of her neck, the gas in her vents catches
 * fire, windups are shorter and she barely pauses between attacks.
 */
export const QUAGMAW_SKILLS = {
  bite: { shape: 'line', w: 6.4, l: 7.5, dmg: 15, knock: 9, wind: 0.7, strike: 0.95, range: 6.5 },
  spit: { shape: 'pools', r: 2.6, dmg: 12, knock: 5, wind: 1.0, strike: 0.75, range: 17, min: 5, slow: 1.6 },
  sweep: { shape: 'circle', r: 8.5, dmg: 16, knock: 14, wind: 0.85, strike: 0.6, range: 7.5 },
  submerge: { shape: 'erupt', r: 5.5, dmg: 20, knock: 16, wind: 1.3, strike: 0.9, range: 15, min: 6, lunge: 10 },
  gas: { shape: 'cone', a: 0.52, l: 12, dmg: 10, knock: 4, wind: 1.0, strike: 1.1, range: 11, slow: 3 },
  ignite: { shape: 'circle', r: 10.5, dmg: 21, knock: 15, wind: 1.4, strike: 0.7, range: 9, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const QUAGMAW_COOLDOWN = { calm: [1.7, 2.7], enraged: [0.8, 1.3] };
/** Windups are this much shorter when enraged. */
export const QUAGMAW_RAGE = 1.4;

/** The toxic pools the spit leaves: their size, how long they linger, and what standing in one costs each second. */
export const QUAGMAW_MIRE = { r: 2.6, life: 6, tick: 1, dmg: 4, slow: 1.2 };
/** Where the three gobbets land, in her frame: [ahead, to her left]. */
export const QUAGMAW_POOLS = [[7, -2.6], [10.5, 2.8], [14, -0.4]];

/** Every server/animation state the attacks use: `<skill>wind` while she winds up, `<skill>` as it lands. */
export const QUAGMAW_STATES = new Set(Object.keys(QUAGMAW_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** How far each strike carries her forward (the surge up out of the mire), for the World 1 server. */
export const QUAGMAW_LUNGE = Object.fromEntries(Object.entries(QUAGMAW_SKILLS).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same
 * attack twice running when another would do; `ignite` only once she is enraged.
 */
export function pickQuagmawSkill(dist, roll, last = null, rage = false) {
  const ok = Object.entries(QUAGMAW_SKILLS)
    .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
    .map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/**
 * Where she comes up after sinking at (x, z) facing `yaw`: as far ahead as `QUAGMAW_SKILLS.submerge.lunge`, pulled
 * back in half-unit steps until it stays `ring.r - 2` from the ring's middle (the same rule the World 1 server uses
 * for every forward lunge). With no ring the full distance.
 */
export function quagmawEruptAt(x, z, yaw, ring = null) {
  const reach = QUAGMAW_SKILLS.submerge.lunge;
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

/** The three spots the spit lands on, from Quagmaw at (x, z) facing `yaw`. */
export function quagmawPools(x, z, yaw) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  return QUAGMAW_POOLS.map(([a, s]) => ({ x: x + fx * a + fz * s, z: z + fz * a - fx * s }));
}

/** True when (px, pz) stands in one of `pools` (a list of { x, z }), with a little give. */
export function inQuagmawPool(pools, px, pz, pad = 0.3) {
  return (pools || []).some((p) => Math.hypot(px - p.x, pz - p.z) <= QUAGMAW_MIRE.r + pad);
}

/**
 * True when a hunter at (px, pz) is caught by `skill` from Quagmaw at (x, z) facing `yaw`. The surge is judged
 * where she comes up (inside `ring`, the ground she keeps to); the spit at the three pools.
 */
export function quagmawSkillHits(skill, x, z, yaw, px, pz, pad = 0.4, ring = null) {
  const s = QUAGMAW_SKILLS[skill];
  if (!s) return false;
  if (s.shape === 'erupt') {
    const at = quagmawEruptAt(x, z, yaw, ring);
    return Math.hypot(px - at.x, pz - at.z) <= s.r + pad;
  }
  if (s.shape === 'pools') return quagmawPools(x, z, yaw).some((p) => Math.hypot(px - p.x, pz - p.z) <= s.r + pad);
  const dx = px - x;
  const dz = pz - z;
  if (s.shape === 'circle') return Math.hypot(dx, dz) <= s.r + pad;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const along = dx * fx + dz * fz;
  const across = dx * fz - dz * fx;
  if (s.shape === 'cone') {
    const d = Math.hypot(dx, dz);
    if (d > s.l + pad) return false;
    if (d < 2 + pad) return along > -0.5;
    return along > 0 && Math.abs(Math.atan2(across, along)) <= s.a + pad / d;
  }
  return along >= -1 && along <= s.l + pad && Math.abs(across) <= s.w / 2 + pad;
}
