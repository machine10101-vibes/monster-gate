/**
 * The first rung of every class line: the class trainers in Oakhollow.
 * A new hunter starts here, learns the basics, and is sent on with a letter to the
 * Gilantre trainer, whose line in turn leads to the Falenstine trainer.
 * Same quest fields and step kinds as classQuests.js.
 */

const EARLY = ['slime', 'voidslime', 'boar', 'wraith'];

/* ---------------------------------- warrior ---------------------------------- */

export const OAK_WARRIOR = [
  {
    id: 'warrior-oak-yard', name: "Garrick's Yard", series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 1, giver: 'Mira', giverNpc: 'otr_warrior', requires: [], level: 1, size: 1,
    blurb: 'Mira says every warrior in the valley learned to stand from Garrick Stonebrow, the Warrior Trainer in Oakhollow.',
    opening: 'Mira looked at the way I carry my blade and pointed north-east. "Garrick Stonebrow. Warrior Trainer. He keeps a camp up the gate road, where the shouting bothers nobody. Go and let him shout at you. Everyone does."',
    steps: [
      { id: 'garrick-first', kind: 'talk', npc: 'otr_warrior', objective: 'Find Garrick Stonebrow, the Warrior Trainer at his camp north-east of Oakhollow, beside the gate road',
        lines: [
          'Another one with a sword and no idea which end does the work. Good. That is how they all arrive.',
          'I teach skills for gold, once you have the level to hold them. Talk to me any time to see what I can teach you.',
          'First I want to see you stand. What do you trust more?',
        ],
        choices: [
          { id: 'shield', label: 'My shield.',
            reply: 'Then hold it up and let the slimes bounce off it. Come back when the field is quieter.',
            journal: 'I told Garrick I trust my shield. He sent me out past the houses to let the slimes bounce off it and come back when the field was quieter.' },
          { id: 'blade', label: 'My blade.',
            reply: 'Everyone says that once. Go and swing it at something that swings back. Then we talk.',
            journal: 'I told Garrick I trust my blade. He said everyone says that once, and sent me out to swing it at something that swings back.' },
        ] },
      { id: 'garrick-field', kind: 'kill', types: EARLY, count: 4, objective: 'Show Garrick you can stand: slay 4 creatures around Oakhollow',
        lines: [
          'One. My feet stayed where I put them.',
          'Two. The second one hit harder. I did not step back.',
          'Four. The grass is flat around me. Garrick will want to hear it.',
        ] },
      { id: 'garrick-back', kind: 'talk', npc: 'otr_warrior', objective: 'Return to Garrick in Oakhollow',
        lines: [
          'You came back walking. That is the first lesson and most people fail it.',
          'Check what I can teach you before you go. Skills cost gold, and they are worth it.',
        ],
        journal: 'Garrick says coming back on my own feet is the first lesson. He trains skills for gold whenever my level is ready.' },
    ],
  },
  {
    id: 'warrior-oak-iron', name: 'Iron and Leather', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 1, giver: 'Garrick Stonebrow', giverNpc: 'otr_warrior', requires: ['warrior-oak-yard'], minLevel: 2, level: 2, size: 1,
    blurb: 'Garrick wants your gear checked by Bram before he sends you after anything with tusks.',
    opening: 'Garrick tapped the straps on my shield and frowned. "Loose. Bram fixes that. Then the boars. A boar teaches you more about straps than I ever could."',
    steps: [
      { id: 'garrick-iron', kind: 'talk', npc: 'otr_warrior', objective: 'Ask Garrick about the next lesson',
        lines: [
          'Your straps are loose and your edge is dull. Bram keeps the forge by Greyrock Pit. Show him.',
          'Then go find boars. A boar charges straight. If you are going to be knocked down, you will know exactly why.',
        ],
        journal: 'Garrick sent me to Bram at the forge to tighten my straps, then out to meet the boars head on.' },
      { id: 'bram-straps', kind: 'talk', npc: 'smith', objective: 'Have Bram check your gear at the forge by Greyrock Pit',
        lines: [
          'Garrick sent you. I can tell, he always sends them with loose straps so I have to say it. Tight. Tighter. There.',
          'Smelt some pit ore when you can. A warrior who knows the forge knows when the smith is lying.',
        ],
        journal: 'Bram cinched my straps until they creaked and told me to learn the forge so no smith can lie to me.' },
      { id: 'boars', kind: 'kill', types: ['boar'], count: 3, objective: 'Take 3 boar charges and win',
        lines: [
          'The first boar knocked me flat. The straps held.',
          'Three boars. I stopped being knocked flat after the second.',
        ] },
      { id: 'garrick-iron-back', kind: 'talk', npc: 'otr_warrior', objective: 'Report to Garrick',
        lines: [
          'Mud on your back, straps still tight. Good. That is a warrior.',
        ],
        journal: 'Garrick saw the mud on my back and the straps still tight, and called me a warrior.' },
    ],
  },
  {
    id: 'warrior-oak-letter', name: 'A Letter for Brannoc', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 1, giver: 'Garrick Stonebrow', giverNpc: 'otr_warrior', requires: ['warrior-oak-iron'], minLevel: 3, level: 3, size: 1,
    blurb: 'Garrick has taught you what a village can. Brannoc Ironvow in Gilantre teaches the rest.',
    opening: 'Garrick wrote something short on a scrap of hide and pressed it into my hand. "Brannoc Ironvow. Gilantre. He trained me. Do not read it, it says you are slow."',
    steps: [
      { id: 'garrick-letter', kind: 'talk', npc: 'otr_warrior', objective: 'Take Garrick\'s letter',
        lines: [
          'You have outgrown my yard. Gilantre is east along the road. Brannoc Ironvow trains warriors there, and after him there is Hagra Steelborn across the sea in Falenstine.',
          'Give him this. And come back to me for skills whenever you pass through. My prices are better.',
        ],
        journal: 'Garrick gave me a letter for Brannoc Ironvow in Gilantre. After Brannoc, he says, there is Hagra Steelborn across the sea in Falenstine.' },
      { id: 'brannoc-letter', kind: 'talk', npc: 'gtr_warrior', objective: 'Give Garrick\'s letter to Brannoc Ironvow, the Warrior Trainer in Gilantre',
        lines: [
          'Garrick\'s hand. "Slow, but stays standing." From Garrick that is a song.',
          'Then I will train you. Talk to me again when you are ready to begin.',
        ],
        journal: 'Brannoc read Garrick\'s letter and laughed. It said I was slow but stay standing. He will train me now.' },
    ],
  },
];

