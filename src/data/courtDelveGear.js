/**
 * The rare drops of the Sunless Court and the Blackrock Delve. Dark elves and dark dwarfs are people, not monsters:
 * nothing is forged from their parts, so their captains and their rulers drop finished arms instead.
 *
 *   Vael, the Shadowguard (shadowguard)      five weapons, one for each class
 *   Gorrim, the Slagmaster (slagmaster)      five weapons, one for each class
 *   Prince Noctyr (darkprince)               five weapons, one for each class, and the five pieces of his regalia
 *   Black Rock (blackrockking)               five weapons, one for each class, and the five pieces of his plate
 *
 * Each weapon is about a quarter stronger than forged gear of its den's level and carries its owner's proc
 * (src/data/rareProcs.js). `cls` is the class a weapon is made for; nothing stops another class from carrying it.
 * src/data/catalog.js turns these rows into gear, src/data/knights.js adds COURT_DELVE_DROPS to GEAR_DROPS, and
 * server/persistence/rewardGear.js lists the ids World 1 may grant.
 */

/** The chance of each single piece on a kill. Ten pieces on a boss, five on a captain. */
export const COURT_DELVE_DROP_CHANCE = 0.02;

const melee = (style, dmg, reach, arc, dur, hit, stam, knock, blurb) => ({ kind: 'melee', style, dmg, reach, arc, dur, hit, stam, knock, blurb });
const shot = (style, dmg, dur, stam, blurb, extra = {}) => ({ kind: 'ranged', style, dmg, dur, stam, blurb, ...extra });
const spell = (style, dmg, dur, stam, proj, shotLabel, blurb) => shot(style, dmg, dur, stam, blurb, { spell: true, proj, shotLabel });

