/**
 * What Casindora's two instances for younger hunters give up (src/data/lowCasDens.js, src/data/lowCasBosses.js): cap
 * leather, moss and blue light out of the Undercap for a hunter of twenty-five, kettle copper, powder and sparks out of
 * the Squibworks for one of thirty-five. The same tables as Noreldin's two (src/data/lowGear.js), which joins these to its
 * own: each master leaves a whole suit, weapons and a cloak, the two before him a weapon or a shield and a trinket each.
 */
import { UNDERCAP_DEN, SQUIBWORKS_DEN } from './lowCasDens.js';
import { leaves, melee, shot, spell } from './grandGearKit.js';

/** Parts for the forge. */
export const LOW_CAS_PARTS = {
  capleather: { name: 'Cap Leather', desc: "A strip off a Capling's hat, red and thick and soft on the under side. It does not rot, having got that over with first." },
  bellowskin: { name: 'Bellows Skin', desc: "A fold of the great loose throat of Puffgut, tougher than any hide a tanner would own to. Squeeze it and it says something rude." },
  kettlecopper: { name: 'Kettle Copper', desc: 'A panel out of a goblin boiler, riveted along two edges and blackened along the third. It has held worse than soup.' },
  powdertusk: { name: 'Scorched Tusk', desc: "The end of one of Kegtusk's tusks, black half way down and capped in iron. Somebody has lit a fuse from it a great many times." },
};

/** What the masters had by them to drink. */
export const LOW_CAS_FLASKS = {
  mossburyale: { id: 'mossburyale', name: 'Mossbury October', desc: 'A stone bottle of brown ale, laid down for a harvest supper that everybody slept through. It has had time to improve. Drink to restore 48% of your health (at least 48).', price: 20, heal: 48, kind: 'potion', drink: true },
  fizzlewater: { id: 'fizzlewater', name: "Bangbottle's Ginger", desc: "Goblin ginger beer, in a copper flask with the cork wired down. Point it away from your face. Drink to restore 60% of your health (at least 60).", price: 34, heal: 60, kind: 'potion', drink: true },
};

