/**
 * Who holds Casindora's two instances for hunters in their middle years (src/data/midCasDens.js): the company of the
 * Midnight Carnival and the cast of the Unwritten Tale. Rows of the same two tables as the grand instances'
 * (src/data/grandBosses.js, which says what each entry means and joins these to its own). Each of the ten bosses also has
 * a signature attack (src/data/bossSpecials.js).
 */
import { blast, fan, line, rain, ring, spots, star } from './bossShapes.js';

/** The Carnival's colours: plum night, old red and cream canvas, gilt, and bulbs, a third of them out. */
export const CARNIVAL = {
  white: 0xfff4dc, bulb: 0xffc860, bulbHi: 0xfff0b8, bulbDeep: 0xb86a1c, moon: 0xb8d8ff, moonHi: 0xeaf6ff, moonDeep: 0x3a5aa0, magenta: 0xff4a9a, teal: 0x3ad8c8,
  red: 0xa82830, redHi: 0xd8585a, redDeep: 0x5a141c, cream: 0xe0d0a8, creamDeep: 0xa48e64, plum: 0x4a2a5c, plumHi: 0x7c5094, plumDeep: 0x241430, gilt: 0xc89438, giltHi: 0xffd880, giltDeep: 0x6c481a,
  night: 0x1a1626, iron: 0x4c4a54, ironHi: 0x8e8c98, wood: 0x7a5638, woodDeep: 0x3e2a1c, skin: 0xc8946c, greasepaint: 0xe8e0d4, fur: 0x6a4630, furHi: 0x9c7048, furDeep: 0x38241a, teak: 0x5a3a2a, tin: 0xa09a90,
};
/** The Tale's: paper, ink, sealing wax, and the one red pencil. */
export const TALE = {
  white: 0xfffcf0, paper: 0xe8dcc0, paperHi: 0xfff6e0, paperDeep: 0xb09a72, edge: 0x8a7450, ink: 0x1a1c2c, inkHi: 0x3e4468, inkDeep: 0x0c0c16, blue: 0x3a5ab8, blueHi: 0x8ab0ff, wash: 0x7a90b8,
  wax: 0xa0282c, waxHi: 0xe0605a, waxDeep: 0x58141a, pencil: 0xd83a30, graphite: 0x5c5c64, graphiteHi: 0x9a9aa4, gold: 0xc8a048, goldHi: 0xffe090, goldDeep: 0x6e521e, leather: 0x6a4028, leatherHi: 0x9c6844, leatherDeep: 0x341e14,
  ribbon: 0x8a2848, leaf: 0x6a8a5a, leafDeep: 0x38502e, sky: 0xa8c8e8, candle: 0xffc060, hare: 0xa88458, hareHi: 0xd8bc90, shell: 0xb07a50, flesh: 0xb8a080,
};

