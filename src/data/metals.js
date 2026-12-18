/**
 * Nine smithable metal tiers, in rank order (Rune and Dragonite ores are mined from the special ore sites).
 * Mining, smithing, armor, weapons, tints and save aliases all read from here.
 */

import { SPECIAL_ORE_LIST } from './specialOres.js';
import { PRECIOUS_LIST } from './preciousMetals.js';

export const METAL_ORDER = ['copper', 'iron', 'steel', 'mithril', 'adamite', 'titanium', 'platinum', 'rune', 'dragonite'];

/** Old gathered-good ids fold into the closest living good on load. */
export const GOOD_ALIASES = {
  tin_ore: 'copper_ore',
  bronze_ore: 'copper_ore',
  bronze_bar: 'copper_bar',
  adamant_ore: 'adamite_ore',
  adamant_bar: 'adamite_bar',
};

const ARMOR_SLOTS = [
  { slot: 'helm', noun: 'Helm', body: 'a nasal helm', bars: 'helmBars', smithOff: 0 },
  { slot: 'chest', noun: 'Platebody', body: 'a hammered cuirass', bars: 'chestBars', smithOff: 5 },
  { slot: 'arms', noun: 'Gauntlets', body: 'gauntlets and a short vambrace', bars: 'armsBars', smithOff: 1 },
  { slot: 'legs', noun: 'Platelegs', body: 'banded platelegs', bars: 'legsBars', smithOff: 3 },
  { slot: 'boots', noun: 'Boots', body: 'sabatons', bars: 'bootsBars', smithOff: 2 },
  { slot: 'shield', noun: 'Shield', body: 'a square shield with a raised boss', bars: 'shieldBars', smithOff: 4 },
];

const WEAPON_KINDS = [
  { kind: 'sword', wtype: 'onesword', noun: 'Sword', bars: 'swordBars', smithOff: 0, style: 'swordshield', reach: 2.4, arc: 2.0, dur: 0.4, hit: 0.16, stam: 8, knock: 4 },
  // A dagger is the Rogue's blade: half a sword's length, a quicker swing and a lighter blow, for fewer bars.
  { kind: 'dagger', wtype: 'dagger', noun: 'Dagger', bars: 'daggerBars', smithOff: 0, style: 'swordshield', reach: 2.0, arc: 1.6, dur: 0.3, hit: 0.11, stam: 5, knock: 2 },
  { kind: 'greatsword', wtype: 'twosword', noun: 'Greatsword', bars: 'greatBars', smithOff: 4, style: 'twohand', reach: 2.7, arc: 2.4, dur: 0.58, hit: 0.26, stam: 13, knock: 7 },
  { kind: 'spear', wtype: 'spear', noun: 'Spear', bars: 'spearBars', smithOff: 2, style: 'twohand', reach: 3.1, arc: 1.0, dur: 0.46, hit: 0.2, stam: 10, knock: 4 },
  { kind: 'hammer', wtype: 'twohammer', noun: 'Two-Handed Hammer', bars: 'hammerBars', smithOff: 5, style: 'twohand', reach: 2.7, arc: 2.3, dur: 0.7, hit: 0.34, stam: 15, knock: 8 },
  { kind: 'onehammer', wtype: 'hammer', noun: 'One-Handed Hammer', bars: 'swordBars', smithOff: 3, style: 'swordshield', reach: 2.4, arc: 2.0, dur: 0.5, hit: 0.22, stam: 10, knock: 6 },
  // A pickaxe is a tool first: the best one a hunter owns shortens the interval between strikes. It also swings.
  { kind: 'pickaxe', wtype: 'pickaxe', noun: 'Pickaxe', bars: 'pickBars', smithOff: 1, style: 'swordshield', reach: 2.4, arc: 1.6, dur: 0.48, hit: 0.2, stam: 9, knock: 5 },
  // A hatchet is the woodcutting tool: a hunter needs one to chop, and a better metal fells trees faster.
  { kind: 'hatchet', wtype: 'hatchet', noun: 'Hatchet', bars: 'hatchetBars', smithOff: 1, style: 'swordshield', reach: 2.3, arc: 1.8, dur: 0.46, hit: 0.2, stam: 9, knock: 5 },
];

