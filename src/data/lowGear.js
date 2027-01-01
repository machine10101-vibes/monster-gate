/**
 * What Noreldin's two instances for younger hunters give up (src/data/lowDens.js, src/data/lowBosses.js): sea-iron, wet
 * fur and corpse-light out of the Rimewake for a hunter of twenty, copper scale, silk and venom out of the Dry Cistern
 * for one of thirty.
 *
 * Each master leaves a whole suit, weapons and a cloak, and the two before him a weapon or a shield and a trinket each,
 * so that every class goes home with something from either place. What the walrus and the tortoise leave is for the
 * forge. Casindora's two of the same kind are written in src/data/lowCasGear.js and joined on here. src/data/grandGear.js joins these tables to the grand instances' and says how often a piece falls.
 */
import { RIMEWAKE_DEN, CISTERN_DEN } from './lowDens.js';
import {
  LOW_CAS_PARTS, LOW_CAS_FLASKS, LOW_CAS_WEAPONS, LOW_CAS_SUITS, LOW_CAS_SHIELDS, LOW_CAS_TRINKETS, LOW_CAS_FORGED_WEAPONS, LOW_CAS_DROPS,
} from './lowCasGear.js';
import { leaves, melee, shot, spell } from './grandGearKit.js';

/** Parts for the forge. */
export const LOW_PARTS = {
  rimeiron: { name: 'Rimebound Iron', desc: "A ring or two of a drowned raider's mail, frozen into one lump. It has been four hundred years in the sea and has not rusted. It has not thawed either." },
  brinetusk: { name: 'Banded Tusk', desc: "The broken end of Brineback's tusk, yellow as old butter, with the iron band the crew put round it still on. It was meant to hold him. It held the tusk." },
  viperscale: { name: 'Copper Viperscale', desc: "A strip of small overlapping scales off a Dustviper's coat. Half of them were beaten out of copper and half of them grew there, and it is not easy to say which is which." },
  urnshell: { name: 'Mortared Shell', desc: "A plate of Old Urnback's shell with half a brick and some very good mortar on it. The bricklayer signed his name. The tortoise let him." },
  ...LOW_CAS_PARTS,
};

/** What the masters had by them to drink. */
export const LOW_FLASKS = {
  jarlsmead: { id: 'jarlsmead', name: "Jarl's Mead", desc: "The last cask of the longship's mead, black with cold and sweet with heather. It was poured for a homecoming. Drink to restore 40% of your health (at least 40).", price: 14, heal: 40, kind: 'potion', drink: true },
  lastwater: { id: 'lastwater', name: 'Water of the Last Spring', desc: "Clean cold water out of the bottom of the cistern, in a stoppered copper flask. The whole Oasis was asking for it. Drink to restore 55% of your health (at least 55).", price: 28, heal: 55, kind: 'potion', drink: true },
  ...LOW_CAS_FLASKS,
};

