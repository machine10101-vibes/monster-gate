/**
 * The rare drops of the Hellmaw and the Tomb of Riddles: five finished weapons from each boss, one for each class.
 *
 *   Malzagoth, the Pit Tyrant (pittyrant)       black iron, horn and hellfire the red of blood
 *   Ankharet, the Great Sphinx (greatsphinx)    gold, lapis, carnelian and the sun
 *
 * Each is stronger than anything forged from its den's parts and carries its owner's proc (src/data/rareProcs.js).
 * `cls` is the class a weapon is made for; nothing stops another class from carrying it. src/data/catalog.js turns
 * these rows into gear, src/data/knights.js adds PIT_SPHINX_DROPS to GEAR_DROPS, and
 * server/persistence/rewardGear.js lists the ids World 1 may grant.
 */

/** The chance of each single weapon on a kill: one in fifty, as in the Sunless Court and the Blackrock Delve. */
export const PIT_SPHINX_DROP_CHANCE = 0.02;

const melee = (style, dmg, reach, arc, dur, hit, stam, knock, blurb) => ({ kind: 'melee', style, dmg, reach, arc, dur, hit, stam, knock, blurb });
const shot = (style, dmg, dur, stam, blurb, extra = {}) => ({ kind: 'ranged', style, dmg, dur, stam, blurb, ...extra });
const spell = (style, dmg, dur, stam, proj, shotLabel, blurb) => shot(style, dmg, dur, stam, blurb, { spell: true, proj, shotLabel });