/** A dagger's damage against the same line's one-handed sword. */
export const DAGGER_DAMAGE = 0.72;

/** The gathering tools smithed in every metal, by the gather kind that needs one. */
export const GATHER_TOOL_KIND = { mine: 'pickaxe', chop: 'hatchet' };

/** How much a pickaxe of this metal speeds mining; swing time is divided by this value. */
export function pickaxePower(metal) {
  return 1 + metal.rank * 0.06;
}

/** How much a hatchet of this metal speeds woodcutting; swing time is divided by this value. */
export function hatchetPower(metal) {
  return 1 + metal.rank * 0.06;
}

function cap99(n) {
  return Math.max(1, Math.min(99, n | 0));
}


function metal(row) {
  const Name = row.name;
  const setId = row.id === 'iron' ? 'iron' : row.id;
  const barId = `${row.id}_bar`;
  const oreId = row.ore ? `${row.id}_ore` : null;
  const hp = row.setHp;
  const stam = row.setStam || 0;
  const bonusBits = [`+${hp} max health`];
  if (stam) bonusBits.push(`+${stam} max stamina`);
  const theme = row.theme;
  return {
    ...row,
    setId,
    barId,
    oreId,
    Name,
    // One bar fewer than the sword, and never less than one.
    daggerBars: Math.max(1, row.swordBars - 1),
    adj: row.id,
    bonus: `Full set: ${bonusBits.join(' and ')}.`,
    armorPal: {
      plate: theme.plate,
      plateLo: theme.plateLo,
      plateHi: theme.plateHi,
      trim: theme.trim,
      trimDk: theme.trimDk,
      accent: theme.accent,
    },
    weaponTheme: {
      wrap: 0x6a4325,
      wrapLo: 0x4a2c16,
      wrapHi: 0x8a5a30,
      blade: theme.plate,
      edge: theme.plateHi,
      dark: theme.plateLo,
      guard: theme.trim,
      guardHi: theme.accent,
      glow: theme.accent,
      glow2: theme.plateHi,
      wood: 0x7a4e2c,
      string: 0xe8e0c8,
      membrane: theme.trim,
      membraneHi: theme.plate,
      claw: theme.plateHi,
      horn: theme.plate,
      hornDark: theme.plateLo,
    },
    detailPal: {
      a: theme.plateHi,
      b: theme.plateLo,
      g: theme.trim,
      gd: theme.trimDk,
      glow: null,
      hot: theme.accent,
      edge: theme.accent,
      base: theme.plate,
    },
    oreLook: row.ore
      ? {
          vein: theme.vein,
          hi: theme.plateHi,
          lo: theme.plateLo,
          patina: theme.trim,
          spark: theme.spark,
        }
      : null,
  };
}

/**
 * Rank 0..6. Mining / smithing / equip are a rising curve, not a linear step.
 * Steel has no ore: iron ore plus coal. Defense and sword damage grow smoothly
 * so the next tier is a step up, not a replacement that dumps the last one.
 */
