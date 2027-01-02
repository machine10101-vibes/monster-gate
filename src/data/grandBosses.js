/**
 * Who holds Casindora's two grand instances (src/data/grandDens.js): the nine Keepers and the Wyrm of the Starfall
 * Orrery, the nine of the household and the lord of Castle Sangrave, and the lesser creatures of both. One table of the
 * twenty bosses and one of the ten others; everything else about their fights is worked out from them, for the client
 * (models, windups, the marks on the floor) and for the World 1 server, which runs them.
 *
 * The bosses of Noreldin's two instances for younger hunters stand in the same tables (src/data/lowBosses.js), and those of
 * the Midnight Carnival and the Unwritten Tale (src/data/midCasBosses.js).
 *
 * Each boss has five attacks of its own (the shapes are in src/data/areaBoss.js), and every one of them hurts everyone
 * who stands in it.
 */
import { CAS_DENS } from './casindoraDens.js';
import { bossKit, denKit } from './areaBoss.js';
import { blast, fan, line, ring, spots, star } from './bossShapes.js';
import { GIDRA_BOSSES, GIDRA_MOBS } from './gidraBosses.js';
import { LOW_BOSSES, LOW_MOBS } from './lowBosses.js';
import { MID_BOSSES, MID_MOBS } from './midCasBosses.js';

/** The Orrery's colours: old brass, midnight enamel and starlight. */
export const BRASS = {
  white: 0xfff6da, star: 0xbfe0ff, starHi: 0xf2faff, starDeep: 0x4a86e8, gold: 0xf0c050, brass: 0xc08a34, brassHi: 0xf0cc7a, brassDeep: 0x6a4418,
  night: 0x1c2a5e, nightHi: 0x3a56a8, nightDeep: 0x0c1230, verdigris: 0x4a8a78, sun: 0xffb63a, sunHi: 0xffe9a0, sunDeep: 0xd86a12, steel: 0x8a94a4, dust: 0xb8a888, smoke: 0x4a4650,
};
/** The castle's: blood, black cloth, old silver and candlelight. */
export const BLOOD = {
  white: 0xffe8e0, blood: 0xd01428, bloodHi: 0xff6a5a, bloodDeep: 0x5c0614, wine: 0x7a1430, black: 0x18141a, cloth: 0x2c222e, silver: 0xb8bccc, silverHi: 0xeef0fa, silverDeep: 0x565a6c,
  bone: 0xd8ccb0, pale: 0xcfc4c8, candle: 0xffc46a, candleHi: 0xfff0c0, thorn: 0x3a5a2c, rose: 0xe0304a, moon: 0xb8c8ff, stone: 0x6a6670, dust: 0x8a8088, smoke: 0x2a2228,
};

/**
 * `scale` is how large each stands (a hunter is 1 on the suit rig, a man of the ship's crew on the others), `radius` how
 * much ground it takes up, `far` how far off its health is shown over it. The first attack is what World 1's plain blow
 * would show as.
 */