export const COURT_DELVE_WEAPONS = [
  // Vael, the Shadowguard: night-glass, dull silver and the violet of the captain's plume.
  {
    id: 'vaelsaber', wtype: 'onesword', name: 'Shadowguard Sabre', monster: 'shadowguard', cls: 'warrior', reqLevel: 30, reqAttack: 30,
    desc: 'The sabre Vael wore on watch: a single curved edge of night-glass, dark indigo with no shine in it, a thread of violet running along the cutting edge. The knuckle bow is dull silver worked into a crescent moon, and a short violet plume hangs from the pommel.',
    it: melee('swordshield', 47, 2.7, 2.1, 0.36, 0.15, 9, 6, 'Sword and shield. A Warrior\'s sabre of night-glass from the captain of the guard.'),
  },
  {
    id: 'vaelgreatsword', wtype: 'twosword', name: 'Veilkeeper', monster: 'shadowguard', cls: 'paladin', reqLevel: 32, reqAttack: 30,
    desc: 'The two-handed sword the Shadowguard held the Hall of Veils with: a long straight blade of night-glass, its fuller a line of violet light, between quillons of dull silver that end in crescent moons. A violet stone sits in the cross and the grip is bound in black silk.',
    it: melee('twohand', 71, 3.1, 2.6, 0.62, 0.28, 14, 10, 'Two-handed. A Paladin\'s greatsword; the last veil stood behind it.'),
  },
  {
    id: 'vaelshortbow', wtype: 'shortbow', name: 'Duskwatch Bow', monster: 'shadowguard', cls: 'ranger', reqLevel: 28, reqAgility: 32,
    desc: 'A short recurve of black horn carried by the guard on the walls of the Court: limbs capped in dull silver crescents, a violet stone above and below the grip, and a tuft of violet plume tied at the upper nock.',
    it: shot('shortbow', 31, 0.36, 5, 'A short bow. A Ranger\'s bow from the Court\'s night watch.'),
  },
  {
    id: 'vaelwand', wtype: 'wand', name: 'Veilglass Wand', monster: 'shadowguard', cls: 'mage', reqLevel: 28, reqSpirit: 34,
    desc: 'A slim rod of night-glass that Vael used to raise and drop the veils: a crescent of dull silver at the tip cradles a violet stone that burns like a small cold star, and silver wire winds down the grip.',
    it: spell('wand', 24, 0.32, 4, 'gloom', 'Veil Bolt', 'A wand. A Mage\'s wand; it throws bolts of the Court\'s dark.'),
  },
  {
    id: 'vaeldagger', wtype: 'dagger', name: 'Nightglass Stiletto', monster: 'shadowguard', cls: 'rogue', reqLevel: 30, reqAttack: 30,
    desc: 'The captain\'s off-hand blade: a needle of night-glass, three-edged, with a violet thread down each edge. Its guard is a small crescent of dull silver and a violet stone is set in the pommel.',
    it: melee('swordshield', 34, 2.0, 1.6, 0.3, 0.11, 5, 2, 'One-handed. A Rogue\'s stiletto of night-glass.'),
  },

  // Gorrim, the Slagmaster: black iron, slagglass with a coal alive in it, and rings still hot from the forge.
  {
    id: 'gorrimaxe', wtype: 'twoaxe', name: 'Slagmaster\'s Twinaxe', monster: 'slagmaster', cls: 'warrior', reqLevel: 34, reqAttack: 32,
    desc: 'Gorrim\'s own axe: two great bearded heads of black iron back to back, both edges glowing orange as if just drawn from the fire, on a haft of black iron bound with hot rings. A lump of slagglass burns between the heads.',
    it: melee('twohand', 75, 3.2, 2.6, 0.66, 0.3, 15, 12, 'Two-handed. A Warrior\'s axe with two heads, both still glowing.'),
  },
  {
    id: 'gorrimhammer', wtype: 'hammer', name: 'Underforge Hammer', monster: 'slagmaster', cls: 'paladin', reqLevel: 34, reqAttack: 32,
    desc: 'The hammer the three gates of the Delve were made with: a square head of black iron, one face flat and scarred, the other drawn to a blunt wedge, a rune glowing orange in each cheek. Hot iron rings bind the short haft.',
    it: melee('swordshield', 67, 2.5, 2.0, 0.53, 0.24, 12, 8, 'One-handed. A Paladin\'s war hammer off the Slagmaster\'s own anvil.'),
  },
  {
    id: 'gorrimcrossbow', wtype: 'crossbow', name: 'Slagthrower', monster: 'slagmaster', cls: 'ranger', reqLevel: 30, reqAgility: 34,
    desc: 'A heavy dwarf arbalest with a prod of black iron and a stock plated in the same, gold rivets down its sides. A lump of slagglass is set over the lock and the bolt in the groove has a head that glows.',
    it: shot('crossbow', 52, 0.64, 8, 'A crossbow. A Ranger\'s arbalest of black iron; its bolts leave the groove hot.'),
  },
  {
    id: 'gorrimwand', wtype: 'wand', name: 'Cinderglass Rod', monster: 'slagmaster', cls: 'mage', reqLevel: 30, reqSpirit: 36,
    desc: 'A rod of twisted black iron that the Slagmaster stirred the smelters with. A jagged lump of slagglass is clawed into its tip, a coal alive in the middle of it, glowing through its own cracks.',
    it: spell('wand', 25, 0.32, 4, 'lavabolt', 'Slag Bolt', 'A wand. A Mage\'s rod; it spits gobs of molten slag.'),
  },
  {
    id: 'gorrimdagger', wtype: 'dagger', name: 'Slagglass Shiv', monster: 'slagmaster', cls: 'rogue', reqLevel: 32, reqAttack: 32,
    desc: 'A broad shard of slagglass knapped to an edge, black with an orange glow in its cracks, held in a collar of black iron. The grip is wound with wire and ends in a hot iron ring.',
    it: melee('swordshield', 35, 2.0, 1.6, 0.3, 0.11, 5, 2, 'One-handed. A Rogue\'s shiv of black glass with a coal in it.'),
  },

  // Prince Noctyr: the night-black blade with a violet edge, the black sun and the crown of silver spines.
  {
    id: 'noctyrdual', wtype: 'dual', name: 'Twin Eclipses', monster: 'darkprince', cls: 'warrior', reqLevel: 36, reqAttack: 36,
    desc: 'The pair of short swords the Prince fenced with: leaf blades of eclipse glass, dark with a violet fire round every edge, each with a guard of silver spines like half his crown and a black sun set in the pommel.',
    it: melee('dual', 37, 2.3, 1.9, 0.27, 0.11, 6, 4, 'Dual blades. A Warrior\'s pair; each one is half an eclipse.'),
  },
  {
    id: 'noctyrgreatsword', wtype: 'twosword', name: 'Nightfall', monster: 'darkprince', cls: 'paladin', reqLevel: 38, reqAttack: 36,
    desc: 'The Dark Prince\'s own sword: a tall night-dark blade with a violet edge that burns from the cross to the point, a black sun ringed in violet fire at the heart of the hilt, and quillons of silver spines swept forward like his crown.',
    it: melee('twohand', 80, 3.2, 2.6, 0.62, 0.28, 14, 10, 'Two-handed. A Paladin\'s greatsword; the Prince\'s own night-black blade.'),
  },
  {
    id: 'noctyrbow', wtype: 'longbow', name: 'Sunless Longbow', monster: 'darkprince', cls: 'ranger', reqLevel: 34, reqAgility: 40,
    desc: 'The hunting bow of the Sunless Court: tall limbs of black wood inlaid with silver, each ending in a spray of silver spines, and a black sun ringed in violet fire set in the grip. Its string is a thread of violet light.',
    it: shot('longbow', 48, 0.5, 7, 'A longbow. A Ranger\'s bow from the Prince\'s own hunt.'),
  },
  {
    id: 'noctyrstaff', wtype: 'staff', name: 'Staff of the Black Sun', monster: 'darkprince', cls: 'mage', reqLevel: 34, reqSpirit: 42,
    desc: 'A staff of black wood banded in silver. At its head a crown of silver spines holds the black sun: a disc of glass with no shine in it at all, and a violet fire running round its edge that does not go out.',
    it: spell('staff', 39, 0.6, 6, 'gloom', 'Black Sun', 'A war staff. A Mage\'s staff; it throws the dark of the black sun.'),
  },
  {
    id: 'noctyrblade', wtype: 'onesword', name: 'Courtblade of Noctyr', monster: 'darkprince', cls: 'rogue', reqLevel: 34, reqAttack: 38,
    desc: 'A duelling sword of the Court: a narrow blade of eclipse glass with a violet fire on its edge, a swept guard of silver wire set with a small black sun, and a grip of black velvet shot with violet.',
    it: melee('swordshield', 53, 2.8, 2.0, 0.34, 0.14, 8, 5, 'One-handed. A Rogue\'s duelling sword, narrow and quick.'),
  },

  // Black Rock, the Dark Dwarf King: black plate edged in gold, heartcoals, and runes that burn.
  {
    id: 'blackrockaxe', wtype: 'twoaxe', name: 'Delvecleaver', monster: 'blackrockking', cls: 'warrior', reqLevel: 38, reqAttack: 38,
    desc: 'The axe of the King\'s champion: one great crescent head of black iron edged in gold, a burning rune cut into its cheek and a heartcoal banded in gold at the eye, backed by a spike. The haft is black iron wound with gold wire.',
    it: melee('twohand', 84, 3.2, 2.6, 0.66, 0.3, 15, 12, 'Two-handed. A Warrior\'s great axe, gold on its edge and a heartcoal in its eye.'),
  },
  {
    id: 'blackrockmaul', wtype: 'twohammer', name: 'Black Rock\'s Runehammer', monster: 'blackrockking', cls: 'paladin', reqLevel: 40, reqAttack: 38,
    desc: 'The King\'s own warhammer, made by Gorrim and quenched in the Slag Pit: a great block of black iron edged in gold, runes burning orange on every face, a heartcoal set in each cheek and a crown of gold points round the top.',
    it: melee('twohand', 99, 2.8, 2.4, 0.72, 0.34, 15, 9, 'Two-handed. A Paladin\'s maul; the hammer the Dark Dwarf King carried.'),
  },
  {
    id: 'blackrockbow', wtype: 'longbow', name: 'Heartcoal Warbow', monster: 'blackrockking', cls: 'ranger', reqLevel: 36, reqAgility: 42,
    desc: 'A war bow in the dwarf fashion, thick and heavy: limbs of black iron leaf edged in gold, gold caps at the nocks, and a heartcoal banded in gold burning in the grip. Runes burn down its limbs.',
    it: shot('longbow', 51, 0.5, 7, 'A longbow. A Ranger\'s war bow of black iron and gold.'),
  },
  {
    id: 'blackrockstaff', wtype: 'staff', name: 'Sceptre of the Delve', monster: 'blackrockking', cls: 'mage', reqLevel: 36, reqSpirit: 44,
    desc: 'The King\'s sceptre drawn out to a staff: a shaft of black iron banded in gold, and at its head a crown of black iron points edged in gold holding a heartcoal the size of a fist. It burns and does not burn down.',
    it: spell('staff', 41, 0.6, 6, 'lavabolt', 'Heartcoal', 'A war staff. A Mage\'s staff; it throws fire lit from the mountain itself.'),
  },
  {
    id: 'blackrockhammer', wtype: 'hammer', name: 'King\'s Gavel', monster: 'blackrockking', cls: 'rogue', reqLevel: 38, reqAttack: 38,
    desc: 'The mace Black Rock passed sentence with: a flanged head of black iron, every flange edged in gold, round a heartcoal that glows through the gaps. A gold crown caps it and gold wire winds the short haft.',
    it: melee('swordshield', 76, 2.5, 2.0, 0.53, 0.24, 12, 8, 'One-handed. A Rogue\'s mace; six gold flanges round a heartcoal.'),
  },
];