export const METALS = [
  metal({
    id: 'copper', name: 'Copper', rank: 0,
    mine: 1, smith: 1, equip: 1,
    ore: true, coal: 0,
    mineXp: 11, mineBase: 0.52, respawn: 11, barXp: 8.5, barPrice: 6, orePrice: 4,
    swordDmg: 11, greatDmg: 13, spearDmg: 10, hammerDmg: 14,
    def: { helm: 1, chest: 1, arms: 1, legs: 1, boots: 1, shield: 1 },
    helmBars: 1, chestBars: 3, armsBars: 1, legsBars: 2, bootsBars: 1, shieldBars: 2,
    swordBars: 2, greatBars: 3, spearBars: 2, hammerBars: 3,
    setHp: 20, setStam: 0,
    zone: 'Greyrock Pit, east of Oakhollow',
    desc: 'Orange starter metal from the Greyrock Pit.',
    theme: {
      plate: 0xc56a28, plateLo: 0x8a3e14, plateHi: 0xf0a050, trim: 0x6a3410, trimDk: 0x3e1e0a,
      accent: 0xe09040, vein: 0xe0823a, spark: [0xffb066, 0xff8a3a, 0xffe0b0], rock: 0xe0823a,
    },
  }),
  metal({
    id: 'iron', name: 'Iron', rank: 1,
    mine: 15, smith: 15, equip: 4,
    ore: true, coal: 0,
    mineXp: 17, mineBase: 0.45, respawn: 16, barXp: 13, barPrice: 12, orePrice: 8,
    swordDmg: 14, greatDmg: 16, spearDmg: 13, hammerDmg: 18,
    def: { helm: 1, chest: 2, arms: 1, legs: 1, boots: 1, shield: 2 },
    helmBars: 2, chestBars: 5, armsBars: 2, legsBars: 3, bootsBars: 2, shieldBars: 3,
    swordBars: 2, greatBars: 4, spearBars: 3, hammerBars: 4,
    setHp: 20, setStam: 0,
    zone: 'Greyrock Pit and the Deepwell dig',
    desc: 'Honest grey iron. Heavier than copper, and it holds an edge.',
    theme: {
      plate: 0xb7c0c8, plateLo: 0x8d969e, plateHi: 0xd7dee6, trim: 0x5e6770, trimDk: 0x3c444c,
      accent: 0xc9a24a, vein: 0x8a6a5a, spark: [0xc8a090, 0x6a5048, 0xe8d0c0], rock: 0x8a6a5a,
    },
  }),
  metal({
    id: 'steel', name: 'Steel', rank: 2,
    mine: 0, smith: 30, equip: 8,
    ore: false, coal: 1,
    mineXp: 0, mineBase: 0, respawn: 0, barXp: 35, barPrice: 28, orePrice: 0,
    swordDmg: 17, greatDmg: 20, spearDmg: 16, hammerDmg: 22,
    def: { helm: 1, chest: 2, arms: 1, legs: 2, boots: 1, shield: 2 },
    helmBars: 2, chestBars: 5, armsBars: 2, legsBars: 3, bootsBars: 2, shieldBars: 3,
    swordBars: 2, greatBars: 4, spearBars: 3, hammerBars: 4,
    setHp: 40, setStam: 0,
    zone: 'Smelted at the smithy from iron ore and coal',
    desc: 'Blue-grey steel. Iron and coal, folded until it sings.',
    theme: {
      plate: 0x8a9aac, plateLo: 0x5a6a7c, plateHi: 0xc4d0dc, trim: 0x3a4a5c, trimDk: 0x243040,
      accent: 0xb8c8d8, vein: 0x6a7a8c, spark: [0xb8c8d8, 0x6a7a8c, 0xe8f0f8], rock: 0x8a9aac,
    },
  }),
  metal({
    id: 'mithril', name: 'Mithril', rank: 3,
    mine: 45, smith: 50, equip: 12,
    ore: true, coal: 2,
    mineXp: 63, mineBase: 0.34, respawn: 36, barXp: 110, barPrice: 72, orePrice: 28,
    swordDmg: 21, greatDmg: 24, spearDmg: 19, hammerDmg: 27,
    def: { helm: 1, chest: 3, arms: 1, legs: 2, boots: 1, shield: 2 },
    helmBars: 3, chestBars: 6, armsBars: 2, legsBars: 4, bootsBars: 2, shieldBars: 4,
    swordBars: 3, greatBars: 5, spearBars: 4, hammerBars: 5,
    setHp: 40, setStam: 0,
    zone: 'Deepwell, south of Southford',
    desc: 'Pale blue metal from the Deepwell seams. Light for how hard it hits.',
    theme: {
      plate: 0x9ec8ee, plateLo: 0x4a7ab0, plateHi: 0xd8eeff, trim: 0x2a5080, trimDk: 0x163050,
      accent: 0x8ec4ff, vein: 0x4a7ab0, spark: [0x8ec4ff, 0x2a5080, 0xd0e8ff], rock: 0x4a7ab0,
    },
  }),
  metal({
    id: 'adamite', name: 'Adamite', rank: 4,
    mine: 60, smith: 65, equip: 16,
    ore: true, coal: 3,
    mineXp: 135, mineBase: 0.3, respawn: 48, barXp: 250, barPrice: 140, orePrice: 52,
    swordDmg: 26, greatDmg: 30, spearDmg: 24, hammerDmg: 33,
    def: { helm: 2, chest: 3, arms: 1, legs: 2, boots: 1, shield: 2 },
    helmBars: 3, chestBars: 7, armsBars: 3, legsBars: 4, bootsBars: 3, shieldBars: 4,
    swordBars: 3, greatBars: 6, spearBars: 4, hammerBars: 6,
    setHp: 60, setStam: 0,
    zone: 'The deepest Deepwell seams',
    desc: 'Green adamite from the deepest desert seams. It does not like to bend.',
    theme: {
      plate: 0x4aaa5a, plateLo: 0x246034, plateHi: 0x8ee0a0, trim: 0x1a4024, trimDk: 0x0e2816,
      accent: 0x7ad090, vein: 0x3a8a4a, spark: [0x7ad090, 0x246034, 0xc8f0d0], rock: 0x3a8a4a,
    },
  }),
  metal({
    id: 'titanium', name: 'Titanium', rank: 5,
    mine: 75, smith: 80, equip: 20,
    ore: true, coal: 4,
    mineXp: 280, mineBase: 0.26, respawn: 60, barXp: 530, barPrice: 220, orePrice: 88,
    swordDmg: 32, greatDmg: 37, spearDmg: 29, hammerDmg: 41,
    def: { helm: 2, chest: 3, arms: 2, legs: 2, boots: 1, shield: 2 },
    helmBars: 4, chestBars: 8, armsBars: 3, legsBars: 5, bootsBars: 3, shieldBars: 5,
    swordBars: 4, greatBars: 7, spearBars: 5, hammerBars: 7,
    setHp: 60, setStam: 10,
    zone: 'Cinderfall, the smoking mountain',
    desc: 'Silver-white metal from the volcano. Light, and it does not scar.',
    theme: {
      plate: 0xe8eef4, plateLo: 0xa8b0b8, plateHi: 0xffffff, trim: 0x6a727c, trimDk: 0x3a424c,
      accent: 0xd0d8e0, vein: 0xc8d0d8, spark: [0xffffff, 0xc8d0d8, 0x8a929a], rock: 0xc8d0d8,
    },
  }),
  metal({
    id: 'platinum', name: 'Platinum', rank: 6,
    mine: 90, smith: 90, equip: 24,
    ore: true, coal: 6,
    mineXp: 540, mineBase: 0.22, respawn: 70, barXp: 1000, barPrice: 360, orePrice: 140,
    swordDmg: 38, greatDmg: 44, spearDmg: 35, hammerDmg: 48,
    def: { helm: 2, chest: 3, arms: 2, legs: 2, boots: 2, shield: 2 },
    helmBars: 5, chestBars: 10, armsBars: 4, legsBars: 6, bootsBars: 4, shieldBars: 6,
    swordBars: 5, greatBars: 8, spearBars: 6, hammerBars: 8,
    setHp: 80, setStam: 12,
    zone: 'Glimmerfrost glacier',
    desc: 'Bright white-gold platinum. The last metal a pick can open.',
    theme: {
      plate: 0xf4e6b0, plateLo: 0xc4a05a, plateHi: 0xfff6d8, trim: 0x8a6a28, trimDk: 0x4a3810,
      accent: 0xffe9a0, vein: 0xe8d080, spark: [0xfff6d8, 0xffe9a0, 0xffffff], rock: 0xe8d080,
    },
  }),
  metal({
    id: 'rune', name: 'Rune', rank: 7,
    // Rune ore comes from the Silverleaf Rune Pit (specialOres.js), which owns the rock, the ore good and mining.
    mine: 70, smith: 92, equip: 28,
    ore: true, special: true, coal: 6,
    mineXp: 200, mineBase: 0.28, respawn: 50, barXp: 1050, barPrice: 520, orePrice: 76,
    swordDmg: 44, greatDmg: 51, spearDmg: 40, hammerDmg: 55,
    def: { helm: 3, chest: 4, arms: 2, legs: 3, boots: 2, shield: 3 },
    helmBars: 5, chestBars: 10, armsBars: 4, legsBars: 6, bootsBars: 4, shieldBars: 6,
    swordBars: 5, greatBars: 8, spearBars: 6, hammerBars: 8,
    setHp: 100, setStam: 14,
    zone: 'The Silverleaf Rune Pit',
    desc: 'Violet rune metal threaded with cool blue light. The runes in it never quite go dark.',
    theme: {
      plate: 0x7652d6, plateLo: 0x35225f, plateHi: 0xc7b8ff, trim: 0x2a1a4c, trimDk: 0x160c2a,
      accent: 0x64e8ff, vein: 0x7652d6, spark: [0xc7b8ff, 0x7652d6, 0x64e8ff], rock: 0x7652d6,
    },
  }),
  metal({
    id: 'dragonite', name: 'Dragonite', rank: 8,
    // Dragonite ore comes from the Cinderfall seams (specialOres.js).
    mine: 95, smith: 97, equip: 32,
    ore: true, special: true, coal: 8,
    mineXp: 1570, mineBase: 0.18, respawn: 180, respawnMax: 300, barXp: 2100, barPrice: 900, orePrice: 210,
    swordDmg: 52, greatDmg: 60, spearDmg: 47, hammerDmg: 64,
    def: { helm: 3, chest: 5, arms: 3, legs: 3, boots: 2, shield: 3 },
    helmBars: 6, chestBars: 12, armsBars: 5, legsBars: 7, bootsBars: 5, shieldBars: 7,
    swordBars: 6, greatBars: 9, spearBars: 7, hammerBars: 9,
    setHp: 120, setStam: 16,
    zone: 'The Cinderfall Dragonite seams',
    desc: 'Dragonite: red-gold metal forged in dragon heat. It is warm to the touch and glows along every edge.',
    theme: {
      plate: 0xc83b28, plateLo: 0x54140f, plateHi: 0xffd166, trim: 0x3a0c08, trimDk: 0x1e0604,
      accent: 0xff6a2a, vein: 0xc83b28, spark: [0xffd166, 0xff6a2a, 0xfff0b0], rock: 0xc83b28,
    },
  }),
];

