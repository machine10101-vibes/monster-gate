import { CASTLE_FLOORS, FALENSTINE, FALENSTINE_BUILDINGS, KEEP, doorFront, keepWorldOf, worldOf } from './falenstine.js';

/**
 * The people of Falenstine: the harbor, the market, the craft and temple quarters, the barracks, the homes, and the
 * three floors of the castle. `place` is a building id (stand at its door, with an optional offset) or a local
 * [x, z]. `service` opens the matching shop: market, forge, alchemy, exchange, storage, or a voyage.
 */

const SKINS = [0xf0c09a, 0xe0b890, 0xd8a882, 0xc58a5e, 0xb07850, 0x8a5a3a];
const HAIRS = [0x2a1a14, 0x5a2a1a, 0xd8a040, 0x1a120e, 0x8a8e94, 0x6a4a2a, 0xa8502a, 0xe8d8b0];

function look(seed, tunic, extra = {}) {
  return {
    skin: SKINS[seed % SKINS.length],
    hair: HAIRS[(seed * 3) % HAIRS.length],
    hairStyle: seed % 3 === 0 ? 'long' : 'short',
    tunic,
    sleeve: 0xe9dfc8,
    pants: 0x40352c,
    boots: 0x2a1e16,
    belt: true,
    seed,
    ...extra,
  };
}

const person = (id, name, title, place, tunic, seed, lines, extra = {}) => ({ id, name, title, place, tunic, seed, lines, ...extra });

/** Captain Merrow as he waits on the Pirate Shore pier: the NPC definition the overworld builder adds. */
export function shoreCaptain(spot) {
  return {
    id: 'merrow-shore',
    name: 'Captain Merrow',
    title: 'Master of the Tidecaller',
    spot,
    yaw: Math.PI / 2,
    service: 'voyage',
    voyage: 'falenstine',
    look: look(301, 0x1f3a5f, { hat: 'cap', hatColor: 0x1f3a5f, beard: true }),
    lines: [
      'The Tidecaller sails for Falenstine, the great harbor city of Casindora. Speak to me when you are ready to board.',
      'It is a short crossing and the sea is kind this season. The king pays for every passage.',
    ],
    roam: null,
  };
}

/* ---------------------------------- the city ---------------------------------- */