export const GRAND_BOSSES = {
  // ------------------------------------------------------------------------------------------ the Starfall Orrery
  lanternmaiden: {
    den: 'orrery', name: 'Ilvane, the Lantern Maiden', level: 155, hp: 3200, dmg: 14, speed: 3.2, scale: 1.72, radius: 1.0,
    skills: {
      snuff: blast(0, 4.8, 13, 12, 0.9, 0.55, 4.6),
      moths: fan(2.4, 15, 0.42, 12, 6, 1.1, 0.7, 14),
      lampfall: spots([[4.5, 0, 2.5], [8, -5, 2.5], [8, 5, 2.5], [11.5, 0, 2.5], [0, -6.5, 2.5], [0, 6.5, 2.5]], 13, 8, 1.25, 0.6, 13, { min: 3 }),
      gutter: ring(3.2, 10.5, 12, 11, 1.15, 0.65, 10, { min: 2.6 }),
      longwick: line(2.6, 18, 14, 9, 1.05, 0.8, 17, { min: 5 }),
    },
  },
  brassbull: {
    den: 'orrery', name: 'Korvaus, the Brass Bull', level: 163, hp: 3700, dmg: 15, speed: 3.5, scale: 2.0, radius: 2.0, beast: true,
    skills: {
      gore: blast(5, 4, 16, 16, 0.8, 0.5, 8.6),
      bullrush: line(4.8, 17, 17, 17, 1.1, 0.65, 16.5, { min: 7, lunge: 11 }),
      stamp: ring(3.9, 11, 14, 12, 1.1, 0.7, 10.6, { min: 3.4 }),
      boiler: fan(3, 13.5, 0.48, 13, 9, 1.15, 0.9, 12.5),
      backkick: blast(-5.6, 4.2, 16, 18, 0.75, 0.5, 7),
    },
  },
  stararcher: {
    den: 'orrery', name: 'Seretha Farshot, the Star Archer', level: 171, hp: 3400, dmg: 15, speed: 3.6, scale: 1.72, radius: 0.95,
    skills: {
      threestars: fan(1.9, 19, 0.3, 13, 8, 0.95, 0.55, 18),
      farshot: line(2.2, 24, 17, 13, 1.2, 0.6, 23, { min: 7 }),
      starfall: spots([[5, 0, 2.4], [8.5, -3.8, 2.4], [8.5, 3.8, 2.4], [12, 0, 2.4], [4, -6.5, 2.4], [4, 6.5, 2.4], [14.5, -5, 2.4]], 13, 8, 1.3, 0.6, 15, { min: 4 }),
      vault: blast(0, 5, 14, 13, 0.8, 0.6, 5, { lunge: -7 }),
      pinning: star(6, 1.8, 12.5, 13, 7, 1.1, 0.6, 11.5),
    },
  },
  twainblade: {
    den: 'orrery', name: 'Vaelis Twainblade', level: 179, hp: 3600, dmg: 15, speed: 3.9, scale: 1.75, radius: 0.95,
    skills: {
      crosscut: blast(3.6, 3.7, 15, 9, 0.75, 0.5, 6.4),
      passing: line(3.2, 14.5, 16, 11, 0.85, 0.55, 13.8, { min: 5, lunge: 10.5 }),
      twinwheel: blast(0, 5.7, 14, 12, 0.95, 0.7, 5.5),
      bothhalves: star(4, 2.7, 13, 15, 9, 1.15, 0.7, 12),
      bladetoss: fan(2, 15.5, 0.36, 13, 7, 0.95, 0.8, 15, { min: 4 }),
    },
  },
  tidecrab: {
    den: 'orrery', name: 'Brachyon, the Tide Engine', level: 187, hp: 4300, dmg: 16, speed: 3.0, scale: 2.1, radius: 2.5, beast: true,
    skills: {
      clamp: blast(5, 3.9, 17, 8, 0.8, 0.5, 8.8),
      scuttle: line(7.4, 14, 16, 16, 1.0, 0.65, 13.5, { min: 6, lunge: 8 }),
      blowhole: spots([[6, 0, 2.8], [2.5, -6.5, 2.8], [2.5, 6.5, 2.8], [10, -4.5, 2.8], [10, 4.5, 2.8], [-6, 0, 2.8]], 14, 10, 1.2, 0.75, 13),
      lowtide: ring(4.2, 12, 14, 15, 1.2, 0.75, 11.6, { min: 3.8 }),
      bilgejet: line(3, 20, 15, 14, 1.15, 0.9, 19, { min: 5 }),
    },
  },
  weigher: {
    den: 'orrery', name: 'Justicar Oramund, the Weigher', level: 195, hp: 4400, dmg: 16, speed: 3.0, scale: 2.05, radius: 1.3,
    skills: {
      verdict: blast(4.8, 4.1, 18, 10, 1.0, 0.55, 8.4),
      scalestip: spots([[2, -5.8, 3.6], [2, 5.8, 3.6], [9.5, 0, 3]], 16, 12, 1.1, 0.7, 12),
      measure: line(12.5, 7.6, 15, 14, 0.9, 0.6, 7.2),
      balance: ring(3.6, 11.2, 14, 11, 1.2, 0.7, 10.8, { min: 3.2 }),
      sentence: star(4, 2.6, 15.5, 16, 9, 1.2, 0.75, 14.5),
    },
  },
  midnightsting: {
    den: 'orrery', name: 'Skathrix, the Midnight Sting', level: 203, hp: 4100, dmg: 16, speed: 3.7, scale: 2.0, radius: 2.3, beast: true,
    skills: {
      sting: blast(7.2, 3.1, 20, 8, 0.9, 0.5, 9.8, { min: 3 }),
      pincers: blast(4, 4, 15, 9, 0.75, 0.5, 7.4),
      venomfan: fan(2.9, 15, 0.42, 13, 6, 1.1, 0.8, 14),
      underfloor: blast(9.5, 4.8, 17, 15, 1.25, 0.7, 14, { min: 4.5, lunge: 9 }),
      tailsweep: ring(3.5, 10, 14, 15, 1.0, 0.65, 9.6, { min: 3 }),
    },
  },
  clockworklion: {
    den: 'orrery', name: 'Regulon, the Clockwork Lion', level: 211, hp: 4400, dmg: 17, speed: 4.0, scale: 2.0, radius: 1.9, beast: true,
    skills: {
      maul: blast(4.4, 3.8, 17, 10, 0.7, 0.5, 7.6),
      pounce: blast(10.5, 4.6, 18, 12, 0.95, 0.65, 14.5, { min: 6, lunge: 10 }),
      ninthroar: blast(0, 8.6, 11, 20, 1.25, 0.9, 8.2),
      manequills: star(8, 1.8, 13.5, 14, 8, 1.15, 0.6, 12.5),
      sunmouth: fan(3.1, 15.5, 0.4, 15, 9, 1.15, 0.9, 14.5),
    },
  },
  starwright: {
    den: 'orrery', name: 'Orsolen, the Mad Starwright', level: 219, hp: 4000, dmg: 17, speed: 3.2, scale: 1.78, radius: 1.05,
    skills: {
      gearorbit: ring(3.2, 10.8, 14, 10, 1.15, 0.8, 10.4, { min: 2.6 }),
      loosegear: line(3.2, 20, 16, 14, 1.05, 0.8, 19, { min: 4 }),
      fallingsphere: blast(8.6, 4.7, 18, 13, 1.3, 0.6, 13, { min: 4.4 }),
      sparkgap: star(6, 1.9, 13.5, 14, 6, 1.1, 0.7, 12.8),
      unfinished: spots([[3.5, 0, 2.1], [6.5, -3.4, 2.1], [6.5, 3.4, 2.1], [10, 0, 2.1], [10, -6.4, 2.1], [10, 6.4, 2.1], [0, -5.4, 2.1], [0, 5.4, 2.1]], 13, 9, 1.15, 0.7, 13),
    },
  },
  sunwyrm: {
    den: 'orrery', name: 'Auronax, the Sunwound Wyrm', level: 258, hp: 6800, dmg: 19, speed: 3.4, scale: 2.6, radius: 3.4, beast: true, main: true,
    skills: {
      wyrmbite: blast(8.4, 4.6, 22, 12, 0.85, 0.5, 13),
      sunbreath: fan(4.6, 25, 0.4, 20, 11, 1.35, 1.1, 23),
      tailwheel: ring(5.4, 15.5, 18, 17, 1.2, 0.8, 15, { min: 5 }),
      wingbeat: line(17, 16, 15, 23, 1.1, 0.8, 15),
      fallingworks: spots([[8, 0, 3.4], [13, -6.5, 3.4], [13, 6.5, 3.4], [18, 0, 3.4], [4, -9.5, 3.4], [4, 9.5, 3.4], [-8, -5, 3.4], [-8, 5, 3.4]], 19, 13, 1.4, 0.8, 23),
    },
  },
  // ------------------------------------------------------------------------------------------------ Castle Sangrave
  bleedingknight: {
    den: 'sangrave', name: 'Ser Aldric Vane, the Bleeding Knight', level: 162, hp: 3700, dmg: 15, speed: 3.2, scale: 1.92, radius: 1.15,
    skills: {
      redcleave: blast(4.4, 4.1, 17, 11, 0.85, 0.5, 8),
      tilt: line(3.2, 14, 17, 14, 0.95, 0.6, 13.6, { min: 5.5, lunge: 9.5 }),
      bleedground: spots([[4, 0, 2.3], [7.4, -3.4, 2.3], [7.4, 3.4, 2.3], [11, 0, 2.3], [1, -5.6, 2.3], [1, 5.6, 2.3]], 14, 7, 1.15, 0.65, 13, { min: 2.6 }),
      brokenoath: ring(3.2, 10.4, 14, 12, 1.15, 0.7, 10, { min: 2.8 }),
      crescent: fan(2.5, 15.5, 0.34, 15, 9, 1.0, 0.6, 14.6),
    },
  },
  moonbound: {
    den: 'sangrave', name: 'Lupharr, the Moonbound', level: 170, hp: 3900, dmg: 16, speed: 4.2, scale: 2.35, radius: 1.45,
    skills: {
      rake: blast(3.6, 3.8, 16, 9, 0.65, 0.5, 7),
      moonleap: blast(9.6, 4.6, 18, 12, 1.0, 0.65, 13.8, { min: 5.4, lunge: 9 }),
      howl: blast(0, 8.8, 11, 18, 1.2, 0.95, 8.4),
      frenzy: fan(2.5, 9.6, 0.55, 15, 8, 0.9, 0.85, 9),
      brokenchain: ring(3.5, 10.8, 15, 13, 1.05, 0.7, 10.4, { min: 3 }),
    },
  },
  larderthing: {
    den: 'sangrave', name: 'Gristle, the Stitched Larder', level: 178, hp: 4500, dmg: 16, speed: 2.9, scale: 2.45, radius: 1.85,
    skills: {
      slabchop: blast(4.9, 4.3, 18, 11, 0.95, 0.55, 8.6),
      // The hook goes out along the floor and brings back whoever it catches.
      meathook: line(2.4, 18.5, 15, -13, 1.1, 0.8, 17.5, { min: 4.5 }),
      retch: fan(3.3, 12.5, 0.46, 13, 6, 1.1, 0.95, 12),
      bellyflop: blast(6.4, 5.8, 18, 16, 1.15, 0.8, 11.6, { min: 2, lunge: 6 }),
      pantry: spots([[5, -2.6, 2.2], [5, 2.6, 2.2], [9, -5, 2.2], [9, 0, 2.2], [9, 5, 2.2], [13, -2.6, 2.2], [13, 2.6, 2.2]], 13, 8, 1.15, 0.65, 14, { min: 3 }),
    },
  },
  redhuntress: {
    den: 'sangrave', name: 'Rosaline Thorne, the Red Huntress', level: 186, hp: 3600, dmg: 16, speed: 3.7, scale: 1.72, radius: 0.95,
    skills: {
      bouquet: fan(1.7, 17, 0.24, 13, 7, 0.9, 0.55, 16, { n: 5 }),
      briarshot: line(2.8, 21.5, 16, 10, 1.05, 0.75, 20.5, { min: 4 }),
      roserain: spots([[4, 0, 2.1], [7, -3.6, 2.1], [7, 3.6, 2.1], [10.5, 0, 2.1], [10.5, -7, 2.1], [10.5, 7, 2.1], [14, -3.6, 2.1], [14, 3.6, 2.1]], 13, 6, 1.25, 0.7, 15.5, { min: 3 }),
      thicket: ring(3.4, 10, 14, 9, 1.1, 0.75, 9.6, { min: 2.6 }),
      callthepack: star(5, 2.5, 14.5, 15, 11, 1.15, 0.75, 13.5),
    },
  },
  bloodabbess: {
    den: 'sangrave', name: 'Abbess Marrowen, the Blood Abbess', level: 194, hp: 3800, dmg: 16, speed: 3.0, scale: 1.85, radius: 1.05,
    skills: {
      censer: blast(0, 5.6, 15, 13, 0.95, 0.65, 5.4),
      litany: line(2.8, 20, 16, 9, 1.15, 0.95, 19, { min: 5 }),
      communion: spots([[4.6, -3, 2.9], [4.6, 3, 2.9], [10, 0, 2.9], [-1, -7, 2.9], [-1, 7, 2.9]], 15, 8, 1.2, 0.75, 12.5),
      vesperbell: ring(4.6, 12.4, 13, 14, 1.25, 0.8, 12, { min: 4 }),
      ninewounds: star(9, 1.5, 12.5, 14, 7, 1.15, 0.65, 12),
    },
  },
  headsman: {
    den: 'sangrave', name: 'Mordrake, the Headsman', level: 202, hp: 4700, dmg: 17, speed: 3.0, scale: 2.2, radius: 1.45,
    skills: {
      thedrop: line(3.6, 10.5, 20, 8, 1.05, 0.55, 10),
      fullround: blast(0, 6.8, 16, 15, 1.0, 0.7, 6.6),
      gibbets: spots([[4.5, 0, 2.8], [9, -4.6, 2.8], [9, 4.6, 2.8], [0, -7, 2.8], [0, 7, 2.8]], 16, 9, 1.25, 0.65, 13.5, { min: 3 }),
      dragblock: fan(2.8, 13.5, 0.48, 15, 12, 1.0, 0.7, 13),
      // Hooks on chains, all round him, and he hauls on every one of them.
      rackchains: star(6, 1.8, 14.5, 14, -9, 1.1, 0.8, 13.6),
    },
  },
  maskedcount: {
    den: 'sangrave', name: 'Count Lucent Vey, the Masked Duellist', level: 210, hp: 3900, dmg: 17, speed: 4.0, scale: 1.75, radius: 0.95,
    skills: {
      flourish: fan(1.6, 10.5, 0.26, 15, 7, 0.8, 0.7, 10, { n: 5 }),
      compliment: line(2.2, 15.5, 17, 11, 0.75, 0.55, 14.6, { min: 5, lunge: 11 }),
      waltz: blast(4.4, 5.4, 15, 10, 0.95, 0.8, 9.4, { lunge: 4.5 }),
      everymask: spots([[3, -6.4, 2.8], [3, 6.4, 2.8], [11.4, 0, 2.8], [-5.6, 0, 2.8]], 15, 9, 1.1, 0.65, 13),
      lastbow: ring(3, 9.8, 14, 12, 1.1, 0.7, 9.4, { min: 2.4 }),
    },
  },
  chandelierwidow: {
    den: 'sangrave', name: 'Veshkara, the Chandelier Widow', level: 218, hp: 4200, dmg: 17, speed: 3.6, scale: 2.1, radius: 2.3, beast: true,
    skills: {
      kiss: blast(4.6, 3.6, 19, 7, 0.8, 0.5, 8),
      castweb: fan(3.2, 15.5, 0.4, 13, 5, 1.05, 0.75, 14.6),
      chandelier: blast(8.8, 5.2, 19, 13, 1.35, 0.65, 14, { min: 4.6 }),
      eightneedles: star(8, 1.7, 10.5, 15, 8, 0.95, 0.65, 10),
      candlebrood: spots([[5, 0, 2.1], [7.6, -4, 2.1], [7.6, 4, 2.1], [11, -1.8, 2.1], [11, 1.8, 2.1], [2.4, -6.6, 2.1], [2.4, 6.6, 2.1]], 14, 8, 1.2, 0.75, 13.5),
    },
  },
  belfryfiend: {
    den: 'sangrave', name: 'Noctharyx, the Belfry Fiend', level: 226, hp: 4500, dmg: 17, speed: 3.6, scale: 2.4, radius: 1.65,
    skills: {
      talons: blast(3.8, 3.8, 16, 10, 0.7, 0.5, 7.2),
      belldive: line(4.4, 17.5, 18, 14, 1.05, 0.7, 16.6, { min: 6, lunge: 11.5 }),
      toll: ring(3.5, 12, 15, 15, 1.25, 0.8, 11.6, { min: 3 }),
      stonegale: fan(3.5, 14.5, 0.46, 14, 18, 1.1, 0.9, 13.6),
      masonry: spots([[4.4, 0, 2.4], [8, -4.2, 2.4], [8, 4.2, 2.4], [12, 0, 2.4], [1, -7, 2.4], [1, 7, 2.4], [-5.5, 0, 2.4]], 15, 10, 1.25, 0.65, 14, { min: 2.6 }),
    },
  },
  undyinglord: {
    den: 'sangrave', name: 'Lord Vorkhail Sangrave, the Undying', level: 268, hp: 7300, dmg: 20, speed: 3.5, scale: 2.6, radius: 1.75, main: true,
    skills: {
      courtesy: blast(5.6, 4.9, 21, 12, 0.9, 0.55, 10),
      throughmist: line(4.2, 17.5, 20, 13, 0.95, 0.65, 16.6, { min: 7, lunge: 12 }),
      longtable: star(6, 2.4, 18, 19, 9, 1.2, 0.8, 16.6),
      letthemout: fan(2.5, 19, 0.3, 17, 10, 1.2, 0.9, 18, { n: 5 }),
      // Everything that bleeds comes to him.
      drink: ring(4.6, 14, 19, -15, 1.3, 0.85, 13.6, { min: 4 }),
    },
  },
  ...LOW_BOSSES,
  ...MID_BOSSES,
  ...GIDRA_BOSSES,
};