export const METAL_BY_ID = Object.fromEntries(METALS.map((m) => [m.id, m]));
export const METAL_SET_IDS = METALS.map((m) => m.setId);

export const COAL_ROCK = {
  id: 'coal',
  name: 'Coal rock',
  ore: 'coal',
  level: 30,
  xp: 26,
  base: 0.4,
  respawn: 22,
  color: 0x2a2a32,
  spark: [0x5a5a66, 0x1a1a20, 0x9a9aaa],
};

export function aliasGoodId(id) {
  return GOOD_ALIASES[id] || id;
}

/** Gear ids that no longer exist fold onto the closest living piece. */
export const GEAR_ALIASES = (() => {
  const out = {};
  const slots = ['helm', 'chest', 'arms', 'legs', 'boots', 'shield', 'sword', 'greatsword', 'spear', 'hammer', 'onehammer'];
  for (const slot of slots) {
    out[`bronze${slot}`] = `copper${slot === 'sword' || slot === 'greatsword' || slot === 'spear' || slot === 'hammer' ? slot : slot}`;
    out[`adamant${slot}`] = `adamite${slot}`;
  }
  out.bronzesword = 'coppersword';
  out.bronzeblade = 'coppersword';
  out.adamantsword = 'adamitesword';
  return out;
})();

