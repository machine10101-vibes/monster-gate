/**
 * Who holds Gidra's three raids (src/data/gidraDens.js), each of them the dream of one of the continent's sleeping heads:
 * eight bosses to a raid and the guards of its halls. Rows of the same two tables as every other grand instance's
 * (src/data/grandBosses.js, which says what each entry means), with the health and the weight of something made for ten
 * hunters at a time (src/data/raids.js says what more than ten add to it). Ten hunters of level 99 in good gear take about 6,000
 * off a boss in a second, running about included: seven of a raid's bosses stand about two minutes of that, and its master four or five.
 */
import { blast, fan, line, rain, ring, spots, star } from './bossShapes.js';

/** The Prism Vault's colours: lilac stone, glass, and every colour white light comes apart into. */
export const PRISM = {
  white: 0xffffff, glass: 0xcfc4ff, glassHi: 0xf3eeff, glassDeep: 0x5a4a9a, lilac: 0xa99ae0, violet: 0x8a5af0, violetDeep: 0x35206e, rose: 0xff7ac8, amber: 0xffc45a, lime: 0xa6f07a, aqua: 0x5ae8f0, blue: 0x5a8cff,
  stone: 0x5c5474, stoneHi: 0x8e84a8, stoneDeep: 0x2a2440, silver: 0xbcc0d4, silverDeep: 0x5c6078, dark: 0x16122a, dust: 0xc8c0e0,
};
/** The Jade Court's: jade, vermilion, old gold and cloud. */
export const JADE = {
  white: 0xfffaee, jade: 0x4fae84, jadeHi: 0xa8ecc8, jadeDeep: 0x1e5a44, glow: 0x7affc0, glowHi: 0xe0fff0, red: 0xb8322a, redHi: 0xee6a4a, redDeep: 0x5c1414, gold: 0xe0aa44, goldHi: 0xffe49a, goldDeep: 0x7a5218,
  bronze: 0x8a6a3c, bronzeHi: 0xc8a468, bronzeDeep: 0x46341c, cloud: 0xeef4f8, sky: 0x8ac4f0, peach: 0xffb89a, petal: 0xf7a8c0, ink: 0x1c1a20, stone: 0x8a9088, stoneDeep: 0x444a46, wood: 0x6a3a26, incense: 0xd8d0c0,
};
/** The Bone Choir's: drowned bone, coral, kelp and the cold light things make for themselves in the deep. */
export const REEF = {
  white: 0xf4fff8, bone: 0xdcd0ac, boneHi: 0xfaf2d8, boneDeep: 0x7a6c4c, coral: 0xe0705a, coralHi: 0xffae94, coralDeep: 0x7a2c2c, glow: 0x4af0d8, glowHi: 0xd0fff6, glowDeep: 0x147a80, kelp: 0x4a6a34, kelpDeep: 0x243a20,
  sea: 0x1e6a8a, seaHi: 0x6ac4dc, seaDeep: 0x0c2a40, pearl: 0xf0e4ee, shell: 0xc89a78, shellDeep: 0x5e4032, ink: 0x10141e, rust: 0x8a5234, brass: 0xa88a4a, foam: 0xe0f4f4, violet: 0x8a6ac8,
};

