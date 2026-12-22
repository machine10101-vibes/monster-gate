/**
 * King Black Rock, the Dark Dwarf King of the Blackrock Delve (CAS_DENS.blackrock in src/data/casindoraDens.js), and
 * his dark dwarfs: the delve's iron gates and garrisons, palettes and the King's attacks. Shared by the client
 * (models, windups, solo brain, the gates) and the World 1 server, which runs him.
 */
import { CAS_DENS, denPosts } from './casindoraDens.js';

export const BLACK_DELVE = CAS_DENS.blackrock;
const D = BLACK_DELVE;
const room = (id) => D.rooms.find((r) => r.id === id);

/** A dwarf is a pirate's rig cut down and broadened (src/entities/darkDwarfModel.js); each stands this large. */
export const DARK_DWARF_SCALE = 1.15;
export const SLAGMASTER_SCALE = 1.5;
export const BLACK_ROCK_SCALE = 2.0;

/** How many seconds after the last of a garrison falls before they all stand again. */
export const DELVE_CREW_RESPAWN = D.delay;

/** The post indices (into BLACK_DELVE.posts) of one garrison. */
export const delveCrew = (crew) => D.posts.map((p, i) => (p[4] === crew ? i : -1)).filter((i) => i >= 0);
/** The World 1 id of the monster at post `i` (server/content.js names a Casindora den's monsters this way). */
export const delveGuardId = (i) => `${D.kind}_${D.posts[i][0]}_${i}`;
/** The King's post, his World 1 id and where he stands. */
export const BLACK_ROCK_POST = D.posts.findIndex((p) => p[0] === 'blackrockking');
export const BLACK_ROCK_ID = delveGuardId(BLACK_ROCK_POST);

/**
 * The iron gates. One hangs across the way out of each hall, a few strides into the tunnel to the next; it stands
 * while any of that hall's garrison does and stops a hunter going on (never one coming back). In world coordinates:
 * (x, z) the middle of the gate, (nx, nz) the way on, `half` its half width (wider than the tunnel, so it cannot be
 * walked round). The same shape as the pirate cove's wards, so `coveWardStep` (src/data/pirateCove.js) keeps them.
 */
function gateBetween(crew, from, to, hw) {
  const A = room(from);
  const B = room(to);
  const dx = B.x - A.x;
  const dz = B.z - A.z;
  const L = Math.hypot(dx, dz);
  const nx = dx / L;
  const nz = dz / L;
  // Clear of the hall's wall (a wall wobbles up to 12% past its radius) by a few strides.
  const s = A.r * 1.12 + 3.5;
  return { crew, name: A.name, room: from, x: D.ox + A.x + nx * s, z: D.oz + A.z + nz * s, nx, nz, half: hw + 2.6 };
}
export const DELVE_GATES = [
  gateBetween(1, 'watch', 'slag', 3.4),
  gateBetween(2, 'slag', 'forge', 3.4),
  gateBetween(3, 'forge', 'throne', 3.6),
];

/** The ground the King keeps to: the middle of his hall, clear of the throne's steps and of the lake of fire. */
const THRONE = room('throne');
export const BLACK_ROCK_RING = { x: D.ox + THRONE.x, z: D.oz + THRONE.z + 4, r: 18 };
/** The Black Throne stands at the north end of the hall, facing the way in. Local cells. */
export const BLACK_THRONE = { x: THRONE.x, z: THRONE.z - 19, h: THRONE.h };

/** True for a world position in the delve's map. */
export const inBlackDelve = (x, z) => x >= D.ox && z >= D.oz && x < D.ox + D.w && z < D.oz + D.d;
/** The delve's posts in world coordinates, in the order of BLACK_DELVE.posts. */
export const delvePosts = () => denPosts(D);

/* ------------------------------------------------------------ palettes ------------------------------------------------------------ */

const IRON = [0x3a3c42, 0x464850, 0x54565e, 0x64666e];
const IRON_DARK = [0x24262a, 0x2c2e34];
const BRONZE = [0x6a4a22, 0x80592a, 0x966a32, 0xb07e3c];
const BRONZE_DARK = [0x46301a, 0x543a20];
const ASH_SKIN = [0x8c8680, 0x98928c, 0xa49e98, 0xb0aaa4];
const ASH_SHADE = [0x6c6862, 0x78746e];
const ASH_BEARD = [0xbab6ae, 0xcecac2, 0xe2ded6];