export function aliasGearId(id) {
  return GEAR_ALIASES[id] || id;
}

export function forgeXpFor(bars, metal) {
  return Math.round(bars * metal.barXp * 0.8 * 10) / 10;
}

export function metalArmorPieces(metal) {
  const Name = metal.name;
  const bar = metal.barId;
  return ARMOR_SLOTS.map((s) => {
    const bars = metal[s.bars];
    const noun = s.slot === 'chest' ? `${Name} Platebody` : `${Name} ${s.noun}`;
    return {
      id: `${metal.id}${s.slot}`,
      type: 'armor',
      slot: s.slot,
      name: noun,
      monster: 'smith',
      set: metal.setId,
      metal: metal.id,
      def: metal.def[s.slot],
      reqLevel: metal.equip,
      reqSmith: cap99(metal.smith + s.smithOff),
      forgeXp: forgeXpFor(bars, metal),
      desc: `${metal.desc} ${s.body[0].toUpperCase()}${s.body.slice(1)}.`,
      recipe: { [bar]: bars },
    };
  });
}

export function metalWeapons(metal) {
  const Name = metal.name;
  const bar = metal.barId;
  const dmgOf = { pickaxe: Math.round(metal.swordDmg * 0.7), hatchet: Math.round(metal.swordDmg * 0.75), sword: metal.swordDmg, greatsword: metal.greatDmg, spear: metal.spearDmg, hammer: metal.hammerDmg, onehammer: Math.round(metal.hammerDmg * 0.8), dagger: Math.round(metal.swordDmg * DAGGER_DAMAGE) };
  const blurbOf = {
    sword: `Sword and shield. Forged ${metal.id}.`,
    dagger: `One-handed. A quick ${metal.id} dagger.`,
    greatsword: `Two-handed. Heavy ${metal.id}.`,
    spear: `Two-handed. A long ${metal.id} thrust.`,
    hammer: `Two-handed. Heavy striking hammer.`,
    onehammer: `One-handed. A compact hammer balanced for shield combat.`,
    pickaxe: metal.rank ? `A mining pick. Mines ${Math.round((pickaxePower(metal) - 1) * 100)}% faster than a copper pick, and swings in a pinch.` : 'A mining pick. Every miner needs one to work the rock, and it swings in a pinch.',
    hatchet: metal.rank ? `A woodcutting hatchet. Fells trees ${Math.round((hatchetPower(metal) - 1) * 100)}% faster than a copper hatchet, and swings in a pinch.` : 'A woodcutting hatchet. Every woodcutter needs one to chop, and it swings in a pinch.',
  };
  const lookOf = {
    sword: `A plain ${metal.id} blade with a straight crossguard.`,
    dagger: {
      copper: 'A broad copper leaf blade with a small straight guard.',
      iron: 'A clipped iron point above a guard swept back toward the hand.',
      steel: 'A slender steel stiletto with long straight quillons.',
      mithril: 'A crescent of mithril with a flowing S-shaped guard.',
      adamite: 'A heavy green spade blade flares above a narrow waist.',
      titanium: 'A spear-point titanium blade with cyan inlays along the spine.',
      platinum: 'A hooked platinum point balanced by a broad faceted pommel.',
      rune: 'A rippling violet blade with a glowing channel on each face.',
      dragonite: 'A curved red fang with a sawtooth spine and a fiery groove.',
    }[metal.id],
    greatsword: `A long ${metal.id} blade on a two-hand grip. Slow, and it cleaves.`,
    spear: `A leaf-shaped ${metal.id} head on an ash shaft. It reaches past a sword.`,
    hammer: `A heavy block of ${metal.id} on a long haft.`,
    onehammer: `A compact ${metal.id} hammer for use with a shield.`,
    pickaxe: `A ${metal.id} pick head on an ash haft: a spike to bite the rock and a chisel to split it.`,
    hatchet: `A short ${metal.id} hatchet on an ash haft: a broad bearded head with a bright cutting edge.`,
  };
  return WEAPON_KINDS.map((w) => {
    const bars = metal[w.bars] ?? Math.max(1, Math.round(metal.swordBars * 0.8));
    const dmg = dmgOf[w.kind];
    const id = `${metal.id}${w.kind}`;
    return {
      id,
      wtype: w.wtype,
      name: `${Name} ${w.noun}`,
      desc: lookOf[w.kind],
      recipe: { [bar]: bars },
      reqLevel: metal.equip,
      reqSmith: cap99(metal.smith + w.smithOff),
      forgeXp: forgeXpFor(bars, metal),
      metal: metal.id,
      melee: {
        style: w.style,
        dmg,
        reach: w.reach,
        arc: w.arc,
        dur: w.dur,
        hit: w.hit,
        stam: w.stam,
        knock: w.knock,
        blurb: blurbOf[w.kind],
      },
    };
  });
}

