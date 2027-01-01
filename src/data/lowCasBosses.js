/**
 * Who holds Casindora's two instances for younger hunters (src/data/lowCasDens.js): the mushroom-folk of the Undercap and
 * the goblins of the Squibworks. Rows of the same two tables as Noreldin's (src/data/lowBosses.js), which joins these to
 * its own; src/data/grandBosses.js says what each entry means.
 */
import { blast, fan, line, rain, ring, spots, star } from './bossShapes.js';

/** The Undercap's colours: loam and bark, cap red, gill cream and the blue light that rot gives off. */
export const SPORE = {
  white: 0xfff6e4, glow: 0x6ab8ff, glowHi: 0xd0ecff, glowDeep: 0x2a4a9a, violet: 0x9a6ae0, violetHi: 0xd8b8ff, violetDeep: 0x4a2a7a, cap: 0xc03a2c, capHi: 0xf07a54, capDeep: 0x6a1a18,
  brown: 0x8a5a34, brownHi: 0xc89058, brownDeep: 0x46301e, gill: 0xe8d8b4, gillDeep: 0xa88e64, moss: 0x6a8a3a, mossDeep: 0x34481e, bark: 0x5a4632, loam: 0x2e241a, puff: 0xd8cca0, toad: 0x7a7a3a, toadHi: 0xb8b060, lantern: 0xffb850, dust: 0xc8b88a,
};
/** The Squibworks': copper kettles, goblin green, powder black and every colour of a rocket. */
export const SQUIB = {
  white: 0xfffbe8, fire: 0xff9a30, fireHi: 0xffe08a, fireDeep: 0xc03a10, pink: 0xff5a9a, blue: 0x4ac0ff, lime: 0xb0f04a, spark: 0xffd84a,
  copper: 0xb8683a, copperHi: 0xf0a468, copperDeep: 0x62341c, brass: 0xd0a040, brassHi: 0xffdc88, iron: 0x54545c, ironHi: 0x9a9aa4, ironDeep: 0x28282e, powder: 0x26242a, goblin: 0x7a9a3a, goblinHi: 0xaccc5c, goblinDeep: 0x40541e,
  hide: 0x6a4630, hideHi: 0xa07248, hideDeep: 0x38241a, red: 0xb83028, redDeep: 0x641a18, cream: 0xe8d8b0, wood: 0x80583a, woodDeep: 0x42301f, smoke: 0xc8c0b8, soot: 0x3a3634,
};