/**
 * The lesser creatures. `rig` is what they are built on: `man` (src/entities/pirates.js and its strokes) or the beasts'
 * own; `thrower` marks those who stand off and throw a bolt down a marked line.
 */
export const GRAND_MOBS = {
  brasssentinel: { den: 'orrery', name: 'Brass Sentinel', level: 108, hp: 940, dmg: 12, speed: 3.4, aggro: 15, scale: 1.5, radius: 0.85, rig: 'man', stroke: 'side' },
  starreader: { den: 'orrery', name: 'Lost Star-Reader', level: 110, hp: 720, dmg: 13, speed: 3.0, aggro: 17, scale: 1.42, radius: 0.75, rig: 'man', stroke: 'shot', thrower: true },
  springwinder: { den: 'orrery', name: 'The Winder', level: 122, hp: 1650, dmg: 14, speed: 2.9, aggro: 15, scale: 2.0, radius: 1.3, rig: 'man', stroke: 'overhead', heavy: true },
  clockhound: { den: 'orrery', name: 'Clockwork Hound', level: 105, hp: 620, dmg: 11, speed: 4.6, aggro: 18, scale: 1.25, radius: 0.85, rig: 'four' },
  cogmite: { den: 'orrery', name: 'Cogmite', level: 100, hp: 400, dmg: 10, speed: 4.1, aggro: 13, scale: 0.8, radius: 0.75, rig: 'many' },
  palefootman: { den: 'sangrave', name: 'Sangrave Footman', level: 112, hp: 960, dmg: 12, speed: 3.5, aggro: 15, scale: 1.46, radius: 0.8, rig: 'man', stroke: 'side' },
  redhandmaid: { den: 'sangrave', name: 'Crimson Handmaid', level: 114, hp: 740, dmg: 13, speed: 3.1, aggro: 17, scale: 1.42, radius: 0.75, rig: 'man', stroke: 'shot', thrower: true },
  castlehalberd: { den: 'sangrave', name: 'Castle Halberdier', level: 126, hp: 1750, dmg: 15, speed: 3.0, aggro: 15, scale: 1.9, radius: 1.15, rig: 'man', stroke: 'overhead', heavy: true },
  kennelhound: { den: 'sangrave', name: 'Kennel Hound', level: 108, hp: 640, dmg: 12, speed: 4.8, aggro: 18, scale: 1.25, radius: 0.85, rig: 'four' },
  candlecrawler: { den: 'sangrave', name: 'Candle Crawler', level: 104, hp: 420, dmg: 10, speed: 4.2, aggro: 13, scale: 0.8, radius: 0.75, rig: 'many' },
  ...LOW_MOBS,
  ...MID_MOBS,
  ...GIDRA_MOBS,
};