/* ---------------------------------- ranger ---------------------------------- */

export const OAK_RANGER = [
  {
    id: 'ranger-oak-wind', name: 'Wind in the Meadow', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 1, giver: 'Mira', giverNpc: 'otr_ranger', requires: [], level: 1, size: 1,
    blurb: 'Mira sends every new ranger to Wren Halloway, the Ranger Trainer in Oakhollow.',
    opening: 'Mira saw the bow on my back and the wolf at my heel. "Wren Halloway. Ranger Trainer. Her camp is west of town, between the two forest roads. She will tell you your wolf is smarter than you. She is usually right."',
    steps: [
      { id: 'wren-first', kind: 'talk', npc: 'otr_ranger', objective: 'Find Wren Halloway, the Ranger Trainer, at her camp west of Oakhollow',
        lines: [
          'A wolf pup and a bow. Every ranger in this valley started with exactly that.',
          'I teach skills for gold, when your level can carry them. Talk to me any time to see what I have.',
          'First, the meadow. How do you like to hunt?',
        ],
        choices: [
          { id: 'far', label: 'From far away.',
            reply: 'Then learn the wind. It moves your arrows more than you think. Go and hit four things that are not trees.',
            journal: 'I told Wren I hunt from far away. She told me to learn the wind and hit four things that are not trees.' },
          { id: 'wolf', label: 'With my wolf beside me.',
            reply: 'Good. Let it go first and shoot what it holds. Four kills, and do not let it do all the work.',
            journal: 'I told Wren I hunt with my wolf. She said to let it go first and shoot what it holds, and not to let it do all the work.' },
        ] },
      { id: 'wren-field', kind: 'kill', types: EARLY, count: 4, objective: 'Hunt 4 creatures around Oakhollow',
        lines: [
          'One. The wind took my first arrow a hand to the left.',
          'Two. I aimed a hand to the right. It hit.',
          'Four. The wolf looked at me like it was proud. Or hungry.',
        ] },
      { id: 'wren-back', kind: 'talk', npc: 'otr_ranger', objective: 'Return to Wren in Oakhollow',
        lines: [
          'You learned the wind. Most people blame the bow.',
          'Look at what I can teach you before you go. A ranger with no skills is just a person with a stick and a string.',
        ],
        journal: 'Wren says I learned the wind instead of blaming the bow. She trains skills for gold whenever my level is ready.' },
    ],
  },
  {
    id: 'ranger-oak-snare', name: 'Trouble in the Wheat', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 1, giver: 'Wren Halloway', giverNpc: 'otr_ranger', requires: ['ranger-oak-wind'], minLevel: 2, level: 2, size: 1,
    blurb: 'Old Tobin\'s field is being torn up again, and Wren thinks it is time you tracked something on purpose.',
    opening: 'Wren pointed east with her chin. "Tobin\'s wheat. Something with tusks has been rooting in it. Ask him where, then go and find it."',
    steps: [
      { id: 'wren-snare', kind: 'talk', npc: 'otr_ranger', objective: 'Ask Wren about the next lesson',
        lines: [
          'Old Tobin farms on the east side of town. Something has been tearing up his rows. Ask him where the damage is worst.',
          'Then read the ground. Tusks leave furrows. Follow them.',
        ],
        journal: 'Wren sent me to Old Tobin\'s farm on the east side to learn where the damage is worst, then to follow the furrows.' },
      { id: 'tobin', kind: 'talk', npc: 'farmer', objective: 'Ask Old Tobin about the damage in his field',
        lines: [
          'Boars. Rooted three rows out last night and ate the scarecrow\'s hat. Not the scarecrow, just the hat.',
          'Tracks go out toward the meadow. You will not miss them. They are not subtle animals.',
        ],
        journal: 'Old Tobin says boars rooted out three rows and ate the scarecrow\'s hat. The tracks lead out toward the meadow.' },
      { id: 'boars', kind: 'kill', types: ['boar'], count: 3, objective: 'Track down and slay 3 boars',
        lines: [
          'The furrows led straight to the first one. Not subtle, as Tobin said.',
          'Three boars. One of them had a bit of straw hat in its teeth.',
        ] },
      { id: 'wren-snare-back', kind: 'talk', npc: 'otr_ranger', objective: 'Report to Wren',
        lines: [
          'You followed the ground instead of guessing. That is tracking. Tobin will sleep tonight.',
        ],
        journal: 'Wren says following the ground instead of guessing is tracking. Tobin can sleep tonight.' },
    ],
  },
  {
    id: 'ranger-oak-letter', name: 'A Letter for Sela', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 1, giver: 'Wren Halloway', giverNpc: 'otr_ranger', requires: ['ranger-oak-snare'], minLevel: 3, level: 3, size: 1,
    blurb: 'Wren has taught you the meadow. Sela Thornwick in Gilantre teaches the beasts.',
    opening: 'Wren tied a feather to a folded note and gave it to me. "Sela Thornwick. Gilantre. She keeps a stable with things in it you will want. Tell her the wind is in your favor."',
    steps: [
      { id: 'wren-letter', kind: 'talk', npc: 'otr_ranger', objective: 'Take Wren\'s letter',
        lines: [
          'East along the road to Gilantre. Sela Thornwick trains rangers there and keeps a stable. After her, Corin Ashfeather in Falenstine, over the sea.',
          'Come back for skills when you pass. I will still be here, arguing with the wind.',
        ],
        journal: 'Wren gave me a letter for Sela Thornwick in Gilantre. After Sela there is Corin Ashfeather, over the sea in Falenstine.' },
      { id: 'sela-letter', kind: 'talk', npc: 'gtr_ranger', objective: 'Give Wren\'s letter to Sela Thornwick, the Ranger Trainer in Gilantre',
        lines: [
          'A feather on a note. That is Wren. "Learns the wind. Follows the ground." High praise from her.',
          'Then you are mine to train. Talk to me again when you are ready to begin.',
        ],
        journal: 'Sela read Wren\'s note: learns the wind, follows the ground. She will train me now.' },
    ],
  },
];

