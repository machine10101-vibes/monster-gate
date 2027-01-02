/**
 * What the Midnight Carnival and the Unwritten Tale give up (src/data/midCasDens.js, src/data/midCasBosses.js): gilt, old
 * canvas and bulbs for a hunter of sixty; paper, ink and sealing wax for one of seventy. The same tables as the grand
 * instances' (src/data/orreryGear.js), and the same rule: one who is a person leaves whole pieces, and one who is a beast
 * leaves parts for the forge and now and then a finished piece of its own. Each of the two has a suit in cloth, one in
 * leather and one in metal, a weapon for every class, and a trinket from every boss. src/data/grandGear.js joins them.
 */
import { leaves, melee, shot, spell } from './grandGearKit.js';

/** Parts for the forge. */
export const MID_PARTS = {
  ticketroll: { name: 'Roll of Tickets', desc: 'A roll of pink tickets, each one ADMIT ONE, each one the same number. However many are torn off there is always another. They feel like cloth, and do not tear twice.' },
  gildedwood: { name: 'Gilded Flank', desc: "A carved piece of Dapplegrin's side, three fingers thick: dappled paint over gesso over limewood, and gold leaf along the edge. It is warm, and it twitches at flies." },
  brasspole: { name: 'Twisted Brass', desc: 'A length of the barley-sugar pole that went through the middle of a carousel horse, bright where children held it. It hums one bar of a waltz, over and over.' },
  looseleaf: { name: 'Loose Leaf', desc: 'A page out of the Tale, thick as hide, with half of a sentence on it. The other half is not on any other page. It folds as sharp as a knife and stays folded.' },
  livingink: { name: 'Living Ink', desc: 'A lump of the Blot, gone hard on the outside like tar and still moving within. Left on a table it will write one word, and it is always sorry.' },
  cranefeather: { name: 'Folded Feather', desc: "A feather of the Paper Wyrm, creased from one square sheet without a cut. Unfolded, it turns out to be somebody's letter. Folded again, it flies a little." },
};

/** What the masters had by them to drink. */
export const MID_FLASKS = {
  midnightlemonade: { id: 'midnightlemonade', name: 'Midnight Lemonade', desc: "Pink, in a glass bottle with a marble in the neck, and always cold. The sign says A PENNY A GLASS and nobody has ever been asked for the penny. Drink to restore 70% of your health (at least 70).", price: 60, heal: 70, kind: 'potion', drink: true },
  coldtea: { id: 'coldtea', name: "The Author's Cold Tea", desc: 'A china cup with a saucer for a lid and a string round both. It was made hot, a long while ago, and somebody meant to drink it as soon as they had finished this page. Drink to restore 75% of your health (at least 75).', price: 72, heal: 75, kind: 'potion', drink: true },
};