/** Seconds between attacks and how much shorter a windup is below half health, for the nine and for the master. */
export const GRAND_COOLDOWN = { calm: [1.5, 2.4], enraged: [0.8, 1.35] };
export const MASTER_COOLDOWN = { calm: [1.3, 2.1], enraged: [0.6, 1.1] };
export const GRAND_RAGE = 1.25;
export const MASTER_RAGE = 1.3;

/** Seconds until each stands again: a master, one of the nine (with its household), and the rest. */
export const GRAND_RESPAWN = { main: 300, nine: 900, mob: 240 };
/** And in a raid, which takes the better part of an hour: nobody is back while the group is still on its way to the end. */
export const RAID_RESPAWN = 2700;

/** The way on out of each hall and who holds it shut: [crew or crews, from, to, half the way's width]. */
const HOUSE_IDS = CAS_DENS.orrery.rooms.slice(2, 11).map((r) => r.id);
export const ORRERY = denKit(CAS_DENS.orrery, 'sunwyrm', [
  ...HOUSE_IDS.map((id, k) => [k + 1, id, k < 8 ? `gallery${k + 2}` : 'escapement', 3.4]),
  [10, 'escapement', 'sun', 3.8],
], ringOf('sunwyrm'));
export const SANGRAVE = denKit(CAS_DENS.sangrave, 'undyinglord', [
  [1, 'barbican', 'ward', 3.8],
  [[2, 3], 'ward', 'garden', 3.8],
  [[4, 5, 6], 'garden', 'hall', 3.8],
  [[7, 8], 'hall', 'belfry', 3.8],
  [9, 'belfry', 'throne', 4],
], ringOf('undyinglord'));
/** Those that say in their own row who holds which way (`wards`, src/data/lowDens.js). */
const lowKit = (id, boss) => denKit(CAS_DENS[id], boss, CAS_DENS[id].wards, ringOf(boss));
export const RIMEWAKE = lowKit('rimewake', 'rimejarl');
export const CISTERN = lowKit('drycistern', 'viperqueen');
export const UNDERCAP = lowKit('undercap', 'bolete');
export const SQUIBWORKS = lowKit('squibworks', 'bangbottle');
export const CARNIVAL_KIT = lowKit('carnival', 'ringmaster');
export const STORYBOOK_KIT = lowKit('storybook', 'unfinished');
export const PRISMVAULT = lowKit('prismvault', 'vaelith');
export const JADECOURT = lowKit('jadecourt', 'oruyen');
export const BONECHOIR = lowKit('bonechoir', 'karthoum');
export const GRAND_KITS_BY_DEN = {
  orrery: ORRERY, sangrave: SANGRAVE, rimewake: RIMEWAKE, drycistern: CISTERN, undercap: UNDERCAP, squibworks: SQUIBWORKS,
  carnival: CARNIVAL_KIT, storybook: STORYBOOK_KIT, prismvault: PRISMVAULT, jadecourt: JADECOURT, bonechoir: BONECHOIR,
};