/* ----------------------------------- mage ----------------------------------- */

export const OAK_MAGE = [
  {
    id: 'mage-oak-sleeve', name: 'A Singed Sleeve', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 1, giver: 'Mira', giverNpc: 'otr_mage', requires: [], level: 1, size: 1,
    blurb: 'Mira sends every new mage to Edda Quillsworth, the Mage Trainer in Oakhollow.',
    opening: 'Mira noticed the scorch on my cuff and smiled. "Edda Quillsworth. Mage Trainer. Her camp is north-west of town, off the forest road. She has burned more sleeves than you have."',
    steps: [
      { id: 'edda-first', kind: 'talk', npc: 'otr_mage', objective: 'Find Edda Quillsworth, the Mage Trainer at her camp north-west of Oakhollow, off the forest road',
        lines: [
          'A singed sleeve. Every great mage started with a village teacher and a singed sleeve.',
          'I teach spells for gold, once your level can hold them. Talk to me any time to see what I have.',
          'Tell me, what calls to you?',
        ],
        choices: [
          { id: 'fire', label: 'Fire.',
            reply: 'Of course it does. Go and burn four things that deserve it, and nothing that does not.',
            journal: 'I told Edda that fire calls to me. She told me to burn four things that deserve it, and nothing that does not.' },
          { id: 'frost', label: 'Frost.',
            reply: 'Patient. I like that. Go and slow four things down until they stop.',
            journal: 'I told Edda that frost calls to me. She called it patient and sent me to slow four things down until they stop.' },
        ] },
      { id: 'edda-field', kind: 'kill', types: EARLY, count: 4, objective: 'Test your spells on 4 creatures around Oakhollow',
        lines: [
          'One. My aim is worse than my spell.',
          'Two. I let it come closer. Better.',
          'Four. My hands are tingling and my sleeve is singed again.',
        ] },
      { id: 'edda-back', kind: 'talk', npc: 'otr_mage', objective: 'Return to Edda in Oakhollow',
        lines: [
          'Both sleeves now. You are learning.',
          'Look at what I can teach before you go. Spells cost gold and focus. Bring both.',
        ],
        journal: 'Edda noticed both my sleeves are singed now and called it learning. She trains spells for gold whenever my level is ready.' },
    ],
  },
  {
    id: 'mage-oak-philter', name: 'Focus and Philters', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 1, giver: 'Edda Quillsworth', giverNpc: 'otr_mage', requires: ['mage-oak-sleeve'], minLevel: 2, level: 2, size: 1,
    blurb: 'Edda says a mage who runs dry is just a person in a robe. Lira the alchemist can help with that.',
    opening: 'Edda tipped an empty vial at me. "You ran dry out there. I saw it. Go and see Lira about it, then try your spells on something that is already half dead."',
    steps: [
      { id: 'edda-philter', kind: 'talk', npc: 'otr_mage', objective: 'Ask Edda about the next lesson',
        lines: [
          'Mana runs out. Lira sells spirit philters at her stall on the south side of the square. Know where your next sip comes from.',
          'Then the wraiths near the north road. They are made of the same stuff as spells. You will feel it.',
        ],
        journal: 'Edda sent me to Lira the alchemist to learn about spirit philters, then to the wraiths near the north road.' },
      { id: 'lira', kind: 'talk', npc: 'alchemist', objective: 'Ask Lira the alchemist about spirit philters',
        lines: [
          'Edda\'s student? She buys the blue ones by the crate. Spirit philters fill the bolt, healing draughts mend the cuts.',
          'Drink before you are empty, not after. That is all the wisdom I have, and I charge for the bottles.',
        ],
        journal: 'Lira says to drink a spirit philter before I am empty, not after. Edda buys them by the crate.' },
      { id: 'wraiths', kind: 'kill', types: ['wraith'], count: 3, objective: 'Slay 3 wraiths near Oakhollow',
        lines: [
          'The first wraith hissed when my spell touched it. Edda was right, it feels like the same stuff.',
          'Three wraiths. I drank before I was empty.',
        ] },
      { id: 'edda-philter-back', kind: 'talk', npc: 'otr_mage', objective: 'Report to Edda',
        lines: [
          'You came back with mana to spare. Now you are a mage and not a person in a robe.',
        ],
        journal: 'Edda says coming back with mana to spare makes me a mage and not a person in a robe.' },
    ],
  },
  {
    id: 'mage-oak-letter', name: 'A Letter for Ilvaine', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 1, giver: 'Edda Quillsworth', giverNpc: 'otr_mage', requires: ['mage-oak-philter'], minLevel: 3, level: 3, size: 1,
    blurb: 'Edda has taught you what a village teacher can. Ilvaine Corso in Gilantre teaches the rest.',
    opening: 'Edda sealed a letter with a drop of blue wax that was still faintly glowing. "Ilvaine Corso. Gilantre. We studied together. Do not let her tell you she was better. She was, but do not let her tell you."',
    steps: [
      { id: 'edda-letter', kind: 'talk', npc: 'otr_mage', objective: 'Take Edda\'s letter',
        lines: [
          'East along the road to Gilantre. Ilvaine Corso teaches mages there. After her, Maelis Vey at the school in Falenstine, across the sea.',
          'Come back to me for spells whenever you pass. I am cheaper and I do not lecture. Much.',
        ],
        journal: 'Edda gave me a letter for Ilvaine Corso in Gilantre. After Ilvaine there is Maelis Vey at the school in Falenstine, across the sea.' },
      { id: 'ilvaine-letter', kind: 'talk', npc: 'gtr_mage', objective: 'Give Edda\'s letter to Ilvaine Corso, the Mage Trainer in Gilantre',
        lines: [
          'Edda\'s wax. It still glows, she always overdoes it. "Both sleeves singed. Drinks before empty." She likes you.',
          'Then I will teach you. Talk to me again when you are ready to begin.',
        ],
        journal: 'Ilvaine read Edda\'s letter: both sleeves singed, drinks before empty. She will teach me now.' },
    ],
  },
];