/** Whole weapons. `cls` is who each is made for; nothing stops another from carrying it. */
export const LOW_WEAPONS = [
  // ------------------------------------------------------------------------------------------ the Rimewake, 20
  {
    id: 'hrodvargreatsword', wtype: 'twosword', name: 'Wakecleaver', monster: 'rimejarl', cls: 'warrior', reqLevel: 20, reqAttack: 18,
    desc: "Jarl Hrodvar's long sword, broad as an oar and pattern-welded so that the flat of it looks like water moving. Ice has grown over the guard in the shape of two dragon heads and will not be chipped off.",
    it: melee('twohand', 43, 2.9, 2.4, 0.6, 0.27, 13, 9, "Two-handed. A Warrior's great sword; the cold goes in first."),
  },
  {
    id: 'hrodvarstaff', wtype: 'staff', name: 'The Steering Oar', monster: 'rimejarl', cls: 'mage', reqLevel: 20, reqSpirit: 20,
    desc: "The top of the longship's steering oar, cut short and carved with runes for finding the way home. A lump of clear ice is frozen to the head of it with a teal light in the middle that always leans north.",
    it: spell('staff', 25, 0.62, 6, 'gloom', 'Corpse-Light', "A war staff. A Mage's staff; it knows the way, and will not say it."),
  },
  {
    id: 'sigrunnbow', wtype: 'longbow', name: 'Ravenfeather', monster: 'sigrunn', cls: 'ranger', reqLevel: 19, reqAgility: 19,
    desc: "A flat bow of pale ash with horn at the tips, a raven carved at each end with its beak holding the string, white fur round the grip and two black feathers tied under it.",
    it: shot('longbow', 32, 0.5, 7, "A longbow. A Ranger's bow; one bird for going and one for coming back."),
  },
  {
    id: 'sigrunnhammer', wtype: 'hammer', name: "Shieldmaiden's Answer", monster: 'sigrunn', cls: 'paladin', reqLevel: 19, reqAttack: 18,
    desc: "A short square hammer of blue-grey iron with a knot of silver let into each cheek, on a haft wrapped in white hide. She kept it behind the shield for anyone who got past the spear.",
    it: melee('swordshield', 38, 2.4, 2.0, 0.52, 0.23, 11, 7, "One-handed. A Paladin's hammer; it is the second thing she says."),
  },
  {
    id: 'brinebackdagger', wtype: 'dagger', name: 'Tusk Splinter', monster: 'brineback', cls: 'rogue', reqLevel: 18, reqAttack: 17,
    desc: "A sliver of walrus tusk as long as a hand, ground to an edge on both sides and scratched all over with little ships, in a grip of tarred rope.",
    it: melee('swordshield', 26, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; it has been through thicker ice than you."),
  },
  // ------------------------------------------------------------------------------------------ the Dry Cistern, 30
  {
    id: 'nazrethdual', wtype: 'dual', name: 'Venom Crescents', monster: 'viperqueen', cls: 'rogue', reqLevel: 30, reqAttack: 28,
    desc: "Two crescent blades of gilded copper with a green edge, a cobra's hood spread behind each grip to guard the hand and a groove down the inside of the curve that is always a little wet.",
    it: melee('dual', 32, 2.3, 1.9, 0.27, 0.11, 6, 4, "Dual blades. A Rogue's pair; you need only one of them to land."),
  },
  {
    id: 'nazrethstaff', wtype: 'staff', name: "Queen's Whisper", monster: 'viperqueen', cls: 'mage', reqLevel: 30, reqSpirit: 30,
    desc: "A staff of dark wood with a copper serpent wound up the whole length of it, hood open at the top round a drop of green glass. Put your ear to it and it is saying something about you.",
    it: spell('staff', 34, 0.62, 6, 'gloom', 'Venom', "A war staff. A Mage's staff; it hisses before it spits, which is only polite."),
  },
  {
    id: 'nazrethbow', wtype: 'longbow', name: 'Hoodspread', monster: 'viperqueen', cls: 'ranger', reqLevel: 29, reqAgility: 30,
    desc: "A recurved bow of horn and copper, its two limbs the bodies of two snakes that spread their hoods at the grip and hold the string in their teeth.",
    it: shot('longbow', 41, 0.5, 8, "A longbow. A Ranger's bow; the string is quieter than the arrow."),
  },
  {
    id: 'harratmaul', wtype: 'twohammer', name: 'Wellbreaker', monster: 'wellbreaker', cls: 'paladin', reqLevel: 29, reqAttack: 28,
    desc: "A block of the well's own rim on a beam of palm wood: pale stone worn into grooves by a thousand years of rope, banded in copper, with a yard of that rope still knotted round the haft.",
    it: melee('twohand', 64, 2.8, 2.4, 0.72, 0.34, 15, 11, "Two-handed. A Paladin's maul; it has let the water out of better men."),
  },
  {
    id: 'harratsword', wtype: 'onesword', name: 'Dune Shamshir', monster: 'wellbreaker', cls: 'warrior', reqLevel: 29, reqAttack: 28,
    desc: "A long curved sword, bright along the edge and brown behind it, with a snake's head for a pommel, brass quillons and a red sash round the grip. Harrat took it off somebody and it is too small for him.",
    it: melee('swordshield', 46, 2.6, 2.1, 0.37, 0.15, 9, 6, "Sword and shield. A Warrior's sword; it goes the way the wind goes."),
  },
  ...LOW_CAS_WEAPONS,
];

/** The two whole suits: five pieces each, the jarl's in mail and the queen's in scale over leather. */
export const LOW_SUITS = [
  {
    id: 'rimejarlset', name: 'Drowned Mail of the Jarl', monster: 'rimejarl', tier: 'metal', role: 'Warrior, Paladin', req: { reqDefense: 20 },
    stats: { hp: 55, stamina: 12 }, bonus: 'Full set: +55 max health and +12 max stamina.',
    blurb: "What Jarl Hrodvar went down in: grey ring mail under plates of sea-iron, white fur at the shoulders frozen into points, a spectacled helm with a dragon along the crest, and a teal light in the joints that was never put there by a smith. Dropped piece by piece by the Icebound.",
    pieces: [
      ['helm', 'rimejarlhelm', 'Drakeprow Helm', 3, 'A spectacled helm of dark sea-iron with a bronze dragon running over the crest, a curtain of mail at the neck and icicles along the brow.'],
      ['chest', 'rimejarlchest', "Longship Hauberk", 5, 'Ring mail to the hip under a breastplate of three broad iron bands, a bronze ship at the middle of it and a collar of white fur stiff with frost.'],
      ['arms', 'rimejarlarms', "Oarsman's Grips", 2, 'Shoulders of frozen fur over one round iron plate each, bronze arm-rings and mitts of mail with leather in the palm.'],
      ['legs', 'rimejarllegs', 'Deepwater Greaves', 3, 'A skirt of mail split for rowing, iron splints down the shin and bronze knots at the knees.'],
      ['boots', 'rimejarlboots', 'Icewalker Boots', 2, 'Hide boots with the fur turned out, iron at the toe and three nails under each sole for standing on a wet deck.'],
    ],
  },
  {
    id: 'viperqueenset', name: "Scales of the Viper Queen", monster: 'viperqueen', tier: 'leather', role: 'Ranger, Rogue', req: { reqAgility: 30 },
    stats: { stamina: 34, ranged: 0.04, crit: 0.05 }, bonus: 'Full set: +34 max stamina, +4% ranged damage and +5% critical chance.',
    blurb: "The coat Nazreth's own smiths made and she shed: copper scales over dark green leather, a cobra's hood standing up behind the head, sashes of plum silk, and gold wherever somebody was meant to look. Dropped piece by piece by the Viper Queen.",
    pieces: [
      ['helm', 'viperqueenhelm', "Cobra Hood", 3, "A close cap of copper scales with a cobra's hood spread behind it, two painted eyes on the back of that and a gold snake over the brow."],
      ['chest', 'viperqueenchest', 'Shedscale Coat', 7, 'A fitted coat of overlapping copper scales on dark green leather, pale belly-plates down the front, a high gilded collar and a sash of plum silk.'],
      ['arms', 'viperqueenarms', 'Coiled Bracers', 3, 'Shoulders of three broad scales each and long leather bracers with a gold snake wound from the wrist to the elbow.'],
      ['legs', 'viperqueenlegs', 'Sidewinder Breeches', 4, 'Loose sand-coloured breeches under a skirt of scaled strips, belted in gold, with a plum sash hanging at the hip.'],
      ['boots', 'viperqueenboots', 'Dune Steps', 3, 'Soft green boots that turn up at the toe, scaled over the shin, with soles that leave no mark in sand.'],
    ],
  },
  ...LOW_CAS_SUITS,
];

/** Whole shields that are nobody's suit, each drawn under its own name. */
export const LOW_SHIELDS = [
  { id: 'sigrunnshield', name: 'The Raven Board', monster: 'sigrunn', def: 4, req: { reqDefense: 18 }, bonus: { hp: 20 },
    desc: "A round shield of limewood planks painted deep blue with a white raven across it, wings out, rimmed in rawhide and iron, with a domed boss that has been hit a great many times by people who should have hit something else." },
  { id: 'urnbackshield', name: "Old Urnback's Scute", monster: 'urnback', def: 6, req: { reqDefense: 28 }, bonus: { hp: 30 },
    desc: "One plate of the Cistern Tortoise's shell, six-sided and ringed like a tree, set in a frame of green copper with a band of blue tile round it and a little moss that is doing very well." },
  ...LOW_CAS_SHIELDS,
];

/** Trinkets: a cape, a pendant or a ring, one from each boss. */
export const LOW_TRINKETS = [
  { id: 'rimejarlcape', slot: 'cape', name: 'Cloak of the Long Row', monster: 'rimejarl', def: 2, req: { reqDefense: 20 }, bonus: { hp: 40, stamina: 10, melee: 0.03 },
    desc: "The longship's own sail, cut down: heavy grey wool in broad stripes of faded red, a collar of white fur, two bronze dragon heads to hold it and a hem of ice that rattles." },
  { id: 'sigrunnneck', slot: 'neck', name: 'Raven Torc', monster: 'sigrunn', def: 1, req: { reqAgility: 18 }, bonus: { crit: 0.03, ranged: 0.03, stamina: 10 },
    desc: "A torc of twisted silver whose two ends are two ravens' heads. One of them looks at whoever is wearing it and the other at whoever is not." },
  { id: 'brinebackring', slot: 'ring', name: 'Scrimshaw Ring', monster: 'brineback', def: 1, req: { reqDefense: 17 }, bonus: { hp: 30, stamina: 8 },
    desc: "A broad band of walrus ivory with a longship scratched round it in black, oars out, chasing its own stern." },
  { id: 'viperqueencape', slot: 'cape', name: "Queen's Slough", monster: 'viperqueen', def: 3, req: { reqAgility: 30 }, bonus: { crit: 0.04, ranged: 0.04, stamina: 14 },
    desc: "A whole shed skin, worn as a cloak: dark green scale with a chain of gold diamonds down the back, narrowing to a tail, lined in plum silk and held by two gilded fangs." },
  { id: 'wellbreakerneck', slot: 'neck', name: 'The Well Bucket', monster: 'wellbreaker', def: 2, req: { reqAttack: 28 }, bonus: { melee: 0.05, hp: 40 },
    desc: "A small copper bucket on a loop of well-rope, big enough for a thimbleful. It is never quite empty. He had stopped looking in it." },
  { id: 'urnbackring', slot: 'ring', name: 'Ring of the Slow Drip', monster: 'urnback', def: 1, req: { reqSpirit: 28 }, bonus: { mana: 30, spell: 0.05 },
    desc: "A ring of green copper pipe with a drop of water hanging from the join. The drop has been about to fall for a very long time and is in no hurry." },
  ...LOW_CAS_TRINKETS,
];

/** What the forge makes of the two beasts. */
export const LOW_FORGED_WEAPONS = [
  { id: 'brinemaul', wtype: 'twohammer', name: 'Ice-Breaker', monster: 'brineback', reqLevel: RIMEWAKE_DEN.level, recipe: { brinetusk: 2, rimeiron: 6 },
    desc: "The butt of a walrus tusk as thick as a leg, banded twice in rimebound iron, on a haft of ship's oak with rope for a grip. One end is flat and the other end is for the ice.",
    it: melee('twohand', 48, 2.8, 2.3, 0.7, 0.34, 15, 10, 'Two-handed. It makes its own door.') },
  { id: 'cisternkey', wtype: 'twosword', name: 'The Sluice Key', monster: 'urnback', reqLevel: CISTERN_DEN.level, recipe: { urnshell: 3, viperscale: 6 },
    desc: "The key that opened the great sluice, as long as a hunter: a flat green bronze blade with two square teeth near the point, a ring for a pommel with a scute of shell set in it, and copper scale round the grip.",
    it: melee('twohand', 60, 3.0, 2.5, 0.6, 0.27, 14, 10, 'Two-handed. It opens things. It is not particular what.') },
  ...LOW_CAS_FORGED_WEAPONS,
];

/** What every kill may leave for the pack. */
export const LOW_DROPS = {
  rimeraider: leaves(['rimeiron', 0.5, 1, 2]),
  rimesinger: leaves(['rimeiron', 0.35, 1, 1], ['jarlsmead', 0.06, 1, 1]),
  brineback: leaves(['brinetusk', 1, 1, 2], ['rimeiron', 1, 1, 3]),
  sigrunn: leaves(['rimeiron', 1, 2, 4], ['jarlsmead', 0.5, 1, 1]),
  rimejarl: leaves(['jarlsmead', 1, 1, 2], ['rimeiron', 1, 3, 5]),
  dustviper: leaves(['viperscale', 0.5, 1, 2]),
  fangcaster: leaves(['viperscale', 0.35, 1, 1], ['lastwater', 0.06, 1, 1]),
  wellbreaker: leaves(['viperscale', 1, 2, 4], ['lastwater', 0.5, 1, 1]),
  urnback: leaves(['urnshell', 1, 1, 3], ['viperscale', 1, 1, 3]),
  viperqueen: leaves(['lastwater', 1, 1, 2], ['viperscale', 1, 3, 5]),
  ...LOW_CAS_DROPS,
};