const CITY = [
  // The harbor
  person('merrow', 'Captain Merrow', 'Master of the Tidecaller', [172, 203], 0x1f3a5f, 301, [
    'The Tidecaller sails between Falenstine and the Pirate Shore of Noreldin on every tide. Tell me when you are ready to sail.',
    'Mind the gangway. She is the biggest ship on this coast and she does not like to be kept waiting.',
  ], { service: 'voyage', voyage: 'noreldin', hat: 'cap', hatColor: 0x1f3a5f, beard: true }),
  person('brenna', 'Brenna Tolliver', 'Harbormaster', ['harbormaster', 0, 1.5], 0x2a4a7a, 302, [
    'Every ship that enters Falenstine reports to me. Every ship that leaves reports to me twice.',
    'The chain across the channel comes down at dawn and goes up at dusk. Pirates have learned to respect it.',
  ]),
  person('dunstan', 'Dunstan Pell', 'Customs Officer', ['customs', 4, 1.5], 0x6a3030, 303, [
    'Nothing taxable has ever come off the Tidecaller. That makes me suspicious of the Tidecaller.',
    'Monster parts are free of duty. The queen decided that after the third riot.',
  ], { hat: 'cap', hatColor: 0x2a2420 }),
  person('perrin', 'Old Perrin', 'Fishmonger', ['fishmarket', 0, 1.5], 0x365d75, 304, [
    'Tuna, stingray, tiger shark! Cooked or raw, the sea provides.',
    'A good cook can turn a raw catch into a meal that heals. Ask any hunter.',
  ], { beard: true }),
  person('teo', 'Teo', 'Dockhand', [171, 186], 0x8a5a34, 305, [
    'Seventy crates today and the day is not half done.',
    'Do not stand on the edge of the quay. The basin is deep and I am tired of fishing people out.',
  ], { roam: [[169, 178, 175, 222]] }),
  person('jessa', 'Jessa Wren', 'Sailor', [100, 172], 0x2f8f86, 306, [
    'Three months out of Noreldin and the first thing I want is a floor that does not move.',
    'They say the north of Casindora burns with volcanoes, and the cape in the east is all snow. Nobody here has crossed either.',
  ]),
  person('orla', 'Orla', 'Net-mender', [88, 204], 0x9a6a3a, 307, [
    'Nets tear on every voyage. I sew them on every landing.',
    'My mother mended nets here before the walls were built.',
  ]),
  person('pip', 'Pip', 'Lamplighter', [124, 168], 0xd8a22a, 308, [
    'When dusk comes I light every lamp from the harbor to the castle door. Two hundred and twelve of them.',
  ], { roam: [[90, 166, 170, 176]] }),
  // The market square
  person('odalys', 'Odalys', 'Item Merchant', [101, 140], 0x89652e, 309, [
    'Potions, tools, supplies. Whatever you forgot in Noreldin, I have it here for a fair price.',
  ], { service: 'market' }),
  person('vesper', 'Vesper Lang', 'Exchange Broker', ['exchange', 0, 1.5], 0x1f2c40, 310, [
    'The Falenstine Exchange House trades with the same ledger as Gilantre. A hunter in Noreldin can buy what you list here.',
    'The house takes its fee only when something sells.',
  ], { service: 'exchange' }),
  person('hadwin', 'Hadwin Crisp', 'Exchange Clerk', ['exchange', 4, 1.5], 0x365d75, 311, [
    'Collect your gold at the counter, less the house fee.',
  ], { service: 'exchange' }),
  person('rosamund', 'Rosamund', 'Baker', [158, 142], 0xd8b890, 312, [
    'Warm bread, honey rolls, crab pasties. The ovens start before the gulls wake.',
  ], { apron: 0xf0e6cc }),
  person('garrick', 'Garrick', 'Butcher', [102, 146], 0x7a2a2a, 313, [
    'Boar, venison, a bit of pigeon pie for the brave.',
  ], { apron: 0xd8c8b0, beard: true }),
  person('samir', 'Samir Haddad', 'Spice Trader', [160, 128], 0xc8402f, 314, [
    'Saffron from the south coast, pepper from the jungle, salt from my own pans.',
    'Nobody has mapped the middle of Casindora. The caravans go around it.',
  ]),
  person('wren', 'Wren', 'Flower Seller', [140, 150], 0xe86a8a, 315, [
    'Seaside roses! One for the lady, one for the lady\'s sister.',
  ], { roam: [[88, 130, 172, 164]] }),
  person('ilvane', 'Ilvane', 'Cloth Merchant', [114, 130], 0x7a3a8a, 316, [
    'Silk from the east, wool from the hills, sailcloth by the bolt.',
  ]),
  person('lysander', 'Lysander', 'Bard', [130, 152], 0x8a1e3a, 317, [
    'I sing of the fall of Hellspire. It has not happened yet, but I like to be ready.',
    'Toss a coin in the fountain and I will play your favourite.',
  ], { hat: 'cap', hatColor: 0x8a1e3a }),
  // The craft quarter
  person('hadrik', 'Hadrik Ironvale', 'Master Smith', ['smithy', 0, 1.5], 0x6a4a32, 318, [
    'Bars and hammers, that is all a smith needs. The forge here is the same as Bram\'s in Oakhollow, only hotter.',
    'Smelt your ore at the forge and work the bars on an anvil. Both are free to any hunter who minds the sparks.',
  ], { beard: true, apron: 0x3e3a38, bracer: true }),
  person('selka', 'Selka', 'Armorer', ['smithy', 4, 1.8], 0x5a5e66, 319, [
    'A good helm saves more lives than a good sword.',
  ], { apron: 0x3e3a38 }),
  person('tamsin', 'Tamsin Quill', 'Fletcher', ['fletchery', 0, 1.5], 0x2a6a3a, 320, [
    'Open the Fletching skill in your stats page and you can make arrows of every metal, from copper to platinum.',
    'Heads from the forge, shafts from any wood, a feather to finish. That is all an arrow is.',
  ]),
  person('joss', 'Joss', 'Carpenter', ['masons', 0, 1.5], 0x8a6a3a, 321, [
    'The new gallery in the castle took four hundred beams. I carried most of them myself.',
  ]),
  person('bodmin', 'Bodmin', 'Tanner', ['tannery', 0, 1.5], 0x6a4a2a, 322, [
    'Hides stink. Coin does not. I have made peace with both.',
  ], { apron: 0x5a3a22 }),
  person('ferris', 'Ferris', 'Stablemaster', ['stables', 0, 1.5], 0x5a4438, 323, [
    'The king\'s horses are the finest on the coast and they know it.',
    'No mounts for hire. Not yet. Ask me again after the roads are built.',
  ]),
  person('nell', 'Nell', 'Cobbler', [70, 120], 0xa86a3a, 324, [
    'Boots wear out faster in a city with this many cobbles.',
  ]),
  // The temple and guild quarter
  person('maelis', 'High Priestess Maelis', 'Cathedral of the Tide', ['cathedral', 0, 1.5], 0xe8f0f8, 325, [
    'The tide takes all things and returns what is owed. The queen taught the city that.',
    'The cathedral is open to every hunter. Even the ones who track mud across my floor.',
  ], { hat: 'hood', hatColor: 0xe8f0f8 }),
  person('corin', 'Acolyte Corin', 'Temple Acolyte', ['cathedral', 0, 5], 0xd8e4f0, 326, [
    'I light forty candles every evening. My arms are fire and my heart is calm.',
  ]),
  person('zerith', 'Zerith', 'Alchemist', ['apothecary', 0, 1.5], 0x3a2460, 327, [
    'Healing draughts, spirit philters. Brew your own in Noreldin if you have the patience.',
  ], { service: 'alchemy', hat: 'hood', hatColor: 0x3a2460 }),
  person('lorne', 'Lorne', 'Apothecary', ['apothecary', 4, 1.8], 0x2a5a4a, 328, [
    'Moonmoss for fever, nightroot for sleep. Do not mix them.',
  ]),
  person('ysolde', 'Ysolde', 'Librarian', ['library', 0, 1.5], 0x4a3a6a, 329, [
    'Silence, please. There is a hunter in the history section arguing with a skeleton.',
    'We have a map of every tile of Noreldin. Casindora is mostly blank, and the king wants it filled.',
  ]),
  person('thaddeus', 'Archmage Thaddeus Vorn', 'Mage School', ['magetower', 0, 1.5], 0x2a3a8a, 330, [
    'The tower leans because the ground leans. I refuse to take any other explanation.',
    'The gates that open in Noreldin are not the only ones. Some of them have not opened yet.',
  ], { hat: 'hood', hatColor: 0x2a3a8a, beard: true }),
  person('pim', 'Pim', 'Mage Student', ['magetower', 3, 4], 0x6a3a9a, 331, [
    'I turned a mouse into a candle. The mouse is fine. The candle is a bit nervous.',
  ]),
  person('corvane', 'Corvane Ledger', 'Vault Keeper', ['bank', 0, 1.5], 0x1f2c40, 332, [
    'Anything you store in a Vault of Falenstine crate is safe until you return for it.',
    'I have never lost a coin. Ask the queen. She counts them.',
  ], { service: 'storage' }),
  person('rhoswen', 'Guildmaster Rhoswen', 'Hunter Guild of Falenstine', ['guildhall', 0, 1.5], 0x2f7f5a, 333, [
    'Welcome to the Falenstine chapter of the Hunter Guild. Our charter is the same as Oakhollow\'s: kill what threatens the city.',
    'Nothing on this continent has been mapped past the walls. The guild will pay well for the first reports.',
    'The wilds beyond the north gate are not open yet. The king has promised a road, and the king keeps his word, slowly.',
  ], { strap: 0x2a5f44, vest: true }),
  person('bellamy', 'Bellamy', 'Guild Quartermaster', ['guildhall', 4, 3], 0x4a3a2c, 334, [
    'Rations, bandages, a good word. No rope, the last hunter took it all.',
  ]),
  // The barracks and the gates
  person('aldous', 'Sir Aldous', 'Captain of the City Guard', [226, 74], 0x7a2a2a, 335, [
    'Eight hundred men hold these walls and not one of them has had to draw a sword in anger since the pirate war.',
    'Report anything suspicious to me. The gulls count.',
  ], { metal: 0x8a8e94, beard: true }),
  person('guard-n1', 'Gate Guard Hale', 'North Gate', [124.5, 35.4], 0x6a2a2a, 336, [
    'The King\'s Road runs north through the downs to the high country. Keep to the cobbles and the wolves keep to the trees.',
  ], { metal: 0x8a8e94 }),
  person('guard-n2', 'Gate Guard Rook', 'North Gate', [135.5, 35.4], 0x6a2a2a, 337, [
    'The inn outside the gate has a fire all night. Walk out to it before dark, not after.',
  ], { metal: 0x8a8e94 }),
  person('guard-w1', 'Gate Guard Nell', 'West Gate', [38, 100.4], 0x6a2a2a, 380, [
    'The Coast Road goes down to Saltwick. Good fish, bad weather, and the best storyteller on the shore.',
  ], { metal: 0x8a8e94 }),
  person('guard-w2', 'Gate Guard Tam', 'West Gate', [38, 103.8], 0x6a2a2a, 381, [
    'We close the west gate at midnight. Mostly to keep the fishwives from trading before dawn.',
  ], { metal: 0x8a8e94 }),
  person('guard-e1', 'Gate Guard Brisk', 'East Gate', [243, 100.4], 0x6a2a2a, 382, [
    'East Road leads to the farms and the downs beyond. Carts all day, wolves all night.',
  ], { metal: 0x8a8e94 }),
  person('guard-e2', 'Gate Guard Lorne', 'East Gate', [243, 103], 0x6a2a2a, 383, [
    'If you want the grain merchants, go to the exchange. If you want the grain, go to the farms.',
  ], { metal: 0x8a8e94 }),
  person('guard-h1', 'Chain Warden Ossa', 'Harbor Fort', [88, 226], 0x2a4a7a, 338, [
    'We raise the chain at dusk. Anything that tries to ram it meets the arms.',
  ], { metal: 0x8a8e94 }),
  person('guard-h2', 'Chain Warden Bryce', 'Harbor Fort', [172, 226], 0x2a4a7a, 339, [
    'The lighthouse on the east arm burns oil all night. It has never once gone out.',
  ], { metal: 0x8a8e94 }),
  person('recruit', 'Recruit Dale', 'City Guard', [214, 80], 0x8a5a34, 340, [
    'Six hours of drill and I still do not know which foot is my left.',
  ], { metal: 0x8a8e94, roam: [[200, 74, 250, 86]] }),
  person('guard-c1', 'Ward Guard Fenn', 'Castle Ward', [124, 118], 0xb02a2a, 341, [
    'The castle is open to hunters. Mind the king\'s carpets.',
  ], { metal: 0xc8ccd4 }),
  person('guard-c2', 'Ward Guard Marl', 'Castle Ward', [136, 118], 0xb02a2a, 342, [
    'Stairs behind the great doors. Floors one, two, three. No elevators, no excuses.',
  ], { metal: 0xc8ccd4 }),
  // Homes and streets
  person('hartley', 'Mother Hartley', 'Resident', [52, 70], 0x8a4a4a, 343, [
    'Three sons at sea and a daughter in the guard. I sleep with one ear open.',
  ]),
  person('bo', 'Bo', 'Child', [88, 100], 0xe8b840, 344, [
    'I am going to be a hunter! I am going to kill the biggest thing there is!',
    'My mum says I have to be home before the lamps.',
  ], { scale: 0.7, roam: [[84, 40, 100, 118]] }),
  person('lia', 'Lia', 'Child', [90, 106], 0xe86a8a, 345, [
    'Bo cheats at tag.',
  ], { scale: 0.7, roam: [[84, 40, 100, 118]] }),
  person('fisher', 'Old Marl', 'Fisherman', [90, 216], 0x4a6a8a, 346, [
    'Fifty years on the water and the sea still has not told me what it wants.',
  ], { beard: true }),
  person('fenn', 'Fenn', 'Castle Gardener', [100, 66], 0x3a6a3a, 347, [
    'The king likes his hedges square and his roses scarlet. The queen likes the opposite.',
  ], { hat: 'cap', hatColor: 0x6a5a2a, roam: [[90, 40, 120, 100]] }),
  person('maren', 'Widow Maren', 'Resident', [196, 100], 0x2a2a30, 348, [
    'My husband went to hunt in Noreldin and found a wife there. I do not talk about it.',
  ]),
  person('evander', 'Lady Evander', 'Noble', [150, 160], 0x9a2a5a, 349, [
    'A city should be loud. A noble district should not. I am working on that.',
  ]),
  person('courier', 'Kest', 'Royal Courier', [184, 120], 0xb02a2a, 350, [
    'Letters for the harbor, letters for the guild, letters for the king. I run them all.',
  ], { roam: [[176, 104, 182, 226]] }),
  person('tobias', 'Tobias', 'Beggar', [76, 160], 0x6a5a3a, 351, [
    'A coin for an old sailor? I knew the sea before it knew you.',
  ]),
  person('scholar', 'Ansel', 'Scholar', [214, 160], 0x5a3a8a, 352, [
    'I am cataloguing every barnacle in the harbor. It is going well.',
  ]),
];

