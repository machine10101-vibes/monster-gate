/**
 * Who holds Noreldin's two instances for younger hunters (src/data/lowDens.js): the drowned crew of the Rimewake and the
 * Dustvipers of the Dry Cistern. Rows of the same two tables as the grand instances' (src/data/grandBosses.js, which
 * says what each entry means and works out the rest of their fights). Their windups are longer and their marks smaller
 * than those of the grand bosses: a hunter of twenty is still learning to read the floor. Casindora's two of the same kind
 * are written in src/data/lowCasBosses.js and joined on here.
 */
import { blast, fan, line, rain, ring, spots, star } from './bossShapes.js';
import { LOW_CAS_BOSSES, LOW_CAS_MOBS } from './lowCasBosses.js';

/** The Rimewake's colours: sea ice, drowned iron and corpse-light. */
export const RIME = {
  white: 0xf4fbff, ice: 0x9fdcf4, iceHi: 0xdcf6ff, iceDeep: 0x2f86b8, light: 0x62e8e0, lightHi: 0xc8fff6, lightDeep: 0x147c86,
  iron: 0x5a6674, ironHi: 0x9aa8b6, ironDeep: 0x2a323c, bronze: 0x9a7a44, bronzeHi: 0xd8b870, wood: 0x5a4434, woodDeep: 0x2e221c, fur: 0x8a8478, blood: 0x8a2a30, snow: 0xe6f0f6, water: 0x123a50, dust: 0xb8d0dc,
};
/** The Cistern's: old brick, tarnished copper, snake-green and venom. */
export const VIPER = {
  white: 0xfff8dc, venom: 0x9ae03a, venomHi: 0xe4ff9a, venomDeep: 0x3c7a18, scale: 0x4a7a4a, scaleHi: 0x8cb45c, scaleDeep: 0x1f4030, belly: 0xd8c890,
  copper: 0xb06a38, copperHi: 0xe8a464, copperDeep: 0x5e3418, verdigris: 0x4c9a8c, gold: 0xe0b040, goldHi: 0xffe08a, silk: 0x7a2e5a, silkHi: 0xb0508a, brick: 0xa86a4a, brickDeep: 0x5e3828, sand: 0xd8b880, water: 0x2ab0b8, dust: 0xc8a878,
};

