/** Colours, lore and drop tables for the Demon Knight and the Holy Knight. */
import { COURT_DELVE_DROPS } from './courtDelveGear.js';
import { PIT_SPHINX_DROPS } from './pitSphinxGear.js';
import { THRONE_DROPS } from './throneGear.js';
import { GRAND_GEAR_DROPS } from './grandGear.js';
import { GREAT_DROPS } from './greatGear.js';

export const HOLY = {
  plate: [0xdfe1e6, 0xd0d3da, 0xc2c6ce, 0xb3b8c1, 0xa4aab6],
  plateLo: 0xa4abb8,
  plateDeep: 0x7d8696,
  gold: 0xe3b23b,
  goldHi: 0xf9dc78,
  goldLo: 0xb98a22,
  goldDeep: 0x7f5d14,
  mail: 0x42454c,
  mailHi: 0x62666f,
  mailLo: 0x25272c,
  stone: [0xa0a2a7, 0x8f9196, 0x7d7f84, 0x6c6e73, 0xaeb0b4],
  stoneLo: 0x5f6166,
  stoneDeep: 0x45474b,
  haft: 0x6b4a30,
  haftLo: 0x47301f,
  haftHi: 0x8c6c4a,
  glow: 0x3aa2ff,
  glowMid: 0x58b4ff,
  glowHi: 0x9ad8ff,
  glowCore: 0xf2fbff,
  halo: 0x1a5fd8,
  eye: 0xffffff,
};

export const DEMON = {
  plate: [0x26262b, 0x1e1e22, 0x2f2f35, 0x38383f, 0x16161a],
  plateHi: 0x4a4a53,
  edge: 0x55555f,
  deep: 0x0a0a0c,
  spike: [0x2c2c33, 0x222227, 0x36363e, 0x1a1a1e],
  spikeTip: 0x7a7a86,
  steel: [0x3a3a41, 0x2f2f35, 0x45454c, 0x26262b, 0x505058],
  steelHi: 0x6c6c77,
  leather: 0x4a2c22,
  leatherHi: 0x6c3d2e,
  leatherLo: 0x2c1912,
  glow: 0xff2a14,
  glowMid: 0xff5a22,
  glowHi: 0xff8c44,
  glowCore: 0xffd79a,
  crack: 0xd01a0c,
  smoke: 0xa4a4ae,
  eye: 0xff3018,
};

export const KNIGHT_LORE = {
  demonknight:
    'Bound in black iron and hellfire, the Demon Knight has marched at the head of the dark since before the first torch was lit. Its whole purpose is the war: every blow it lands answers a blow that was struck against it ten thousand years ago.',
  holyknight:
    'Sworn in light and sealed in gold, the Holy Knight has held the line against the dark since before the first torch was lit. Its whole purpose is the war: every blow it lands answers a blow that was struck against it ten thousand years ago.',
  war: 'The Demon Knight and the Holy Knight are locked in one continuous battle that has raged through all of eternity: good against evil, neither able to fall for good. The Embergate wasteland is the ground they fight on.',
  keepwarden:
    'The Keep Warden is what the eternal war leaves in the dirt between Hellspire and Dawnspire: a knight that has worn both colours long enough to fight as both. It is not the war. It is the war\'s doorman.',
};