/* ---------------------------------- the castle ---------------------------------- */

/** Positions on the floors (local cells). Floor z0 values: 20, 110, 200. */

/* ---------------------------------- the country ---------------------------------- */

const COUNTRY = [
  person('hollin', 'Wat Hollin', 'Farmer', [196, -84], 0x7a4a2a, 390, [
    'Wheat all the way to the wall. The city eats more bread than I can bake. Mind the rows, I just planted.',
    'The scarecrow is not very good. The crows know it. I know it. He does not.',
  ], { hat: 'straw', beard: true, roam: [[180, -85, 236, -73]] }),
  person('hollin-hand', 'Merrin', 'Farmhand', [200, -40], 0x8a6a3a, 391, [
    'Barley in the north field, wheat in the south. The wolves stay off the road when the sun is up.',
  ], { hat: 'straw', roam: [[165, -55, 240, -16]] }),
  person('marrow', 'Odo Marrow', 'Farmer', [306, -96], 0x5a7a3a, 392, [
    'My grandfather cleared this ground with an axe. I plant it with a prayer and a good rake.',
    'You want a safe road? Follow the cobbles toward Falenstine. You want a good hunt? Go north.',
  ], { hat: 'straw', roam: [[290, -96, 342, -84]] }),
  person('marrow-hand', 'Tilda', 'Farmhand', [300, -40], 0x9a5a4a, 393, [
    'I carry the sacks to the East Road every dawn. The gate guards pretend not to hear the wheels.',
  ], { hat: 'straw', roam: [[272, -58, 340, -20]] }),
  person('innkeeper', 'Bessa Quill', 'Keeper of The Weary Pilgrim', [160.5, 4], 0x9a3a3a, 394, [
    'Stew, bread and a bed that does not move. That is more than the sea ever gave you.',
    'Half my guests come for the fire and the other half come for the gossip. The gossip is free.',
  ], { apron: 0xeadfc6 }),
  person('stabler', 'Garrick Voss', 'Stablemaster', [105.5, 4], 0x6a4a2a, 395, [
    'Horses for the king, mules for the merchants, and a very bad-tempered goat for anyone who annoys me.',
  ], { beard: true }),
  person('peddler', 'Tamsin Reed', 'Roadside Peddler', [142, -38], 0x3f7a8a, 396, [
    'Ribbons, whetstones, boiled sweets. Nothing a hunter needs, everything a hunter forgets.',
    'The big market is inside the walls. I sell to the people who cannot be bothered to queue.',
  ], { hat: 'cap', hatColor: 0x6a2a2a, roam: [[137, -44, 150, -32]] }),
  person('pilgrim', 'Brother Aldous', 'Pilgrim', [126.5, -93], 0x6a5a4a, 397, [
    'The shrine is older than the city. The first king rested here on his way south and left his sword on the stone.',
    'They say the sword is in the castle now. They also say it is in the sea. People say all sorts.',
  ], { hat: 'hood', beard: true }),
  person('watch1', 'Watchman Ives', 'Tower Watch', [148, -47], 0x6a2a2a, 398, [
    'I count what goes along the road. Sixteen wagons, two knights, a goat. The goat is the problem.',
  ], { metal: 0x8a8e94 }),
  person('watch2', 'Watchwoman Corra', 'Tower Watch', [78, -125], 0x6a2a2a, 399, [
    'From the top I can see the smoke of the northern volcanoes on a clear day. They do not look friendly.',
    'The King\'s Road ends past the downs. After that it is wolf country and I would not follow it unarmed.',
  ], { metal: 0x8a8e94 }),
  person('scout', 'Rhea Hartwood', 'Hunter Scout', [122, -132], 0x2f5a3a, 400, [
    'I scout the downs for the guild. There are Casindora beasts out there that have never met a hunter. They will.',
    'Bring your own arrows. The road is long and the fletchers are all in the city.',
  ], { hat: 'hood' }),
  person('carter', 'Dov Cartwright', 'Wagon Driver', [268, 103], 0x7a5a3a, 401, [
    'East Road, then the farms, then back. Same wheel, same rut, thirty years.',
  ], { beard: true, roam: [[256, 100, 278, 106]] }),
  person('salt-corwin', 'Corwin Salt', 'Fisherman', [-78, 200], 0x365d75, 402, [
    'Saltwick has fished this water since before there was a Falenstine. The harbor tax is new. The fish are not.',
    'Tuna on the long line, stingray on the short. Cook them and they will keep a hunter on his feet.',
  ], { hat: 'cap', hatColor: 0x2a3a4a, beard: true, roam: [[-90, 202, -72, 210]] }),
  person('salt-marnie', 'Marnie Salt', 'Net Mender', [-58, 208], 0x8a4a6a, 403, [
    'A net is a promise. I keep mine. Ask me how many holes it has and I will lie.',
  ], { roam: [[-64, 204, -52, 212]] }),
  person('salt-hobb', 'Old Hobb', 'Storyteller', [-72, 210], 0x6a5a4a, 404, [
    'I was on the first ship across from Noreldin. The sea ate two of her masts and I ate the rest of the biscuit.',
    'There is a place in the north where the ground breathes smoke. I have not been. I have only told it, which is nearly as brave.',
  ], { beard: true }),
  person('salt-pip', 'Pip', 'Net Boy', [-66, 226], 0x4a8a8a, 405, [
    'The big boats come in with the tide. I get to count them. Nobody else counts them. It is my whole job.',
  ], { roam: [[-76, 222, -56, 230]] }),
  person('salt-wick', 'Granny Wick', 'Elder of Saltwick', [-90, 191], 0x7a4a7a, 406, [
    'Four generations in that hut and the roof has leaked in every one. We have learned to love the sound.',
  ], {}),
  // Class trainers. Their ids are the plain ftr_* ids the class quests name.
  person('ftr-warrior', 'Hagra Steelborn', 'Warrior Trainer', [206, 72], 0x7a2a2a, 410, [
    'Steel first, pride after. I teach what the barracks forgot.',
    'Gold and the scars to show for it. Those are my only prices.',
  ], { npcId: 'ftr_warrior', service: 'trainer', trainerClass: 'warrior', metal: 0x8a8e94, bracer: true }),
  person('ftr-ranger', 'Corin Ashfeather', 'Ranger Trainer', ['fletchery', 5, 1.6], 0x2f5a3a, 411, [
    'The fletchers make arrows. I make the hands that loose them.',
    'Your pet learns from you. Learn well and it will too.',
  ], { npcId: 'ftr_ranger', service: 'trainer', trainerClass: 'ranger', hat: 'hood', hatColor: 0x2a4a2a }),
  person('ftr-mage', 'Maelis Vey', 'Mage Trainer', ['magetower', -5, 1.6], 0x3a2a8a, 412, [
    'The school teaches theory. I teach what happens when the theory catches fire.',
    'Bring gold. Spellbooks are not free, and neither is my patience.',
  ], { npcId: 'ftr_mage', service: 'trainer', trainerClass: 'mage', hat: 'hood', hatColor: 0x2a1a5a }),
  person('ftr-paladin', 'Dame Oriel Sunward', 'Paladin Trainer', ['cathedral', -7, 1.6], 0xe8e0c8, 413, [
    'The light asks for nothing. The training asks for a great deal.',
    'Kneel if you like. Then stand up and lift the hammer.',
  ], { npcId: 'ftr_paladin', service: 'trainer', trainerClass: 'paladin', metal: 0xd8c890 }),
  // The rogue trainer stands in the lane between The Drowned Anchor and the tannery, off the street.
  person('ftr-rogue', 'Emmet Dunnock', 'Rogue Trainer', [67, 178.5], 0x2e2a3a, 428, [
    'The tavern is loud and the tannery stinks. Nobody stops in this lane, which is why I am in it.',
    'I teach the late lessons. Bring gold, and come by the back way next time.',
  ], { npcId: 'ftr_rogue', service: 'trainer', trainerClass: 'rogue', hat: 'hood', hatColor: 0x242030 }),
];