const BOSSES = {
  // ------------------------------------------------------------------------------------------ the Prism Vault
  splithound: {
    den: 'prismvault', name: 'Glint, the Split Hound', level: 343, hp: 418000, dmg: 20, speed: 4.6, scale: 1.9, radius: 1.9, beast: true,
    skills: {
      snapglass: blast(4.4, 3.8, 21, 12, 0.85, 0.5, 7.4),
      splitrun: fan(3.2, 18, 0.5, 20, 15, 1.15, 0.7, 17, { min: 6, lunge: 11 }),
      howlprism: ring(4.2, 13, 19, 12, 1.25, 0.7, 12, { min: 3 }),
      shakeshards: rain(8, 2.3, 8.6, 18, 8, 1.3, 0.65, 13),
      tailwheel: blast(0, 6.4, 20, 15, 0.95, 0.6, 6.2),
    },
  },
  geodeback: {
    den: 'prismvault', name: 'Old Geodeback', level: 344, hp: 500000, dmg: 21, speed: 2.9, scale: 2.1, radius: 2.5, beast: true,
    skills: {
      clawpress: blast(5.4, 4.4, 24, 14, 1.05, 0.55, 9),
      sidescuttle: line(6, 18, 22, 17, 1.25, 0.7, 17, { min: 6, lunge: 11 }),
      shellspin: blast(0, 7.6, 21, 17, 1.2, 0.9, 7.4),
      geodeburst: star(8, 2, 16, 19, 10, 1.4, 0.75, 15),
      crystalcrop: spots([[6, 0, 2.7], [9.5, -4.5, 2.7], [9.5, 4.5, 2.7], [13.5, 0, 2.7], [3, -8, 2.7], [3, 8, 2.7], [-5, 0, 2.7]], 19, 8, 1.4, 0.65, 15),
    },
  },
  lensbearer: {
    den: 'prismvault', name: 'The Lensbearer', level: 345, hp: 459000, dmg: 21, speed: 3.0, scale: 2.3, radius: 1.6,
    skills: {
      burningglass: line(3.2, 26, 24, 10, 1.3, 1.0, 25, { min: 5 }),
      lensdrop: blast(5.2, 4.8, 24, 15, 1.1, 0.6, 9),
      sevencolours: fan(2, 20, 0.28, 19, 9, 1.25, 0.8, 19, { n: 7 }),
      dazzle: ring(5, 15, 19, 11, 1.3, 0.7, 14, { min: 3.6 }),
      wheelinglight: star(4, 2.8, 17, 20, 11, 1.3, 0.85, 16),
    },
  },
  glasswing: {
    den: 'prismvault', name: 'Ysolune Glasswing', level: 346, hp: 427000, dmg: 20, speed: 4.0, scale: 2.0, radius: 1.5, beast: true,
    skills: {
      wingbuffet: fan(3.6, 15, 0.55, 20, 18, 1.0, 0.65, 14),
      scaledust: rain(10, 2.1, 10, 18, 6, 1.35, 0.8, 15),
      needledive: line(3.4, 21, 23, 14, 1.05, 0.6, 20, { min: 7, lunge: 14 }),
      prismspiral: star(6, 2, 16, 19, 9, 1.25, 0.8, 15),
      mothlight: blast(0, 7.2, 21, -9, 1.2, 0.7, 11),
    },
  },
  hollowecho: {
    den: 'prismvault', name: 'The Hollow Echo', level: 347, hp: 472000, dmg: 22, speed: 3.9, scale: 2.1, radius: 1.2,
    skills: {
      firstcut: blast(4.4, 4.4, 23, 12, 0.85, 0.5, 8),
      echocut: fan(3, 16, 0.62, 21, 12, 1.05, 0.65, 15),
      mirrorlunge: line(3.4, 20, 24, 15, 1.0, 0.6, 19, { min: 6, lunge: 13 }),
      shieldring: ring(4, 12.5, 20, 15, 1.1, 0.65, 11.5, { min: 2.8 }),
      answeringblades: star(4, 2.6, 15, 21, 11, 1.15, 0.7, 14),
    },
  },
  veinworm: {
    den: 'prismvault', name: 'Veinmaw, the Seam Worm', level: 348, hp: 526000, dmg: 22, speed: 3.3, scale: 2.2, radius: 2.3, beast: true,
    skills: {
      swallow: blast(6, 4.6, 26, -12, 1.15, 0.6, 10),
      seamburst: line(5, 23, 23, 16, 1.25, 0.75, 22, { min: 6, lunge: 9 }),
      coilcrush: blast(0, 7.8, 22, 14, 1.15, 0.7, 7.6),
      gravelspit: fan(3, 19, 0.42, 20, 11, 1.15, 0.75, 18, { n: 5 }),
      understone: rain(7, 3, 9, 21, 10, 1.45, 0.75, 14),
    },
  },
  candelabrum: {
    den: 'prismvault', name: 'The Thousand-Light', level: 349, hp: 486000, dmg: 22, speed: 3.1, scale: 2.2, radius: 2.0, beast: true,
    skills: {
      armsweep: blast(0, 8, 22, 15, 1.1, 0.7, 7.8),
      hotwax: spots([[5, 0, 2.8], [8.5, -5, 2.8], [8.5, 5, 2.8], [0, -9, 2.8], [0, 9, 2.8], [-8, 0, 2.8], [13, 0, 2.8]], 21, 7, 1.35, 0.8, 15),
      snufflight: ring(5, 17, 21, 13, 1.35, 0.75, 16, { min: 3.6 }),
      spokesoflight: star(8, 2.2, 19, 21, 10, 1.35, 0.9, 18),
      dropchain: blast(7.5, 5, 25, 15, 1.1, 0.55, 12.5, { min: 3 }),
    },
  },
  vaelith: {
    den: 'prismvault', name: 'Vaelith, the Dream of the First Head', level: 350, hp: 992000, dmg: 24, speed: 3.7, scale: 2.7, radius: 3.4, main: true, beast: true,
    skills: {
      prismbreath: fan(4.4, 27, 0.3, 25, 14, 1.35, 1.1, 26, { n: 5, min: 4 }),
      facetclaw: blast(7, 5.6, 27, 15, 0.95, 0.55, 12),
      tailcomet: blast(-7, 6.4, 25, 20, 0.9, 0.55, 11),
      wingshatter: ring(6, 20, 23, 17, 1.35, 0.75, 19, { min: 4 }),
      thousandfold: star(10, 2.4, 25, 24, 12, 1.4, 1.0, 24, { rage: true }),
      glassrain: rain(9, 3.2, 12, 23, 9, 1.45, 0.8, 20),
    },
  },
  // ------------------------------------------------------------------------------------------ the Jade Court
  thresholdlion: {
    den: 'jadecourt', name: 'Old Threshold, the Gate Lion', level: 343, hp: 446000, dmg: 20, speed: 4.0, scale: 2.0, radius: 2.1, beast: true,
    skills: {
      pawstamp: blast(4.8, 4.2, 22, 14, 0.95, 0.5, 8.4),
      pearlroll: line(4.4, 22.4, 22, 17, 1.15, 0.8, 21, { min: 6 }),
      gateroar: fan(4, 15, 0.5, 19, 19, 1.2, 0.75, 14),
      manewhirl: blast(0, 6.8, 20, 14, 1.0, 0.65, 6.6),
      threebounds: spots([[5, 0, 3.4], [11, 0, 3.8], [17, 0, 4.2]], 22, 13, 1.25, 0.8, 19, { min: 5, lunge: 13 }),
    },
  },
  brotherkettle: {
    den: 'jadecourt', name: 'Brother Kettle', level: 344, hp: 500000, dmg: 20, speed: 2.9, scale: 2.1, radius: 2.0,
    skills: {
      bellybump: blast(3.4, 4.6, 22, 20, 0.9, 0.5, 7.4, { lunge: 3 }),
      scaldingpour: fan(3, 15, 0.45, 20, 9, 1.2, 0.85, 14, { n: 5 }),
      steamskirt: ring(4, 13, 19, 12, 1.2, 0.7, 12, { min: 3 }),
      ninecups: rain(9, 2.2, 8.5, 19, 7, 1.3, 0.7, 13),
      kettleswing: blast(0, 7.4, 23, 18, 1.15, 0.65, 7.2),
    },
  },
  whitefeather: {
    den: 'jadecourt', name: 'Lady Whitefeather, the Crane Dancer', level: 345, hp: 421000, dmg: 21, speed: 4.3, scale: 2.0, radius: 1.2,
    skills: {
      beakthrust: line(2.6, 19, 24, 12, 0.85, 0.5, 18, { min: 5, lunge: 12 }),
      fanstorm: fan(3.4, 16, 0.5, 20, 15, 1.05, 0.7, 15),
      onelegged: blast(0, 6.6, 21, 13, 0.95, 0.65, 6.4),
      featherfall: rain(8, 2.2, 10.5, 19, 7, 1.3, 0.75, 15),
      pairedwings: star(4, 4, 13, 21, 14, 1.1, 0.65, 12),
    },
  },
  greatbell: {
    den: 'jadecourt', name: 'Abbot Greatbell', level: 346, hp: 540000, dmg: 22, speed: 2.7, scale: 2.2, radius: 2.2,
    skills: {
      firsttoll: ring(3.6, 11, 21, 15, 1.15, 0.6, 10.5, { min: 0 }),
      longtoll: ring(8, 20, 21, 13, 1.4, 0.8, 19, { min: 6 }),
      clapperfist: blast(5.4, 4.6, 26, 16, 1.0, 0.5, 9.4),
      bellfall: blast(9, 5.4, 26, 18, 1.35, 0.6, 14.5, { min: 5, lunge: 9 }),
      sutraband: star(6, 2.2, 17, 20, 9, 1.3, 0.8, 16),
    },
  },
  koiempress: {
    den: 'jadecourt', name: 'The Koi Empress', level: 347, hp: 464000, dmg: 21, speed: 3.9, scale: 2.2, radius: 2.2, beast: true,
    skills: {
      tailslap: blast(-5.4, 5.2, 24, 19, 0.85, 0.5, 9),
      leapthegate: blast(12, 6, 25, 17, 1.35, 0.7, 17, { min: 6, lunge: 12 }),
      bubblecourt: rain(9, 2.6, 9.5, 20, 8, 1.35, 0.8, 15),
      silkcurrent: line(5.6, 23, 21, 18, 1.15, 0.9, 22, { min: 5 }),
      goldenwhirl: blast(0, 8, 21, -10, 1.2, 0.85, 12),
    },
  },
  ninefold: {
    den: 'jadecourt', name: 'General Ninefold', level: 348, hp: 526000, dmg: 23, speed: 3.6, scale: 2.2, radius: 1.5,
    skills: {
      glaivecrescent: blast(3.8, 6, 24, 14, 0.9, 0.5, 9),
      fourarms: star(4, 3.4, 14, 23, 12, 1.05, 0.65, 13),
      bannercharge: line(4.6, 23, 25, 18, 1.05, 0.65, 22, { min: 7, lunge: 15 }),
      volleyorder: spots([[7, -6, 2.6], [7, 0, 2.6], [7, 6, 2.6], [12, -6, 2.6], [12, 0, 2.6], [12, 6, 2.6], [17, -3, 2.6], [17, 3, 2.6]], 21, 8, 1.35, 0.7, 19, { min: 4 }),
      drumstep: ring(4.4, 14, 21, 14, 1.15, 0.65, 13, { min: 3 }),
    },
  },
  peachstone: {
    den: 'jadecourt', name: 'Grandfather Peachstone', level: 349, hp: 502000, dmg: 22, speed: 4.2, scale: 2.2, radius: 1.7, beast: true,
    skills: {
      staffdrop: line(3.4, 17, 26, 13, 0.95, 0.5, 16),
      staffwheel: blast(0, 7.6, 22, 17, 1.0, 0.7, 7.4),
      cloudvault: blast(10, 5.6, 25, 16, 1.2, 0.6, 15.5, { min: 5, lunge: 10 }),
      peachtoss: rain(6, 3, 9.5, 21, 10, 1.3, 0.7, 15),
      knucklequake: fan(3.6, 18, 0.42, 21, 15, 1.1, 0.7, 17),
    },
  },
  oruyen: {
    den: 'jadecourt', name: 'Oruyen, the Dream of the Second Head', level: 350, hp: 992000, dmg: 24, speed: 4.0, scale: 2.6, radius: 3.0, main: true, beast: true,
    skills: {
      riverbreath: line(7, 29.4, 26, 19, 1.3, 1.1, 27, { min: 4 }),
      pearlstrike: blast(7, 5.4, 27, 14, 0.9, 0.5, 11.5),
      coilofclouds: ring(6, 18, 23, 15, 1.25, 0.8, 17, { min: 4 }),
      stormwhiskers: fan(2.8, 25, 0.26, 23, 11, 1.25, 0.85, 24, { n: 7, min: 4 }),
      skydive: blast(14, 7.4, 27, 19, 1.45, 0.75, 21, { min: 8, lunge: 14 }),
      ninerivers: star(9, 3, 25, 24, 13, 1.45, 1.0, 24, { rage: true }),
    },
  },
  // ------------------------------------------------------------------------------------------ the Bone Choir
  tollkeeper: {
    den: 'bonechoir', name: 'Barnabas Toll, the Drowned Sexton', level: 343, hp: 446000, dmg: 21, speed: 3.3, scale: 2.1, radius: 1.5,
    skills: {
      anchorfall: blast(5.2, 4.4, 24, 14, 1.0, 0.5, 9),
      chainsweep: blast(0, 9, 21, 15, 1.1, 0.7, 7.4),
      anchorcast: line(3.4, 21, 23, -12, 1.15, 0.7, 20, { min: 6 }),
      bilgeflood: fan(4, 16, 0.5, 19, 16, 1.2, 0.8, 15),
      graveknell: ring(4.4, 14, 20, 11, 1.2, 0.65, 13, { min: 3 }),
    },
  },
  lanternjaw: {
    den: 'bonechoir', name: 'Lanternjaw', level: 344, hp: 481000, dmg: 21, speed: 3.6, scale: 2.1, radius: 2.3, beast: true,
    skills: {
      gulp: blast(5.4, 4.6, 26, -13, 1.05, 0.5, 9.4),
      luresway: fan(2.6, 18, 0.36, 19, 8, 1.2, 0.8, 17, { n: 5 }),
      bellyslide: line(5.6, 21, 23, 18, 1.15, 0.7, 20, { min: 6, lunge: 13 }),
      finstomp: blast(0, 7, 21, 15, 1.0, 0.55, 6.8),
      drownedlights: rain(8, 2.4, 9.5, 19, 7, 1.35, 0.75, 14),
    },
  },
  sisterveil: {
    den: 'bonechoir', name: 'Sister Veil', level: 345, hp: 432000, dmg: 20, speed: 3.2, scale: 2.2, radius: 1.8, beast: true,
    skills: {
      stingingtrain: blast(0, 7.4, 21, 9, 1.05, 0.75, 7.2),
      thinthreads: star(10, 1.5, 17, 18, 7, 1.25, 0.85, 16),
      pulse: ring(4.6, 14.5, 20, 16, 1.2, 0.65, 13.5, { min: 3 }),
      benediction: spots([[6, 0, 3], [11, 0, 3], [8.5, -5.5, 3], [8.5, 5.5, 3], [16, 0, 3]], 21, 8, 1.3, 0.75, 17, { min: 3.6 }),
      undertow: fan(4.4, 16, 0.5, 19, -11, 1.25, 0.8, 15),
    },
  },
  bonecantor: {
    den: 'bonechoir', name: 'The Bone Cantor', level: 346, hp: 464000, dmg: 21, speed: 3.1, scale: 2.2, radius: 1.5,
    skills: {
      lownote: ring(3.8, 12, 20, 14, 1.15, 0.65, 11.5, { min: 2.6 }),
      highnote: line(2.8, 25, 24, 10, 1.1, 0.8, 24, { min: 5 }),
      chordofribs: fan(2.4, 19, 0.24, 20, 10, 1.25, 0.8, 18, { n: 7 }),
      pipefall: rain(7, 2.6, 8.8, 20, 9, 1.35, 0.7, 14),
      crozier: blast(4.4, 4.8, 24, 14, 0.95, 0.5, 8.6),
    },
  },
  reefboxer: {
    den: 'bonechoir', name: 'Knuckles, the Reef Boxer', level: 347, hp: 508000, dmg: 23, speed: 4.1, scale: 2.0, radius: 2.0, beast: true,
    skills: {
      onetwo: blast(5, 3.8, 25, 15, 0.7, 0.45, 8),
      cavitation: line(3.6, 18, 24, 17, 0.9, 0.5, 17),
      bodyblow: blast(7, 4.8, 26, 19, 1.0, 0.5, 11, { lunge: 5 }),
      tailfan: fan(3.8, 14, 0.5, 20, 15, 1.0, 0.65, 13),
      roundbell: ring(4, 13, 21, 12, 1.1, 0.6, 12, { min: 2.8 }),
    },
  },
  nautilarch: {
    den: 'bonechoir', name: 'The Old Nautilarch', level: 348, hp: 554000, dmg: 22, speed: 3.0, scale: 2.3, radius: 2.5, beast: true,
    skills: {
      tentaclelash: fan(3.2, 16, 0.42, 22, 11, 1.05, 0.7, 15, { n: 5 }),
      shellbarge: line(6.4, 22, 24, 19, 1.25, 0.7, 21, { min: 7, lunge: 14 }),
      inkcloud: blast(6, 7, 20, 8, 1.2, 0.9, 12),
      goldenspiral: spots([[4, 0, 2.2], [5.5, 4.5, 2.4], [1.5, 9, 2.7], [-6, 9, 3], [-11.5, 1.5, 3.4], [-7, -9, 3.8], [6, -11, 4.2]], 22, 10, 1.4, 0.9, 16),
      jetpulse: ring(5, 15, 21, 18, 1.15, 0.65, 14, { min: 3.4 }),
    },
  },
  longmarrow: {
    den: 'bonechoir', name: 'Long Marrow', level: 349, hp: 518000, dmg: 23, speed: 4.1, scale: 2.2, radius: 2.1, beast: true,
    skills: {
      ribsnap: blast(5.6, 4.4, 26, 12, 0.85, 0.5, 9.6),
      spinelash: blast(0, 8.2, 22, 17, 1.1, 0.7, 8),
      threadtheneedle: line(4, 25, 25, 16, 1.1, 0.7, 24, { min: 7, lunge: 17 }),
      vertebrae: rain(10, 2.3, 10.5, 21, 9, 1.35, 0.75, 16),
      coldlight: fan(3, 20, 0.34, 21, 10, 1.15, 0.8, 19, { n: 5 }),
    },
  },
  karthoum: {
    den: 'bonechoir', name: 'Karthoum, the Dream of the Fourth Head', level: 350, hp: 1024000, dmg: 24, speed: 3.3, scale: 2.7, radius: 3.6, main: true, beast: true,
    skills: {
      fivebites: fan(4.2, 16, 0.5, 26, 13, 1.1, 0.7, 15, { n: 5 }),
      tidebreath: line(7.6, 28, 26, 20, 1.35, 1.1, 27, { min: 5 }),
      bonequake: ring(5.6, 19, 24, 16, 1.3, 0.7, 18, { min: 4 }),
      drownedchorus: star(5, 4.2, 25, 25, 13, 1.4, 1.0, 24),
      whirlpool: blast(0, 12, 23, -14, 1.45, 1.0, 18),
      fallingribs: rain(12, 2.8, 13.5, 24, 9, 1.45, 0.8, 21, { rage: true }),
    },
  },
};