export const MID_BOSSES = {
  // ------------------------------------------------------------------------------------------ the Midnight Carnival
  strongman: {
    den: 'carnival', name: 'The Great Bolo, Strongest Man Alive', level: 59, hp: 2600, dmg: 12, speed: 3.1, scale: 1.95, radius: 1.3,
    skills: {
      barbelldrop: blast(4.5, 4.1, 15, 14, 1.15, 0.55, 8),
      giantswing: blast(0, 5.8, 14, 15, 1.2, 0.7, 5.8),
      cannonballs: rain(6, 2.5, 8.4, 14, 8, 1.5, 0.7, 13),
      bullcharge: line(3.8, 16, 15, 16, 1.25, 0.65, 15.5, { min: 6, lunge: 10 }),
      deadlift: ring(4, 11.5, 14, 12, 1.35, 0.65, 11, { min: 2.6 }),
    },
  },
  dapplegrin: {
    den: 'carnival', name: 'Dapplegrin, the Runaway', level: 59, hp: 2500, dmg: 12, speed: 4.4, scale: 1.8, radius: 1.9, beast: true,
    skills: {
      hindkick: blast(4.2, 3.9, 14, 15, 1.05, 0.5, 7.2),
      fullgallop: line(4, 17, 15, 16, 1.2, 0.65, 16.5, { min: 6, lunge: 11 }),
      polevault: blast(8, 4.3, 16, 13, 1.35, 0.65, 10.6, { min: 5, lunge: 8 }),
      splinterspray: fan(2.8, 12, 0.55, 14, 9, 1.2, 0.65, 11.5),
      calliope: ring(4.2, 12, 14, 11, 1.4, 0.7, 11.5, { min: 2.8 }),
    },
  },
  pennyseer: {
    den: 'carnival', name: 'Madame Ninepence, the Penny Seer', level: 59, hp: 2450, dmg: 12, speed: 2.8, scale: 1.9, radius: 1.35,
    skills: {
      clawwaltz: blast(0, 5.7, 14, 14, 1.2, 0.7, 5.7),
      cutthedeck: fan(2.4, 12.5, 0.5, 14, 8, 1.15, 0.6, 12),
      crystalgaze: line(3, 16, 15, 10, 1.2, 0.6, 15.5, { min: 4.5 }),
      coinstorm: rain(7, 2.3, 8.6, 14, 7, 1.5, 0.7, 13),
      outoforder: ring(4.2, 11.5, 14, 11, 1.35, 0.7, 11, { min: 2.8 }),
    },
  },
  farrows: {
    den: 'carnival', name: 'Tick and Tumble, the Flying Farrows', level: 59, hp: 2400, dmg: 12, speed: 3.8, scale: 1.6, radius: 0.95,
    skills: {
      pinwheel: blast(0, 5.4, 14, 12, 1.15, 0.7, 5.4),
      clubtoss: spots([[5, 0, 2.3], [8.6, -3.8, 2.3], [8.6, 3.8, 2.3], [12, 0, 2.3]], 15, 7, 1.4, 0.6, 13, { min: 3.6 }),
      somersault: blast(7.5, 4.1, 15, 12, 1.3, 0.6, 10.2, { min: 4.6, lunge: 7.5 }),
      firebreath: fan(3, 11, 0.5, 15, 9, 1.25, 0.75, 10.5),
      tightrope: line(3, 17, 15, 12, 1.2, 0.6, 16.5, { min: 7, lunge: 11 }),
    },
  },
  ringmaster: {
    den: 'carnival', name: 'Mister Midnight, the Ringmaster', level: 60, hp: 3700, dmg: 13, speed: 3.3, scale: 2.35, radius: 1.2, main: true,
    skills: {
      caneflourish: blast(4.9, 4.3, 16, 12, 1.15, 0.55, 8.6),
      whipcrack: line(2.6, 15.5, 16, 11, 1.1, 0.5, 15, { min: 3.4 }),
      hattrick: rain(8, 2.5, 9.4, 15, 7, 1.5, 0.7, 14),
      limelight: star(6, 2.2, 14, 15, 9, 1.45, 0.75, 13.5),
      curtaincall: ring(4.5, 13, 15, 13, 1.4, 0.7, 12.5, { min: 2.8 }),
    },
  },
  // ------------------------------------------------------------------------------------------ the Unwritten Tale
  foldedknight: {
    den: 'storybook', name: 'Sir Crease, the Folded Knight', level: 69, hp: 3200, dmg: 13, speed: 3.4, scale: 2.0, radius: 1.15,
    skills: {
      paperblade: blast(4.7, 4.1, 16, 12, 1.1, 0.5, 8.2),
      papercuts: fan(2.4, 12, 0.55, 15, 8, 1.15, 0.6, 11.5),
      paperdart: line(3.6, 17, 17, 16, 1.25, 0.65, 16.5, { min: 6, lunge: 11 }),
      windmill: blast(0, 5.9, 15, 14, 1.2, 0.75, 5.9),
      dogear: ring(4.2, 12, 15, 11, 1.4, 0.7, 11.5, { min: 2.8 }),
    },
  },
  inkblot: {
    den: 'storybook', name: 'The Blot', level: 69, hp: 3350, dmg: 13, speed: 3.0, scale: 1.9, radius: 2.1, beast: true,
    skills: {
      runoff: blast(0, 6.2, 15, 13, 1.25, 0.7, 6.2),
      slurp: line(3, 14, 15, -8, 1.15, 0.55, 13.5, { min: 3.8 }),
      splashdown: blast(7.6, 4.7, 17, 13, 1.35, 0.65, 10.6, { min: 5, lunge: 8 }),
      spatter: rain(7, 2.6, 9, 15, 7, 1.5, 0.7, 14),
      tendrils: star(5, 2.2, 13, 15, 9, 1.4, 0.7, 12.5),
    },
  },
  paperqueen: {
    den: 'storybook', name: 'Vellora, the Paper Queen', level: 69, hp: 3050, dmg: 13, speed: 3.3, scale: 2.0, radius: 1.05,
    skills: {
      sceptre: blast(4.5, 4, 16, 12, 1.1, 0.5, 7.9),
      rookslide: line(3.4, 18, 16, 14, 1.2, 0.6, 17.5, { min: 6.5, lunge: 11 }),
      bishopcut: star(4, 2.6, 13.5, 15, 9, 1.35, 0.65, 13),
      knightfork: spots([[6.2, -3.1, 2.6], [6.2, 3.1, 2.6], [3.1, -6.2, 2.6], [3.1, 6.2, 2.6]], 16, 9, 1.35, 0.6, 9.5),
      pawnstorm: rain(8, 2.2, 8.4, 15, 7, 1.5, 0.7, 13),
    },
  },
  cranewyrm: {
    den: 'storybook', name: 'Thousandfold, the Paper Wyrm', level: 69, hp: 3400, dmg: 13, speed: 3.7, scale: 1.9, radius: 2.2, beast: true,
    skills: {
      wingfold: blast(0, 6.3, 15, 15, 1.25, 0.7, 6.3),
      whitebreath: fan(3.2, 14, 0.45, 16, 9, 1.25, 0.75, 13.5),
      papercrash: line(4.2, 18, 17, 16, 1.3, 0.65, 17.5, { min: 7, lunge: 12 }),
      confetti: rain(8, 2.5, 9.6, 15, 7, 1.5, 0.7, 14),
      tailcrease: ring(4.7, 13, 15, 13, 1.4, 0.7, 12.5, { min: 3.2 }),
    },
  },
  unfinished: {
    den: 'storybook', name: 'The Unfinished Author', level: 70, hp: 4600, dmg: 14, speed: 3.1, scale: 2.7, radius: 1.45, main: true,
    skills: {
      underline: blast(5.4, 4.6, 17, 13, 1.2, 0.55, 9.4),
      quillthrust: line(2.8, 16, 18, 12, 1.1, 0.5, 15.5, { min: 4 }),
      strikeout: fan(2.6, 13.5, 0.6, 17, 9, 1.2, 0.65, 13),
      crumple: rain(8, 2.7, 9.8, 16, 8, 1.5, 0.7, 14.5),
      blankpage: ring(4.9, 14, 16, 14, 1.45, 0.75, 13.5, { min: 3.2 }),
    },
  },
};