/* --------------------------------- paladin --------------------------------- */

export const OAK_PALADIN = [
  {
    id: 'paladin-oak-prayer', name: 'The First Prayer', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 1, giver: 'Mira', giverNpc: 'otr_paladin', requires: [], level: 1, size: 1,
    blurb: 'Mira sends every new paladin to Sister Maren Dawnhollow, the Paladin Trainer in Oakhollow.',
    opening: 'Mira glanced at the hammer on my belt. "Sister Maren Dawnhollow. Paladin Trainer. Her camp is south-east of town, off the south road. She will ask you a question. Answer honestly, she can tell."',
    steps: [
      { id: 'maren-first', kind: 'talk', npc: 'otr_paladin', objective: 'Find Sister Maren Dawnhollow, the Paladin Trainer, at her camp south-east of Oakhollow',
        lines: [
          'The light found this valley long before the gate did. It found you too, or you would not be standing here.',
          'I teach skills for gold, when your level can carry them. Talk to me any time to see what I have.',
          'One question first. Who do you fight for?',
        ],
        choices: [
          { id: 'people', label: 'For the people of this village.',
            reply: 'Then go and stand between them and what comes out of the wood. Four times. Then come back.',
            journal: 'I told Sister Maren I fight for the people of Oakhollow. She sent me to stand between them and the wood four times.' },
          { id: 'light', label: 'For the light.',
            reply: 'The light does not need you. The people do. Go and learn the difference, four times over.',
            journal: 'I told Sister Maren I fight for the light. She said the light does not need me, the people do, and sent me to learn the difference.' },
        ] },
      { id: 'maren-field', kind: 'kill', types: EARLY, count: 4, objective: 'Guard Oakhollow: slay 4 creatures near the village',
        lines: [
          'One. A child waved at me from a window.',
          'Two. My hammer is heavier than it looks. Good.',
          'Four. The road is clear. The window is still open.',
        ] },
      { id: 'maren-back', kind: 'talk', npc: 'otr_paladin', objective: 'Return to Sister Maren in Oakhollow',
        lines: [
          'You looked back at the houses while you fought. I saw. That is the whole of it, really.',
          'Look at what I can teach before you go. Prayers and swings both cost gold.',
        ],
        journal: 'Sister Maren saw me look back at the houses while I fought. She says that is the whole of it. She trains skills for gold whenever my level is ready.' },
    ],
  },
  {
    id: 'paladin-oak-gate', name: 'Light at the Gate', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 1, giver: 'Sister Maren Dawnhollow', giverNpc: 'otr_paladin', requires: ['paladin-oak-prayer'], minLevel: 2, level: 2, size: 1,
    blurb: 'Sister Maren wants you to see the Monster Gate up close, and to meet what does not rest beside it.',
    opening: 'Sister Maren pressed a small sun charm into my palm. "Carry that to the gate. Look at it. Then the wraiths. They were people once. Remember that when you swing."',
    steps: [
      { id: 'maren-gate', kind: 'talk', npc: 'otr_paladin', objective: 'Ask Sister Maren about the next lesson',
        lines: [
          'The Monster Gate is north of the guild, up the road through the wood. Stand in front of it. Feel how cold it is.',
          'The wraiths near it were people once. Put them to rest. Three will do.',
        ],
        journal: 'Sister Maren gave me a sun charm and sent me north to stand before the Monster Gate, then to put three wraiths to rest.' },
      { id: 'gate', kind: 'visit', spot: 'gate', radius: 12, objective: 'Stand before the Monster Gate north of Oakhollow',
        journal: 'The gate is colder than the morning. The sun charm warmed in my hand while I stood there.' },
      { id: 'wraiths', kind: 'kill', types: ['wraith'], count: 3, objective: 'Put 3 wraiths to rest',
        lines: [
          'The first wraith stopped screaming when it fell. It almost looked grateful.',
          'Three. The charm is warm. The wood is quieter.',
        ] },
      { id: 'maren-gate-back', kind: 'talk', npc: 'otr_paladin', objective: 'Report to Sister Maren',
        lines: [
          'The charm is warm. Then they went gently. That is a paladin\'s work, more than any smite.',
        ],
        journal: 'Sister Maren says the warm charm means the wraiths went gently, and that is a paladin\'s real work.' },
    ],
  },
  {
    id: 'paladin-oak-letter', name: 'A Letter for Ser Aldous', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 1, giver: 'Sister Maren Dawnhollow', giverNpc: 'otr_paladin', requires: ['paladin-oak-gate'], minLevel: 3, level: 3, size: 1,
    blurb: 'Sister Maren has given you the first prayers. Ser Aldous Brightmere in Gilantre teaches what comes after.',
    opening: 'Sister Maren folded a letter around a sprig of white heather. "Ser Aldous Brightmere. Gilantre. His boots will be muddy. That is how you know he is the right one."',
    steps: [
      { id: 'maren-letter', kind: 'talk', npc: 'otr_paladin', objective: 'Take Sister Maren\'s letter',
        lines: [
          'East along the road to Gilantre. Ser Aldous trains paladins there. After him, Dame Oriel Sunward at the cathedral in Falenstine, across the sea.',
          'Come back to me for skills when you pass. The light is the same here as in any city.',
        ],
        journal: 'Sister Maren gave me a letter for Ser Aldous Brightmere in Gilantre. After him there is Dame Oriel Sunward at the cathedral in Falenstine, across the sea.' },
      { id: 'aldous-letter', kind: 'talk', npc: 'gtr_paladin', objective: 'Give Sister Maren\'s letter to Ser Aldous Brightmere, the Paladin Trainer in Gilantre',
        lines: [
          'White heather. Maren. "Looks back at the houses. The wraiths went gently." Then you already know the first thing.',
          'I will train you. Talk to me again when you are ready to begin.',
        ],
        journal: 'Ser Aldous read Sister Maren\'s letter: looks back at the houses, the wraiths went gently. He will train me now.' },
    ],
  },
];