export function metalSetDef(metal) {
  const stats = { hp: metal.setHp };
  if (metal.setStam) stats.stamina = metal.setStam;
  return {
    id: metal.setId,
    name: `${metal.name} Plate`,
    monster: 'smith',
    tier: 'metal',
    role: 'Warrior',
    hp: metal.setHp,
    mana: 0,
    stamina: metal.setStam || 0,
    spell: 0,
    ranged: 0,
    crit: 0,
    ...stats,
    bonus: metal.bonus,
  };
}

export function metalRock(metal) {
  if (!metal.ore || metal.special) return null;
  return {
    id: metal.id,
    name: `${metal.name} rock`,
    ore: metal.oreId,
    level: metal.mine,
    xp: metal.mineXp,
    base: metal.mineBase,
    respawn: metal.respawn,
    ...(metal.respawnMax ? { respawnMax: metal.respawnMax } : {}),
    color: metal.theme.rock,
    spark: metal.theme.spark,
  };
}

export function metalSmelt(metal) {
  const ins = metal.ore ? [[metal.oreId, 1]] : [['iron_ore', 1]];
  if (metal.coal) ins.push(['coal', metal.coal]);
  const hint = metal.ore
    ? (metal.coal ? `${metal.name} ore and ${metal.coal} coal.` : `One ${metal.id} ore.`)
    : 'One iron ore and one coal from Deepwell.';
  return {
    id: metal.id,
    name: `${metal.name} bar`,
    ins,
    out: metal.barId,
    n: 1,
    level: metal.smith,
    xp: metal.barXp,
    hint,
  };
}