function ringOf(type) {
  const [room, dx, dz, r] = CAS_DENS[GRAND_BOSSES[type].den].rings[type];
  return { room, dx, dz, r };
}
/** The ground a boss keeps to, in world coordinates. */
function ringAt(type) {
  const den = CAS_DENS[GRAND_BOSSES[type].den];
  const { room, dx, dz, r } = ringOf(type);
  const R = den.rooms.find((q) => q.id === room);
  return { x: den.ox + R.x + dx, z: den.oz + R.z + dz, r };
}

export const GRAND_TYPES = Object.keys(GRAND_BOSSES);
export const GRAND_MASTERS = GRAND_TYPES.filter((t) => GRAND_BOSSES[t].main);
export const GRAND_NINE = GRAND_TYPES.filter((t) => !GRAND_BOSSES[t].main);
export const GRAND_MOB_TYPES = Object.keys(GRAND_MOBS);
export const GRAND_THROWERS = GRAND_MOB_TYPES.filter((t) => GRAND_MOBS[t].thrower);
/** Which of the two a creature belongs to, or undefined. */
export const grandDenOf = (type) => (GRAND_BOSSES[type] || GRAND_MOBS[type])?.den;

/**
 * Everything the brains need of each boss, by type: its attacks and what they reach (`bossKit`), its rests, its ground
 * and how fast it goes. World 1 runs them on the brain every area boss shares (server/world.js tickAreaBoss); the
 * client shows them (src/entities/areaBossAI.js).
 */