export const LOW_BOSSES = {
  // ------------------------------------------------------------------------------------------ the Rimewake
  brineback: {
    den: 'rimewake', name: 'Brineback, the Ice-Breaker', level: 19, hp: 820, dmg: 6, speed: 2.7, scale: 1.7, radius: 1.9, beast: true,
    skills: {
      tuskfall: blast(4.2, 3.4, 7, 10, 1.2, 0.55, 7),
      bellyslide: line(4, 14, 7, 13, 1.35, 0.7, 13.5, { min: 5.5, lunge: 8.5 }),
      icecrack: ring(3.6, 9.5, 6, 8, 1.35, 0.6, 9, { min: 2.6 }),
      brinespray: fan(2.4, 11, 0.45, 6, 6, 1.3, 0.7, 10.5),
      flukeslap: blast(-4.6, 3.5, 7, 12, 1.05, 0.5, 6.4),
    },
  },
  sigrunn: {
    den: 'rimewake', name: 'Sigrunn Palefrost, the Shieldmaiden', level: 19, hp: 780, dmg: 6, speed: 3.5, scale: 1.6, radius: 0.9,
    skills: {
      longthrust: line(2.2, 10.5, 7, 8, 1.05, 0.55, 10),
      shieldbash: blast(2.8, 2.8, 7, 14, 1.0, 0.5, 5.4),
      palesweep: blast(0, 4.6, 6, 9, 1.15, 0.6, 4.6),
      spearfall: spots([[5, 0, 2.1], [8.6, -3.6, 2.1], [8.6, 3.6, 2.1], [12, 0, 2.1]], 7, 6, 1.4, 0.6, 13, { min: 4 }),
      shieldrush: line(3, 13, 7, 14, 1.25, 0.6, 12.5, { min: 6, lunge: 8.5 }),
    },
  },
  rimejarl: {
    den: 'rimewake', name: 'Jarl Hrodvar, the Icebound', level: 20, hp: 1250, dmg: 7, speed: 3.2, scale: 2.0, radius: 1.3, main: true,
    skills: {
      wakecleave: blast(4, 4, 9, 12, 1.2, 0.55, 7.4),
      frostwake: line(3, 17, 8, 9, 1.3, 0.75, 16.5, { min: 4 }),
      oarsweep: fan(2.8, 9.5, 0.62, 8, 11, 1.2, 0.6, 9),
      downdrag: ring(4, 12, 7, -7, 1.45, 0.75, 11.5, { min: 2 }),
      bergfall: rain(6, 2.5, 7.6, 9, 7, 1.55, 0.7, 13),
    },
  },
  // ------------------------------------------------------------------------------------------ the Dry Cistern
  wellbreaker: {
    den: 'drycistern', name: 'Harrat, the Wellbreaker', level: 29, hp: 1180, dmg: 7, speed: 3.0, scale: 1.9, radius: 1.35,
    skills: {
      wellfall: blast(4.2, 3.8, 9, 12, 1.2, 0.55, 7.4),
      wellswing: blast(0, 5.4, 8, 14, 1.25, 0.6, 5.4),
      cavein: spots([[5, 0, 2.4], [8.5, -4.5, 2.2], [8.5, 4.5, 2.2], [0, -6, 2.2], [0, 6, 2.2]], 8, 7, 1.45, 0.65, 12, { min: 2.6 }),
      brickrush: line(3.8, 14, 9, 15, 1.25, 0.65, 13.5, { min: 6, lunge: 9 }),
      faultlines: star(5, 2, 11.5, 8, 9, 1.4, 0.7, 11),
    },
  },
  urnback: {
    den: 'drycistern', name: 'Old Urnback, the Cistern Tortoise', level: 29, hp: 1320, dmg: 7, speed: 2.2, scale: 1.8, radius: 2.1, beast: true,
    skills: {
      snapjaw: blast(5, 3, 9, 9, 1.05, 0.5, 7.6),
      shellspin: blast(0, 5.8, 8, 15, 1.3, 0.8, 5.8),
      sluicejet: line(3, 16, 8, 12, 1.35, 0.85, 15.5, { min: 5 }),
      urnburst: rain(7, 2.3, 8, 8, 6, 1.5, 0.7, 12.5),
      aftershock: ring(4.2, 11, 8, 9, 1.35, 0.65, 10.6, { min: 3 }),
    },
  },
  viperqueen: {
    den: 'drycistern', name: 'Nazreth, the Viper Queen', level: 30, hp: 1750, dmg: 8, speed: 3.6, scale: 1.8, radius: 1.5, main: true,
    skills: {
      crescents: fan(2.6, 12, 0.5, 9, 8, 1.15, 0.6, 11.5),
      viperhug: blast(0, 5.2, 10, -6, 1.25, 0.65, 5.2),
      venomrain: spots([[5.5, 0, 2.4], [9.5, -4, 2.4], [9.5, 4, 2.4], [13, 0, 2.4], [0, -6.5, 2.4], [0, 6.5, 2.4]], 9, 5, 1.45, 0.65, 14, { min: 3.4 }),
      tailscythe: ring(3.8, 11.5, 9, 13, 1.3, 0.7, 11, { min: 2.6 }),
      serpentdart: line(3, 15, 10, 12, 1.15, 0.6, 14.5, { min: 6, lunge: 9.5 }),
    },
  },
  ...LOW_CAS_BOSSES,
};

export const LOW_MOBS = {
  rimeraider: { den: 'rimewake', name: 'Rimewake Raider', level: 10, hp: 270, dmg: 5, speed: 3.2, aggro: 13, scale: 1.34, radius: 0.75, rig: 'man', stroke: 'side' },
  rimesinger: { den: 'rimewake', name: 'Rimewake Skald', level: 11, hp: 210, dmg: 5, speed: 2.9, aggro: 15, scale: 1.32, radius: 0.7, rig: 'man', stroke: 'shot', thrower: true },
  dustviper: { den: 'drycistern', name: 'Dustviper Cutthroat', level: 15, hp: 360, dmg: 6, speed: 3.8, aggro: 13, scale: 1.34, radius: 0.75, rig: 'man', stroke: 'side' },
  fangcaster: { den: 'drycistern', name: 'Dustviper Charmer', level: 16, hp: 290, dmg: 6, speed: 3.0, aggro: 15, scale: 1.34, radius: 0.7, rig: 'man', stroke: 'shot', thrower: true },
  ...LOW_CAS_MOBS,
};
/** The line the Skald's shard of ice is marked down. */
export const RIME_BOLT = { markWidth: 1.4, markLength: 10 };
/** The line the Charmer's venom is marked down. */
export const VENOM_BOLT = { markWidth: 1.4, markLength: 10 };