const CASTLE = [
  // The Great Hall (floor 1)
  person('halvard', 'Steward Halvard', 'Castle Steward', [340, 80], 0x1f2c40, 360, [
    'Welcome to Castle Falenstine. The stairs at the north end of this hall go up to the Throne Room.',
    'The kitchens are to the west, the guardroom to the south-west, the servants\' hall to the east and the armory south-east.',
  ]),
  person('beatrix', 'Mistress Beatrix', 'Head Cook', [300, 34], 0xf0e6cc, 361, [
    'Forty loaves, six roasts, one very rude pie. Out of my kitchen unless you are hungry.',
  ], { apron: 0xf0e6cc, hat: 'cap', hatColor: 0xf0e6cc }),
  person('kitchenboy', 'Wick', 'Kitchen Boy', [292, 50], 0x8a5a34, 362, [
    'Do not tell Mistress Beatrix I ate the tarts.',
  ], { scale: 0.8 }),
  person('bevan', 'Sergeant Bevan', 'Castle Guard', [300, 78], 0xb02a2a, 363, [
    'The guardroom stays warm all winter. That is the whole job.',
  ], { metal: 0xc8ccd4 }),
  person('maud', 'Maud', 'Servant', [378, 34], 0x6a6a7a, 364, [
    'Two hundred candles to trim before supper.',
  ]),
  person('armsmaster', 'Armsmaster Crowe', 'Keeper of the Armory', [378, 78], 0x5a5e66, 365, [
    'Every blade in this armory is older than your family. Look, do not touch.',
  ], { beard: true, metal: 0x8a8e94 }),
  person('hallguard1', 'Hall Guard Orrin', 'Castle Guard', [330, 94], 0xb02a2a, 366, [
    'No weapons drawn in the hall. The carpet is ancient.',
  ], { metal: 0xc8ccd4 }),
  person('hallguard2', 'Hall Guard Teague', 'Castle Guard', [350, 94], 0xb02a2a, 367, [
    'The great doors open onto the forecourt. Down the steps, onto the avenue, and the whole city is yours.',
  ], { metal: 0xc8ccd4 }),
  // The Throne Room (floor 2)
  person('alaric', 'King Alaric VII', 'King of Falenstine', [340, 124], 0x6a1e8a, 370, [
    'Welcome, hunter. My ships brought you here, so my city is yours for as long as you wish to stay.',
    'The beasts of Noreldin are known to me. The beasts of Casindora are not. That is why I am paying hunters.',
    'There is a continent beyond these walls and it has no map. I mean to have one before I die.',
  ], { hat: 'crown', hatColor: 0xe6b73c, beard: true, metal: 0xe6b73c }),
  person('isolde', 'Queen Isolde', 'Queen of Falenstine', [348, 124], 0xe8f0f8, 371, [
    'The sea gave us this harbor and I mean to keep it. Anything that threatens the harbor threatens me.',
    'Be kind to the cathedral. The High Priestess is more dangerous than any of my generals.',
  ], { hat: 'crown', hatColor: 0xe6b73c }),
  person('elara', 'Princess Elara', 'Heir to the Throne', [330, 130], 0xe86a8a, 372, [
    'Father says I may not hunt until I am sixteen. I have been sixteen for three months and he has not noticed.',
  ]),
  person('wizard', 'Court Wizard Mordane', 'Court Wizard', [310, 120], 0x4a2a8a, 373, [
    'My advice to the king is always correct. His interest in it is not.',
  ], { hat: 'hood', hatColor: 0x4a2a8a, beard: true }),
  person('pippin', 'Pippin', 'Court Jester', [330, 170], 0xd8402f, 374, [
    'What do you call a hunter with no sword? A very quiet hunter. I will be here all night.',
  ], { roam: [[324, 150, 356, 180]] }),
  person('herald', 'Herald Ambrose', 'Royal Herald', [350, 170], 0xb02a2a, 375, [
    'Hear ye! Hunters are always welcome at the king\'s table! The king does not always know this.',
  ]),
  person('chronicler', 'Chronicler Edda', 'Royal Chronicler', [298, 130], 0x4a3a2c, 376, [
    'I record everything the king does. He prefers I record it favourably.',
  ]),
  person('knight1', 'Sir Cador', 'Knight of the Realm', [372, 130], 0xc8ccd4, 377, [
    'Sworn to the king, sworn to the sea, sworn to the very good wine.',
  ], { metal: 0xc8ccd4 }),
  person('chaplain', 'Chaplain Borin', 'Castle Chaplain', [372, 170], 0xe8f0f8, 378, [
    'The chapel is quiet. The king is not. I prefer the chapel.',
  ]),
  // The Royal Gallery (floor 3)
  person('cassian', 'Astronomer Cassian', 'Royal Astronomer', [372, 220], 0x2a3a8a, 380, [
    'The stars over Casindora are not the stars over Noreldin. Someone should write that down. I have.',
  ], { hat: 'hood', hatColor: 0x2a3a8a }),
  person('mordecai', 'Treasurer Mordecai Vale', 'Royal Treasurer', [300, 270], 0x6a5a1a, 381, [
    'The treasury is full. The treasury is always full. Please stop asking me how full.',
  ], { beard: true }),
  person('anselm', 'Dr. Anselm', 'Royal Physician', [300, 220], 0xe8f0f8, 382, [
    'Rest, water, and no more heroics. If that fails, call me.',
  ], { hat: 'cap', hatColor: 0xe8f0f8 }),
  person('veyra', 'Veyra', 'Royal Spymaster', [372, 260], 0x2a2a30, 383, [
    'I do not exist. That is the first rule. The second rule is that I know what you did last winter.',
  ], { hat: 'hood', hatColor: 0x2a2a30 }),
  person('gallery-guard', 'Royal Guard Captain Thorne', 'Royal Guard', [340, 244], 0xe6b73c, 384, [
    'The king sleeps here, so I do not. That is how it works.',
  ], { metal: 0xe6b73c, beard: true }),
  person('oldservant', 'Old Hob', 'Royal Servant', [320, 236], 0x6a6a7a, 385, [
    'I have served three kings. This one is the loudest.',
  ]),
];