export const LOW_CAS_BOSSES = {
  // ------------------------------------------------------------------------------------------ the Undercap
  puffgut: {
    den: 'undercap', name: 'Puffgut, the Bellows Toad', level: 24, hp: 1020, dmg: 7, speed: 2.8, scale: 1.7, radius: 1.9, beast: true,
    skills: {
      tonguelash: line(2, 12.5, 7, -7, 1.1, 0.5, 12, { min: 3.4 }),
      bellyflop: blast(7, 3.9, 9, 13, 1.35, 0.6, 9.5, { min: 4.6, lunge: 7 }),
      puffballs: rain(6, 2.2, 7.4, 7, 6, 1.5, 0.65, 12),
      bellowsblast: fan(3, 10.5, 0.5, 7, 15, 1.35, 0.75, 10),
      wallowthump: ring(3.8, 10, 7, 9, 1.35, 0.6, 9.5, { min: 2.6 }),
    },
  },
  amanita: {
    den: 'undercap', name: 'Amanita, the Veiled Bride', level: 24, hp: 950, dmg: 7, speed: 3.5, scale: 1.65, radius: 0.95,
    skills: {
      pirouette: blast(0, 4.9, 8, 11, 1.15, 0.7, 4.9),
      veilcut: fan(2.4, 9.5, 0.55, 7, 8, 1.15, 0.55, 9),
      fairyring: ring(4, 9.5, 8, 8, 1.4, 0.65, 9, { min: 2.4 }),
      bridalwaltz: line(3.2, 14, 8, 11, 1.25, 0.65, 13.5, { min: 6, lunge: 9 }),
      bouquet: spots([[5, 0, 2.2], [8.4, -3.8, 2.2], [8.4, 3.8, 2.2], [11.8, -1.8, 2.2], [11.8, 1.8, 2.2]], 7, 6, 1.45, 0.6, 13, { min: 3.6 }),
    },
  },
  bolete: {
    den: 'undercap', name: 'Grandfather Bolete, the Reeve of Mossbury', level: 25, hp: 1480, dmg: 7, speed: 3.0, scale: 2.0, radius: 1.45, main: true,
    skills: {
      gatepost: blast(4.3, 4, 9, 12, 1.2, 0.55, 7.6),
      hedgelayer: fan(2.8, 10, 0.6, 9, 11, 1.25, 0.6, 9.5),
      roothold: star(6, 1.9, 12.5, 8, 8, 1.4, 0.7, 12),
      sporetithe: rain(7, 2.4, 8, 9, 6, 1.5, 0.7, 13),
      lastorders: ring(4.2, 12, 8, 12, 1.4, 0.7, 11.5, { min: 2.6 }),
    },
  },
  // ------------------------------------------------------------------------------------------ the Squibworks
  kegtusk: {
    den: 'squibworks', name: 'Kegtusk, the Powder Boar', level: 34, hp: 1480, dmg: 8, speed: 3.4, scale: 1.75, radius: 1.9, beast: true,
    skills: {
      tuskhook: blast(4, 3.4, 9, 13, 1.05, 0.5, 6.8),
      powderrush: line(3.8, 16, 10, 16, 1.25, 0.65, 15.5, { min: 6, lunge: 10.5 }),
      kegspill: spots([[-4.6, -3, 2.3], [-4.6, 3, 2.3], [3.6, -5.4, 2.3], [3.6, 5.4, 2.3], [7.4, 0, 2.3]], 9, 9, 1.5, 0.65, 11),
      fusespin: blast(0, 5.6, 9, 14, 1.25, 0.7, 5.6),
      stampfire: ring(4, 11, 9, 9, 1.35, 0.65, 10.5, { min: 2.8 }),
    },
  },
  madamsquib: {
    den: 'squibworks', name: 'Madam Squib, the Rocketeer', level: 34, hp: 1380, dmg: 8, speed: 3.6, scale: 1.45, radius: 0.95,
    skills: {
      rocketlance: line(2.6, 15.5, 10, 11, 1.1, 0.55, 15, { min: 4.5 }),
      catherinewheel: blast(0, 5.3, 9, 12, 1.2, 0.75, 5.3),
      romancandle: fan(2.6, 12, 0.55, 9, 8, 1.2, 0.7, 11.5),
      skyrockets: rain(7, 2.3, 8, 9, 7, 1.5, 0.7, 13),
      rocketride: line(3.2, 17, 10, 14, 1.3, 0.65, 16.5, { min: 7, lunge: 12 }),
    },
  },
  bangbottle: {
    den: 'squibworks', name: 'Grand Fusemaster Bangbottle', level: 35, hp: 2050, dmg: 8, speed: 3.1, scale: 2.0, radius: 1.6, main: true,
    skills: {
      kettlefist: blast(4.4, 4.1, 11, 14, 1.2, 0.55, 7.8),
      drillrush: line(3.6, 15, 11, 14, 1.25, 0.7, 14.5, { min: 6, lunge: 9 }),
      steamvent: ring(4, 12, 9, 13, 1.35, 0.75, 11.5, { min: 2.6 }),
      mortarsong: spots([[5.5, 0, 2.5], [9.6, -4.4, 2.5], [9.6, 4.4, 2.5], [13.4, 0, 2.5], [0, -6.6, 2.5], [0, 6.6, 2.5]], 10, 7, 1.45, 0.65, 14, { min: 3.4 }),
      grandfinale: star(8, 1.9, 13, 10, 9, 1.5, 0.8, 12.5),
    },
  },
};

export const LOW_CAS_MOBS = {
  capling: { den: 'undercap', name: 'Capling Billman', level: 12, hp: 315, dmg: 5, speed: 3.1, aggro: 13, scale: 1.2, radius: 0.75, rig: 'man', stroke: 'side' },
  glowgill: { den: 'undercap', name: 'Glowgill Lampbearer', level: 13, hp: 250, dmg: 6, speed: 2.9, aggro: 15, scale: 1.36, radius: 0.7, rig: 'man', stroke: 'shot', thrower: true },
  squibsapper: { den: 'squibworks', name: 'Squibworks Sapper', level: 17, hp: 410, dmg: 6, speed: 3.7, aggro: 13, scale: 1.15, radius: 0.7, rig: 'man', stroke: 'side' },
  squibgunner: { den: 'squibworks', name: 'Squibworks Fireworker', level: 18, hp: 330, dmg: 7, speed: 3.1, aggro: 15, scale: 1.15, radius: 0.7, rig: 'man', stroke: 'shot', thrower: true },
};
/** The line a Lampbearer's ball of light is marked down. */
export const SPORE_BOLT = { markWidth: 1.4, markLength: 10 };
/** The line a Fireworker's rocket is marked down. */
export const SQUIB_BOLT = { markWidth: 1.4, markLength: 10 };