/** Whole weapons. `cls` is who each is made for; nothing stops another from carrying it. */
export const LOW_CAS_WEAPONS = [
  // ------------------------------------------------------------------------------------------ the Undercap, 25
  {
    id: 'puffgutsword', wtype: 'onesword', name: 'Toadsticker', monster: 'puffgut', cls: 'warrior', reqLevel: 24, reqAttack: 23,
    desc: "A good plain sword with a leaf-shaped blade and a brass toad for a pommel. It was made for sticking toads, and then a toad swallowed it, and it was down there for ninety years and did not lose its edge.",
    it: melee('swordshield', 40, 2.6, 2.1, 0.37, 0.15, 9, 6, "Sword and shield. A Warrior's sword; it has been inside one and did not care for it."),
  },
  {
    id: 'amanitadual', wtype: 'dual', name: 'Bride and Groom', monster: 'amanita', cls: 'rogue', reqLevel: 24, reqAttack: 23,
    desc: "Two slim curved knives of hardened gill, one scarlet with white spots and one white all over, with a frill of lace at each guard. They were for the cake. There is a ring on the handle of one of them and a space for a ring on the other.",
    it: melee('dual', 28, 2.3, 1.9, 0.27, 0.11, 6, 4, "Dual blades. A Rogue's pair; they were never parted, and do not mean to start."),
  },
  {
    id: 'amanitabow', wtype: 'longbow', name: 'Veilstring', monster: 'amanita', cls: 'ranger', reqLevel: 24, reqAgility: 24,
    desc: "A bow of pale birch grown over with small red caps, two at each tip, with a ragged white veil hanging from the lower limb and a string spun out of the same white stuff. It lets go of an arrow with a little puff of dust.",
    it: shot('longbow', 36, 0.5, 7, "A longbow. A Ranger's bow; everything downwind of it sneezes."),
  },
  {
    id: 'boletemaul', wtype: 'twohammer', name: 'The Gatepost', monster: 'bolete', cls: 'paladin', reqLevel: 25, reqAttack: 24,
    desc: "The post that Mossbury's gate used to hang on: a baulk of grey oak bound in iron at the head, with one hinge still on it, brackets of orange fungus growing up the side and a latch that clicks when it lands.",
    it: melee('twohand', 56, 2.8, 2.4, 0.72, 0.34, 15, 11, "Two-handed. A Paladin's maul; kindly shut it behind you."),
  },
  {
    id: 'boletestaff', wtype: 'staff', name: "Lamplighter's Crook", monster: 'bolete', cls: 'mage', reqLevel: 25, reqSpirit: 25,
    desc: "A shepherd's crook of twisted root with a horn lantern hung in the bend of it. What is alight in the lantern is not a candle. It is a small blue mushroom, and it turns to look at people.",
    it: spell('staff', 30, 0.62, 6, 'gloom', 'Marsh-Light', "A war staff. A Mage's staff; the light goes ahead and sees who is there."),
  },
  // ------------------------------------------------------------------------------------------ the Squibworks, 35
  {
    id: 'squibdagger', wtype: 'dagger', name: 'Fuse Cutter', monster: 'madamsquib', cls: 'rogue', reqLevel: 34, reqAttack: 33,
    desc: "A short hooked knife of blue steel with a notch near the heel for measuring fuse, in a grip of red cord. There are seven scratches on the blade, and after the seventh somebody has written OFTEN ENOUGH.",
    it: melee('swordshield', 38, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; it always leaves just enough."),
  },
  {
    id: 'squibbow', wtype: 'longbow', name: 'The Second Stage', monster: 'madamsquib', cls: 'ranger', reqLevel: 34, reqAgility: 34,
    desc: "A bow of red lacquered wood in copper sleeves, with a rocket strapped along each limb, fins at both tips and a brass sight over the grip. She says that the rockets are for show. They are warm.",
    it: shot('longbow', 46, 0.5, 8, "A longbow. A Ranger's bow; what it lets go of, keeps going."),
  },
  {
    id: 'bangbottlegreatsword', wtype: 'twosword', name: 'The Long Fuse', monster: 'bangbottle', cls: 'warrior', reqLevel: 35, reqAttack: 34,
    desc: "A great straight blade cut from one boiler plate, riveted down the back, with a groove along the whole of it where a fuse is laid. The guard is a valve wheel. The end of the fuse is always lit, and never gets any nearer.",
    it: melee('twohand', 68, 3.0, 2.5, 0.6, 0.27, 14, 10, "Two-handed. A Warrior's great sword; stand well back."),
  },
  {
    id: 'bangbottlehammer', wtype: 'hammer', name: 'The Bung Mallet', monster: 'bangbottle', cls: 'paladin', reqLevel: 35, reqAttack: 34,
    desc: "A cooper's mallet for a cooper twice your size: a copper-hooped barrel of red wood for a head, with a brass bung at either end, on a short iron haft wound in leather. It has closed every keg in the place, some of them twice.",
    it: melee('swordshield', 54, 2.4, 2.0, 0.52, 0.23, 11, 8, "One-handed. A Paladin's hammer; it puts the lid on things."),
  },
  {
    id: 'bangbottlestaff', wtype: 'staff', name: 'Roman Candle', monster: 'bangbottle', cls: 'mage', reqLevel: 35, reqSpirit: 35,
    desc: "A staff made of one long paper tube in red and gold stripes, capped in copper, with a star of brass at the top that spins and a label at the bottom asking you not to hold it. Everybody holds it.",
    it: spell('staff', 39, 0.62, 6, 'starspark', 'Star Shell', "A war staff. A Mage's staff; light the blue end."),
  },
];

/** The two whole suits: five pieces each, the Reeve's in cloth and the Fusemaster's in plate. */
export const LOW_CAS_SUITS = [
  {
    id: 'boleteset', name: 'Mossbury Sunday Best', monster: 'bolete', tier: 'cloth', role: 'Mage', req: { reqSpirit: 25 },
    stats: { mana: 46, spell: 0.1, hp: 20 }, bonus: 'Full set: +46 max mana, +10% spell damage and +20 max health.',
    blurb: "What the village of Mossbury went to church in, kept very carefully by people who did not know what it was for: brown and cream wool with moss-green facings, a hat that is mostly mushroom, and small blue lights coming up through the seams. Dropped piece by piece by Grandfather Bolete.",
    pieces: [
      ['helm', 'boletehelm', 'The Good Hat', 2, 'A broad brown mushroom cap with cream gills underneath and a green band round it, two little blue toadstools growing at the side where a feather would go.'],
      ['chest', 'boletechest', "Reeve's Smock", 5, 'A long smock of cream wool under a brown waistcoat, moss at the collar, acorn buttons and a chain of office made of bottle tops and one real gold link.'],
      ['arms', 'boletearms', 'Harvest Sleeves', 2, 'Full cream sleeves gathered at the wrist, a shelf of bracket fungus over each shoulder and green mittens with the fingers out.'],
      ['legs', 'boletelegs', 'Churchwarden Skirts', 3, 'Heavy brown skirts pleated like gills, edged in green, with a row of pale caps coming up along the hem.'],
      ['boots', 'boleteboots', 'Root-Laced Boots', 2, 'Soft brown boots laced with living root. They hold on to the ground a little at every step and then think better of it.'],
    ],
  },
  {
    id: 'bangbottleset', name: 'The Walking Kettle', monster: 'bangbottle', tier: 'metal', role: 'Warrior, Paladin', req: { reqDefense: 35 },
    stats: { hp: 120, stamina: 18, crit: 0.03 }, bonus: 'Full set: +120 max health, +18 max stamina and +3% critical chance.',
    blurb: "The Fusemaster's own boiler suit, taken in for somebody taller: copper plate riveted over iron, brass pipes along the arms, a gauge over the heart with its needle well into the red, and steam at the collar. It is very well made. It had to be. Dropped piece by piece by Grand Fusemaster Bangbottle.",
    pieces: [
      ['helm', 'bangbottlehelm', 'Kettle Helm', 4, 'A round copper helm with a spout at the back, a little lid that lifts on a hinge at the top, and two thick green lenses in brass rims.'],
      ['chest', 'bangbottlechest', 'Boiler Plate', 9, 'A barrel-chested plate of copper in three hooped bands with a furnace door in the middle of it, a gauge beside that and two rows of rivets that somebody polishes.'],
      ['arms', 'bangbottlearms', 'Stoker Gauntlets', 4, 'Shoulders like two upturned pans, brass pipe down to the elbow and big iron gauntlets with leather in the palm.'],
      ['legs', 'bangbottlelegs', 'Pressure Cuisses', 6, 'Copper tassets hung on chain over quilted red cloth, a brass valve at each knee and hoops down the shin.'],
      ['boots', 'bangbottleboots', 'Blast Boots', 4, 'Iron boots with copper toe-caps and a small chimney at each heel. They leave a warm print.'],
    ],
  },
];

/** Whole shields that are nobody's suit, each drawn under its own name. */
export const LOW_CAS_SHIELDS = [
  { id: 'amanitashield', name: 'The Red Cap', monster: 'amanita', def: 5, req: { reqDefense: 23 }, bonus: { hp: 30 },
    desc: "The cap of one enormous toadstool, scarlet and spotted with white, cured as hard as horn. The gills are still on the back of it, folded like cloth, and a hunter's arm goes between them very comfortably." },
  { id: 'kegtuskshield', name: 'Keg Lid', monster: 'kegtusk', def: 7, req: { reqDefense: 33 }, bonus: { hp: 40 },
    desc: "The lid of the biggest keg in the Squibworks: oak staves in two copper hoops, a skull painted on it in red, a stub of fuse in the middle and the word UP, with an arrow, pointing down." },
];

/** Trinkets: a cape, a pendant or a ring, one from each boss. */
export const LOW_CAS_TRINKETS = [
  { id: 'boletecape', slot: 'cape', name: "The Reeve's Moss", monster: 'bolete', def: 2, req: { reqSpirit: 25 }, bonus: { mana: 24, spell: 0.04, hp: 20 },
    desc: "A cloak of deep living moss on brown wool, with a hem of fern and a clasp of two bronze acorns. Small blue caps come up along the shoulders in the evening and are gone by morning." },
  { id: 'amanitaneck', slot: 'neck', name: 'The Locket', monster: 'amanita', def: 1, req: { reqSpirit: 23 }, bonus: { mana: 22, spell: 0.04 },
    desc: "A red enamel heart spotted with white, on a ribbon. It opens. There is a very small portrait of a young man in one side, and in the other a mushroom that has done its best to look like him." },
  { id: 'puffgutring', slot: 'ring', name: 'Wart Ring', monster: 'puffgut', def: 1, req: { reqAgility: 23 }, bonus: { crit: 0.03, stamina: 14, hp: 20 },
    desc: "A band of brown bronze with one round green stone in it, bumpy, and slightly damp. It croaks before rain." },
  { id: 'bangbottlecape', slot: 'cape', name: 'The Fireproof', monster: 'bangbottle', def: 4, req: { reqDefense: 35 }, bonus: { hp: 80, stamina: 12, melee: 0.03 },
    desc: "A heavy red cloak quilted in squares, each square with a gold star on it and a burn through the star, hung from two copper pan-lids. It is fireproof. You can see where they checked." },
  { id: 'madamsquibneck', slot: 'neck', name: 'The Shift Whistle', monster: 'madamsquib', def: 2, req: { reqAgility: 33 }, bonus: { crit: 0.05, ranged: 0.05, stamina: 12 },
    desc: "A brass whistle on a red cord with one burnt end. One blast is for the start of the shift, two are for the end of it, and three are for getting under the table." },
  { id: 'kegtuskring', slot: 'ring', name: "Kegtusk's Nose Ring", monster: 'kegtusk', def: 2, req: { reqAttack: 33 }, bonus: { melee: 0.05, hp: 40 },
    desc: "A thick copper ring that a boar wore in his nose for nine years, with three rivets in it and a tag. The tag says PLEASE, and nothing else." },
];

/** What the forge makes of the two beasts. */
export const LOW_CAS_FORGED_WEAPONS = [
  { id: 'sextonspade', wtype: 'twosword', name: "The Sexton's Spade", monster: 'puffgut', reqLevel: UNDERCAP_DEN.level, recipe: { bellowskin: 2, capleather: 6 },
    desc: "A spade that has been sharpened until it is not one: a long flat iron blade with straight shoulders, moss in the corners, toad skin stretched round the handle and a T of horn at the end to lean on.",
    it: melee('twohand', 51, 2.9, 2.4, 0.6, 0.27, 13, 9, 'Two-handed. It has put a good many people to bed.') },
  { id: 'kegmaul', wtype: 'twohammer', name: 'The Loud One', monster: 'kegtusk', reqLevel: SQUIBWORKS_DEN.level, recipe: { powdertusk: 2, kettlecopper: 6 },
    desc: "A whole powder keg on an iron-shod haft, hooped in kettle copper, with a boar's tusk let into each face and a fuse that runs down the handle to where your thumb is. It is empty. It is nearly empty.",
    it: melee('twohand', 72, 2.8, 2.4, 0.72, 0.34, 15, 11, 'Two-handed. Put your fingers in your ears, if you have any over.') },
];

/** What every kill may leave for the pack. */
export const LOW_CAS_DROPS = {
  capling: leaves(['capleather', 0.5, 1, 2]),
  glowgill: leaves(['capleather', 0.35, 1, 1], ['mossburyale', 0.06, 1, 1]),
  puffgut: leaves(['bellowskin', 1, 1, 2], ['capleather', 1, 1, 3]),
  amanita: leaves(['capleather', 1, 2, 4], ['mossburyale', 0.5, 1, 1]),
  bolete: leaves(['mossburyale', 1, 1, 2], ['capleather', 1, 3, 5]),
  squibsapper: leaves(['kettlecopper', 0.5, 1, 2]),
  squibgunner: leaves(['kettlecopper', 0.35, 1, 1], ['fizzlewater', 0.06, 1, 1]),
  kegtusk: leaves(['powdertusk', 1, 1, 2], ['kettlecopper', 1, 1, 3]),
  madamsquib: leaves(['kettlecopper', 1, 2, 4], ['fizzlewater', 0.5, 1, 1]),
  bangbottle: leaves(['fizzlewater', 1, 1, 2], ['kettlecopper', 1, 3, 5]),
};
