/**
 * The people of Gidra's towns, and what they say. Each is [name, title, where, tunic, lines, more]:
 *   where  's:cloth' behind the stall that sells it, 'd:3' at the fourth door, 'hall' before the town's great house,
 *          'walk' up and down the streets, or [angle, cells] from the middle of the square (from south toward east)
 *   more   anything else of an NPC: `service`, `trainerClass`, `people` if not the town's own, or looks (`hat`, `beard`...)
 * Where each one stands is worked out in src/world/gidraTowns.js from the town's plan.
 */
export const GID_FOLK = {
  /* ------------------------------------------------ Rosamere ------------------------------------------------ */
  rosamere: {
    people: 'vale',
    folk: [
      ['Lady Ismerre Vey', 'Keeper of the Rose Pagoda', 'hall', 0xa8324e, ['Five roofs, one for each head of the hydra. Yes, five. Count the heads on your map again when you have been east.', 'The blossom never stops falling here. We stopped sweeping two hundred years ago and called it a style.'], { hairStyle: 'long' }],
      ['Oriel Tamsin', 'Silk Merchant', 's:cloth', 0xc24a68, ['Silkreed cane, Rosamere dye. Feel it. Now buy it, you have had your hands on it.'], { service: 'market' }],
      ['Brannet Loam', 'Fruit Seller', 's:fruit', 0x6a8a3a, ['Petal plums. They taste of nothing for a second and then of everything.'], { service: 'market', hat: 'straw' }],
      ['Dorrel Kiln', 'Potter', 's:pots', 0xb06a3a, ['Every cup has one flaw in it. That one is so the cup knows it is a cup.'], { apron: 0x6a4a32 }],
      ['Maudie Crumb', 'Baker', 's:bread', 0xe0c080, ['Rose buns in the morning, plum buns at noon, and by evening whatever is left, which is never buns.'], { apron: 0xf2e6d0, service: 'market' }],
      ['Sennet Vail', 'Gem Cutter', 's:gems', 0x6a4a9c, ['These came down the Ember Road from Prism Reach. They hum if you leave them together, so I do not.']],
      ['Pell Harrow', 'Carp Warden', [20, 9.4], 0x3a6a7a, ['The big white one is called Grandfather. He was called that when my grandfather was the warden.', 'You may feed them. You may not name them. It has been tried and there was a feud.']],
      ['Ser Calloway Brightpetal', 'Paladin Trainer', [150, 10.6], 0xece4cc, ['A shield is a promise you make with your arm. I can teach you to keep it.'], { service: 'trainer', trainerClass: 'paladin', metal: 0xd8c890 }],
      ['Ilvane Moth', 'Mage Trainer', [205, 10.6], 0x34408a, ['Blossom burns pink, if you were wondering. All my pupils wonder, once.'], { service: 'trainer', trainerClass: 'mage', hat: 'hood', hatColor: 0x28306a }],
      ['Garrod Strapp', 'Stable Master', [250, 10.8], 0x6a4a2c, ['Your horse came over on the boat and has forgiven nobody. Shall I have it brought round?'], { service: 'stablemaster', beard: true }],
      ['Nessa Lockwell', 'Vault Keeper', 'd:2', 0x3f5d79, ['What you leave with any vault keeper, you can take out from all of them. Do not ask me how. I only hold the key.'], { service: 'storage' }],
      ['Hobb Merriman', 'Keeper of the Falling Petal', 'd:4', 0x8a4a2c, ['A pot of tea, a warm seat, and hunters who will walk into a fight for a fair share. Which are you after?'], { service: 'tavern', apron: 0xe8dcc4, beard: true }],
      ['Corin Ashlark', 'Ballad Singer', 'walk', 0x4a7a9c, ['I have forty verses on the Bride Tree. People keep leaving around the sixth.', 'West of here she stands in white, all year. Nobody has married under her in an age, and she still dresses for it.']],
      ['Petra Wend', 'Lamp Lighter', 'walk', 0xb4622e, ['Ninety lamps and one ladder. I have asked about a second ladder.']],
      ['Little Juniper', 'Petal Counter', 'walk', 0xf0a0b8, ['Eleven thousand, two hundred and six. Now you have made me lose count.'], { child: true }],
      ['Captain Roswen Hale', 'Captain of the Watch', [340, 15], 0x8a2f3a, ['Redmaw drums carry on an east wind. We listen, we count, and we keep the gates open. Shut gates make people stupid.'], { bracer: true, metal: 0x9aa0a8 }],
    ],
  },
  /* ------------------------------------------------ Asharra ------------------------------------------------ */
  asharra: {
    people: 'sun',
    folk: [
      ['Queen Nalani Oru-Tesh', 'Mother of the Lion Hall', 'hall', 0xe0a030, ['Sit, hunter. In Asharra nobody stands in the sun to be polite.', 'My mothers built this hall around one lion who would not leave. He was right. It is a good spot.'], { hairStyle: 'long', hat: 'crown' }],
      ['Jabari Stonehand', 'Warrior Trainer', [150, 11], 0xa03a24, ['Hit the post until it is afraid of you. Then hit it politely. That second part is the lesson.'], { service: 'trainer', trainerClass: 'warrior', metal: 0xb08a4a, bracer: true }],
      ['Sefu Longshadow', 'Ranger Trainer', [215, 11], 0x6a7a34, ['The gold grass moves when the wind moves it. When it moves and there is no wind, nock an arrow.'], { service: 'trainer', trainerClass: 'ranger' }],
      ['Amara Quill', 'Item Merchant', 's:gems', 0xc8602c, ['I buy teeth, hides, horns and sad stories. I pay for three of those.'], { service: 'market' }],
      ['Old Dumisa', 'Potter', 's:pots', 0x8a4a2a, ['The red clay comes from the lion\'s yard. Do not tell the lion.']],
      ['Kesi Maru', 'Baker', 's:bread', 0xe8c070, ['Flat bread, honey, pepper. In that order, or you will be sorry.'], { service: 'market', apron: 0xf0e0c0 }],
      ['Themba Rake', 'Hide Tanner', 'd:1', 0x7a4a2c, ['Good hide, well tanned, will outlive you. That is a compliment to the hide.'], { service: 'tanner', apron: 0x5a3a22 }],
      ['Zuri Alder', 'Stable Master', [285, 12.6], 0xb07a3a, ['Nobody rides the lions. People ask. Nobody rides the lions.'], { service: 'stablemaster' }],
      ['Ife Lockstone', 'Vault Keeper', 'd:3', 0x4a5a7a, ['Cool, dry and watched. That is a vault. Yours is open.'], { service: 'storage' }],
      ['Bakari Forgewind', 'Blacksmith', 'd:6', 0x4a3a34, ['My fire has not been out since my grandmother lit it. She would know.'], { service: 'forge', apron: 0x3e3a38, bracer: true }],
      ['Chiku Maize', 'Grain Warden', [330, 20], 0xd8b04a, ['Three granaries. One for eating, one for planting, one for the year nobody likes to talk about.'], { hat: 'straw' }],
      ['Tarek Dustroad', 'Caravan Master', [352, 9.6], 0x9c5a30, ['Torwick takes our grain and pays in wool. In this heat. I have a barn full of wool.', 'The Sun Road runs to the Windtents and on to the bone country. Fill your flask at every well, even the ugly ones.']],
      ['Nia Sunmane', 'Lion Keeper', 'walk', 0xf0b83a, ['You do not keep a lion. You know where it is, and it lets you.']],
      ['Obi Redclay', 'Wall Painter', 'walk', 0xc2402e, ['The pattern over each door says who lives there. Mine says, still deciding.']],
      ['Small Tumo', 'Goat Chaser', 'walk', 0x5a9a7a, ['Have you seen a goat? Brown. Rude.'], { child: true }],
    ],
  },
  /* ------------------------------------------------ Hydra's Landing ------------------------------------------------ */
  landing: {
    people: 'port',
    folk: [
      ['Harbourmaster Edda Coyle', 'Harbourmaster', [6, 11.4], 0x2f4a6a, ['Five years ago this was one pier and a rope. Now I have a lighthouse, three taxes and a complaints book.', 'Rosamere is west along the Petal Way, Asharra east on the Lion Road. Both are paved. Everything after that is a discussion.'], { hat: 'cap', hatColor: 0x1f3a52 }],
      ['Wick Ninefold', 'Lightkeeper', 'hall', 0xa8452a, ['We named it the Ninth Light after the ship. There are not eight others. People row about looking for them.'], { beard: true }],
      ['Marla Gillin', 'Tackle Seller', 's:fish', 0x3a7a8a, ['Rods, lines, bait. Advice is free, and worth exactly that.'], { service: 'tackle', apron: 0x6a7a80 }],
      ['Tobiah Crate', 'Item Merchant', 's:cloth', 0x8a6a3a, ['If it came off a boat I have it, and if it is going on a boat I want it.'], { service: 'market' }],
      ['Josune Peel', 'Fruit Seller', 's:fruit', 0xe08a3a, ['Oranges for the crossing. Your gums will thank you, and so will whoever has to look at them.'], { service: 'market', hat: 'straw' }],
      ['Anders Vault', 'Vault Keeper', 'd:0', 0x4a5260, ['Before you go inland, leave whatever you would cry about. I am serious.'], { service: 'storage' }],
      ['Gilda Anker', 'Keeper of the Loose Anchor', 'd:2', 0x9a3a3a, ['First drink on the house if you have just landed. Everyone says they have just landed.'], { service: 'tavern', apron: 0xe8dcc4 }],
      ['Ostin Bray', 'Stable Master', 'd:4', 0x6a4a2c, ['Horses first, then hunters. They get seasick and you only think you do.'], { service: 'stablemaster' }],
      ['Yara Finch', 'Map Maker', [250, 8.4], 0x6a8a5a, ['I have drawn Gidra nine times. It keeps being longer on the east side than I have paper.', 'Four heads, four eyes: Vael, Oru, Nhyx and Karth. Lakes, all of them. They do look at you, though.'], { vest: true }],
      ['Deckhand Ruck', 'Deckhand', 'walk', 0x5a6a7a, ['Blackwake is pirates and the Drowned Mast is worse, because those ones already died once.']],
      ['Sorrel Tack', 'Sail Mender', 'walk', 0xd8ccb0, ['A sail is a shirt for a boat. I charge the same and boats complain less.']],
      ['Nub', 'Ship\'s Boy', 'walk', 0x3c6fb5, ['I am going to sail to the north until there is no north.'], { child: true }],
    ],
  },
  /* ------------------------------------------------ Heartwatch ------------------------------------------------ */
  heartwatch: {
    people: 'hill',
    folk: [
      ['Warden Torvald Greyheart', 'Warden of the Heart', 'hall', 0x8a2622, ['Every river on Gidra starts behind this wall. We watch the mountain so the rest of them can drink without thinking about it.', 'The Pilgrims\' Stair goes up from here. It is a long climb, and at the top a stone that beats. Put your hand on it.'], { beard: true, metal: 0x9aa0a8 }],
      ['Signy Coldwell', 'Baker', 's:bread', 0xd8b070, ['Mountain loaf. It will keep a month. It was made last month.'], { service: 'market', apron: 0xf0e6d0 }],
      ['Hauk Woolsey', 'Cloak Seller', 's:cloth', 0xa32626, ['Everyone goes up the Stair in a shirt and comes back to me for a cloak. I wave at them on the way past.'], { service: 'market' }],
      ['Runa Spark', 'Enchanting Trainer', 's:gems', 0x5a2a7a, ['Stand near the Heartstone and a rune half draws itself. That is either a blessing or a warning.'], { service: 'enchanter', hat: 'hood', hatColor: 0x3a1a5a }],
      ['Brom Anvilson', 'Blacksmith', 'd:1', 0x4a3a34, ['Two hammers, no waiting. One waiting. My brother is at lunch.'], { service: 'forge', people: 'dwarf', apron: 0x3e3a38, beard: true }],
      ['Ser Halvard Oathsworn', 'Warrior Trainer', [200, 7], 0x7a3a2a, ['The guard here stands on a mountain all winter. I can teach you the standing.'], { service: 'trainer', trainerClass: 'warrior', metal: 0x8e9298, bracer: true }],
      ['Liv Stonewater', 'Spring Reader', [335, 12], 0x3a6a8a, ['I drop a red leaf in the Veinwater and a friend in Rosamere picks it out. Nine hours and a bit. Ten, if the lake is sulking.']],
      ['Old Mother Gyda', 'Bell Ringer', 'walk', 0x6a6a72, ['One bell for fog, two for snow, three for orcs. I have only ever wanted to ring four, to see what they do.'], { hairStyle: 'long' }],
      ['Ketil Brace', 'Gate Guard', 'walk', 0x8a2622, ['Duskveil is north, past the caps. If you can see their lamps, they have been looking at you for a while.'], { bracer: true, metal: 0x9aa0a8 }],
    ],
  },
  /* ------------------------------------------------ Maplehearth ------------------------------------------------ */
  maplehearth: {
    people: 'wood',
    folk: [
      ['Elder Rowan Thackery', 'Elder of the Long Lodge', 'hall', 0x8a3a1c, ['The leaves here have been about to fall since before my father. We rake anyway. It is good to have hopes.', 'Follow Kindling Way north and you will see the Ember King, the tallest maple there is. Take your hat off. Not for him, you will want to look up.'], { beard: true }],
      ['Bettany Crisp', 'Cider Seller', 's:fruit', 0xb4622e, ['Cider, sharp or sweet. Sharp is for people who have had the sweet.'], { service: 'market' }],
      ['Alder Finn', 'Baker', 's:bread', 0xd8a860, ['Maple cake. If you are sad there is a larger one.'], { service: 'market', apron: 0xf0e0c0 }],
      ['Hesper Loomis', 'Weaving Trainer', 's:cloth', 0xa84f6a, ['Every blanket has a red leaf in it somewhere. If you find it you have to wash the dishes.'], { service: 'weaver' }],
      ['Jorun Tawse', 'Leatherman Trainer', 'd:1', 0x7a4a2c, ['Deer, boar, wolf. You bring it, I show you how to waste none of it.'], { service: 'tanner', apron: 0x6b3a20, beard: true }],
      ['Wren Ashdown', 'Ranger Trainer', [300, 7], 0x4a6a34, ['Red leaves, red cloaks, red wolves. You learn to look for what is standing still.'], { service: 'trainer', trainerClass: 'ranger', hat: 'hood', hatColor: 0x3a5a2a }],
      ['Barnaby Holt', 'Keeper of the Ninth Log', 'd:4', 0x6a4a2c, ['Fire is lit, kettle is on, and there are two hunters asleep by the wood pile who owe me a favour. Hire one.'], { service: 'tavern', beard: true }],
      ['Thistle Marsh', 'Mushroom Picker', 'walk', 0x8a7a4a, ['Brown ones, soup. Red ones, regret.'], { hat: 'straw' }],
      ['Edric Saw', 'Woodcutter', 'walk', 0x9c4a2a, ['Skarn orcs have been taking logs off our pile. I would mind less if they stacked it after.'], { beard: true }],
      ['Poppy', 'Leaf Raker', 'walk', 0xd8502c, ['I made a pile as big as a house! Then there was a boar in it.'], { child: true }],
    ],
  },
  /* ------------------------------------------------ Jadestep ------------------------------------------------ */
  jadestep: {
    people: 'elf',
    folk: [
      ['Abbot Lian Sael', 'Abbot of the Jade Tower', 'hall', 0x2c7a5a, ['We climb to the third roof each morning, and each morning the mist is in a different mind about us.', 'Between two pillars north of here hangs the Jade Gate. Walk under it slowly. Nothing happens. That is the point of it.'], { hairStyle: 'long' }],
      ['Mei Tarrow', 'Tea Seller', 's:bread', 0x8aa86a, ['Cloud leaf from Highveil. One cup and you will be patient. Two and you will be insufferable about it.'], { service: 'market' }],
      ['Sael Windreed', 'Silk Seller', 's:cloth', 0x3a8a7a, ['This green has no name. We ask each buyer for one and write it down. Yours?'], { service: 'market' }],
      ['Oren Glaze', 'Potter', 's:pots', 0x6aa08a, ['If it cracks in the kiln, we fill the crack with gold and charge more. I am not hiding this from you.']],
      ['Yun Merrow', 'Alchemist', 'd:0', 0x3a2460, ['Jadewell water, bamboo ash, one honest thought. The last is hard to get wholesale.'], { service: 'alchemy', apron: 0x1d3a32 }],
      ['Shade Ilin', 'Rogue Trainer', [245, 7], 0x2e2a3a, ['You did not hear me. That was the first lesson. The second costs gold.'], { service: 'trainer', trainerClass: 'rogue', hat: 'hood', hatColor: 0x242030 }],
      ['Tao Reedwhistle', 'Flute Maker', 'walk', 0xc8b86a, ['Cut a cane on a full moon and it plays sad. Cut it on any other night and it plays sad, but you have had your sleep.']],
      ['Sister Fennel', 'Tower Sweeper', 'walk', 0x5a8a6a, ['Two hundred and twelve steps. The tigers sit on the lower forty.']],
    ],
  },
  /* ------------------------------------------------ Opaline Baths ------------------------------------------------ */
  opaline: {
    people: 'elf',
    folk: [
      ['Matron Sabelle Oru', 'Mistress of the Baths', 'hall', 0xf0e6d0, ['Boots off, sword on the hook, troubles in the basket by the door. You may have two of the three back after.', 'Old Breath goes up every so often, west of here. It is only the land clearing its throat.'], { hairStyle: 'long' }],
      ['Ciro Linen', 'Towel Seller', 's:cloth', 0x3aa6b4, ['You will want a towel. You will want it in about an hour. I close in half an hour.'], { service: 'market' }],
      ['Opal Dace', 'Salt and Stone Seller', 's:gems', 0xe8b0c8, ['Bath salt, pumice, opals. Please do not mix them up, the last gentleman did.'], { service: 'market' }],
      ['Brother Mallow', 'Alchemist', 'd:1', 0x4a7a8a, ['Spring water does half the work in any draught. I do the other half and take all of the credit.'], { service: 'alchemy' }],
      ['Dame Orla Fairweather', 'Visiting Lady', [60, 6.4], 0x8a3a8a, ['I came for three days. That was in spring. Which spring is between me and my family.'], { people: 'vale' }],
      ['Grub Oakhollow', 'Retired Hunter', [300, 6.4], 0x6a5a3a, ['Forty years of boars, and my knees have sent me here to apologise to them.'], { people: 'vale', beard: true }],
      ['Nettie Steam', 'Pool Warden', 'walk', 0xbfe0e0, ['The blue pools are warm, the white pools are hot, and the pool with nobody in it has nobody in it for a reason.']],
      ['Linnet', 'Towel Runner', 'walk', 0xf0d080, ['Mind! Hot towels! Mind!'], { child: true, people: 'vale' }],
    ],
  },
  /* ------------------------------------------------ Capstead ------------------------------------------------ */
  capstead: {
    people: 'dwarf',
    folk: [
      ['Old Morel Underbrim', 'Cap Elder', 'hall', 0x6a3a9c, ['You live in a mushroom, you learn to whisper. They do not like shouting. They drop things.', 'The Mother Cap is north, and taller than any tower. She was here first. We ask her before we build.'], { beard: true }],
      ['Brindle Spore', 'Alchemist', 's:pots', 0x3a5a4a, ['Glowcap tincture. Good for the eyes, bad for hiding.'], { service: 'alchemy' }],
      ['Tuck Gleamer', 'Lamp Seller', 's:gems', 0x7a3ab0, ['Cap lamps never go out. If one does, bring it back, and quickly, and step away from it.'], { service: 'market' }],
      ['Hazel Gillby', 'Cap Farmer', [10, 10], 0x8a6a3a, ['Row one is supper. Row two is medicine. Row three we are all a bit careful of.'], { hat: 'straw' }],
      ['Puck Dimwater', 'Rogue Trainer', [225, 6.6], 0x2e2a3a, ['It is always dusk here. I have not had to hide since I was a boy. I do it to stay in practice.'], { service: 'trainer', trainerClass: 'rogue', hat: 'hood', hatColor: 0x242030 }],
      ['Nan Truffle', 'Soup Maker', 'd:2', 0xc89a5a, ['Forty kinds of mushroom in this pot and all of them volunteered.'], { service: 'market', apron: 0xe8dcc4 }],
      ['Lob', 'Lantern Carrier', 'walk', 0x4a8a8a, ['The dark elves of Duskveil take our glow caps at night. Who steals a lamp and then sits in the dark with it?']],
      ['Button', 'Smallest Resident', 'walk', 0xd06a9a, ['My house is red, with spots. So there.'], { child: true }],
    ],
  },
  /* ------------------------------------------------ Anvilmouth ------------------------------------------------ */
  anvilmouth: {
    people: 'dwarf',
    folk: [
      ['Forgemaster Durna Blackvein', 'Forgemaster', 'hall', 0x4a3a34, ['The stone here comes out of the ground already square. You do not argue with a country like that. You build.'], { service: 'forge', apron: 0x3a3230, bracer: true }],
      ['Kettil Orebeard', 'Ore Buyer', 's:gems', 0x8a5a2a, ['I weigh it, I lick it, I pay you. Do not ask why the second one.'], { service: 'market', beard: true }],
      ['Hilde Oatcake', 'Baker', 's:bread', 0xc8a060, ['Baked on the forge wall. It tastes a little of iron. That is how you know you are strong.'], { service: 'market', apron: 0xe8dcc4 }],
      ['Gunnar Rockjaw', 'Warrior Trainer', [150, 7.6], 0x6a3a2a, ['Hammer, anvil, hammer, anvil. In a fight, try to be the hammer.'], { service: 'trainer', trainerClass: 'warrior', beard: true, metal: 0x8e9298 }],
      ['Dagna Coinlock', 'Vault Keeper', 'd:0', 0x3f5d79, ['Three doors, nine bolts, one of me. They stop at me.'], { service: 'storage' }],
      ['Orrin Pitch', 'Crane Hand', [330, 14], 0x6a5a3a, ['If I shout, stand still. If I scream, do not.'], { beard: true }],
      ['Magna Runecut', 'Rune Carver', [235, 8.4], 0x3a6a8a, ['North is the Anvil. Something struck it once, they say, and the whole coast is the sparks.']],
      ['Bolli Sootfoot', 'Coal Carrier', 'walk', 0x3a3634, ['The Slagpit dwarves were ours. Then they dug where they were told not to. Do not stand under anything they built.'], { beard: true }],
    ],
  },
  /* ------------------------------------------------ Coilhaven ------------------------------------------------ */
  coilhaven: {
    people: 'coast',
    folk: [
      ['Reefmother Talia Coil', 'Reefmother', 'hall', 0xe07a5a, ['We do not cut coral. We wait until the sea is finished with it and then we ask for it.', 'You can walk the whole Coil at low water, round to Shellrest. Mind Blackwake. They are at the tip and they are not fishermen.'], { hairStyle: 'long' }],
      ['Finn Marrow', 'Tackle Seller', 's:fish', 0x3a7a9a, ['The lagoon is full of fish that have never been lied to. Be gentle with them.'], { service: 'tackle' }],
      ['Nerissa Pearl', 'Pearl Diver', 's:gems', 0xf0c8b0, ['Four minutes on one breath. Five, if my sister is watching.'], { service: 'market' }],
      ['Kai Driftwell', 'Net Mender', 'd:0', 0x5a8a8a, ['A net is mostly holes. People pay me for the rest.']],
      ['Moana Brace', 'Vault Keeper', 'd:2', 0x3f5d79, ['Up on posts, above the tide. Your things will stay drier than you do.'], { service: 'storage' }],
      ['Old Salter Beck', 'Retired Pirate', [200, 12], 0x6a2a2a, ['Blackwake? I knew the captain when he had a laugh. And a nose.'], { beard: true, hat: 'cap', hatColor: 0x26242a }],
      ['Isla Tideborn', 'Paladin Trainer', [110, 7], 0xece4cc, ['The tide comes in, the tide goes out, and the shore is still there. Be the shore.'], { service: 'trainer', trainerClass: 'paladin', metal: 0xd8c890 }],
      ['Shelly', 'Crab Hunter', 'walk', 0xf0a060, ['This one is called Nipper. The last one was called Nipper too.'], { child: true }],
      ['Rangi Oar', 'Boatman', 'walk', 0x8a7658, ['West of here the sea has a chair in it, all coral. The Coral Throne. Nobody has sat in it twice.']],
    ],
  },
  /* ------------------------------------------------ Torwick ------------------------------------------------ */
  torwick: {
    people: 'moor',
    folk: [
      ['Laird Fergus Heatherclaw', 'Laird of Torwick', 'hall', 0x4a6a3a, ['My family has held this tower nine hundred years. In all that time nobody has wanted it. We are very good at holding it.', 'The Tors lean a little more each winter. We measure. It gives us something to do each winter.'], { beard: true }],
      ['Ailsa Shearing', 'Weaving Trainer', 's:cloth', 0x2f4a7a, ['Moor wool. It itches, it is warm, and it will bury you. In that order, I hope.'], { service: 'weaver' }],
      ['Morag Bannock', 'Baker', 's:bread', 0xb89a5a, ['Bannocks. Hot they are bread, cold they are for throwing at wolves.'], { service: 'market', apron: 0xe8dcc4 }],
      ['Duncan Peat', 'Peat Cutter', 'd:1', 0x6a4a2c, ['I once dug up a boot in the peat with a foot in it. I put it back. He was there first.'], { beard: true }],
      ['Isobel Thorne', 'Mage Trainer', [245, 6.6], 0x34408a, ['Storms come over the moor and I take notes. You may copy them for a fee.'], { service: 'trainer', trainerClass: 'mage', hat: 'hood', hatColor: 0x28306a }],
      ['Rory Kettle', 'Keeper of the Leaning Stone', 'd:4', 0x8a3a2a, ['The inn does not lean. You lean. Sit down.'], { service: 'tavern', beard: true }],
      ['Bran Wolfward', 'Shepherd', 'walk', 0x7a7a5a, ['Forty sheep this morning. Thirty-nine and a smug wolf this evening.'], { hat: 'cap', hatColor: 0x4a5a3a }],
      ['Effie', 'Heather Seller', 'walk', 0xb45aa0, ['A sprig for luck. It did not work for the sprig.'], { child: true }],
    ],
  },
  /* ------------------------------------------------ Lumenreach ------------------------------------------------ */
  lumenreach: {
    people: 'elf',
    folk: [
      ['Archlector Vaelis Prane', 'Archlector of the Lens', 'hall', 0x8a6ad0, ['Light goes into the First Prism white and comes out as seven opinions. We have built a school on that.', 'The lake is called the Eye of Vael. On still nights the stars are in it before they are in the sky. We are looking into that.'], { hairStyle: 'long' }],
      ['Ysmay Facet', 'Enchanting Trainer', 's:gems', 0x5a2a7a, ['Put a rune in steel and it obeys. Put one in prism and it discusses it with you first.'], { service: 'enchanter', hat: 'hood', hatColor: 0x3a1a5a }],
      ['Corvin Shard', 'Crystal Seller', 's:cloth', 0xb0a0e0, ['Shardpick digs it, I polish it, you drop it. I sell a good many of these.'], { service: 'market' }],
      ['Magister Lune', 'Mage Trainer', [150, 6.6], 0x34408a, ['The air here carries a spell further. Please aim accordingly. There are houses.'], { service: 'trainer', trainerClass: 'mage' }],
      ['Ennis Clear', 'Vault Keeper', 'd:1', 0x3f5d79, ['A vault with glass walls. Everyone can see your things and nobody can touch them. It is worse for thieves.'], { service: 'storage' }],
      ['Apprentice Wisp', 'Lens Polisher', 'walk', 0xd8c0ff, ['If you find my eyebrows, they were last seen near the big lens.']],
      ['Tamsel Rime', 'Star Counter', 'walk', 0x3a4a8a, ['Horned stones to the north, at Hornlight. They ring on cold nights. We have people there with their fingers in their ears.']],
    ],
  },
  /* ------------------------------------------------ Ribhaven ------------------------------------------------ */
  ribhaven: {
    people: 'bone',
    folk: [
      ['Chief Agra Karthborn', 'Chief of Ribhaven', 'hall', 0x9c5a30, ['We are not Redmaw. We are not Skarn. We put down the axe, and we found out that bone makes better houses than war.', 'The Fifth Head lies north of here. The songs say the hydra had five and was ashamed of one.'], { hairStyle: 'long' }],
      ['Mokk Thumbs', 'Bone Carver', 's:gems', 0x7a5a38, ['Comb. Needle. Flute. Small spoon. All from one rib. We are going to be here a while.'], { service: 'market' }],
      ['Shura Claypot', 'Potter', 's:pots', 0xb06a3a, ['Water is the thing. Carry two of these. Drink from one and be happy about the other.'], { service: 'market' }],
      ['Dazh Hidebinder', 'Leatherman Trainer', 'd:1', 0x6a4a2c, ['Sandworm will tan, if you are quick, and it is dead. Check the second part twice.'], { service: 'tanner' }],
      ['Yorga Far-Eye', 'Ranger Trainer', [150, 6.6], 0x6a7a34, ['Sand keeps every step you take. Learn to read it, then learn not to write in it.'], { service: 'trainer', trainerClass: 'ranger' }],
      ['Grub the Quiet', 'Dune Watcher', 'walk', 0x8a7a5a, ['...', 'Ashcourt. East. Do not.']],
      ['Little Ozg', 'Bone Finder', 'walk', 0xd8a060, ['I found a tooth as big as me! Chief says I cannot wear it.'], { child: true }],
      ['Ser Aldwin Poole', 'Scholar of Bones', [330, 12], 0x3a5a7a, ['I have measured the Long Ribs. Either the beast was sixty paces or I have been measuring it twice.'], { people: 'vale', hat: 'cap', hatColor: 0x5a4a3a }],
    ],
  },
  /* ------------------------------------------------ villages ------------------------------------------------ */
  orchard: {
    people: 'vale',
    folk: [
      ['Hana Silkreed', 'Headwoman of Silkreed', [330, 4.6], 0xc24a68, ['Nine families, one dye pot, and it is never your turn.'], { hairStyle: 'long' }],
      ['Loris Madder', 'Weaving Trainer', 'd:0', 0xa84f6a, ['Madder for red, weld for yellow, patience for blue.'], { service: 'weaver' }],
      ['Tansy Reed', 'Cloth Seller', [60, 4.8], 0x8aa86a, ['Seconds, slightly flawed. Like me, and at the same price.'], { service: 'market' }],
      ['Gaffer Bloom', 'Orchard Keeper', 'walk', 0x7a6a4a, ['That is the Bride Tree up the road. My trees are all jealous.'], { hat: 'straw', beard: true }],
    ],
  },
  highveil: {
    people: 'elf',
    folk: [
      ['Grandmother Suri', 'Tea Master', [330, 4.8], 0x3a7a5a, ['Steep it for as long as it takes to forgive someone small. For someone large, use a pot.'], { hairStyle: 'long' }],
      ['Veshan Terrace', 'Tea Seller', [60, 5], 0x8aa86a, ['Picked at dawn, dried by noon, sold to you. The tea has had a busier day than either of us.'], { service: 'market' }],
      ['Rue Cloudstep', 'Bridge Watcher', 'd:0', 0x4a6a8a, ['Steam-road north to the baths. You will smell it before you see it, and then you will stop minding.']],
      ['Pim', 'Tea Picker', 'walk', 0xe0c060, ['Two leaves and a bud. Two leaves and a bud. Two leaves and a beetle.'], { child: true }],
    ],
  },
  shellrest: {
    people: 'coast',
    folk: [
      ['Auntie Conch', 'Village Elder', [330, 4.6], 0xe08a6a, ['You have walked the whole Coil? Sit. Eat something. Your feet look like bait.'], { hairStyle: 'long' }],
      ['Dov Mullet', 'Fisherman', 'd:0', 0x3a7a8a, ['Everything that washes up, washes up here. Last week, a door. It was locked.'], { service: 'tackle' }],
      ['Sanna Shell', 'Shell Trader', [70, 4.8], 0xf0c8a0, ['Hold it to your ear. That is not the sea, that is me, asking for two gold.'], { service: 'market' }],
      ['Crab Jon', 'Beachcomber', 'walk', 0x8a7a5a, ['Blackwake come down the sand at low tide. We hide the soup.'], { hat: 'straw', beard: true }],
    ],
  },
  windtents: {
    people: 'sun',
    folk: [
      ['Khan Oyuna Galewalker', 'Mother of the Herds', [330, 5.4], 0x2c6a9a, ['A house that cannot be put on a cart is a trap with a roof. Welcome.', 'Grandmother Baobab is south and west. My people are born under her, and then we go everywhere else.'], { hairStyle: 'long' }],
      ['Temur Saddle', 'Stable Master', [100, 9.4], 0x8a3a2a, ['I can tell you what your horse thinks of you. You will not like all of it.'], { service: 'stablemaster' }],
      ['Saran Weft', 'Felt Seller', 's:cloth', 0xf0b83a, ['Felt keeps heat in, and out, and keeps quiet about which.'], { service: 'market' }],
      ['Batu Windear', 'Herder', 'walk', 0x7a8a4a, ['When the grass lies flat and the birds stop, get in the tent. Any tent.']],
      ['Nergui', 'Kite Flyer', 'walk', 0xe05a3a, ['It is not stuck in the baobab. It lives there now.'], { child: true }],
    ],
  },
  /* ------------------------------------------------ friendly camps ------------------------------------------------ */
  kindling: {
    people: 'wood',
    folk: [
      ['Foreman Hazel Bough', 'Camp Foreman', [320, 4.6], 0x8a3a1c, ['We only take what has come down by itself. The Ember King can see us from here.']],
      ['Sawyer Mott', 'Woodcutter', 'd:0', 0x9c4a2a, ['Skarn is south-east of here. They shout before they come. It is almost polite.'], { beard: true }],
      ['Cook Dilly', 'Camp Cook', [80, 4.4], 0xe0c080, ['Stew. Do not ask, it is a long answer.'], { service: 'market', apron: 0xe8dcc4 }],
    ],
  },
  whitepans: {
    people: 'bone',
    folk: [
      ['Panmaster Urzo', 'Salt Master', [320, 4.6], 0xd8c8a8, ['Sea goes in the pan, sun goes on the sea, salt comes out. I have made it sound easy.']],
      ['Lissa Rake', 'Salt Seller', [70, 4.6], 0xf0e6d0, ['Salt for meat, salt for hides, salt for the road.'], { service: 'market', people: 'sun' }],
      ['Dusty Hake', 'Carter', 'd:0', 0x9c7a4a, ['Wraiths on the north dunes at night. They leave no tracks. I find that rude.'], { people: 'port' }],
    ],
  },
  mosswagon: {
    people: 'port',
    folk: [
      ['Quill Overroad', 'Caravan Master', [320, 4.6], 0x6a5a8a, ['Three roads meet here and none of them will admit to being the main one.']],
      ['Bess Tinker', 'Travelling Merchant', [80, 4.8], 0xa8602c, ['If you need it I have it. If I do not have it, you do not need it.'], { service: 'market' }],
      ['Old Jasper', 'Wagon Guard', 'walk', 0x4a5a4a, ['I have been attacked by everything on this road but the road.'], { beard: true }],
    ],
  },
  pilgrims: {
    people: 'hill',
    folk: [
      ['Brother Osk', 'Stairkeeper', [330, 3.6], 0x8a2622, ['The stone is a little way on. Put your hand flat on it and wait. Everyone pulls away the first time.'], { beard: true }],
      ['Pilgrim Anneth', 'Pilgrim', [70, 3.6], 0x9a8a6a, ['I came up to ask it something. Now that I am here I have forgotten, and I feel much better.'], { people: 'vale' }],
    ],
  },
  shardpick: {
    people: 'dwarf',
    folk: [
      ['Gaffer Flint', 'Pit Boss', [320, 4.2], 0x6a5a8a, ['We do not dig for crystal. We dig round it, and it comes when it is ready.'], { beard: true }],
      ['Nella Chip', 'Shard Sorter', [80, 4.2], 0xb0a0e0, ['Lilac, ice, rose. If you see a black one, put it down and we will both walk away.'], { service: 'market' }],
      ['Torben Pick', 'Miner', 'walk', 0x7a5a3a, ['The voids come up at night to lick the crystals. You get used to the noise. I have not.'], { beard: true }],
    ],
  },
  longdig: {
    people: 'port',
    folk: [
      ['Professor Ottoline Reave', 'Digmaster', [320, 4.2], 0x4a6a7a, ['One more week and we shall have the whole tail. I have said that for thirty weeks.', 'Nobody has found what killed it. I try to say that quietly, at night.'], { hat: 'straw' }],
      ['Huck Spade', 'Digger', 'd:0', 0x9c7a4a, ['She points, I dig. Sometimes I dig somewhere else, for the variety.']],
      ['Marrow Jen', 'Bone Buyer', [80, 4.2], 0x8a4a3a, ['Old bones, new prices.'], { service: 'market' }],
    ],
  },
  hornlight: {
    people: 'elf',
    folk: [
      ['Watcher Elidyr', 'Light Watcher', [320, 4.2], 0x8a6ad0, ['North of here there is only sea, and something under it that answers when we ring the stones.'], { hairStyle: 'long' }],
      ['Sable Ring', 'Stone Listener', 'd:0', 0x3a4a8a, ['Shh.', 'That was a B flat.']],
      ['Joss Pack', 'Supply Runner', [80, 4.2], 0x8a6a3a, ['Lamp oil, bread, gloves, gossip. The gossip is from last month.'], { service: 'market', people: 'port' }],
    ],
  },
};