export function metalOreGood(metal) {
  if (!metal.ore || metal.special) return null;
  return {
    id: metal.oreId,
    name: `${metal.name} ore`,
    desc: metal.desc,
    price: metal.orePrice,
    kind: 'ore',
  };
}

export function metalBarGood(metal) {
  const how = metal.ore
    ? (metal.coal ? `Smelted from one ${metal.id} ore and ${metal.coal} coal.` : `Smelted from one ${metal.id} ore.`)
    : 'Smelted from one iron ore and one coal.';
  return {
    id: metal.barId,
    name: `${metal.name} bar`,
    desc: `${how} The stock of every ${metal.id} piece.`,
    price: metal.barPrice,
    kind: 'bar',
  };
}

export function setBlurb(metal) {
  return `${metal.name} plate tinted ${metal.id}: a nasal helm, hammered cuirass, gauntlets, platelegs and sabatons, with a square shield. ${metal.desc}`;
}

export function miningUnlocks() {
  const rows = [[1, 'Copper ore']];
  for (const m of METALS) {
    if (m.ore && !m.special && m.mine > 1) rows.push([m.mine, `${m.name} ore`]);
  }
  rows.push([COAL_ROCK.level, 'Coal']);
  for (const ore of SPECIAL_ORE_LIST) rows.push([ore.level, `${ore.name} ore`]);
  for (const p of PRECIOUS_LIST) rows.push([p.level, `${p.name} deposits`]);
  rows.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
  return rows;
}

export function smithingUnlocks() {
  const rows = METALS.map((m) => [m.smith, `${m.name} bars`]);
  for (const p of PRECIOUS_LIST) rows.push([p.smith, `${p.name} bars and ${p.id === 'gold' ? '+3' : '+1 and +2'} upgrades`]);
  return rows.sort((a, b) => a[0] - b[0]);
}