export const GRAND_KITS = Object.fromEntries(GRAND_TYPES.map((type) => {
  const B = GRAND_BOSSES[type];
  const kit = bossKit(B.skills);
  return [type, { ...kit, kit, cooldown: B.main ? MASTER_COOLDOWN : GRAND_COOLDOWN, rage: B.main ? MASTER_RAGE : GRAND_RAGE, ring: ringAt(type), speed: B.speed }];
}));
/** Every state any of them can be in while it winds up or strikes. */
export const GRAND_STATES = new Set(GRAND_TYPES.flatMap((t) => [...GRAND_KITS[t].states]));

/** What World 1 knows of each (server/content.js STATS). */
export const GRAND_STATS = Object.fromEntries([
  ...GRAND_TYPES.map((t) => {
    const { name, level, hp, dmg, speed, main } = GRAND_BOSSES[t];
    return [t, { name, level, hp, dmg, speed, aggro: main ? 32 : 19, respawn: GIDRA_BOSSES[t] ? RAID_RESPAWN : main ? GRAND_RESPAWN.main : LOW_BOSSES[t] || MID_BOSSES[t] ? GRAND_RESPAWN.mob : GRAND_RESPAWN.nine }];
  }),
  ...GRAND_MOB_TYPES.map((t) => {
    const { name, level, hp, dmg, speed, aggro } = GRAND_MOBS[t];
    return [t, { name, level, hp, dmg, speed, aggro, respawn: GIDRA_MOBS[t] ? RAID_RESPAWN : GRAND_RESPAWN.mob }];
  }),
]);

/** How large each stands and how much ground it takes up. */
export const GRAND_SCALE = Object.fromEntries([...GRAND_TYPES, ...GRAND_MOB_TYPES].map((t) => [t, (GRAND_BOSSES[t] || GRAND_MOBS[t]).scale]));
export const GRAND_BODY = Object.fromEntries([...GRAND_TYPES, ...GRAND_MOB_TYPES].map((t) => [t, (GRAND_BOSSES[t] || GRAND_MOBS[t]).radius]));
/** Those too heavy to be knocked out of a blow, and slow to turn. */
export const GRAND_HEAVY = [...GRAND_TYPES, ...GRAND_MOB_TYPES.filter((t) => GRAND_MOBS[t].heavy)];

/** The marks a screen draws for the bolts of the Star-Reader and the Handmaid (World 1 runs them on the fel bolt's clock). */
export const STAR_BOLT = { markWidth: 1.4, markLength: 10 };
export const BLOOD_BOLT = { markWidth: 1.4, markLength: 10 };