/**
 * Everyone, resolved to world positions. A person with a `roam` list wanders inside the given local rectangles.
 * `floor` is 0 for the city, 1-3 for the castle storeys.
 */
export function falenstineFolk() {
  const byId = new Map(FALENSTINE_BUILDINGS.map((bd) => [bd.id, bd]));
  /** A place is a local [x, z], or [buildingId, sideways, out]: out from the door wall, shifted along it, facing the street. */
  const resolve = (p) => {
    if (typeof p.place[0] !== 'string') return { lx: p.place[0], lz: p.place[1], yaw: null };
    const bd = byId.get(p.place[0]);
    const dir = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }[bd.face];
    const half = bd.face === 'E' || bd.face === 'W' ? bd.w / 2 : bd.d / 2;
    const out = half + (p.place[2] ?? 1.5);
    const along = p.place[1] || 0;
    return {
      lx: bd.x + dir[0] * out + (dir[0] === 0 ? along : 0),
      lz: bd.z + dir[1] * out + (dir[1] === 0 ? along : 0),
      yaw: Math.atan2(dir[0], dir[1]),
    };
  };
  return [...CITY, ...COUNTRY, ...CASTLE].map((p) => {
    const r = resolve(p);
    const floor = CASTLE_FLOORS.find((f) => r.lx >= f.x0 && r.lx < f.x1 && r.lz >= f.z0 && r.lz < f.z1)?.level || 0;
    const w = floor ? keepWorldOf(r.lx, r.lz) : worldOf(r.lx, r.lz);
    const base = floor ? KEEP : FALENSTINE;
    return {
      id: p.npcId || `falenstine_${p.id}`,
      key: p.id,
      name: p.name,
      title: p.title,
      x: w.x,
      z: w.z,
      lx: r.lx,
      lz: r.lz,
      floor,
      yaw: r.yaw ?? (floor ? Math.PI : Math.PI / 2),
      look: look(p.seed, p.tunic, {
        ...(p.hat ? { hat: p.hat, hatColor: p.hatColor } : {}),
        ...(p.beard ? { beard: true } : {}),
        ...(p.apron ? { apron: p.apron } : {}),
        ...(p.bracer ? { bracer: true } : {}),
        ...(p.vest ? { vest: true, strap: p.strap } : {}),
        ...(p.metal ? { metal: p.metal } : {}),
      }),
      lines: p.lines,
      service: p.service || null,
      trainerClass: p.trainerClass || null,
      voyage: p.voyage || null,
      scale: p.scale || 0,
      roam: p.roam ? p.roam.map(([x0, z0, x1, z1]) => ({ x0: base.ox + x0, z0: base.oz + z0, x1: base.ox + x1, z1: base.oz + z1 })) : null,
    };
  });
}