/** A Blackrock Ironbreaker: soot-black mail and plate, scorched bronze where a pirate wears brass, an ember sash. */
export const PAL_DARK_DWARF = {
  navy: [0x1c1a1a, 0x232020, 0x2a2727, 0x322e2e, 0x3a3636],
  navyDark: [0x0e0d0d, 0x131212, 0x181616],
  gold: BRONZE,
  goldDark: BRONZE_DARK,
  leather: [0x1e1814, 0x28201a, 0x322820, 0x3c3026],
  leatherDark: [0x100c0a, 0x18120e],
  pants: [0x1a1818, 0x211e1e, 0x282424, 0x302b2b],
  boot: [0x121010, 0x191616, 0x201c1c, 0x282323],
  skin: ASH_SKIN,
  skinShade: ASH_SHADE,
  hair: ASH_BEARD,
  shirt: [0x3a3c42, 0x44464c, 0x4e5056, 0x30323a],
  red: [0xa83a14, 0xc24c18, 0xdc6220, 0xf07c2c],
  hat: [0x24262a, 0x2c2e34, 0x34363c, 0x3e4046],
  steel: IRON,
  rope: [0x2a2c30, 0x4a4c52, 0x74767c],
};

/** A Blackrock Arbalest: a brown hooded jack over mail, a quiver sash the colour of old blood. */
export const PAL_DARK_BOLT = {
  ...PAL_DARK_DWARF,
  navy: [0x2a211a, 0x332820, 0x3c3026, 0x46382c, 0x504034],
  navyDark: [0x16110c, 0x1c1610, 0x221b14],
  red: [0x5c1a12, 0x702016, 0x84281c, 0x983022],
  hair: [0x5a5650, 0x6a665e, 0x7c7870],
};

/** The Slagmaster: a smith's black apron-plate, a beard the colour of forge fire. */
export const PAL_SLAGMASTER = {
  ...PAL_DARK_DWARF,
  navy: [0x141212, 0x1a1717, 0x201d1d, 0x272323, 0x2e2a2a],
  navyDark: [0x090808, 0x0d0c0c, 0x121010],
  gold: [0x80592a, 0x9a6c30, 0xb48038, 0xd09a48],
  hair: [0xb8401a, 0xd65a1e, 0xf07a28],
  red: [0xd0621c, 0xe87a24, 0xff962e, 0xffb648],
};

/** King Black Rock: black plate chased with gold, a blood-dark mantle, a beard as black as his name. */
export const PAL_BLACK_ROCK = {
  ...PAL_DARK_DWARF,
  navy: [0x121014, 0x17151a, 0x1d1a20, 0x242028, 0x2b2730],
  navyDark: [0x08070a, 0x0c0b0e, 0x111014],
  gold: [0xa07a28, 0xba9030, 0xd4a83c, 0xf0c450],
  goldDark: [0x6a5018, 0x7e6020],
  skin: [0x7e7872, 0x8a847e, 0x96908a, 0xa29c96],
  skinShade: [0x5e5a56, 0x6a6662],
  hair: [0x2c2a30, 0x38363c, 0x46444a],
  red: [0x7a1410, 0x921a14, 0xac2018, 0xc8281e],
};

/** Colours for the dark dwarfs' effects: forge fire, the black of their stone and the iron of their gates. */
export const EMBER = {
  fire: 0xff7a1a,
  fireHi: 0xffd27a,
  fireDeep: 0xc8320a,
  soot: 0x1a1614,
  rock: 0x2c2a30,
  rockHi: 0x56525c,
  iron: 0x54565e,
  spark: 0xffe8b0,
  gold: 0xd4a83c,
};

/* ------------------------------------------------------------ the King's attacks ------------------------------------------------------------ */

/**
 *  - hammerfall: the great hammer comes over his head and down on the ground a stride and a half in front of him:
 *                a circle there (`r` round a point `off` ahead). Behind him and at his very feet is safe.
 *  - sweep:      the hammer goes round in a flat arc before him: a broad band across his front. Behind him is safe.
 *  - rush:       he drops his shoulder and runs down a line. Only at hunters some way off; it carries him forward
 *                (never out of the ground he keeps to).
 *  - boulder:    he tears a block out of the floor and throws it: a circle far out in front of him. Only at
 *                hunters some way off.
 *  - quake:      he stamps, and the floor heaves in a ring from `r0` to `r`. Right beside him is safe.
 *  - fissures:   enraged only. He drives the hammer's spike into the floor and three cracks of fire run out from
 *                him, one straight ahead and one `spread` to either side.
 *
 * Below half health he is enraged: windups are shorter and he barely pauses between attacks.
 */