/** How each people looks: skins, hair and how tall they stand. */
export const GID_PEOPLES = {
  vale: { skin: [0xf0cfb4, 0xe2b48c, 0xd09a70, 0xf4dcc8, 0xb98058], hair: [0x3a241c, 0x8a3a2a, 0x1a1410, 0xc89a5a, 0x5a2a3a] },
  sun: { skin: [0x8a5232, 0x6e3f28, 0x9c6240, 0x5c3422, 0x7c4a2e], hair: [0x17110e, 0x241812, 0x3a2418, 0x120e0c, 0x6a6a6a] },
  port: { skin: [0xe8c0a0, 0xd8a47c, 0xb8805a, 0xf0d0b8, 0x8a5a3a], hair: [0x3a281c, 0x8a5a2a, 0x1a1410, 0xc8a050, 0x6a6a6a] },
  hill: { skin: [0xf0d0bc, 0xe8bea0, 0xdcae8c, 0xf4dccc, 0xe0b494], hair: [0xd8b878, 0x8a8a8a, 0xb0622c, 0xe0d0a8, 0x4a3424] },
  wood: { skin: [0xe8b892, 0xd89c70, 0xf0c8a4, 0xc48a5e, 0xe0ac80], hair: [0x8a3a1a, 0xb4501e, 0x3a2418, 0x6a3a1c, 0xd0803a] },
  coast: { skin: [0xa86c44, 0xc08656, 0x8c5636, 0xd09a6a, 0x9c623e], hair: [0x1c1410, 0x3a2418, 0x241a14, 0xa86a3a, 0xd8d0c4] },
  moor: { skin: [0xf4d8c8, 0xecc4ac, 0xf0ccb4, 0xe0b090, 0xf6dccc], hair: [0xb4441c, 0x6a2c18, 0x2a1c16, 0xd07a34, 0x9a9a98] },
  elf: { skin: [0xf0d8c4, 0xe6c8b0, 0xf4e0d0, 0xdcc0a4], hair: [0xe8e8f0, 0xd8b04a, 0x2a2a3a, 0xc8d8e8, 0x8a5a2a], scale: 1.04, ears: 'elf' },
  dwarf: { skin: [0xe8b894, 0xd8a47c, 0xc89068, 0xf0c4a0], hair: [0x8a3a1a, 0xc8782a, 0x3a2a1e, 0xb8b4ac, 0xe0c890], scale: 0.76 },
  bone: { skin: [0x7a8a52, 0x8a9660, 0x6a7a48, 0x94a070], hair: [0x1a1a14, 0x2a2018, 0xd8d0c0], scale: 1.08, tusks: true },
};