export const MID_MOBS = {
  malletclown: { den: 'carnival', name: 'Midnight Clown', level: 32, hp: 640, dmg: 8, speed: 3.7, aggro: 14, scale: 1.46, radius: 0.8, rig: 'man', stroke: 'side' },
  knifethrower: { den: 'carnival', name: 'Blindfold Knife-Thrower', level: 33, hp: 520, dmg: 9, speed: 3.2, aggro: 16, scale: 1.42, radius: 0.75, rig: 'man', stroke: 'shot', thrower: true },
  dancingbear: { den: 'carnival', name: 'Dancing Bear', level: 35, hp: 1000, dmg: 10, speed: 3.0, aggro: 15, scale: 1.75, radius: 1.35, rig: 'man', stroke: 'overhead', heavy: true },
  marginhare: { den: 'storybook', name: 'Marginal Hare', level: 37, hp: 740, dmg: 9, speed: 4.1, aggro: 15, scale: 1.36, radius: 0.75, rig: 'man', stroke: 'side' },
  inkscribe: { den: 'storybook', name: 'Blotted Scribe', level: 38, hp: 600, dmg: 10, speed: 3.1, aggro: 17, scale: 1.44, radius: 0.75, rig: 'man', stroke: 'shot', thrower: true },
  joustsnail: { den: 'storybook', name: 'Jousting Snail', level: 41, hp: 1150, dmg: 11, speed: 2.9, aggro: 15, scale: 1.75, radius: 1.45, rig: 'man', stroke: 'overhead', heavy: true },
};
/** The line a thrown knife is marked down. */
export const KNIFE_BOLT = { markWidth: 1.4, markLength: 10 };
/** The line a Scribe's flung ink is marked down. */
export const INK_BOLT = { markWidth: 1.4, markLength: 10 };