export const BLACK_ROCK_SKILLS = {
  hammerfall: { shape: 'blast', off: 4.6, r: 4.3, dmg: 16, knock: 12, wind: 0.9, strike: 0.55, range: 8 },
  sweep: { shape: 'line', w: 11, l: 6.2, dmg: 13, knock: 14, wind: 0.8, strike: 0.6, range: 5.6 },
  rush: { shape: 'line', w: 3.8, l: 15, dmg: 15, knock: 16, wind: 0.95, strike: 0.6, range: 14, min: 7.5, lunge: 11 },
  boulder: { shape: 'blast', off: 13, r: 4.8, dmg: 14, knock: 11, wind: 1.15, strike: 0.6, range: 17, min: 9.5 },
  quake: { shape: 'ring', r0: 4, r: 11, dmg: 13, knock: 12, wind: 1.2, strike: 0.7, range: 10.5, min: 3.5 },
  fissures: { shape: 'fan', w: 2.8, l: 18, spread: 0.52, dmg: 18, knock: 12, wind: 1.3, strike: 0.9, range: 16, rage: true },
};

/** Seconds between attacks, calm and enraged. */
export const BLACK_ROCK_COOLDOWN = { calm: [1.5, 2.3], enraged: [0.7, 1.2] };
/** Windups are this much shorter when enraged. */
export const BLACK_ROCK_RAGE = 1.3;

/** Every server/animation state the attacks use: `<skill>wind` while he winds up, `<skill>` as it lands. */
export const BLACK_ROCK_STATES = new Set(Object.keys(BLACK_ROCK_SKILLS).flatMap((k) => [k, `${k}wind`]));

/** How far each strike carries him forward (the rush), for the World 1 server. */
export const BLACK_ROCK_LUNGE = Object.fromEntries(Object.entries(BLACK_ROCK_SKILLS).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

/**
 * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same attack
 * twice running when another would do; `fissures` only once he is enraged.
 */
export function pickBlackRockSkill(dist, roll, last = null, rage = false) {
  const ok = Object.entries(BLACK_ROCK_SKILLS)
    .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
    .map(([k]) => k);
  if (!ok.length) return null;
  const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
  return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
}

/** The yaws of the lines an attack is made of: one for a line, three for the fissures. */
export function blackRockLines(skill, yaw) {
  const s = BLACK_ROCK_SKILLS[skill];
  if (!s) return [];
  if (s.shape === 'fan') return [yaw - s.spread, yaw, yaw + s.spread];
  return s.shape === 'line' ? [yaw] : [];
}

/** The middle of an attack's circle, for the two that land away from him. */
export function blackRockBlastAt(skill, x, z, yaw) {
  const s = BLACK_ROCK_SKILLS[skill];
  return { x: x + Math.sin(yaw) * s.off, z: z + Math.cos(yaw) * s.off };
}

/** True when a hunter at (px, pz) is caught by `skill` from the King at (x, z) facing `yaw`. */
export function blackRockSkillHits(skill, x, z, yaw, px, pz, pad = 0.4) {
  const s = BLACK_ROCK_SKILLS[skill];
  if (!s) return false;
  const dx = px - x;
  const dz = pz - z;
  const d = Math.hypot(dx, dz);
  if (s.shape === 'ring') return d <= s.r + pad && d >= s.r0 - pad;
  if (s.shape === 'blast') {
    const c = blackRockBlastAt(skill, x, z, yaw);
    return Math.hypot(px - c.x, pz - c.z) <= s.r + pad;
  }
  return blackRockLines(skill, yaw).some((a) => {
    const fx = Math.sin(a);
    const fz = Math.cos(a);
    const along = dx * fx + dz * fz;
    const across = Math.abs(dx * fz - dz * fx);
    return along >= -0.6 && along <= s.l + pad && across <= s.w / 2 + pad;
  });
}

/**
 * The Blackrock Arbalest's bolt. World 1 runs it on the fel bolt's clock (src/data/orcWarband.js: the reach, the
 * wind-up, the bolt's speed and the width of its path), so the server's one ranged brain serves it too; these are
 * the marks a screen draws for it.
 */
export const IRON_BOLT = { markWidth: 1.2, markLength: 10 };