/**
 * How much heavier a raid boss's blows are than what is written beside them, which is on the scale of every other instance's: there are two hunters
 * here who do nothing but mend. At level 350 a blow takes about an eighth of somebody in full plate, and a quarter of a mage who stood where they stood.
 */
const WEIGHT = 2;
const heavier = ({ skills, dmg, ...b }) => ({ ...b, dmg: dmg * WEIGHT, skills: Object.fromEntries(Object.entries(skills).map(([id, s]) => [id, { ...s, dmg: s.dmg * WEIGHT }])) });
export const GIDRA_BOSSES = Object.fromEntries(Object.entries(BOSSES).map(([type, b]) => [type, heavier(b)]));

/** The guards. Every raid has four kinds: who stands in line, who throws from behind it, who runs at the heels, and who breaks doors. */
export const GIDRA_MOBS = {
  prismguard: { den: 'prismvault', name: 'Prism Sentry', level: 336, hp: 36000, dmg: 15, speed: 3.6, aggro: 15, scale: 1.55, radius: 0.9, rig: 'puppet' },
  lightcaller: { den: 'prismvault', name: 'Caller of Colours', level: 337, hp: 27000, dmg: 16, speed: 3.1, aggro: 17, scale: 1.5, radius: 0.8, rig: 'puppet', thrower: true },
  shardling: { den: 'prismvault', name: 'Shardling', level: 334, hp: 19000, dmg: 13, speed: 4.6, aggro: 15, scale: 1.1, radius: 0.9, rig: 'puppet' },
  geodon: { den: 'prismvault', name: 'Geode Breaker', level: 340, hp: 74000, dmg: 18, speed: 2.9, aggro: 15, scale: 2.0, radius: 1.5, rig: 'puppet', heavy: true },
  jadehalberd: { den: 'jadecourt', name: 'Jade Halberdier', level: 336, hp: 37000, dmg: 15, speed: 3.6, aggro: 15, scale: 1.6, radius: 0.9, rig: 'puppet' },
  incensenovice: { den: 'jadecourt', name: 'Incense Novice', level: 337, hp: 27000, dmg: 16, speed: 3.2, aggro: 17, scale: 1.5, radius: 0.8, rig: 'puppet', thrower: true },
  liondog: { den: 'jadecourt', name: 'Lion-Dog', level: 335, hp: 23000, dmg: 14, speed: 4.9, aggro: 18, scale: 1.3, radius: 1.0, rig: 'puppet' },
  doorguardian: { den: 'jadecourt', name: 'Door Guardian', level: 340, hp: 77000, dmg: 18, speed: 2.9, aggro: 15, scale: 2.1, radius: 1.5, rig: 'puppet', heavy: true },
  coralwarden: { den: 'bonechoir', name: 'Coral Warden', level: 336, hp: 37000, dmg: 15, speed: 3.5, aggro: 15, scale: 1.6, radius: 0.9, rig: 'puppet' },
  drownedsinger: { den: 'bonechoir', name: 'Drowned Singer', level: 337, hp: 27000, dmg: 16, speed: 3.1, aggro: 17, scale: 1.5, radius: 0.8, rig: 'puppet', thrower: true },
  reefcrawler: { den: 'bonechoir', name: 'Reef Crawler', level: 334, hp: 21000, dmg: 14, speed: 4.4, aggro: 15, scale: 1.3, radius: 1.1, rig: 'puppet' },
  sharkhulk: { den: 'bonechoir', name: 'Undertow Hulk', level: 340, hp: 76000, dmg: 18, speed: 3.1, aggro: 15, scale: 2.1, radius: 1.5, rig: 'puppet', heavy: true },
};
