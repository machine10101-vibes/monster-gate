/**
 * Sobekar, the River King: a giant spinosaurus, eighteen strides from snout to tail, that lies in the flooded basin at
 * the bottom of a sinkhole in the Southmead jungle. A long crocodile snout full of conical teeth, a hooked claw as
 * long as a sword on each thumb, a sail of skin stretched over spines taller than a hunter down the whole of his
 * back, and a deep paddle of a tail. Sickleclaw Raptors nest along the gorge that leads down to him.
 *
 * His colours, and his attacks, shared by the solo brain (src/entities/sobekarAI.js), the World 1 server (which runs
 * him there and hurts every hunter in the area) and the client's telegraphs, so all three agree on where each attack
 * lands.
 */
export const SOBEK = {
  // Hide: river slate going to deep green along the back, banded dark.
  hideLo: 0x1e2c2e,
  hide: 0x35504c,
  hideMid: 0x47685e,
  hideHi: 0x5f8672,
  hidePale: 0x86a88c,
  band: 0x16201f,
  bandHi: 0x24322f,
  // Belly and throat: pale ochre, pinkish at the throat pouch.
  bellyLo: 0x8c7a52,
  belly: 0xb8a674,
  bellyHi: 0xd8caa0,
  throat: 0xc89a7a,
  throatHi: 0xe2b896,
  // Scutes down the back and tail.
  scuteLo: 0x121a1a,
  scute: 0x22302e,
  scuteHi: 0x3c504a,
  // The sail: slate at the root, flushing orange to blood red at the rim, barred in dark blue, with pale eyespots.
  sailRoot: 0x34504e,
  sailLo: 0x8a3a1c,
  sail: 0xd0581e,
  sailMid: 0xe87a26,
  sailHi: 0xf8a83c,
  sailRim: 0xb81e1a,
  sailBar: 0x1c2a44,
  sailBarHi: 0x2e4470,
  sailSpot: 0xf6e6b0,
  sailSpine: 0x2a3634,
  // Enraged, the sail burns.
  sailGlow: 0xff6a1e,
  sailGlowHi: 0xffc04a,
  // Teeth, claws and bone.
  toothLo: 0xb8a884,
  tooth: 0xe6dcc0,
  toothHi: 0xfbf6e4,
  clawLo: 0x1a1612,
  claw: 0x34302a,
  clawHi: 0x6a6456,
  bone: 0xd8ccac,
  boneLo: 0x9c906e,
  boneHi: 0xf0e8d0,
  // Mouth.
  gumLo: 0x5c1a22,
  gum: 0x8e2a34,
  tongue: 0xc4505a,
  // Eye: amber with a slit.
  eye: 0xffb820,
  eyeHi: 0xffe680,
  pupil: 0x0c0a08,
  // Water he throws.
  water: 0x3aa8c8,
  waterHi: 0x9ae4f0,
  waterLo: 0x1c6a8c,
  foam: 0xeafcff,
  // Old scars.
  scar: 0xa4b4a0,
  // Amber of the basin.
  amberLo: 0x9a4a08,
  amber: 0xe88a14,
  amberHi: 0xffc850,
  amberCore: 0xfff0b0,
  // Sickleclaw Raptors: russet and ochre feathers barred in black, a teal crest, cream throat.
  quillLo: 0x5a2410,
  quill: 0x9a4418,
  quillMid: 0xc0642a,
  quillHi: 0xe49248,
  quillBar: 0x1a1210,
  quillTip: 0xf2e2b8,
  crestLo: 0x0e5a5a,
  crest: 0x18908a,
  crestHi: 0x4cd4c0,
  rapSkin: 0x6a5a3a,
  rapSkinLo: 0x44381f,
  rapBelly: 0xe0d0a4,
  rapBellyLo: 0xb09c70,
  sickle: 0x1c1814,
  sickleHi: 0x7a705c,
  rapEye: 0xf4d23a,
};

/**
 *  - snap:    the long jaws shoot out and clap shut on the line ahead of him. It carries him a step forward.
 *  - rake:    both hooked thumb claws rake across the ground in front of him, one after the other: a wide, short band.
 *  - tail:    he swings his whole body round and the paddle tail sweeps a full circle at knee height.
 *  - rush:    head low, sail flat, he ploughs down a long line through the water. Only at hunters some way off; it
 *             carries him the length of it.
 *  - torrent: he rears, his throat pouch fills, and a jet of river water blasts down a long narrow lane. Only at
 *             hunters some way off.
 *  - quake:   he rears up on his hind legs and comes down on both fists: a wave runs out through the shallows in a
 *             ring from `r0` to `r`. The ground right under his chest is safe.
 *  - roar:    enraged only. The sail flushes like a furnace and he bellows: a circle all round him.
 *
 * Below half health he is enraged: the sail burns, windups are shorter and he barely pauses between attacks.
 */
export const SOBEKAR_SKILLS = {
  snap: { shape: 'line', w: 3.4, l: 10.5, dmg: 11, knock: 10, wind: 0.8, strike: 0.6, range: 9.5, lunge: 2 },
  rake: { shape: 'line', w: 9.5, l: 8, dmg: 9, knock: 9, wind: 0.85, strike: 0.85, range: 7.5 },
  tail: { shape: 'circle', r: 8.2, dmg: 10, knock: 14, wind: 0.95, strike: 0.8, range: 7 },
  rush: { shape: 'line', w: 4.6, l: 20, dmg: 14, knock: 16, wind: 1.1, strike: 0.75, range: 19, min: 8, lunge: 13 },
  torrent: { shape: 'line', w: 3.4, l: 25, dmg: 9, knock: 12, wind: 1.15, strike: 1.0, range: 23, min: 6, slow: 2.4 },
  quake: { shape: 'ring', r0: 4.2, r: 12.5, dmg: 10, knock: 12, wind: 1.2, strike: 0.7, range: 11.5, min: 3.5 },
  roar: { shape: 'circle', r: 11.5, dmg: 15, knock: 17, wind: 1.35, strike: 0.9, range: 9.5, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const SOBEKAR_COOLDOWN = { calm: [1.6, 2.5], enraged: [0.7, 1.25] };
/** Windups are this much shorter when enraged. */
export const SOBEKAR_RAGE = 1.4;

/** Every server/animation state the attacks use: `<skill>wind` while he winds up, `<skill>` as it lands. */
export const SOBEKAR_STATES = new Set(Object.keys(SOBEKAR_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** How far each strike carries him forward (the snap and the rush), for the World 1 server. */
export const SOBEKAR_LUNGE = Object.fromEntries(Object.entries(SOBEKAR_SKILLS).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same attack
 * twice running when another would do; `roar` only once he is enraged.
 */
export function pickSobekarSkill(dist, roll, last = null, rage = false) {
  const ok = Object.entries(SOBEKAR_SKILLS)
    .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
    .map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** True when a hunter at (px, pz) is caught by `skill` from Sobekar at (x, z) facing `yaw`. */
export function sobekarSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = SOBEKAR_SKILLS[skill];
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