/** Whole pieces only. Each is its own 1 to 2 percent roll when the knight falls. */
export const GEAR_DROPS = {
  demonknight: [
    { id: 'demonhelm', chance: 0.02 },
    { id: 'demonchest', chance: 0.015 },
    { id: 'demonarms', chance: 0.02 },
    { id: 'demonlegs', chance: 0.015 },
    { id: 'demonboots', chance: 0.02 },
    { id: 'demonsword', chance: 0.01 },
    { id: 'demonshield', chance: 0.01 },
  ],
  holyknight: [
    { id: 'holyhelm', chance: 0.02 },
    { id: 'holychest', chance: 0.015 },
    { id: 'holyarms', chance: 0.02 },
    { id: 'holylegs', chance: 0.015 },
    { id: 'holyboots', chance: 0.02 },
    { id: 'holyhammer', chance: 0.01 },
    // The two-handed rune hammer the knight itself swings: one kill in two hundred.
    { id: 'holyhammer_twohand', chance: 0.005 },
  ],
  keepwarden: [
    { id: 'ashenbrand', chance: 0.12 },
  ],
  // The orc warband: the warrior's great axe and the warlock's skull staff, one kill in a hundred each.
  orcwarrior: [
    { id: 'orcgreataxe', chance: 0.01 },
  ],
  orcwarlock: [
    { id: 'felskullstaff', chance: 0.01 },
  ],
  // The Ravenous Snow Yeti King drops his axe one kill in a hundred.
  yetiking: [
    { id: 'yetikingaxe', chance: 0.01 },
  ],
  // Volcanum's two rare drops: his Wing (a greataxe) and his Heart (a necklace), one kill in a hundred each.
  volcanum: [
    { id: 'volcanumwing', chance: 0.01 },
    { id: 'volcanumheart', chance: 0.01 },
  ],
  // Varkarn's two rare drops: his Fortressbreaker (a one-handed hammer) and his Mantle (a cape), one kill in a hundred each.
  varkarn: [
    { id: 'varkarnhammer', chance: 0.01 },
    { id: 'varkarncape', chance: 0.01 },
  ],
  // Sobekar's four rare drops: his Aegis (a shield), Riverfang (a dagger), his Spinebow (a longbow) and the
  // Riptide Quiver, one kill in a hundred each.
  sobekar: [
    { id: 'sobekaraegis', chance: 0.01 },
    { id: 'sobekarfang', chance: 0.01 },
    { id: 'sobekarbow', chance: 0.01 },
    { id: 'sobekarquiver', chance: 0.01 },
  ],
  // Grandiose's two rare drops: his Maelstrom (a staff) and his Ring, one kill in a hundred each.
  grandiose: [
    { id: 'grandiosestaff', chance: 0.01 },
    { id: 'grandiosering', chance: 0.01 },
  ],
  // Morrowgaunt's two rare drops: Gravelight (a great scythe of its antler) and its Barrowlight Ring, one kill in a hundred each.
  morrowgaunt: [
    { id: 'morrowgauntscythe', chance: 0.01 },
    { id: 'morrowgauntring', chance: 0.01 },
  ],
  // Bellwarden's two rare drops: its Cutting Claw (a greatsword) and its Knell (a necklace), one kill in a hundred each.
  bellwarden: [
    { id: 'bellwardenclaw', chance: 0.01 },
    { id: 'bellwardenknell', chance: 0.01 },
  ],
  // Velthra's two rare drops: her Scythe and the Bloom from her crown, one kill in a hundred each.
  velthra: [
    { id: 'velthrascythe', chance: 0.01 },
    { id: 'velthrabloom', chance: 0.01 },
  ],
  // Skyrend's two rare drops: Pinionbolt (a glaive of its pinion) and the Eye of the Tempest, one kill in a hundred each.
  skyrend: [
    { id: 'skyrendglaive', chance: 0.01 },
    { id: 'skyrendeye', chance: 0.01 },
  ],
  // Quagmaw's two rare drops: the gator head's Jawspear and a Wisp-Lantern off her back, one kill in a hundred each.
  quagmaw: [
    { id: 'quagmawspear', chance: 0.01 },
    { id: 'quagmawlantern', chance: 0.01 },
  ],
  // Grimthresh's two rare drops: his Scythe and the Lantern of the Last Sheaf, one kill in a hundred each.
  grimthresh: [
    { id: 'grimthreshscythe', chance: 0.01 },
    { id: 'grimthreshlantern', chance: 0.01 },
  ],
  // The Titan's Fold. Urgoth, the Cyclops King, has three rare drops: Hearth-Oak (his club, a two-handed hammer), his
  // Eye (a necklace) and his Mantle (a cape). Each mini boss has one: Brakk's Herding Hook (a scythe) and Mogra's
  // Seeing-Stone (a staff). One kill in a hundred each.
  cyclopsking: [
    { id: 'urgothmaul', chance: 0.01 },
    { id: 'urgotheye', chance: 0.01 },
    { id: 'urgothmantle', chance: 0.01 },
  ],
  herdmaster: [
    { id: 'brakkscythe', chance: 0.01 },
  ],
  stoneseer: [
    { id: 'mograstaff', chance: 0.01 },
  ],
  // The Emberdeep. Kharzul, the Magma Lord, has three rare drops: Mountainbreaker (his maul, a two-handed hammer), the
  // Heart of the Mountain (a necklace) and the Caldera Signet (a ring). Each mini boss has one: Skorr's Furnace Door
  // (a shield) and Ashara's Black-Glass Brand (a wand). One kill in a hundred each.
  magmalord: [
    { id: 'kharzulmaul', chance: 0.01 },
    { id: 'mountainheart', chance: 0.01 },
    { id: 'kharzulring', chance: 0.01 },
  ],
  furnacewarden: [
    { id: 'skorrshield', chance: 0.01 },
  ],
  flamecaller: [
    { id: 'asharawand', chance: 0.01 },
  ],
  // The Sunless Court and the Blackrock Delve: five weapons from each captain, five weapons and a five-piece set
  // from each ruler, one kill in fifty for each piece (src/data/courtDelveGear.js).
  ...COURT_DELVE_DROPS,
  // The Hellmaw and the Tomb of Riddles: five weapons from each boss, one for each class, one kill in fifty for each
  // (src/data/pitSphinxGear.js).
  ...PIT_SPHINX_DROPS,
  // The two throne instances: a weapon, a cape, a necklace and a ring from each lord and a weapon from each marshal,
  // one kill in a hundred for each piece (src/data/throneGear.js).
  ...THRONE_DROPS,
  // The Starfall Orrery and Castle Sangrave: whole suits, weapons and trinkets from those who are people, a finished piece
  // and a trinket from the beasts, a suit, two weapons and two trinkets from each master (src/data/grandGear.js).
  ...GRAND_GEAR_DROPS,
  // The twenty bosses of Castle Hollowmere and the Loomdeep: a suit, five weapons and a trinket from each of the
  // people, a trinket from each of the monsters, whose suits and weapons are forged (src/data/greatGear.js).
  ...GREAT_DROPS,
};

export const KNIGHT_TYPES = new Set(['demonknight', 'holyknight', 'keepwarden']);