/* ---------------------------------- rogue ---------------------------------- */

export const OAK_ROGUE = [
  {
    id: 'rogue-oak-button', name: 'A Button Short', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 1, giver: 'Mira', giverNpc: 'otr_rogue', requires: [], level: 1, size: 1,
    blurb: 'Mira says the Rogue Trainer in Oakhollow is Jory Latch, and that he is easier to find if you stop looking straight at things.',
    opening: 'Mira looked at the dagger on my belt and lowered her voice, though nobody was near. "Jory Latch. Rogue Trainer. His camp is east of town, behind Greyrock Pit, above Tobin\'s wheat. Count your buttons before you go up. Count them again after."',
    steps: [
      { id: 'jory-first', kind: 'talk', npc: 'otr_rogue', objective: 'Find Jory Latch, the Rogue Trainer, at his camp behind Greyrock Pit, east of Oakhollow',
        lines: [
          'You walked up the front of the camp. Everyone does, the first time. Look at your coat. Third button down. It is in my hand.',
          'I teach skills for gold, when your level can carry them. Talk to me any time to see what I have. Stealth is the first. Six seconds where nothing looks at you, until you strike or something strikes you.',
          'A blow in the back lands twice as hard as one in the face. That is the whole trade. So: a thing is coming at you. What do you do?',
        ],
        choices: [
          { id: 'wait', label: 'Wait for it to pass.',
            reply: 'Good. Most people cannot stand still that long. Go out past the houses and let four things walk by you. Then show them why they should have looked.',
            journal: 'Jory Latch cut a button off my coat before I knew he was there. I told him I would wait for a thing to pass me. He sent me out to let four creatures walk by and then show them why they should have looked.' },
          { id: 'move', label: 'Get round behind it.',
            reply: 'Quicker, and louder. It works if your feet are better than its ears. Go out past the houses and find out, four times. Come back with the same number of buttons.',
            journal: 'Jory Latch cut a button off my coat before I knew he was there. I told him I would get round behind a thing. He says that works if my feet are better than its ears, and sent me to find out four times.' },
        ] },
      { id: 'jory-field', kind: 'kill', types: EARLY, count: 4, objective: 'Get behind 4 creatures around Oakhollow and slay them',
        lines: [
          'One. It was looking at the road. I was not on the road.',
          'Two. The same blow lands twice as hard in the back. I can feel the difference in my wrist.',
          'Four. None of them turned round in time. I still have all my buttons but the one.',
        ] },
      { id: 'jory-back', kind: 'talk', npc: 'otr_rogue', objective: 'Return to Jory at his camp',
        lines: [
          'Four, and you came in from the uphill side this time. I heard you, but I had to listen.',
          'Look at what I teach before you go. And no, you do not get the button back. I keep one from everybody.',
        ],
        journal: 'Jory heard me come into camp, but he says he had to listen. He trains skills for gold whenever my level is ready. He is keeping the button. He keeps one from everybody.' },
    ],
  },
  {
    id: 'rogue-oak-boots', name: 'Soft Boots', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 1, giver: 'Jory Latch', giverNpc: 'otr_rogue', requires: ['rogue-oak-button'], minLevel: 2, level: 2, size: 1,
    blurb: 'Jory says your feet are telling everyone where you are. He has loose stone for that, and boars for afterwards.',
    opening: 'Jory listened to me cross the camp with his eyes shut and pointed at each foot as it landed. "Left. Right. Left. That one was a twig. The pit rim is all loose stone. Go and walk it."',
    steps: [
      { id: 'jory-boots', kind: 'talk', npc: 'otr_rogue', objective: 'Ask Jory about the next lesson',
        lines: [
          'Greyrock Pit is just over the rise. Walk the rim. If a stone goes down, stand still until whoever looks up stops looking.',
          'Then boars. A boar charges straight and cannot stop. Step aside and it hands you its back. Three of them.',
        ],
        journal: 'Jory sent me to walk the loose stone on the rim of Greyrock Pit, and to stand still if anyone looks up. After that, three boars. A boar charges straight, and if I step aside it hands me its back.' },
      { id: 'rim', kind: 'visit', spot: 'pit', radius: 12, objective: 'Walk the rim of Greyrock Pit as quietly as you can',
        journal: 'I sent two stones down. Somebody at the smithy looked up at the second one. I stood still. He looked at the sky instead, and went back to work.' },
      { id: 'boars', kind: 'kill', types: ['boar'], count: 3, objective: 'Let 3 boars charge past you, then strike from behind',
        lines: [
          'The first boar went by so close it took the nap off my sleeve. Then it was all back and no tusks.',
          'Three. The boar does the walking. I do the last step.',
        ] },
      { id: 'jory-boots-back', kind: 'talk', npc: 'otr_rogue', objective: 'Report to Jory',
        lines: [
          'No hoof prints on your coat. Good. When you buy armour, buy leather. Plate rings, mail hisses, and leather keeps quiet as long as you keep it oiled.',
        ],
        journal: 'Jory says to wear leather. Plate rings and mail hisses, and leather keeps quiet as long as I keep it oiled.' },
    ],
  },
  {
    id: 'rogue-oak-letter', name: 'A Letter for Sabine', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 1, giver: 'Jory Latch', giverNpc: 'otr_rogue', requires: ['rogue-oak-boots'], minLevel: 3, level: 3, size: 1,
    blurb: 'Jory has taught you the first cuts. Sabine Farrow in Gilantre teaches the rest, if you can find where she stands.',
    opening: 'Jory folded a sheet of paper in three and handed it to me. I held it up to the fire. There was nothing written on it. "Sabine Farrow. Gilantre. She will know what it says."',
    steps: [
      { id: 'jory-letter', kind: 'talk', npc: 'otr_rogue', objective: 'Take Jory\'s letter',
        lines: [
          'East along the road to Gilantre. Sabine Farrow stands behind the stable, under the south-west wall, off both roads. After her there is Emmet Dunnock, across the sea in Falenstine.',
          'People call it a guild. It is more of a habit. Somebody taught me, I teach you, and you owe the next one. Come back for skills when you pass.',
        ],
        journal: 'Jory gave me a blank letter for Sabine Farrow, who stands behind the stable in Gilantre. After her there is Emmet Dunnock in Falenstine. He says people call it a guild and it is more of a habit: somebody taught him, he teaches me, and I owe the next one.' },
      { id: 'sabine-letter', kind: 'talk', npc: 'gtr_rogue', objective: 'Give Jory\'s letter to Sabine Farrow, the Rogue Trainer in Gilantre',
        lines: [
          'Blank. That is Jory. When one of his is no good he writes me a warning. He has sent me four warnings and two blank sheets.',
          'Then I will train you. Talk to me again when you are ready to begin.',
        ],
        journal: 'Sabine Farrow unfolded the blank sheet and nodded. Jory writes a warning when a student is no good. A blank sheet means there was nothing to warn her about. She will train me now.' },
    ],
  },
];