/** Whole weapons. `cls` is who each is made for; nothing stops another from carrying it. */
export const MID_WEAPONS = [
  // ------------------------------------------------------------------------------------------ the Midnight Carnival, 60
  {
    id: 'strongmanmaul', wtype: 'twohammer', name: 'Test Your Strength', monster: 'strongman', cls: 'paladin', reqLevel: 59, reqAttack: 57,
    desc: "The mallet from the high striker: a drum of red and cream staves as big as a bucket, hooped in gilt iron, a brass star nailed to either face and a dent in the middle of each star, on an ash haft bound in old leather. There is a bell inside it somewhere. It only rings for a proper hit.",
    it: melee('twohand', 120, 2.9, 2.5, 0.72, 0.34, 16, 13, "Two-handed. A Paladin's maul; every one a winner."),
  },
  {
    id: 'pennyseerstaff', wtype: 'staff', name: 'The Fortune', monster: 'pennyseer', cls: 'mage', reqLevel: 59, reqSpirit: 60,
    desc: "A staff of plum lacquer standing in a ring of small brass claws, and at the top of it a bigger claw with a ball of milky glass in its fingers. There is a lit window in the glass and somebody small moving about in the room behind it. A slot for a penny is let into the shaft, under your thumb.",
    it: spell('staff', 62, 0.62, 6, 'mothlight', 'The Third Card', "A war staff. A Mage's staff; it has already told you how this ends."),
  },
  {
    id: 'farrowsdual', wtype: 'dual', name: 'Tick and Tumble', monster: 'farrows', cls: 'rogue', reqLevel: 59, reqAttack: 58,
    desc: "Two throwing knives as long as your forearm, leaf-bladed, polished like mirrors: one wound in red tape to the guard and one in cream, with a tassel of the other's colour on each. They turn over once in the hand before they go in. They cannot help it.",
    it: melee('dual', 58, 2.3, 1.9, 0.27, 0.11, 6, 4, "Dual blades. A Rogue's pair; neither ever misses the catch."),
  },
  {
    id: 'farrowsbow', wtype: 'longbow', name: 'The High Wire', monster: 'farrows', cls: 'ranger', reqLevel: 59, reqAgility: 59,
    desc: "A tall bow painted in red and cream spirals like a tent pole, with gilt finials at both tips and a little platform of striped cloth below each. The string is a length of the wire itself. Look along it and there is a very small person walking there, arms out, doing very well.",
    it: shot('longbow', 72, 0.5, 8, "A longbow. A Ranger's bow; do not look down."),
  },
  {
    id: 'ringmastergreatsword', wtype: 'twosword', name: "The Swallower's Regret", monster: 'ringmaster', cls: 'warrior', reqLevel: 60, reqAttack: 58,
    desc: "The longest sword that the sword swallower ever tried: a straight broad blade of blued steel with a row of small moons cut through it from new to full, a gilt guard shaped like a pair of curtains drawn back, and a round red stone for a pommel. There are toothmarks, about two thirds of the way up.",
    it: melee('twohand', 110, 3.1, 2.55, 0.62, 0.28, 15, 11, "Two-handed. A Warrior's great sword; he very nearly did it."),
  },
  {
    id: 'ringmasterdagger', wtype: 'dagger', name: 'The Rose Stem', monster: 'ringmaster', cls: 'rogue', reqLevel: 60, reqAttack: 59,
    desc: "A slim black stiletto with a green enamel grip wound with thorns and a red silk rose for a pommel. He keeps it up his sleeve. If a hunter bows, it is a flower. It is a flower until quite late on.",
    it: melee('swordshield', 60, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; for you, from an admirer."),
  },
  {
    id: 'ringmasterstaff', wtype: 'staff', name: 'The Moon on a Stick', monster: 'ringmaster', cls: 'mage', reqLevel: 60, reqSpirit: 60,
    desc: "The Ringmaster's cane, grown to the height of a hunter: black lacquer with a silver ferrule, a ribbon of red silk at the throat, and on top of it a crescent moon of white enamel with a face, smiling, and a ring of little bulbs about it. They go on one after another, round and round.",
    it: spell('staff', 64, 0.62, 6, 'starspark', 'Limelight', "A war staff. A Mage's staff; the light finds you."),
  },
  // ------------------------------------------------------------------------------------------ the Unwritten Tale, 70
  {
    id: 'foldedsword', wtype: 'onesword', name: 'Papercut', monster: 'foldedknight', cls: 'warrior', reqLevel: 69, reqAttack: 67,
    desc: "A knight's sword folded out of one sheet of heavy cream paper, the creases pressed so hard that the edge is a line and nothing else. There is writing along the flat of it, the right way up on one side and backwards on the other. You do not feel it. You look down, a while after, and there it is.",
    it: melee('swordshield', 91, 2.7, 2.2, 0.36, 0.15, 9, 6, "Sword and shield. A Warrior's sword; it stings worse than anything."),
  },
  {
    id: 'paperqueenhammer', wtype: 'hammer', name: 'Castling', monster: 'paperqueen', cls: 'paladin', reqLevel: 69, reqAttack: 67,
    desc: "A chess piece on a handle: a rook as big as a helmet, turned out of white bone, its battlements chipped and its foot shod in black felt and gold, set crosswise on a short haft of chequered horn. It likes to go in a straight line.",
    it: melee('swordshield', 104, 2.45, 2.0, 0.53, 0.24, 12, 10, "One-handed. A Paladin's hammer; your move."),
  },
  {
    id: 'paperqueendagger', wtype: 'dagger', name: 'The Letter Opener', monster: 'paperqueen', cls: 'rogue', reqLevel: 69, reqAttack: 68,
    desc: "A narrow blade of white enamel with a crease down the middle, in a gold grip with a red wax seal for a guard. The seal has her face on it, and is not broken. Everything that it opens was addressed to somebody else.",
    it: melee('swordshield', 68, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; it reads what it likes."),
  },
  {
    id: 'cranewyrmbow', wtype: 'longbow', name: 'Folded Flight', monster: 'cranewyrm', cls: 'ranger', reqLevel: 69, reqAgility: 69,
    desc: "A great bow made of one wing of the Paper Wyrm: pleat over pleat of stiff white paper on a spine of gold wire, opening towards the tips like a fan, with faded letters running along every fold. A paper crane sits on the grip. It looks where you look.",
    it: shot('longbow', 82, 0.5, 8, "A longbow. A Ranger's great bow; each arrow is somebody's letter, and arrives."),
  },
  {
    id: 'unfinishedgreatsword', wtype: 'twosword', name: 'The Red Pencil', monster: 'unfinished', cls: 'warrior', reqLevel: 70, reqAttack: 68,
    desc: "A great sword made like the pencil that it was made from: a six-sided blade of red lacquered cedar with gold letters stamped down it, cut at the end to a long bare wedge, and the lead standing out of that as sharp as a lance. The guard is a brass ferrule and the pommel was a rubber. It has been chewed. It has never once been used to add anything.",
    it: melee('twohand', 126, 3.15, 2.6, 0.62, 0.28, 15, 11, "Two-handed. A Warrior's great sword; it takes things out."),
  },
  {
    id: 'unfinisheddual', wtype: 'dual', name: 'Cut and Paste', monster: 'unfinished', cls: 'rogue', reqLevel: 70, reqAttack: 69,
    desc: "A pair of long paper shears with the rivet knocked out, one to a hand: bright tapering blades flat on the inner side, black japanned bows to put the fingers through, and a thread of somebody's sentence still caught on one of them. They close on each other by themselves if you let them near.",
    it: melee('dual', 68, 2.3, 1.9, 0.27, 0.11, 6, 4, "Dual blades. A Rogue's pair; some parts will have to go."),
  },
  {
    id: 'unfinishedstaff', wtype: 'staff', name: 'The First Draft', monster: 'unfinished', cls: 'mage', reqLevel: 70, reqSpirit: 70,
    desc: "A goose quill taller than a hunter, grey and white, stripped half way up and bound there in gold wire, with a split steel nib at the top as big as a spade. Ink runs up it, not down. Hold it still for a moment and it starts a sentence. It has never got as far as a verb.",
    it: spell('staff', 72, 0.62, 6, 'gloom', 'Wet Ink', "A war staff. A Mage's staff; whatever it says next is so."),
  },
];

/** Whole suits, five pieces each, from those who are people. */
export const MID_SUITS = [
  {
    id: 'pennyseerset', name: "The Seer's Shawls", monster: 'pennyseer', tier: 'cloth', role: 'Mage', req: { reqSpirit: 59 },
    stats: { mana: 92, spell: 0.18, hp: 40 }, bonus: 'Full set: +92 max mana, +18% spell damage and +40 max health.',
    blurb: "What the Penny Seer wears behind her glass, and she has only ever worn the top half of it: plum velvet and teal silk, fringes, a great many coins, and the painted eye that sees you. The skirts had to be made up new, from the curtain. Dropped piece by piece by Madame Ninepence, the Penny Seer.",
    pieces: [
      ['helm', 'pennyseerhelm', "The Seer's Turban", 6, 'A turban of plum and teal silk wound high, a gilt eye on the front of it with a moonstone for the pupil, and rows of little coins that hang to the brow and ring when you nod.'],
      ['chest', 'pennyseerchest', 'Fortune Shawl', 11, 'A bodice of plum velvet under a fringed teal shawl sewn with cards, three of them showing at the breast and all the rest face down, held shut by a brass hand with an eye in the palm.'],
      ['arms', 'pennyseerarms', 'Coin Sleeves', 5, 'Wide velvet sleeves lined in teal, hemmed in coins, over brass bangles and long fingerless gloves. The joints at the knuckles are painted on. They were real ones, on her.'],
      ['legs', 'pennyseerlegs', 'Curtain Skirts', 8, 'Skirts cut from the booth\'s own curtain, plum with a gilt cord and a tassel at every pleat, and a strip of teal at the front with the moon on it, going from new to old.'],
      ['boots', 'pennyseerboots', 'Claw-Foot Slippers', 6, 'Velvet slippers with a brass claw standing round the toe of each, gripping a ball of glass. They do not roll. They click.'],
    ],
  },
  {
    id: 'ringmasterset', name: 'Centre Ring Regalia', monster: 'ringmaster', tier: 'leather', role: 'Ranger, Rogue', req: { reqAgility: 60 },
    stats: { stamina: 86, crit: 0.14 }, bonus: 'Full set: +86 max stamina and +14% critical chance.',
    blurb: "The Ringmaster's own working clothes: an old red tailcoat cut in leather as soft as a glove, gold frogging with a third of the bulbs gone, black breeches, boots to the knee, and the hat with the moon in the band. It fits whoever puts it on. That is the part that people ought to worry about. Dropped piece by piece by Mister Midnight.",
    pieces: [
      ['helm', 'ringmasterhelm', 'The Moon Hat', 8, 'A tall black hat with a dent in one side, a red band, and a crescent moon of white enamel in the band. Under the brim is a half mask with a smile on it, painted so well that it changes.'],
      ['chest', 'ringmasterchest', 'The Tailcoat', 12, 'A tailcoat of wine-red leather with black lapels and five rows of gold braid, each ending in a little round bulb, a cream waistcoat, a watch chain, and tails that reach the knee and are lined in stars.'],
      ['arms', 'ringmasterarms', "Showman's Gloves", 8, 'Epaulettes of gold cord with bulbs for the fringe, red sleeves with deep black cuffs, and white gloves. There is something up one of the sleeves. It is never the one that you look in.'],
      ['legs', 'ringmasterlegs', 'Riding Breeches', 9, 'Black leather breeches with a gilt stripe down each side and a coiled whip hung at the hip, for show.'],
      ['boots', 'ringmasterboots', 'Polished Topboots', 8, 'High black boots with a cuff of wine red and a gilt spur like a star. You can see your face in them, and somebody else standing behind it.'],
    ],
  },
  {
    id: 'foldedset', name: 'Foldplate', monster: 'foldedknight', tier: 'metal', role: 'Warrior, Paladin', req: { reqDefense: 69 },
    stats: { hp: 196, stamina: 34, crit: 0.05 }, bonus: 'Full set: +196 max health, +34 max stamina and +5% critical chance.',
    blurb: "A suit of plate armour folded out of paper, and then lacquered until it rang: cream faces with a gold edge to every crease, printed lines running across the folds and never meeting, a red wax seal to hold it at the throat. It is as hard as steel and weighs about as much as a letter. Dropped piece by piece by Sir Crease, the Folded Knight.",
    pieces: [
      ['helm', 'foldedhelm', 'The Paper Helm', 11, "A great helm in six folds with a sharp beak of a visor, a slit for the eyes ruled along an edge, and a plume cut from one strip and curled over a knife."],
      ['chest', 'foldedchest', 'Foldplate Cuirass', 17, 'A cuirass pleated from one sheet, a ridge down the breast as sharp as a ship\'s bow, gold along every crease, and a seal of red wax as big as a fist where a badge would be.'],
      ['arms', 'foldedarms', 'Dog-Eared Pauldrons', 11, 'Pauldrons that open like the corner of a page turned down, three leaves to a side, over pleated vambraces and gauntlets with a fold for every finger.'],
      ['legs', 'foldedlegs', 'Concertina Cuisses', 14, 'Tassets hung like a fan and greaves folded in and out down the shin. They open when you kneel, and shut again with a snap.'],
      ['boots', 'foldedboots', 'Pressed Sabatons', 11, 'Long pointed sabatons in overlapped folds. They make a sound like a page being turned, and only on one foot.'],
    ],
  },
  {
    id: 'unfinishedset', name: 'The Manuscript', monster: 'unfinished', tier: 'cloth', role: 'Mage', req: { reqSpirit: 70 },
    stats: { mana: 106, spell: 0.2, hp: 46 }, bonus: 'Full set: +106 max mana, +20% spell damage and +46 max health.',
    blurb: "The Author's robe, which is the Tale itself: long pages sewn edge to edge with black thread, written over, crossed out and written over again, going darker from the shoulders down until the hem is nothing but ink. The left sleeve is only a drawing of a sleeve, and is quite as warm as the other. Dropped piece by piece by the Unfinished Author.",
    pieces: [
      ['helm', 'unfinishedhelm', "The Author's Cowl", 8, 'A cowl of folded pages, a pair of round spectacles pushed up on the front of it and three quills stuck through the back, one of them still dripping.'],
      ['chest', 'unfinishedchest', 'Robe of Many Drafts', 12, 'A robe of manuscript pages in three layers, each corrected in a different hand and all of them the same hand, tied across with black ribbon and a small ink bottle at the breast.'],
      ['arms', 'unfinishedarms', 'Inkstained Cuffs', 7, 'One wide sleeve of written paper, black to the elbow, and one that is a few pencil lines and a little shading, with a hand coming out of it all the same.'],
      ['legs', 'unfinishedlegs', 'Crossed-Out Skirts', 9, 'Skirts of long galley pages with every line struck through, and a red ribbon hanging down the front to mark the place.'],
      ['boots', 'unfinishedboots', 'Carpet Slippers', 7, 'Old brown carpet slippers, trodden down at the heel, with ink on both toes. Somebody has walked a very long way in them, up and down.'],
    ],
  },
];

/** What the forge makes of the two beasts that leave parts for a suit. */
export const MID_FORGED_SUITS = [
  {
    id: 'gallopset', name: 'Gilded Gallop Plate', monster: 'dapplegrin', tier: 'metal', role: 'Warrior, Paladin', reqLevel: 60,
    stats: { hp: 178, stamina: 30 }, bonus: 'Full set: +178 max health and +30 max stamina.',
    blurb: "Made of a carousel horse, and proud of it: dappled grey plates with the paint crazed all over like old china, scrolls of gilt at every edge, roses carved at the joints, a red saddlecloth, and a helm with his wild eye on either side and a crest of gold mane. It wants to go round.",
    pieces: [
      ['helm', 'gallophelm', 'Flying Mane Helm', 9, 'A carved horse\'s head for a helm, grey and dappled, teeth bared and ears back, a bridle of red and gilt with a jewel on the brow, and a mane of gold leaf that is always streaming out behind.', { gildedwood: 4, brasspole: 2, ticketroll: 3 }],
      ['chest', 'gallopchest', 'Carousel Cuirass', 15, 'A deep dappled breastplate with a garland of carved roses laid across it, gilt scrolls down either side, and the hole in the middle of the back, plugged, where the pole went.', { gildedwood: 9, brasspole: 3, ticketroll: 4 }],
      ['arms', 'galloparms', 'Rosette Gauntlets', 9, 'Pauldrons like a pair of little round canopies, striped and scalloped, with a bulb on every scallop, over dappled vambraces and gilt gauntlets.', { gildedwood: 4, brasspole: 2, ticketroll: 3 }],
      ['legs', 'galloplegs', 'Saddlecloth Greaves', 12, 'Tassets of red saddlecloth fringed in gold over dappled thigh plates, a mirror let into each knee.', { gildedwood: 7, brasspole: 2, ticketroll: 3 }],
      ['boots', 'gallopboots', 'Gilt Hooves', 9, 'Sabatons carved as hooves, gilded, with a curl of painted feather at each ankle. They never quite touch the ground at the same time.', { gildedwood: 4, brasspole: 1, ticketroll: 2 }],
    ],
  },
  {
    id: 'craneset', name: 'Thousandfold Leathers', monster: 'cranewyrm', tier: 'leather', role: 'Ranger, Rogue', reqLevel: 70,
    stats: { stamina: 98, crit: 0.16 }, bonus: 'Full set: +98 max stamina and +16% critical chance.',
    blurb: "Paper off the Wyrm, waxed and worked until it was leather, and then folded back the way that it liked to go: layers of white feathers with pale writing on them, a hood with a long folded beak, red cord through all of it, and little cranes on threads at the belt that turn to face the wind.",
    pieces: [
      ['helm', 'cranehelm', 'Crane Hood', 9, "A white hood that comes forward into a long folded beak over the brow, with a spot of red on the crown and two dark eyes ruled in ink.", { cranefeather: 5, looseleaf: 3, livingink: 1 }],
      ['chest', 'cranechest', 'Jerkin of a Thousand Folds', 13, 'A close jerkin of folded white feathers lapped like scales, laced across in red cord, with a collar of longer ones that stands up when you run.', { cranefeather: 10, looseleaf: 5, livingink: 1 }],
      ['arms', 'cranearms', 'Wingfold Bracers', 9, 'Three long pleats folded back from each shoulder like a shut wing, and bracers of stiff paper bound round and round in red.', { cranefeather: 5, looseleaf: 3 }],
      ['legs', 'cranelegs', 'Pleated Leggings', 10, 'Grey leggings with a skirt of narrow pleats at each hip, and seven small paper cranes on a red thread down one side.', { cranefeather: 7, looseleaf: 4 }],
      ['boots', 'craneboots', 'Wading Boots', 9, 'Tall slim boots in black and white with three folded toes to each. They are quite dry, and always have been.', { cranefeather: 4, looseleaf: 2, livingink: 1 }],
    ],
  },
];

/** Whole shields that are nobody's suit, each drawn under its own name. */
export const MID_SHIELDS = [
  { id: 'pennyseershield', name: 'The Long Mirror', monster: 'pennyseer', def: 12, req: { reqDefense: 59 }, bonus: { hp: 60, stamina: 12 },
    desc: "An oval looking-glass out of the Hall of Mirrors in a heavy gilt frame of scrolls and roses, a face at the top of it laughing and a face at the bottom not. It makes whoever looks into it very short and very wide. Most of them stop to look." },
  { id: 'foldedshield', name: 'The Title Page', monster: 'foldedknight', def: 14, req: { reqDefense: 68 }, bonus: { hp: 80, stamina: 14 },
    desc: "A tall kite shield that is the front board of a book: brown leather, gold tooling, a brass corner at each point and a ribbon hanging out at the bottom. There is a place for the name of the story, in a wreath, and nothing in it." },
];

/** Trinkets: a cape, a pendant or a ring, one from each boss. */
export const MID_TRINKETS = [
  { id: 'strongmanneck', slot: 'neck', name: 'First Prize', monster: 'strongman', def: 4, req: { reqDefense: 58 }, bonus: { hp: 90, stamina: 18, melee: 0.05 },
    desc: "A medal as big as a saucer on a red and cream ribbon: a gilt bull with a man under each arm, and STRONGEST MAN ALIVE round the rim. Somebody has added (FORMERLY), quite neatly, on the back." },
  { id: 'dapplegrinring', slot: 'ring', name: 'The Brass Ring', monster: 'dapplegrin', def: 2, req: { reqAttack: 58 }, bonus: { melee: 0.06, crit: 0.06, hp: 40 },
    desc: "A plain thick brass ring. It hung on an arm beside the roundabout, just out of reach, and if you caught it as you went by you got another turn. Everybody who has ever had it in their hand has looked just that pleased." },
  { id: 'pennyseerneck', slot: 'neck', name: 'The Lucky Penny', monster: 'pennyseer', def: 2, req: { reqSpirit: 58 }, bonus: { mana: 46, spell: 0.09, crit: 0.03 },
    desc: "A big copper penny with a hole through it, on a black velvet band. It has the same head on both sides. It is not the head of anyone that you have heard of, but it is starting to look a little like you." },
  { id: 'farrowscape', slot: 'cape', name: 'The Safety Net', monster: 'farrows', def: 3, req: { reqAgility: 58 }, bonus: { crit: 0.06, ranged: 0.06, stamina: 20 },
    desc: "A cloak of knotted white cord over a striped lining, weighted at the hem with gilt balls. It was hung under the wire on the first night. On the second night they had got so good that somebody took it down to wear." },
  { id: 'ringmastercape', slot: 'cape', name: 'The Final Curtain', monster: 'ringmaster', def: 5, req: { reqDefense: 60 }, bonus: { hp: 130, stamina: 20, melee: 0.06, spell: 0.06 },
    desc: "A full length of the Big Top's own curtain: wine-red velvet, a hand deep in gold fringe, gathered at the shoulders with tasselled cords, and a lining of midnight blue with the moon in every phase. Pull the left cord and it closes. Do not pull the left cord." },
  { id: 'foldedring', slot: 'ring', name: 'The Wax Seal', monster: 'foldedknight', def: 3, req: { reqDefense: 68 }, bonus: { hp: 70, stamina: 22, melee: 0.05 },
    desc: "A heavy gold signet with a knob of red wax still stuck in it. The device is a fold, and round it, backwards, the word PROMISE. Nobody can say who made it, or to whom. It has been kept." },
  { id: 'inkblotring', slot: 'ring', name: 'The Stain', monster: 'inkblot', def: 2, req: { reqSpirit: 68 }, bonus: { mana: 44, spell: 0.1, hp: 30 },
    desc: "It is not a ring. It is a mark round your finger, black and wet looking, and it will not come off. It looks like a beetle. Turn your hand over and it looks like your mother. It means well." },
  { id: 'paperqueenneck', slot: 'neck', name: 'The Bookmark', monster: 'paperqueen', def: 3, req: { reqAttack: 68 }, bonus: { melee: 0.07, crit: 0.07, stamina: 20 },
    desc: "A long ribbon of dark red silk worn round the throat, with a gold crown at one end of it and a white pawn at the other. However far on you get, it is always at the page where you left off." },
  { id: 'cranewyrmcape', slot: 'cape', name: 'The Thousandth Crane', monster: 'cranewyrm', def: 4, req: { reqAgility: 69 }, bonus: { ranged: 0.07, crit: 0.07, stamina: 26 },
    desc: "A cloak of paper cranes strung wing to wing on red thread, hundreds of them, white and cream with one of gold. They say that if you fold a thousand you get a wish. There are nine hundred and ninety-nine here. You are meant to do the last." },
  { id: 'unfinishedneck', slot: 'neck', name: 'The Full Stop', monster: 'unfinished', def: 5, req: { reqSpirit: 70 }, bonus: { mana: 58, spell: 0.11, hp: 60 },
    desc: "One round black drop on a gold chain, as big as an olive and heavier than it has any right to be. It goes at the end. Everything that the Author ever wrote stops with a comma, or a dash, or in the middle of a" },
];

/** Forged from the two beasts that leave parts for weapons. */
export const MID_FORGED_WEAPONS = [
  { id: 'gallopspear', wtype: 'spear', name: 'The Barley-Sugar Pole', monster: 'dapplegrin', reqLevel: 60, recipe: { brasspole: 5, gildedwood: 2, ticketroll: 4 },
    desc: "The pole off a carousel horse, brass, twisted like barley sugar from end to end, with a gilt ball for a butt, a rose of carved wood at the grip, and the finial off the top of the canopy for a point: a long leaf of gold with a pennon of red and cream behind it. It likes to go up and down.",
    it: melee('twohand', 100, 3.5, 1.4, 0.48, 0.2, 12, 8, 'Two-handed. Hold on tight.') },
  { id: 'inkblotscythe', wtype: 'scythe', name: 'Run On', monster: 'inkblot', reqLevel: 70, recipe: { livingink: 5, looseleaf: 6 },
    desc: "A scythe with a blade that somebody spilled: a great hooked run of black ink gone hard in the air, drops along the back of it that never fall, glossy blue where the light goes through, on a pole of rolled pages bound in red tape. Where it has been, things are harder to read.",
    it: melee('twohand', 114, 3.5, 2.8, 0.58, 0.25, 14, 10, 'Two-handed. It goes on and on and') },
];

/** What every kill may leave for the pack. */
export const MID_DROPS = {
  malletclown: leaves(['ticketroll', 0.5, 1, 2]),
  knifethrower: leaves(['ticketroll', 0.4, 1, 1], ['midnightlemonade', 0.06, 1, 1]),
  dancingbear: leaves(['ticketroll', 0.8, 1, 2], ['midnightlemonade', 0.12, 1, 1]),
  strongman: leaves(['ticketroll', 1, 2, 4], ['midnightlemonade', 0.5, 1, 1]),
  dapplegrin: leaves(['gildedwood', 1, 2, 4], ['brasspole', 1, 1, 2], ['ticketroll', 1, 1, 3]),
  pennyseer: leaves(['ticketroll', 1, 2, 4], ['midnightlemonade', 0.5, 1, 1]),
  farrows: leaves(['ticketroll', 1, 2, 4], ['midnightlemonade', 0.5, 1, 1]),
  ringmaster: leaves(['midnightlemonade', 1, 1, 2], ['ticketroll', 1, 3, 6]),
  marginhare: leaves(['looseleaf', 0.5, 1, 2]),
  inkscribe: leaves(['looseleaf', 0.4, 1, 1], ['coldtea', 0.06, 1, 1]),
  joustsnail: leaves(['looseleaf', 0.8, 1, 2], ['coldtea', 0.12, 1, 1]),
  foldedknight: leaves(['looseleaf', 1, 2, 4], ['coldtea', 0.5, 1, 1]),
  inkblot: leaves(['livingink', 1, 2, 3], ['looseleaf', 1, 1, 3]),
  paperqueen: leaves(['looseleaf', 1, 2, 4], ['coldtea', 0.5, 1, 1]),
  cranewyrm: leaves(['cranefeather', 1, 2, 5], ['livingink', 0.3, 1, 1], ['looseleaf', 1, 1, 3]),
  unfinished: leaves(['coldtea', 1, 1, 2], ['looseleaf', 1, 3, 6]),
};