/** The two found sets: [slot, id, name, defense, description]. Worn by any class; each piece needs Defense. */
export const COURT_DELVE_SETS = [
  {
    id: 'noctyrset', name: 'Regalia of the Sunless Court', monster: 'darkprince', tier: 'metal', role: 'Any class', reqDefense: 34,
    stats: { hp: 50, mana: 50, stamina: 24, crit: 0.08 },
    bonus: 'Full set: +50 max health, +50 max mana, +24 max stamina and +8% critical chance.',
    blurb: 'The Dark Prince\'s war dress: black plate of night-glass over black velvet shot with violet, every edge trimmed in pale silver. A helm crowned with silver spines and a black sun on the brow, a cuirass with the black sun ringed in violet fire on the breast, spined pauldrons over slim vambraces, tassets over velvet and pointed sabatons. Dropped piece by piece, and rarely, by Prince Noctyr. Any class may wear it.',
    pieces: [
      ['helm', 'noctyrhelm', 'Crown-Helm of Silver Spines', 4, 'A close helm of night-glass with a crown of silver spines rising from its brow and the black sun set between them, a violet light behind the eye slit.'],
      ['chest', 'noctyrchest', 'Black Sun Cuirass', 9, 'A cuirass of night-glass plate trimmed in pale silver, the black sun ringed in violet fire on the breast, over black velvet shot with violet.'],
      ['arms', 'noctyrarms', 'Sunless Vambraces', 4, 'Pauldrons of night-glass edged in silver, each with a row of silver spines, over slim vambraces with a violet stone at the wrist.'],
      ['legs', 'noctyrlegs', 'Sunless Tassets', 6, 'Long pointed tassets of night-glass trimmed in silver over black velvet, a violet stone on each knee.'],
      ['boots', 'noctyrboots', 'Sunless Sabatons', 4, 'Greaves and pointed sabatons of night-glass with silver toe caps and a violet line along the sole.'],
    ],
  },
  {
    id: 'blackrockset', name: 'Plate of the Dark Dwarf King', monster: 'blackrockking', tier: 'metal', role: 'Any class', reqDefense: 38,
    stats: { hp: 100, mana: 30, stamina: 20 },
    bonus: 'Full set: +100 max health, +30 max mana and +20 max stamina.',
    blurb: 'Black Rock\'s own harness: thick black iron plate edged in gold, with heartcoals that burn and do not burn down. A helm under a crown of black iron points set with heartcoals, a cuirass with a great heartcoal banded in gold at the breast and burning runes down the plates, broad gold-rimmed pauldrons, rune-cut thigh plates and heavy sabatons. Dropped piece by piece, and rarely, by Black Rock. Any class may wear it.',
    pieces: [
      ['helm', 'blackrockhelm', 'Heartcoal Crown-Helm', 4, 'A heavy helm of black iron under a crown of black iron points edged in gold, a heartcoal burning at the front of the crown and an orange glow behind the eye slit.'],
      ['chest', 'blackrockchest', 'Heartcoal Cuirass', 10, 'A cuirass of thick black iron plates edged in gold, a great heartcoal banded in gold at the breast and runes that burn down the plates either side.'],
      ['arms', 'blackrockarms', 'Delve-King\'s Gauntlets', 4, 'Broad pauldrons of black iron rimmed in gold, a heartcoal in each, over heavy gauntlets with gold knuckles.'],
      ['legs', 'blackrocklegs', 'Delve-King\'s Greaves', 7, 'Thigh plates of black iron framed in gold with a burning rune on each, over a gold knee cop.'],
      ['boots', 'blackrockboots', 'Delve-King\'s Sabatons', 4, 'Shin plates and heavy blunt-toed sabatons of black iron with gold toe caps and an ember glow along the sole.'],
    ],
  },
];

const dropsOf = (monster) => [
  ...COURT_DELVE_WEAPONS.filter((w) => w.monster === monster).map((w) => w.id),
  ...COURT_DELVE_SETS.filter((s) => s.monster === monster).flatMap((s) => s.pieces.map((p) => p[1])),
].map((id) => ({ id, chance: COURT_DELVE_DROP_CHANCE }));

/** What each captain and ruler drops whole: merged into GEAR_DROPS (src/data/knights.js). */
export const COURT_DELVE_DROPS = Object.fromEntries(['shadowguard', 'darkprince', 'slagmaster', 'blackrockking'].map((m) => [m, dropsOf(m)]));

/** Every gear id here, in drop order. */
export const COURT_DELVE_GEAR_IDS = Object.values(COURT_DELVE_DROPS).flatMap((drops) => drops.map((d) => d.id));