/** Townsfolk with no trade of their own, who walk the streets: names by people, and the sort of thing they say. */
export const GID_CROWD = {
  vale: { names: ['Aster', 'Brielle', 'Cosmo', 'Delphine', 'Emrys', 'Fennimore', 'Ginevra', 'Hollis', 'Iris', 'Jasper'], lines: ['Lovely evening. It is always a lovely evening.', 'Petals in my soup again. I have stopped minding.', 'They say Hydra\'s Landing used to be a rope and a pier.'] },
  sun: { names: ['Ayo', 'Busara', 'Dalila', 'Enzi', 'Faraji', 'Habiba', 'Imani', 'Jengo', 'Lulu', 'Makena'], lines: ['Walk on the shady side. We built it for that.', 'Three lions at the water this morning. Only three.', 'You are from over the sea! You are very pale about it.'] },
  port: { names: ['Abel', 'Bridget', 'Clem', 'Dinah', 'Ezra', 'Flora', 'Gus', 'Hattie', 'Ike', 'Joan'], lines: ['New here? So is the town.', 'The boat is late, or the tide is early.', 'Mind the barrels. They are not labelled because we forgot.'] },
  hill: { names: ['Arne', 'Birgit', 'Dag', 'Elin', 'Frode', 'Greta', 'Ivar', 'Kari', 'Leif', 'Solveig'], lines: ['You can hear the Heart some nights, if the wind drops.', 'Cold? This is the warm side.', 'Keep to the Stair. The rest of the mountain is not for walking on.'] },
  wood: { names: ['Ash', 'Briar', 'Clover', 'Dell', 'Fern', 'Hazelton', 'Linden', 'Moss', 'Nettle', 'Oakley'], lines: ['Smell that? Woodsmoke and apples. That is the whole town.', 'We have a word for every red there is.', 'Skarn has been noisy this week.'] },
  coast: { names: ['Aroha', 'Brine', 'Coraline', 'Delmar', 'Enola', 'Fisher', 'Marina', 'Nalu', 'Oona', 'Pelagio'], lines: ['Sand gets into everything. We think of it as salt.', 'Low water at noon. You can walk right out to the big corals.', 'If you find a conch with a hole in it, blow.'] },
  moor: { names: ['Angus', 'Brodie', 'Catriona', 'Elspeth', 'Graeme', 'Innes', 'Kirsty', 'Lachlan', 'Maisie', 'Niall'], lines: ['It is not raining. This is what not raining looks like.', 'The one-eyed folk at Stonefist threw a rock at us last spring. We built a wall out of it.', 'Wool, wind and wolves. What more do you want?'] },
  elf: { names: ['Aelith', 'Caelan', 'Elowen', 'Faelar', 'Ithiel', 'Lethe', 'Miriel', 'Nimue', 'Sorrelin', 'Thalion'], lines: ['You walk loudly. It is charming.', 'I was only stopping for a cup of tea. That was sixty years ago.', 'Listen. No, a little longer than that.'] },
  dwarf: { names: ['Bodil', 'Dorrin', 'Embla', 'Grimma', 'Hob', 'Ketta', 'Nori', 'Olga', 'Rurik', 'Tova'], lines: ['Mind your head. Actually you are all right. It is a local joke.', 'Good stone under you there. Solid.', 'If you hear a knock from below, knock back. It is manners.'] },
  bone: { names: ['Brakka', 'Druz', 'Gorma', 'Hruk', 'Kesh', 'Murga', 'Nazg', 'Orsha', 'Rukk', 'Zogra'], lines: ['You stare. Everyone stares. Then everyone buys a comb.', 'Water first. Talk second.', 'The bones sing when the wind is west. It is not a good song.'] },
};