export const PIT_SPHINX_WEAPONS = [
  // Malzagoth, the Pit Tyrant.
  {
    id: 'malzagothgreatsword', wtype: 'twosword', name: 'Hellcleave, Blade of the Pit Tyrant', monster: 'pittyrant', cls: 'warrior', reqLevel: 95, reqAttack: 92,
    desc: 'The Tyrant\'s great sword, cut down to a hunter\'s reach: a slab of black iron as wide as a hand, one edge ground bright and the other broken into teeth, a channel of hellfire down the middle of it, and a guard of two black horns round a skull with fire in its eyes.',
    it: melee('twohand', 164, 3.2, 2.6, 0.62, 0.28, 15, 12, 'Two-handed. A Warrior\'s great sword; the fire in it runs uphill.'),
  },
  {
    id: 'malzagothmaul', wtype: 'twohammer', name: 'The Broken Seal', monster: 'pittyrant', cls: 'paladin', reqLevel: 95, reqAttack: 92,
    desc: 'A piece of the seal that shut the Hellmaw, banded in black iron and set on a haft of bone: a square block of grey stone cut with holy letters, split across by a crack that hellfire shows through. The letters still burn white where the crack has not reached them.',
    it: melee('twohand', 188, 3.0, 2.5, 0.72, 0.34, 16, 14, 'Two-handed. A Paladin\'s maul; half of it still remembers what it was for.'),
  },
  {
    id: 'malzagothbow', wtype: 'longbow', name: 'Wingrend', monster: 'pittyrant', cls: 'ranger', reqLevel: 94, reqAgility: 92,
    desc: 'A war bow made from the Tyrant\'s own wing: two long finger bones for limbs, hooked in black claw at the tips, with torn red membrane still stretched behind them, and a string of hellfire that draws itself.',
    it: shot('longbow', 105, 0.5, 8, 'A longbow. A Ranger\'s war bow; it was a wing, and it remembers the air.'),
  },
  {
    id: 'malzagothstaff', wtype: 'staff', name: 'Crown of the Pit', monster: 'pittyrant', cls: 'mage', reqLevel: 92, reqSpirit: 94,
    desc: 'A staff of black iron links welded straight, and at its head the Tyrant\'s crown: six black horns bent inward round a horned skull, hellfire standing up out of the top of it. It throws the fire, and the fire has a face.',
    it: spell('staff', 88, 0.62, 6, 'hellbolt', 'Hellfire', 'A war staff. A Mage\'s staff; what it throws is looking where it is going.'),
  },
  {
    id: 'malzagothdagger', wtype: 'dagger', name: 'Tyrant\'s Fang', monster: 'pittyrant', cls: 'rogue', reqLevel: 94, reqAttack: 90,
    desc: 'One fang out of the Pit Tyrant\'s jaw, as long as a forearm and curved like a claw, black at the root and red at the point, with a thread of hellfire up the inside of the curve and a grip of black iron chain.',
    it: melee('swordshield', 86, 2.0, 1.6, 0.3, 0.11, 5, 2, 'One-handed. A Rogue\'s dagger; it still wants to close.'),
  },

  // Ankharet, the Great Sphinx.
  {
    id: 'ankharetgreatsword', wtype: 'twosword', name: 'Sunset Khopesh', monster: 'greatsphinx', cls: 'warrior', reqLevel: 90, reqAttack: 87,
    desc: 'A khopesh made for a statue\'s hand: a long gold blade that runs straight and then hooks round like a setting sun, lapis and carnelian set down its spine, a lion\'s head biting the blade at the guard, and light along the whole of its outer edge.',
    it: melee('twohand', 155, 3.2, 2.7, 0.62, 0.28, 15, 11, 'Two-handed. A Warrior\'s great khopesh; the edge is where the light is.'),
  },
  {
    id: 'ankharetmaul', wtype: 'twohammer', name: 'Obelisk of Judgment', monster: 'greatsphinx', cls: 'paladin', reqLevel: 90, reqAttack: 87,
    desc: 'An obelisk of pale sandstone no longer than an arm, capped in gold at both ends and hung crosswise on a staff of gilded cedar. A scale is cut into one face of it and a feather into the other, and the gold caps shine as if it were always noon.',
    it: melee('twohand', 178, 3.0, 2.5, 0.72, 0.34, 16, 13, 'Two-handed. A Paladin\'s maul; it weighs what it falls on.'),
  },
  {
    id: 'ankharetbow', wtype: 'longbow', name: 'Wings of Ankharet', monster: 'greatsphinx', cls: 'ranger', reqLevel: 89, reqAgility: 87,
    desc: 'A longbow whose limbs are two gold wings, every feather barred in lapis and tipped in turquoise, sweeping back from a sun disc set in the grip. The string is a line of light, and it hums.',
    it: shot('longbow', 99, 0.5, 8, 'A longbow. A Ranger\'s bow of gold and lapis; it draws like a bird leaving the ground.'),
  },
  {
    id: 'ankharetstaff', wtype: 'staff', name: 'The Answered Riddle', monster: 'greatsphinx', cls: 'mage', reqLevel: 87, reqSpirit: 89,
    desc: 'A gold ankh as long as a forearm on a staff of lapis banded in gold, a small sun turning in the loop of it between two spread wings. The question is cut down the shaft in letters nobody reads. The answer is what it throws.',
    it: spell('staff', 83, 0.62, 6, 'sunlance', 'Sunlight', 'A war staff. A Mage\'s staff; it throws the answer.'),
  },
  {
    id: 'ankharetdagger', wtype: 'dagger', name: 'Claw of the Question', monster: 'greatsphinx', cls: 'rogue', reqLevel: 89, reqAttack: 85,
    desc: 'A claw from the Great Sphinx\'s forepaw, sheathed in gold down its back and honed along the inside of the hook, set in a lion\'s paw of gold with lapis for its pads and a grip of plaited linen.',
    it: melee('swordshield', 80, 2.0, 1.6, 0.3, 0.11, 5, 2, 'One-handed. A Rogue\'s dagger; quick, and it does not ask twice.'),
  },
];

const dropsOf = (monster) => PIT_SPHINX_WEAPONS.filter((w) => w.monster === monster).map((w) => ({ id: w.id, chance: PIT_SPHINX_DROP_CHANCE }));

/** What each boss may leave whole, for GEAR_DROPS (src/data/knights.js). */
export const PIT_SPHINX_DROPS = Object.fromEntries(['pittyrant', 'greatsphinx'].map((m) => [m, dropsOf(m)]));

/** Every id above, for the server's list and the database's. */
export const PIT_SPHINX_GEAR_IDS = Object.values(PIT_SPHINX_DROPS).flatMap((drops) => drops.map((d) => d.id));
