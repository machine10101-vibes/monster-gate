import { OAK_MAGE, OAK_PALADIN, OAK_RANGER, OAK_ROGUE, OAK_WARRIOR } from './oakTrainerQuests.js';
import { WARRIOR_LATE } from './classLate/warrior.js';
import { RANGER_LATE } from './classLate/ranger.js';
import { MAGE_LATE } from './classLate/mage.js';
import { PALADIN_LATE } from './classLate/paladin.js';
import { ROGUE_LATE } from './classLate/rogue.js';
import { WARRIOR_FAR, RANGER_FAR, MAGE_FAR, PALADIN_FAR, ROGUE_FAR } from './classLate/farRoads.js';
import { WARRIOR_MID, RANGER_MID, MAGE_MID, PALADIN_MID, ROGUE_MID } from './classLate/midRoads.js';

/** Puts one far-road quest into a class line, immediately before the great hunt it leads to. */
const withFar = (late, far, beforeId) => {
  const i = late.findIndex((q) => q.id === beforeId);
  if (i < 0) throw new Error(`class line has no ${beforeId}`);
  return [...late.slice(0, i), far, ...late.slice(i)];
};

/**
 * Class quest lines: one chain per class, from the Oakhollow trainer (oakTrainerQuests.js)
 * to the Gilantre trainer, the Falenstine trainer and a climactic hunt.
 * Each quest carries `classId`, so the journal can show a class's chain only to that class.
 * Steps use the same kinds as the story quests (talk, visit, kill, hold), and the same fields.
 */

/* ---------------------------------- warrior ---------------------------------- */

const WARRIOR = [
  {
    id: 'warrior-oath', name: 'The Ironvow', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 2, giver: 'Brannoc Ironvow', giverNpc: 'gtr_warrior', requires: ['warrior-oak-letter'], minLevel: 3, level: 3, size: 2,
    blurb: 'Brannoc Ironvow trains Gilantre\'s warriors. He wants to see you stand still before he sees you swing.',
    opening: 'The warrior trainer in Gilantre has a shield on his back with more dents than paint. He said a warrior is the one who stays when the others step back, and that he would teach me how, for gold, one lesson at a time.',
    steps: [
      { id: 'brannoc-first', kind: 'talk', npc: 'gtr_warrior', objective: 'Speak with Brannoc Ironvow, the Warrior Trainer in Gilantre',
        lines: [
          'Fury, not mana. You build it by hitting and by getting hit. A warrior who is afraid of the second part never fills the bar.',
          'I teach the skills one at a time, for gold, and only when you have the level to hold them. Your talent tree is yours. Spend it how you like. The last talent is the one that makes you dangerous.',
          'First, tell me what you came here to learn.',
        ],
        choices: [
          { id: 'shield', label: 'Teach me to hold the line.',
            reply: 'Good. The ones who want to hold the line live long enough to learn the rest. Go and stand in front of the gate. Do not run.',
            journal: 'I told Brannoc I wanted to hold the line. He nodded like he had heard it before and liked it every time. He sent me to stand in front of the Monster Gate and not run.' },
          { id: 'blade', label: 'Teach me to hit first.',
            reply: 'Everyone wants that. Hitting first is easy. Hitting second, after the thing has hit you, is the lesson. Go to the gate and find out.',
            journal: 'I told Brannoc I wanted to hit first. He said hitting second is the real lesson. He sent me to the Monster Gate to find out what he meant.' },
        ] },
      { id: 'hold-ground', kind: 'kill', types: ['slime', 'voidslime', 'boar', 'wraith'], count: 6, objective: 'Hold your ground: slay 6 gate creatures near Oakhollow',
        lines: [
          'One. I did not step back. It is a small thing, and Brannoc says the small things are the whole thing.',
          'Three. My shield arm aches. My feet are where I put them.',
          'Six. The grass around me is flat and I am still standing on it.',
        ] },
      { id: 'bram-edge', kind: 'talk', npc: 'smith', objective: 'Show Bram your notched edge at Greyrock Pit',
        lines: [
          'Brannoc sent you. I can tell, the notches are all on one side. He teaches people to take the blow on the flat.',
          'Keep the edge oiled and the straps tight. A warrior is only as good as the buckle that holds the shield on.',
        ],
        journal: 'Bram looked at my blade and knew who trained me from the notches. He told me to oil the edge and keep the straps tight. A buckle is part of a warrior.' },
      { id: 'brannoc-back', kind: 'talk', npc: 'gtr_warrior', objective: 'Return to Brannoc in Gilantre',
        lines: [
          'You came back without running. Then you are a warrior, and you owe me nothing yet.',
          'When you have the level and the gold, come to me for the next skill. Spend your talents as you go. There is more road ahead of you than behind.',
        ],
        journal: 'Brannoc called me a warrior. He sells the next skill when I have the level and the gold for it. My talents are mine to spend.' },
    ],
  },
  {
    id: 'warrior-steel', name: 'Steel Before Pride', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 2, giver: 'Brannoc Ironvow', giverNpc: 'gtr_warrior', requires: ['warrior-oath'], minLevel: 3, level: 3, size: 2,
    blurb: 'Brannoc wants you to know your metal before you trust your life to it.',
    opening: 'Brannoc says most dead warriors were killed by bad iron, not by monsters. He wants me to make a bar with my own hands and put it in front of Grimbold.',
    steps: [
      { id: 'brannoc-steel', kind: 'talk', npc: 'gtr_warrior', objective: 'Ask Brannoc about the next lesson',
        lines: [
          'You cannot judge a blade you have never made. Go to Grimbold at Ironhaven. He will tell you what he wants.',
          'Then the orcs in Brookside. They carry notched blades. Learn what bad iron feels like when it hits you.',
        ],
        journal: 'Brannoc sent me to Grimbold at Ironhaven, then to the orc camp in Brookside. He wants me to feel what bad iron does.' },
      { id: 'grimbold-ask', kind: 'talk', npc: 'grimbold', objective: 'Speak with Grimbold Ironfist at Ironhaven',
        lines: [
          'Brannoc\'s student. Two copper bars, smelted by you. Not bought. I can tell.',
          'Bram\'s pit has the ore. The smithy is on the rim. Come back when you have two.',
        ],
        journal: 'Grimbold wants two copper bars I smelted myself. He says he can tell the bought ones.' },
      { id: 'two-bars', kind: 'hold', goods: [{ id: 'copper_bar', n: 2 }], objective: 'Smelt 2 copper bars',
        journal: 'Two bars, orange and a little uneven. They are mine. I carried them up the road to Gilantre.' },
      { id: 'grimbold-bars', kind: 'talk', npc: 'grimbold', objective: 'Give Grimbold the two copper bars',
        deliver: { id: 'copper_bar', n: 2 },
        lack: 'Two bars. Your own. I am not going anywhere.',
        lines: [
          'Soft, but honest. This one has a bubble in it. You hurried the fire.',
          'Now go and hit something with a bad blade in its hand. You will feel the difference.',
        ],
        journal: 'Grimbold kept the bars and found the bubble in one of them. I hurried the fire. He sent me after the orcs.' },
      { id: 'orc-scouts', kind: 'kill', types: ['orcscout'], count: 5, objective: 'Slay 5 Orc Scouts at the camp in Brookside',
        journal: 'The orc blades chipped on my shield and one of them broke clean. Bad iron rings flat. I know the sound now.' },
      { id: 'brannoc-steel-back', kind: 'talk', npc: 'gtr_warrior', objective: 'Report to Brannoc',
        lines: [
          'Flat, yes. Like a pot lid. Good iron sings a little. Listen for it on your own blade.',
        ],
        journal: 'Brannoc says good iron sings a little. I listened to my own blade on the way back. It does, a little.' },
    ],
  },
  {
    id: 'warrior-sand', name: 'Blood on the Sand', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 3, giver: 'Brannoc Ironvow', giverNpc: 'gtr_warrior', requires: ['warrior-steel'], minLevel: 8, level: 8, size: 2,
    blurb: 'The arena teaches footwork. The jungle teaches what happens when three things come at once.',
    opening: 'Brannoc says I fight well against one thing. He wants to know what I do against three, and he does not mean in the yard.',
    steps: [
      { id: 'brannoc-sand', kind: 'talk', npc: 'gtr_warrior', objective: 'Ask Brannoc about fighting more than one',
        lines: [
          'Go and stand on the arena sand. Feel how small the circle is. Then talk to Marcellus.',
          'After that, the Silverleaf elves have a warden who watches the tigers. Ask him where they hunt.',
        ],
        journal: 'Brannoc wants me on the arena sand, then talking to Marcellus, then out to the elves at Silverleaf to find tigers.' },
      { id: 'sand', kind: 'visit', spot: 'coliseum', radius: 14, objective: 'Stand on the arena sand in Gilantre',
        journal: 'The sand is raked smooth and the wall is closer than it looks from the seats. There is nowhere to back into.' },
      { id: 'marcellus-crowd', kind: 'talk', npc: 'marcellus', objective: 'Speak with Marcellus Valerius at the arena',
        lines: [
          'Brannoc\'s people always stand in the middle and look at the walls. Stop looking at the walls.',
          'Turn so the second one is behind the first. Then they are one at a time again. That is the whole trick.',
          'Do you fight for the crowd, or for yourself?',
        ],
        choices: [
          { id: 'crowd', label: 'For the crowd.',
            reply: 'Honest. The crowd will keep you on your feet when you are tired. It will also get you killed if you show off.',
            journal: 'I told Marcellus I fight for the crowd. He said it keeps you standing and gets you killed, both. Turn so the second one is behind the first.' },
          { id: 'quiet', label: 'For the ones who cannot.',
            reply: 'Then you will not like it here. Good. Go to the jungle and do it where nobody is watching.',
            journal: 'I told Marcellus I fight for the ones who cannot. He said I would not like the arena and sent me to the jungle. Turn so the second one is behind the first.' },
        ] },
      { id: 'thalion', kind: 'talk', npc: 'silverleaf-warden', objective: 'Ask Thalion, the Silverleaf Warden, where the tigers hunt',
        lines: [
          'They come up the neck from the jungle oasis. They do not come alone anymore. Raptors follow them for the scraps.',
          'If you are going down there, keep the trees at your back. The cats like to come from behind.',
        ],
        journal: 'Thalion says the tigers come up from the jungle oasis with raptors behind them. Keep the trees at my back.' },
      { id: 'tigers', kind: 'kill', types: ['tiger'], count: 3, objective: 'Slay 3 Bengal Tigers',
        journal: 'Three tigers. Each one came low from the side. I turned, and they were in front of me.' },
      { id: 'raptors', kind: 'kill', types: ['raptor'], count: 4, objective: 'Slay 4 Battle Raptors',
        journal: 'The raptors came in a pack. I put the first one between me and the rest, like Marcellus said. It worked until it did not, and then I was faster.' },
      { id: 'brannoc-sand-back', kind: 'talk', npc: 'gtr_warrior', objective: 'Return to Brannoc',
        lines: [
          'You are still in one piece. Then you learned it. One at a time, even when there are five.',
          'There is a trainer across the sea who will not like you. Hagra Steelborn. Come back when you are ready to meet her.',
        ],
        journal: 'Brannoc says I learned it: one at a time, even when there are five. He mentioned a trainer across the sea. Hagra Steelborn.' },
    ],
  },
  {
    id: 'warrior-crossing', name: 'The Steelborn Hall', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 3, giver: 'Brannoc Ironvow', giverNpc: 'gtr_warrior', requires: ['warrior-sand'], minLevel: 10, level: 10, size: 2,
    blurb: 'Brannoc sends you across the sea to Hagra Steelborn, who trains Falenstine\'s warriors and dislikes Gilantre\'s.',
    opening: 'Brannoc wrote a letter, folded it twice and told me not to read it. He said Hagra would read it out loud anyway.',
    steps: [
      { id: 'brannoc-letter', kind: 'talk', npc: 'gtr_warrior', objective: 'Take Brannoc\'s letter',
        lines: [
          'Take this to Hagra in Falenstine. Captain Merrow sails from the Pirate Shore.',
          'Stop at the fishing village first. Captain Mera sailed with Hagra once. She will tell you what Hagra tests for.',
        ],
        journal: 'I have Brannoc\'s letter for Hagra Steelborn in Falenstine. He wants me to see Captain Mera at the fishing village first.' },
      { id: 'mera', kind: 'talk', npc: 'windwardCaptain', objective: 'Ask Captain Mera at the fishing village about Hagra',
        lines: [
          'Hagra? She hates a hunter who cannot keep their feet on a wet deck.',
          'Pirates have been cutting my nets off the docks. Clear a few. It is the same footing, and you will be doing me a kindness.',
        ],
        journal: 'Mera says Hagra hates a hunter who cannot keep their feet on a wet deck. Pirates have been cutting her nets. She wants a few of them cleared.' },
      { id: 'pirates', kind: 'kill', types: ['pirate'], count: 5, objective: 'Slay 5 Pirates on the western docks',
        journal: 'Wet planks and cutlasses. I fell once and got up before the second one reached me. Mera\'s nets are safe for a while.' },
      { id: 'merrow', kind: 'talk', npc: 'merrow-shore', objective: 'Ask Captain Merrow for passage to Falenstine',
        lines: [
          'A letter for Hagra Steelborn? Then you are already in trouble. Come aboard. The king pays.',
        ],
        journal: 'Merrow laughed at the name on the letter and let me aboard. The king pays for every passage.' },
      { id: 'hagra', kind: 'talk', npc: 'ftr_warrior', objective: 'Give the letter to Hagra Steelborn in Falenstine',
        lines: [
          '"Holds the line. Does not run. Hurries the fire." Brannoc writes like he talks.',
          'Gilantre teaches you to take a blow. Falenstine teaches you to take it and walk forward. Go to Hadrik, the master smith. Bring him an iron bar and let him look at your blade.',
        ],
        journal: 'Hagra read the letter out loud, all of it. She says Falenstine teaches you to take a blow and walk forward. She sent me to Hadrik the master smith with an iron bar.' },
      { id: 'hadrik', kind: 'talk', npc: 'falenstine_hadrik', objective: 'Bring an iron bar to Hadrik Ironvale, the master smith',
        deliver: { id: 'iron_bar', n: 1 },
        lack: 'Hagra\'s people always come with empty hands. An iron bar. Then we talk.',
        lines: [
          'Gilantre iron. Brannoc always cuts the guard too short. I will fix it. Keep the bar\'s worth as my fee.',
          'There. Now go back and let her hit you.',
        ],
        journal: 'Hadrik took the iron bar and lengthened my guard. He says Brannoc always cuts it too short. He told me to go back and let Hagra hit me.' },
      { id: 'hagra-back', kind: 'talk', npc: 'ftr_warrior', objective: 'Return to Hagra',
        lines: [
          'You stepped forward. Not far. Far enough. I will teach you, when you have the gold.',
        ],
        journal: 'Hagra hit me and I stepped forward into it. Not far. She says it was far enough. She will teach me too.' },
    ],
  },
  {
    id: 'warrior-cold', name: 'The Long Cold', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 3, giver: 'Hagra Steelborn', giverNpc: 'ftr_warrior', requires: ['warrior-crossing'], minLevel: 15, level: 15, size: 2,
    blurb: 'Hagra wants to know if your nerve holds in the cold, where the yetis hit twice and breathe frost.',
    opening: 'Hagra says fury burns hot and cold puts it out. She wants me to carry mine up a mountain of ice and bring it back lit.',
    steps: [
      { id: 'hagra-cold', kind: 'talk', npc: 'ftr_warrior', objective: 'Ask Hagra about the next test',
        lines: [
          'Your continent has a flat-topped mountain in the arctic north. Rimecrown. The yetis there hit twice and slow you with frost.',
          'Stop at Sunfeather on the way. The elder there sends hunters off with a drum. Hunters who get the drum come back more often.',
        ],
        journal: 'Hagra is sending me home and north to Rimecrown, where the yetis hit twice and breathe frost. She wants me to stop at Sunfeather Village for the elder\'s drum.' },
      { id: 'maku', kind: 'talk', npc: 'sunfeather-elder', objective: 'Visit Elder Maku in Sunfeather Village',
        lines: [
          'Snow on one side, fire on the other. You go to the snow. Ra will drum two beats for the hunt.',
          'When you come back, he will drum three. Make him drum three.',
        ],
        journal: 'Elder Maku says Ra drums two beats for the hunt and three for coming home. He wants to hear three.' },
      { id: 'yetis', kind: 'kill', types: ['snowyeti'], count: 5, objective: 'Slay 5 Ravenous Snow Yetis on Rimecrown',
        lines: [
          'The first yeti slowed me with frost and I swung anyway. Fury does not mind the cold as much as my fingers do.',
          'Three. I am learning to take the double swipe on the shield and the slam on my feet.',
          'Five. The mountain is quiet. My hands are numb and I can still feel the bar full.',
        ] },
      { id: 'ra', kind: 'talk', npc: 'sunfeather-drummer', objective: 'Return to Ra in Sunfeather Village',
        lines: [
          'Three beats. There. The ridge answered. You are home.',
        ],
        journal: 'Ra drummed three beats and the ridge answered. Sunfeather counts me as home.' },
      { id: 'brannoc-cold', kind: 'talk', npc: 'gtr_warrior', objective: 'Tell Brannoc about Rimecrown',
        lines: [
          'Hagra sent you up a mountain? She did that to me once. I did not come back with the bar full.',
          'You did. Good. Rest. The next one is a war.',
        ],
        journal: 'Brannoc says Hagra sent him up the same mountain once. He came down cold. I came down with the bar full. He says the next one is a war.' },
    ],
  },
  {
    id: 'warrior-field', name: 'Neither Banner', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 4, giver: 'Brannoc Ironvow', giverNpc: 'gtr_warrior', requires: ['warrior-cold'], minLevel: 20, level: 20, size: 3,
    blurb: 'Walk into the Endless Field between Hellspire and Dawnspire, and fight under neither banner.',
    opening: 'Brannoc says there is a war that never ends in the ash country, between black iron and white gold. He wants me to walk into the middle of it and stand for nobody.',
    steps: [
      { id: 'brannoc-field', kind: 'talk', npc: 'gtr_warrior', objective: 'Ask Brannoc about the war',
        lines: [
          'Hellspire and Dawnspire. Both keeps will call you a friend if you kill the other one\'s knights. Do not believe either.',
          'Kill both. Then put down the Warden in the middle. Then go and tell Mira in Oakhollow. She sent hunters there before you.',
        ],
        journal: 'Brannoc wants me to kill knights from both keeps and the Warden in the field between them, then report to Mira in Oakhollow.' },
      { id: 'field', kind: 'visit', spot: 'warfield', radius: 18, objective: 'Walk onto the Endless Field',
        journal: 'Ash and broken shields, black on one side and white on the other. The dirt in the middle has been fought over so long it is the same color as both.' },
      { id: 'demons', kind: 'kill', types: ['demonknight'], count: 3, objective: 'Slay 3 Demon Knights',
        journal: 'Three Demon Knights. Their swords leave fire in the ground. I stood in the fire and swung.' },
      { id: 'holies', kind: 'kill', types: ['holyknight'], count: 3, objective: 'Slay 3 Holy Knights',
        journal: 'Three Holy Knights. Their light comes down where I stand, so I did not stand still.' },
      { id: 'wardens', kind: 'kill', types: ['keepwarden'], count: 2, objective: 'Slay 2 Keep Wardens',
        journal: 'The Warden fights with both keeps\' tricks and none of their pride. Two of them fell in the middle of the field, under no flag.' },
      { id: 'mira-field', kind: 'talk', npc: 'guild', objective: 'Report to Mira at the Hunter Guild in Oakhollow',
        lines: [
          'You went in for neither side and came out. That is rarer than you think.',
          'I will put it on the board. In ink.',
        ],
        journal: 'Mira says going in for neither side and coming out is rare. She wrote it on the board in ink.' },
    ],
  },
  {
    id: 'warrior-oathkept', name: 'The Oath Kept', series: "The Warrior's Oath", kind: 'quest', classId: 'warrior',
    points: 5, giver: 'Brannoc Ironvow', giverNpc: 'gtr_warrior', requires: ['warrior-field'], minLevel: 25, level: 25, size: 4, reward: { gear: 'darkgreatsword' },
    blurb: 'Climb to the Budge Nest and stand in front of its mother. Brannoc will not tell you the last lesson before you do.',
    opening: 'Brannoc says the last lesson is not a skill. It is a fight with something three times my size that never leaves its nest, and the nest is above the clouds.',
    steps: [
      { id: 'brannoc-last', kind: 'talk', npc: 'gtr_warrior', objective: 'Ask Brannoc for the last lesson',
        lines: [
          'The Giant Budge Dragon. She sweeps her tail all the way round. You cannot get behind her. You have to stand in front.',
          'Brann at the Exchange sells her scale. Ask him how the hunters he buys from died. Then go up.',
        ],
        journal: 'Brannoc\'s last lesson is the Giant Budge Dragon on her nest. Her tail sweeps the whole circle. He wants me to ask Brann at the Exchange how the other hunters died first.' },
      { id: 'brann', kind: 'talk', npc: 'exchange_brann', objective: 'Ask Brann, the scale tender at the Gilantre Exchange',
        lines: [
          'Most of them tried to get behind her. The tail. Every time.',
          'The ones who came back stood in front and took the bite on the shield. They sold me the horn after.',
        ],
        journal: 'Brann says the hunters who died tried to get behind her. The ones who lived stood in front and took the bite on the shield.' },
      { id: 'nest', kind: 'visit', spot: 'budgenest', radius: 16, objective: 'Climb to the Budge Nest summit',
        journal: 'Whole trees woven into a bowl, and the wind up here tastes of moss. Something enormous breathed below the rim.' },
      { id: 'young', kind: 'kill', types: ['budgedragon'], count: 6, objective: 'Slay 6 Green Budge Dragons around the nest',
        journal: 'The young ones came first, snapping and spitting embers. My fury was full before the mother even stood up.' },
      { id: 'mother', kind: 'kill', types: ['giantbudgedragon'], count: 2, objective: 'Slay the Giant Budge Dragon twice',
        lines: [
          'She came down on me and I did not move my feet. The shield held. The tail went over my head.',
          'Twice now. I stood in front both times. I think that was the lesson.',
        ] },
      { id: 'brannoc-oath', kind: 'talk', npc: 'gtr_warrior', objective: 'Return to Brannoc',
        lines: [
          'You stood in front. Twice. Then there is nothing left I can teach you that you cannot learn by doing it again.',
          'Take this blade. It is heavier than anything you have carried. You have earned the weight. What will you do with it?',
        ],
        choices: [
          { id: 'teach', label: 'Stay and teach the next ones.',
            reply: 'Then you will be tired and poor and proud of them. That is the best kind of tired.',
            journal: 'Brannoc gave me the Gloomreaver Greatsword. I told him I would come back and help him teach. He says it is the best kind of tired. The oath is kept.' },
          { id: 'road', label: 'Keep walking forward.',
            reply: 'Hagra will be pleased. Go on, then. Send me a letter I am not allowed to read.',
            journal: 'Brannoc gave me the Gloomreaver Greatsword. I told him I would keep walking forward. He wants a letter he is not allowed to read. The oath is kept.' },
        ] },
    ],
  },
];

/* ---------------------------------- ranger ---------------------------------- */

const RANGER = [
  {
    id: 'ranger-path', name: 'A Wolf at Heel', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 2, giver: 'Sela Thornwick', giverNpc: 'gtr_ranger', requires: ['ranger-oak-letter'], minLevel: 3, level: 3, size: 2,
    blurb: 'Sela Thornwick trains Gilantre\'s rangers and keeps a stable with a wolf, a boar and a cheetah.',
    opening: 'The ranger trainer in Gilantre smells like hay and bowstring wax. Behind her, in the stable, a boar snorted at me and something spotted watched from the dark stall.',
    steps: [
      { id: 'sela-first', kind: 'talk', npc: 'gtr_ranger', objective: 'Speak with Sela Thornwick, the Ranger Trainer in Gilantre',
        lines: [
          'You already have a wolf. Good. Every ranger starts with one. The boar and the cat in my stable are for later, if they decide they like you.',
          'I teach skills for gold, when your level can carry them. Your talents are yours. The last one changes how you hunt.',
          'So. What do you trust more?',
        ],
        choices: [
          { id: 'bow', label: 'My bow.',
            reply: 'Then you will need arrows, and arrows need feathers. Mara keeps hens on Longacre. Start there.',
            journal: 'I told Sela I trust my bow. She said a bow is only as good as its feathers and sent me to Mara\'s hens on Longacre.' },
          { id: 'wolf', label: 'My wolf.',
            reply: 'Good answer. The wolf still needs you to have arrows. Mara keeps hens on Longacre. Start there.',
            journal: 'I told Sela I trust my wolf. She liked that, and then sent me for feathers anyway. Mara keeps hens on Longacre.' },
        ] },
      { id: 'mara', kind: 'talk', npc: 'mara', objective: 'Ask Mara at Mara\'s Acre about feathers',
        lines: [
          'Sela\'s new one? The hens drop feathers when a hunter comes close. They do not like it, and they do it anyway.',
          'Ten will do. Mind the gate.',
        ],
        journal: 'Mara says the hens drop feathers when a hunter comes close. Ten will do. I am to mind the gate.' },
      { id: 'feathers', kind: 'hold', goods: [{ id: 'feather', n: 10 }], objective: 'Collect 10 feathers',
        journal: 'Ten feathers, and a hen that will never forgive me.' },
      { id: 'first-hunt', kind: 'kill', types: ['slime', 'voidslime', 'boar', 'wraith'], count: 6, objective: 'Hunt 6 gate creatures with your wolf',
        lines: [
          'The wolf went in first and I shot over its back. It knew where I would aim before I did.',
          'Six. The wolf is panting and pleased with itself. So am I.',
        ] },
      { id: 'sela-back', kind: 'talk', npc: 'gtr_ranger', objective: 'Return to Sela',
        lines: [
          'You hunted with it, not behind it. That is the difference.',
          'The boar in the back stall is watching you. Do not look at it yet.',
        ],
        journal: 'Sela says I hunted with the wolf, not behind it. The boar in her stable is watching me. I am not to look at it yet.' },
    ],
  },
  {
    id: 'ranger-boar', name: 'The Tusked One', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 2, giver: 'Sela Thornwick', giverNpc: 'gtr_ranger', requires: ['ranger-path'], minLevel: 3, level: 3, size: 2,
    blurb: 'Sela\'s boar will not let anyone near it until it smells the field on you and is fed by your hand.',
    opening: 'The boar in Sela\'s stable has tusks like plough blades and a temper to match. Sela says it needs two things from me before it will follow: the smell of a fight with its wild cousins, and food from my hand.',
    steps: [
      { id: 'sela-boar', kind: 'talk', npc: 'gtr_ranger', objective: 'Ask Sela about the boar',
        lines: [
          'A boar respects one thing: the one who did not get knocked down. Old Tobin in Oakhollow has wild ones in his fields. Go and not get knocked down.',
          'Then food. It will only eat grilled trout. Do not ask me why. Bring three, cooked by you.',
        ],
        journal: 'Sela says the boar respects the one who did not get knocked down. Old Tobin has wild boars in his fields. After that, three grilled trout, cooked by me.' },
      { id: 'tobin', kind: 'talk', npc: 'farmer', objective: 'Ask Old Tobin about the boars in his fields',
        lines: [
          'They come through the fence at dusk and dig up whatever I planted at dawn.',
          'Take as many as you like. Leave the fence.',
        ],
        journal: 'Old Tobin says the boars come through his fence at dusk. Take as many as I like. Leave the fence.' },
      { id: 'boars', kind: 'kill', types: ['boar'], count: 8, objective: 'Slay 8 Thorn Boars',
        lines: [
          'The first one charged in a straight line, like the guild book says. I sidestepped and the wolf took its leg.',
          'Four. I have stopped flinching when they paw the dirt.',
          'Eight. My boots smell of turned earth and boar. Sela will be pleased, and the stable will not.',
        ] },
      { id: 'trout', kind: 'hold', goods: [{ id: 'cooked_trout', n: 3 }], objective: 'Cook 3 trout from Mirrormere',
        journal: 'Three trout, grilled, a little dark on one side. Sela did not say they had to be pretty.' },
      { id: 'sela-feed', kind: 'talk', npc: 'gtr_ranger', objective: 'Feed the boar at Sela\'s stable',
        deliver: { id: 'cooked_trout', n: 3 },
        lack: 'It will not take it from my hand. Three grilled trout, from yours.',
        lines: [
          'Hold it flat. Flat. There. It smelled the field on you first, then the fish.',
          'It ate all three. It has never done that. When you are ready, come to me at the stable and I will make the bond for you.',
          'What will you call it?',
        ],
        choices: [
          { id: 'gentle', label: 'Something gentle.',
            reply: 'It will hate that. It will also come when you call. Boars are like that.',
            journal: 'The boar ate all three trout from my hand. I gave it a gentle name. Sela says it will hate the name and come anyway. She will make the bond at the stable when I am ready.' },
          { id: 'firm', label: 'Something it will respect.',
            reply: 'Good. It already does. Now it has a word for it.',
            journal: 'The boar ate all three trout from my hand. I gave it a name with some weight to it. Sela says it already respects me. She will make the bond at the stable when I am ready.' },
        ] },
    ],
  },
  {
    id: 'ranger-canopy', name: 'Tracks on the Neck', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 3, giver: 'Sela Thornwick', giverNpc: 'gtr_ranger', requires: ['ranger-boar'], minLevel: 8, level: 8, size: 2,
    blurb: 'Sela wants you to read ground the way the elves of Silverleaf do.',
    opening: 'Sela says I see the monster and miss the ground it walked on. She wants me to learn tracks from the people who have been reading them longest.',
    steps: [
      { id: 'sela-tracks', kind: 'talk', npc: 'gtr_ranger', objective: 'Ask Sela about tracking',
        lines: [
          'Walk out to the grove west of the wall. Look at the ground, not the trees. Then go to Silverleaf. Thalion watches the neck for tigers.',
        ],
        journal: 'Sela wants me to read the ground in the west grove, then go to Silverleaf and find Thalion, who watches for tigers.' },
      { id: 'grove', kind: 'visit', spot: 'westwood', radius: 12, objective: 'Read the ground in the west grove outside Gilantre',
        journal: 'Hoof marks, a fox, and something with four toes and no claws showing. A cat. It walked here and did not hurry.' },
      { id: 'thalion', kind: 'talk', npc: 'silverleaf-warden', objective: 'Find Thalion, the Silverleaf Warden',
        lines: [
          'You read a cat in the grove? Then you can read them here. They come up the neck from the jungle oasis.',
          'A tiger puts its back foot where its front foot was. One line, not two. Follow the line.',
        ],
        journal: 'Thalion says a tiger puts its back foot where its front foot was. One line of prints, not two. Follow the line.' },
      { id: 'tigers', kind: 'kill', types: ['tiger'], count: 4, objective: 'Track and slay 4 Bengal Tigers',
        journal: 'One line of prints, then a tiger at the end of it. Four times. The wolf found the last one before I did.' },
      { id: 'aelwen', kind: 'talk', npc: 'silverleaf-elder', objective: 'Speak with Lady Aelwen in Silverleaf',
        lines: [
          'Thalion says you followed the line. Few humans look down.',
          'Tell Sela the elves remember her. She came here once with a cat on a rope and left without the rope.',
        ],
        journal: 'Lady Aelwen says Sela came to Silverleaf once with a cat on a rope and left without the rope. The elves remember her.' },
      { id: 'sela-tracks-back', kind: 'talk', npc: 'gtr_ranger', objective: 'Return to Sela',
        lines: [
          'She said that? The cat bit through the rope. I did not leave it on purpose.',
          'You are learning. Next you learn poison, and for that you will want a ranger who is not me.',
        ],
        journal: 'Sela says the cat bit through the rope. She did not leave it on purpose. Next is poison, and a ranger who is not her.' },
    ],
  },
  {
    id: 'ranger-sting', name: 'Sting and Feather', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 3, giver: 'Sela Thornwick', giverNpc: 'gtr_ranger', requires: ['ranger-canopy'], minLevel: 10, level: 10, size: 2,
    blurb: 'Gather stings in the desert, learn what venom does from Lyra, and cross the sea to Corin Ashfeather.',
    opening: 'Sela says Corin Ashfeather in Falenstine knows more about poison and long shots than anyone alive. She also says he will not talk to me until I have handled a sting.',
    steps: [
      { id: 'sela-sting', kind: 'talk', npc: 'gtr_ranger', objective: 'Ask Sela about poison',
        lines: [
          'The scorpions in the dunes south of Southford. Kill some. Look at the sting. Then ask Lyra what it does.',
          'Then take the Tidecaller to Falenstine and find Corin. Tell him I sent you. He will pretend not to know me.',
        ],
        journal: 'Sela wants me to kill scorpions south of Southford, ask Lyra about their venom, then sail to Falenstine and find Corin Ashfeather.' },
      { id: 'scorpions', kind: 'kill', types: ['scorpion'], count: 6, objective: 'Slay 6 Desert Scorpions south of Southford',
        journal: 'They snap close and sting when you step back. I stopped stepping back and shot from where I was.' },
      { id: 'lyra', kind: 'talk', npc: 'lyra', objective: 'Ask Lyra Swiftfoot about scorpion venom',
        lines: [
          'It does not kill fast. It keeps hurting. That is what you want on an arrow: something that keeps working after you have moved on.',
          'Coat the tip, not the shaft. And wash your hands.',
        ],
        journal: 'Lyra says venom does not kill fast, it keeps working after you move on. Coat the tip, not the shaft. Wash my hands.' },
      { id: 'merrow', kind: 'talk', npc: 'merrow-shore', objective: 'Ask Captain Merrow for passage to Falenstine',
        lines: [
          'Corin? He fletches on the deck when he sails with me. The feathers get everywhere. Come aboard.',
        ],
        journal: 'Merrow says Corin fletches on deck when he sails and leaves feathers everywhere. I am aboard the Tidecaller.' },
      { id: 'corin', kind: 'talk', npc: 'ftr_ranger', objective: 'Find Corin Ashfeather in Falenstine',
        lines: [
          'Sela? Never heard of her. Fine. I have. She still owes me a rope.',
          'Poison or distance. You can learn both, but you will lean one way. Which?',
        ],
        choices: [
          { id: 'poison', label: 'Poison. Let it work.',
            reply: 'Patient. Good. You will spend your talents on venom, and things will fall over a long time after you shoot them.',
            journal: 'Corin pretended not to know Sela, then admitted she owes him a rope. I told him I lean toward poison. He says things will fall a long time after I shoot them.' },
          { id: 'sniper', label: 'Distance. One shot.',
            reply: 'Then you will stand still a lot, and you will hate it, and then you will hit things nobody else can see.',
            journal: 'Corin pretended not to know Sela, then admitted she owes him a rope. I told him I want distance and one shot. He says I will learn to stand still and hate it.' },
        ] },
    ],
  },
  {
    id: 'ranger-cheetah', name: 'Fast as the Spotted Cat', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 3, giver: 'Corin Ashfeather', giverNpc: 'ftr_ranger', requires: ['ranger-sting'], minLevel: 15, level: 15, size: 2,
    blurb: 'Sela\'s cheetah will not follow a slow hunter. Learn speed from a scout, a pack of raptors, and a captain\'s smoking rack.',
    opening: 'Corin says the cheetah in Sela\'s stable is the one he gave her. He says it will only follow someone who can keep up.',
    steps: [
      { id: 'corin-cat', kind: 'talk', npc: 'ftr_ranger', objective: 'Ask Corin about the cheetah',
        lines: [
          'I brought that cat to Sela as a cub. It does not follow slow people. Go and see Rhea Hartwood on the downs. She runs everywhere.',
        ],
        journal: 'Corin brought the cheetah to Sela as a cub. It does not follow slow people. He sent me to Rhea Hartwood, the scout on the downs.' },
      { id: 'rhea', kind: 'talk', npc: 'falenstine_scout', objective: 'Find Rhea Hartwood, the hunter scout on the downs',
        lines: [
          'Speed is not running. It is not stopping. Shoot while you move, move while you shoot.',
          'Raptors hunt in packs and never stop. Go home and hunt them. If you stop, they will teach you why not.',
        ],
        journal: 'Rhea says speed is not running, it is not stopping. She wants me to hunt raptors at home. If I stop, they will teach me why not.' },
      { id: 'raptors', kind: 'kill', types: ['raptor'], count: 8, objective: 'Slay 8 Battle Raptors without standing still',
        lines: [
          'Two. I shot, turned, shot. The wolf kept them off my legs.',
          'Five. I have not stood still in a while. My legs say so.',
          'Eight. The pack is gone. I am breathing like a bellows and I have not stopped moving.',
        ] },
      { id: 'mera', kind: 'talk', npc: 'windwardCaptain', objective: 'Ask Captain Mera at the fishing village for cat food',
        lines: [
          'Sela\'s cat? It eats better than my crew. Salmon, smoked on my rack, cooked fresh.',
          'Three. Cook them yourself. The cat knows.',
        ],
        journal: 'Mera says Sela\'s cat eats better than her crew. Three salmon, cooked by me. The cat knows the difference.' },
      { id: 'salmon', kind: 'hold', goods: [{ id: 'cooked_salmon', n: 3 }], also: [{ id: 'cooked_tuna', n: 3 }],
        alsoJournal: 'I had three cooked tuna in the bag already. Mera said salmon, but a cat is a cat and tuna is better.',
        objective: 'Cook 3 salmon (or 3 tuna)',
        journal: 'Three salmon from the Silverrun, cooked on my own fire. They smell good enough that the wolf is sulking.' },
      { id: 'sela-cat', kind: 'talk', npc: 'gtr_ranger', objective: 'Feed the cheetah at Sela\'s stable',
        deliver: { id: 'cooked_salmon', n: 3 },
        alsoDeliver: { id: 'cooked_tuna', n: 3 },
        lack: 'She will not come out of the stall for an empty hand. Three cooked salmon. Or tuna. She likes tuna.',
        lines: [
          'She is out of the stall. She has never come out for anyone but me.',
          'She ate, and then she walked around you twice. That is the test. You passed it.',
          'Come to me when you are ready and I will make the bond. The wolf will sulk for a week.',
        ],
        journal: 'The cheetah came out of her stall, ate from my hand and walked around me twice. Sela says that is the test. She will make the bond at the stable when I am ready. The wolf is sulking.' },
    ],
  },
  {
    id: 'ranger-pack', name: 'The Pack in the Pines', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 4, giver: 'Sela Thornwick', giverNpc: 'gtr_ranger', requires: ['ranger-cheetah'], minLevel: 20, level: 20, size: 3,
    blurb: 'Timberfang packs are pushing out of the Northern Forest. A ranger with a wolf at heel should know why.',
    opening: 'Sela says the wild wolves in the north are coming closer to the villages, and the pelts are turning up cheap at the Exchange. She wants to know which came first.',
    steps: [
      { id: 'sela-pack', kind: 'talk', npc: 'gtr_ranger', objective: 'Ask Sela about the wolves in the north',
        lines: [
          'Timberfang packs, out of the Northern Forest. The Leafmask say the pasture south of them is too quiet.',
          'Ask Kiri, their forager. Thin the packs. Then ask Quint at the Exchange who is selling him pelts.',
        ],
        journal: 'Sela wants me to ask Kiri of the Leafmask about the quiet pasture, thin the Timberfang packs, then ask Quint at the Exchange who sells him pelts.' },
      { id: 'kiri', kind: 'talk', npc: 'leafmask-forager', objective: 'Ask Kiri, the Leafmask forager, about the wolves',
        lines: [
          'Something drove the packs south. They are not hunting. They are running.',
          'The alphas are the big ones. Take the alphas and the rest scatter back to the trees.',
        ],
        journal: 'Kiri says something drove the packs south. They are running, not hunting. Take the alphas and the rest go back.' },
      { id: 'wolves', kind: 'kill', types: ['timberwolf'], count: 10, objective: 'Slay 10 Timberfang Wolves in the Northern Forest',
        lines: [
          'The first howl brought three more. My wolf answered them. I did not like how that sounded.',
          'Five. They circle. I keep the cat\'s lesson and do not stand still.',
          'Ten. The rest went back into the trees. My wolf watched them go and did not follow.',
        ] },
      { id: 'quint', kind: 'talk', npc: 'exchange_quint', objective: 'Ask Quint, the collector at the Gilantre Exchange, about wolf pelts',
        lines: [
          'Pelts? A lot of them, cheap, all from the same seller. A hunter who never gives a name.',
          'If the packs are running, someone is chasing them. I just buy what comes in.',
        ],
        journal: 'Quint says the pelts came cheap from one hunter who never gives a name. Someone is chasing the packs. He only buys what comes in.' },
      { id: 'sela-pack-back', kind: 'talk', npc: 'gtr_ranger', objective: 'Return to Sela',
        lines: [
          'One hunter, no name, chasing whole packs south. That is not hunting. That is herding.',
          'I have one more thing to ask of you. It is the reason I train rangers at all.',
        ],
        journal: 'Sela says one hunter chasing packs south is herding, not hunting. She has one more thing to ask. She says it is why she trains rangers at all.' },
    ],
  },
  {
    id: 'ranger-mark', name: 'The Ranger\'s Mark', series: "The Ranger's Path", kind: 'quest', classId: 'ranger',
    points: 5, giver: 'Sela Thornwick', giverNpc: 'gtr_ranger', requires: ['ranger-pack'], minLevel: 25, level: 25, size: 4, reward: { gear: 'darkbow' },
    blurb: 'Follow the herded packs to their source: the yetis of Rimecrown and the dragon in the Southford cave.',
    opening: 'Sela says the packs are being pushed out of the north by the yetis coming down off Rimecrown, and the yetis are being pushed by something too. She wants it found and finished.',
    steps: [
      { id: 'sela-mark', kind: 'talk', npc: 'gtr_ranger', objective: 'Ask Sela for the last hunt',
        lines: [
          'The yetis are coming down off Rimecrown. Tiko at Sunfeather watches the mesa. Ask what he has seen.',
          'Then thin them. And when you are done, the Darksycle cave in Southford. Something there has been taking from the north for a long time.',
        ],
        journal: 'Sela says the yetis are coming down off Rimecrown. I am to ask Tiko at Sunfeather, thin the yetis, then go into the Darksycle cave in Southford.' },
      { id: 'tiko', kind: 'talk', npc: 'sunfeather-scout', objective: 'Ask Tiko, the Sunfeather scout, about the mesa',
        lines: [
          'The yetis come down at night now. They never used to. They carry nothing and they look back over their shoulders.',
          'Whatever they are afraid of is not up there. It went south.',
        ],
        journal: 'Tiko says the yetis come down at night now and look back over their shoulders. Whatever they fear went south.' },
      { id: 'yetis', kind: 'kill', types: ['snowyeti'], count: 6, objective: 'Slay 6 Ravenous Snow Yetis on Rimecrown',
        journal: 'Six yetis. The frost slowed me and the cat\'s lesson kept me moving anyway. The wolf, the boar and the cat each have a story about this mountain now.' },
      { id: 'darksycle', kind: 'kill', types: ['darksycledragon'], count: 3, objective: 'Slay the Darksycle Dragon three times in the Southford cave',
        lines: [
          'It hovers out of reach and throws crescents. I stood still for the first shot, the way Corin said, and moved for every one after.',
          'Twice. It drops gloom orbs that follow you. They do not follow a ranger who does not stop.',
          'Three times. The cave is quiet. The north will be quiet soon after.',
        ] },
      { id: 'sela-mark-back', kind: 'talk', npc: 'gtr_ranger', objective: 'Return to Sela',
        lines: [
          'The dragon in the cave. The yetis ran from it, the wolves ran from the yetis, and the villages ran from the wolves. You followed the line all the way back.',
          'Take this bow. Corin made the string. Do not tell him I said it was good.',
        ],
        journal: 'Sela says I followed the line all the way back: the dragon, the yetis, the wolves, the villages. She gave me the Crescent Wingbow. Corin made the string. I am not to tell him it is good.' },
    ],
  },
];

/* ---------------------------------- mage ---------------------------------- */

const MAGE = [
  {
    id: 'mage-spark', name: 'The First Spark', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 2, giver: 'Ilvaine Corso', giverNpc: 'gtr_mage', requires: ['mage-oak-letter'], minLevel: 3, level: 3, size: 2,
    blurb: 'Ilvaine Corso trains Gilantre\'s mages. She wants to know where your mana goes before she teaches you to spend it.',
    opening: 'The mage trainer in Gilantre keeps a candle lit on her table in broad daylight. She says it is so she can tell when a student is lying, because the flame leans.',
    steps: [
      { id: 'ilvaine-first', kind: 'talk', npc: 'gtr_mage', objective: 'Speak with Ilvaine Corso, the Mage Trainer in Gilantre',
        lines: [
          'Mana fills slowly and empties fast. Most new mages learn that in the middle of a fight. You will learn it now.',
          'I teach spells for gold, when your level can hold them. Your talents shape the rest. The last talent is a whole new way to burn.',
          'Fire, or ice? Lightning comes later. Everyone picks one of the first two.',
        ],
        choices: [
          { id: 'fire', label: 'Fire.',
            reply: 'The candle leaned toward you. Fire it is. Go and see Lira in Oakhollow about draughts. Fire mages drink a lot of them.',
            journal: 'I told Ilvaine I wanted fire. Her candle leaned toward me. She sent me to Lira in Oakhollow, because fire mages drink a lot of draughts.' },
          { id: 'ice', label: 'Ice.',
            reply: 'The candle went still. Ice, then. Patient. Go and see Lira in Oakhollow about draughts anyway. Patience runs out too.',
            journal: 'I told Ilvaine I wanted ice. Her candle went still. She sent me to Lira in Oakhollow about draughts, because patience runs out too.' },
        ] },
      { id: 'lira', kind: 'talk', npc: 'alchemist', objective: 'Ask Lira in Oakhollow about draughts',
        lines: [
          'Ilvaine\'s student. You will spend more on my shelf than on robes.',
          'Buy two medium draughts. Keep them. Do not drink them the first time you feel tired. Drink them the first time you feel scared.',
        ],
        journal: 'Lira wants me carrying two medium draughts. Not for tired. For scared.' },
      { id: 'draughts', kind: 'hold', goods: [{ id: 'potion_medium', n: 2 }], objective: 'Carry 2 Medium Health Potions',
        journal: 'Two draughts in the bag. They clink when I walk. I will try not to need them.' },
      { id: 'wraiths', kind: 'kill', types: ['wraith'], count: 4, objective: 'Slay 4 Gate Wraiths after dark',
        journal: 'The wraiths throw spirit orbs from a distance, the way I do. They run out of distance before I do. I did not drink the draughts.' },
      { id: 'ilvaine-back', kind: 'talk', npc: 'gtr_mage', objective: 'Return to Ilvaine',
        lines: [
          'Still carrying both? Good. Then you were not scared, or you were and you did not show it. Either is a start.',
        ],
        journal: 'Ilvaine says carrying both draughts back means I was not scared, or was and did not show it. Either is a start.' },
    ],
  },
  {
    id: 'mage-reed', name: 'Still Water', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 2, giver: 'Ilvaine Corso', giverNpc: 'gtr_mage', requires: ['mage-spark'], minLevel: 3, level: 3, size: 2,
    blurb: 'A mage who cannot sit still cannot aim. Ilvaine sends you to look at water and old stone.',
    opening: 'Ilvaine says my spells go where my eyes go, and my eyes go everywhere. She wants me to look at one thing for a long time.',
    steps: [
      { id: 'ilvaine-reed', kind: 'talk', npc: 'gtr_mage', objective: 'Ask Ilvaine about focus',
        lines: [
          'Lyra cuts reed on the east bank of the moat. Ask her which one. Then look at it until you are bored, and then keep looking.',
          'Then Elwynn. He thinks there is something under the arena. He is right. Nobody listens to him.',
        ],
        journal: 'Ilvaine wants me to look at Lyra\'s reed on the east bank until I am bored and then longer. Then talk to Elwynn about what is under the arena.' },
      { id: 'lyra', kind: 'talk', npc: 'lyra', objective: 'Ask Lyra Swiftfoot which reed',
        lines: [
          'The tall one on the east bank with the brown tip. Look at the water around it. If it is still, the moat is clean.',
        ],
        journal: 'Lyra says the tall reed with the brown tip. If the water around it is still, the moat is clean.' },
      { id: 'reed', kind: 'visit', spot: 'reed', radius: 10, objective: 'Watch the reed on the east bank',
        journal: 'I watched the reed until I was bored and then for a long time after. The water around it did not move. Neither did I, by the end.' },
      { id: 'elwynn', kind: 'talk', npc: 'elwynn', objective: 'Speak with Elwynn Starseeker',
        lines: [
          'You believe me? Nobody believes me. The lowest blocks of the arena are cut with marks. Not Gilantre marks.',
          'Go and look. Then tell your teacher. Maybe she will lend me a lamp.',
        ],
        journal: 'Elwynn says the lowest blocks of the arena are cut with marks that are not Gilantre\'s. He wants someone to believe him and lend him a lamp.' },
      { id: 'arena-stone', kind: 'visit', spot: 'coliseum', radius: 14, objective: 'Look at the old stone under the arena seats',
        journal: 'He is right. Under the lowest seats the joints are older and the stone has marks in it like the runes on the Monster Gate. My fingers went warm when I touched them.' },
      { id: 'budge', kind: 'kill', types: ['budgedragon'], count: 3, objective: 'Slay 3 Green Budge Dragons',
        journal: 'They spit embers when you back away. I did not back away. I stood still and aimed, the way I watched the reed.' },
      { id: 'ilvaine-reed-back', kind: 'talk', npc: 'gtr_mage', objective: 'Return to Ilvaine',
        lines: [
          'Gate runes under the arena. I knew. I did not want a student to find it before I had proof. Now I have a student.',
          'I will lend Elwynn the lamp. Do not tell him it was your idea.',
        ],
        journal: 'Ilvaine already knew about the gate runes under the arena. She will lend Elwynn a lamp. It was my idea. I am not to tell him.' },
    ],
  },
  {
    id: 'mage-moonwell', name: 'The Moonwell', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 3, giver: 'Ilvaine Corso', giverNpc: 'gtr_mage', requires: ['mage-reed'], minLevel: 9, level: 9, size: 2,
    blurb: 'The elves of Silverleaf keep a moonwell that holds the jungle back. Ilvaine wants to know how.',
    opening: 'Ilvaine says the elves have been doing magic longer than Gilantre has had walls, and they do not sell lessons. She wants me to earn one.',
    steps: [
      { id: 'ilvaine-well', kind: 'talk', npc: 'gtr_mage', objective: 'Ask Ilvaine about the elves',
        lines: [
          'Silverleaf. Ask for Faelor. He sings to the trees. That is magic, whatever they call it.',
        ],
        journal: 'Ilvaine sent me to Silverleaf to find Faelor, who sings to the trees. She says that is magic, whatever the elves call it.' },
      { id: 'faelor', kind: 'talk', npc: 'silverleaf-singer', objective: 'Find Faelor, the Silverleaf singer',
        lines: [
          'The temple in the Canopy fell, and the dead in the jungle oasis stopped resting. Sailors, once. Now just bones in coats.',
          'Put them down. Then the elder will talk to you about the well.',
        ],
        journal: 'Faelor says that since the temple in the Canopy fell, the dead in the jungle oasis do not rest. Sailors once, bones in coats now. Put them down, and the elder will talk to me.' },
      { id: 'cursed', kind: 'kill', types: ['cursedpirate'], count: 5, objective: 'Slay 5 Cursed Pirates in the jungle oasis',
        journal: 'They do not stay down long. Fire keeps them down longer. Five, and the oasis smelled of rain instead of rot.' },
      { id: 'aelwen', kind: 'talk', npc: 'silverleaf-elder', objective: 'Speak with Lady Aelwen about the moonwell',
        lines: [
          'Faelor says you put the dead down. Then you may drink from the well. It tastes of rain.',
          'It will not make you stronger. It will make you remember why you started. Will you drink?',
        ],
        choices: [
          { id: 'drink', label: 'Drink.',
            reply: 'There. Now you know what the jungle tastes like from the inside. Tell Ilvaine she may come herself next time.',
            journal: 'I drank from the moonwell. It tasted of rain and I remembered the first spell that worked, in the grass outside Oakhollow. Lady Aelwen says Ilvaine may come herself next time.' },
          { id: 'decline', label: 'Not yet.',
            reply: 'Wise, or afraid. The well does not mind. It will be here. Tell Ilvaine she may come herself.',
            journal: 'I did not drink. Lady Aelwen said the well does not mind and will be there when I am ready. She says Ilvaine may come herself next time.' },
        ] },
      { id: 'ilvaine-well-back', kind: 'talk', npc: 'gtr_mage', objective: 'Return to Ilvaine',
        lines: [
          'She said I may come? Forty years I have waited to be asked. You will go to Falenstine next. Maelis Vey will finish what I started.',
        ],
        journal: 'Ilvaine has waited forty years to be invited to Silverleaf. She is sending me to Maelis Vey in Falenstine next.' },
    ],
  },
  {
    id: 'mage-school', name: 'The School by the Sea', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 3, giver: 'Ilvaine Corso', giverNpc: 'gtr_mage', requires: ['mage-moonwell'], minLevel: 10, level: 10, size: 2,
    blurb: 'Cross to Falenstine, meet Maelis Vey and the Mage School, and learn what lightning asks of you.',
    opening: 'Ilvaine says fire and ice are things you make. Lightning is a thing you let through. For that she sends me across the sea.',
    steps: [
      { id: 'ilvaine-sea', kind: 'talk', npc: 'gtr_mage', objective: 'Ask Ilvaine about lightning',
        lines: [
          'Captain Mera at the fishing village reads storms off the water. Ask her what lightning does before it strikes. Then sail to Maelis.',
        ],
        journal: 'Ilvaine wants me to ask Captain Mera what lightning does before it strikes, then sail to Maelis Vey in Falenstine.' },
      { id: 'mera', kind: 'talk', npc: 'windwardCaptain', objective: 'Ask Captain Mera about storms',
        lines: [
          'Before it strikes, the hair on your arms stands up and the water goes flat. Then you have a breath. Use it to get off the mast.',
        ],
        journal: 'Mera says before lightning strikes, the hair on your arms stands up and the water goes flat. Then you have one breath.' },
      { id: 'merrow', kind: 'talk', npc: 'merrow-shore', objective: 'Ask Captain Merrow for passage to Falenstine',
        lines: [
          'A mage on my ship. Do not set fire to the sails. Do not freeze the bilge. Come aboard.',
        ],
        journal: 'Merrow let me on the Tidecaller on the condition I set nothing on fire and freeze nothing.' },
      { id: 'maelis', kind: 'talk', npc: 'ftr_mage', objective: 'Find Maelis Vey in Falenstine',
        lines: [
          'Ilvaine\'s. You stand like her, hands open. Good. Lightning needs open hands.',
          'Go to the Mage School. Archmage Vorn will try to make you sit an exam. Then Ysolde at the library. Then me.',
        ],
        journal: 'Maelis Vey says I stand like Ilvaine, hands open, and lightning needs open hands. She sent me to Archmage Vorn at the Mage School and Ysolde at the library.' },
      { id: 'thaddeus', kind: 'talk', npc: 'falenstine_thaddeus', objective: 'Speak with Archmage Thaddeus Vorn at the Mage School',
        lines: [
          'An exam? No. You have the look of someone who has already failed a few on the road. That is the better exam.',
          'Lightning chains. One target to the next. Pick the first one well and the rest pick themselves.',
        ],
        journal: 'Archmage Vorn skipped the exam. He says the road is the better one. Lightning chains, so pick the first target well.' },
      { id: 'ysolde', kind: 'talk', npc: 'falenstine_ysolde', objective: 'Speak with Ysolde, the Falenstine librarian',
        lines: [
          'Gate runes under Gilantre\'s arena? We have a drawing of the same marks. It came from the far north, on a stone with a dragon carved into it.',
        ],
        journal: 'Ysolde has a drawing of the same runes I saw under the arena. It came from the far north on a stone with a dragon carved into it.' },
      { id: 'maelis-back', kind: 'talk', npc: 'ftr_mage', objective: 'Return to Maelis',
        lines: [
          'A dragon on the stone. Then the next part of your road goes into the dark. Come back to me when you are ready to look at it.',
        ],
        journal: 'Maelis says the dragon on the stone means my road goes into the dark next. She will tell me where when I am ready.' },
    ],
  },
  {
    id: 'mage-gloom', name: 'The Gloom Core', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 3, giver: 'Maelis Vey', giverNpc: 'ftr_mage', requires: ['mage-school'], minLevel: 15, level: 15, size: 2,
    blurb: 'The Darksycle Dragon carries a crystal of condensed dusk in its chest. Maelis wants to know if it is the same magic as the gate.',
    opening: 'Maelis says the dragon in the Southford cave has a core in its chest that hums when it is near its owner. She wants me to find out what it hums.',
    steps: [
      { id: 'maelis-gloom', kind: 'talk', npc: 'ftr_mage', objective: 'Ask Maelis about the dark road',
        lines: [
          'The Darksycle Dragon, in the cave in Southford. It hovers and throws crescents and a gloom orb that follows you.',
          'Bring it down. Then take what you learn to Yeva at the Gilantre Exchange. She knows crystals better than any mage.',
        ],
        journal: 'Maelis wants the Darksycle Dragon in the Southford cave brought down, then my findings taken to Yeva at the Gilantre Exchange, who knows crystals.' },
      { id: 'darksycle', kind: 'kill', types: ['darksycledragon'], count: 2, objective: 'Slay the Darksycle Dragon twice in the Southford cave',
        lines: [
          'The gloom orb followed me around a pillar and I froze it out of the air. The dragon did not like that.',
          'Twice. The core in its chest hummed the same note as the runes under the arena. I felt it in my teeth.',
        ] },
      { id: 'yeva', kind: 'talk', npc: 'exchange_yeva', objective: 'Ask Yeva, the gem tender at the Exchange, about the core',
        lines: [
          'The same note as the gate? Then it is not a crystal. Crystals grow. That was made.',
          'Someone made the dragons a heart out of the gate\'s light. Do not repeat that in the square.',
        ],
        journal: 'Yeva says the core is not a crystal. Crystals grow, and that was made. Someone made the dragons a heart from the gate\'s light.' },
      { id: 'ilvaine-gloom', kind: 'talk', npc: 'gtr_mage', objective: 'Tell Ilvaine what Yeva said',
        lines: [
          'Made. From the gate. Then the gate is not a door. It is a forge.',
          'I need to think. Go and do something loud. Come back when you have stopped humming.',
        ],
        journal: 'Ilvaine says if the cores were made from the gate, then the gate is not a door. It is a forge. She needs time to think.' },
    ],
  },
  {
    id: 'mage-balance', name: 'Snow, Fire and Green Between', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 4, giver: 'Ilvaine Corso', giverNpc: 'gtr_mage', requires: ['mage-gloom'], minLevel: 20, level: 20, size: 3,
    blurb: 'The Sunfeather elder says the spirits like a balance. Ilvaine wants you to feel both ends of it.',
    opening: 'Ilvaine says a mage who only knows one element is a candle. She wants me to be a hearth, and for that I have to stand in the snow and in the fire.',
    steps: [
      { id: 'ilvaine-balance', kind: 'talk', npc: 'gtr_mage', objective: 'Ask Ilvaine about balance',
        lines: [
          'Sunfeather sits between the snow and the fire. Their elder knows more about balance than my whole library.',
        ],
        journal: 'Ilvaine sent me to the elder of Sunfeather Village, between the snow and the fire.' },
      { id: 'maku', kind: 'talk', npc: 'sunfeather-elder', objective: 'Speak with Elder Maku in Sunfeather Village',
        lines: [
          'Snow on one side, fire on the other. You want to know both? Then fight on both. The yetis on the mesa, and the black knights in the ash.',
          'Then go to Tama. The top face on her totem watches the sky for storms. She will tell you if you came back balanced.',
        ],
        journal: 'Elder Maku says to fight on both sides: the yetis on Rimecrown and the black knights in the ash country. Then Tama of the Leafmask will tell me if I came back balanced.' },
      { id: 'yetis', kind: 'kill', types: ['snowyeti'], count: 4, objective: 'Slay 4 Ravenous Snow Yetis on Rimecrown',
        journal: 'Fire on the yetis. Their frost slowed me and my fire did not care. Four.' },
      { id: 'demons', kind: 'kill', types: ['demonknight'], count: 3, objective: 'Slay 3 Demon Knights in the ash country',
        journal: 'Ice on the Demon Knights. Their swords leave fire in the ground and I put it out. Three.' },
      { id: 'tama', kind: 'talk', npc: 'leafmask-carver', objective: 'Ask Tama, the Leafmask carver, to read you',
        lines: [
          'The winged face did not move when you walked in. That means no storm in you. You are balanced. For today.',
        ],
        journal: 'Tama says the winged face on the totem did not move when I walked in. No storm in me. Balanced, for today.' },
      { id: 'ilvaine-balance-back', kind: 'talk', npc: 'gtr_mage', objective: 'Return to Ilvaine',
        lines: [
          'For today. That is all any of us get. I have thought about the gate. I know what I want you to do. You will not like it.',
        ],
        journal: 'Ilvaine says balanced for today is all anyone gets. She has thought about the gate. She says I will not like what comes next.' },
    ],
  },
  {
    id: 'mage-gate', name: 'What the Gate Remembers', series: 'The Arcane Road', kind: 'quest', classId: 'mage',
    points: 5, giver: 'Ilvaine Corso', giverNpc: 'gtr_mage', requires: ['mage-balance'], minLevel: 25, level: 25, size: 4, reward: { gear: 'darkstaff' },
    blurb: 'Walk through the Monster Gate to the Budge Nest and put down the mother of the dragons whose hearts it forged.',
    opening: 'Ilvaine says if the gate is a forge, then the Giant Budge Dragon on the nest is the first thing it made. She wants me to go through the gate and end it, and to tell Mira first.',
    steps: [
      { id: 'ilvaine-gate', kind: 'talk', npc: 'gtr_mage', objective: 'Ask Ilvaine about the gate',
        lines: [
          'The Giant Budge Dragon. The gate made her first, and she has been making the young ones ever since. Go through.',
          'Tell Mira in Oakhollow first. She has kept that gate longer than anyone. She deserves to know what it is.',
        ],
        journal: 'Ilvaine thinks the gate made the Giant Budge Dragon first, and she makes the young ones. I am to tell Mira, then go through the gate to the nest.' },
      { id: 'mira', kind: 'talk', npc: 'guild', objective: 'Tell Mira at the Hunter Guild what the gate is',
        lines: [
          'A forge. I always thought it was a door. A door I could close.',
          'Go. I will keep the board. Come back and tell me it is quieter.',
        ],
        journal: 'Mira always thought the gate was a door she could close. She will keep the board while I go.' },
      { id: 'gate', kind: 'visit', spot: 'gate', radius: 14, objective: 'Stand before the Monster Gate',
        journal: 'Up close, the runes on the arch hum the same note as the gloom core and the stones under the arena. I know the note now. I can feel where it goes.' },
      { id: 'nest', kind: 'visit', spot: 'budgenest', radius: 16, objective: 'Climb to the Budge Nest summit',
        journal: 'The note is louder up here. It comes from the bowl of woven trees and the thing sleeping in it.' },
      { id: 'mother', kind: 'kill', types: ['giantbudgedragon'], count: 2, objective: 'Slay the Giant Budge Dragon twice',
        lines: [
          'Fire, then ice, then lightning through all three of her horns. She went down and the note went quiet for a breath.',
          'Twice. The note is quieter. Not gone. Quieter. I think that is the most anyone gets.',
        ] },
      { id: 'ilvaine-end', kind: 'talk', npc: 'gtr_mage', objective: 'Return to Ilvaine',
        lines: [
          'Quieter. Not gone. That is honest, and it is more than I did in forty years.',
          'Take this staff. The core in it came from the dragon you brought down in Southford. Now tell me: do you keep studying the gate, or do you leave it be?',
        ],
        choices: [
          { id: 'study', label: 'Keep studying it.',
            reply: 'Then we will study it together. Bring Elwynn. He has a lamp now.',
            journal: 'Ilvaine gave me the Gloomcore Staff. I told her I want to keep studying the gate. She says we will do it together, and bring Elwynn and his lamp.' },
          { id: 'leave', label: 'Leave it be.',
            reply: 'Wiser than me. Go and live. I will keep the candle lit.',
            journal: 'Ilvaine gave me the Gloomcore Staff. I told her I would leave the gate be. She says that is wiser than she ever was, and she will keep the candle lit.' },
        ] },
    ],
  },
];

/* ---------------------------------- paladin ---------------------------------- */

const PALADIN = [
  {
    id: 'paladin-vow', name: 'The First Vow', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 2, giver: 'Ser Aldous Brightmere', giverNpc: 'gtr_paladin', requires: ['paladin-oak-letter'], minLevel: 3, level: 3, size: 2,
    blurb: 'Ser Aldous Brightmere trains Gilantre\'s paladins. He begins with the people you are meant to protect.',
    opening: 'The paladin trainer in Gilantre wears his armor polished and his boots muddy. He said the armor is for the monsters and the boots are for the people, and the boots matter more.',
    steps: [
      { id: 'aldous-first', kind: 'talk', npc: 'gtr_paladin', objective: 'Speak with Ser Aldous Brightmere, the Paladin Trainer in Gilantre',
        lines: [
          'Holy light, a heavy hammer and a shield you do not put down. I teach all three, for gold, when your level can carry them.',
          'Your talents are your own. The last one is a promise you make with your whole body. But first, a vow. Mercy, or judgment?',
        ],
        choices: [
          { id: 'mercy', label: 'Mercy.',
            reply: 'Then start with the smallest person you can find. There is a boy in Oakhollow called Pip. Ask him what frightens him.',
            journal: 'I vowed mercy to Ser Aldous. He sent me to Pip, a boy in Oakhollow, to ask what frightens him.' },
          { id: 'judgment', label: 'Judgment.',
            reply: 'Then you need to know whom you judge for. There is a boy in Oakhollow called Pip. Ask him what frightens him.',
            journal: 'I vowed judgment to Ser Aldous. He says I need to know whom I judge for, and sent me to Pip in Oakhollow to ask what frightens him.' },
        ] },
      { id: 'pip', kind: 'talk', npc: 'child', objective: 'Ask Pip in Oakhollow what frightens him',
        lines: [
          'The shades. After dark, near the trees. They throw lights at the cows.',
          'Are you going to fight them? Can I watch? No. I will watch from the window.',
        ],
        journal: 'Pip is afraid of the shades that come near the trees after dark and throw lights at the cows. He will watch from the window.' },
      { id: 'wraiths', kind: 'kill', types: ['wraith'], count: 5, objective: 'Slay 5 Gate Wraiths near Oakhollow after dark',
        journal: 'Five shades. Their orbs broke on my shield. I could see a small face in a window the whole time.' },
      { id: 'bones', kind: 'hold', goods: [{ id: 'bones', n: 5 }], objective: 'Gather 5 bones from fallen monsters',
        journal: 'Ser Aldous says everything that dies on our side of the gate gets buried, even the things that came to kill us. I have five sets of bones in the bag and a spade.' },
      { id: 'aldous-back', kind: 'talk', npc: 'gtr_paladin', objective: 'Return to Ser Aldous',
        lines: [
          'You fought for a boy and carried the bones home. Bury them. The Spirit grows in the ones who do.',
          'That is the whole of being a paladin. The rest is just harder versions of it.',
        ],
        journal: 'Ser Aldous says fighting for a boy and burying the bones is the whole of being a paladin. The rest is harder versions of it.' },
    ],
  },
  {
    id: 'paladin-watch', name: 'Watch at the Gate', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 2, giver: 'Ser Aldous Brightmere', giverNpc: 'gtr_paladin', requires: ['paladin-vow'], minLevel: 3, level: 3, size: 2,
    blurb: 'Stand a night\'s watch at the Monster Gate, the way the city guards stand at the bridges.',
    opening: 'Ser Aldous says a paladin stands watch the way a guard does, except nobody pays us and nobody relieves us.',
    steps: [
      { id: 'aldous-watch', kind: 'talk', npc: 'gtr_paladin', objective: 'Ask Ser Aldous about the watch',
        lines: [
          'Ask Osta at the west bridge how a watch is kept. Then keep one at the Monster Gate. Then tell Mira what you saw.',
        ],
        journal: 'Ser Aldous wants me to learn how a watch is kept from Osta at the west bridge, keep one at the Monster Gate, and report to Mira.' },
      { id: 'osta', kind: 'talk', npc: 'osta', objective: 'Ask Osta, the gate guard, how to keep a watch',
        lines: [
          'Count who comes in. Count who goes out. If the numbers do not match, something stayed.',
        ],
        journal: 'Osta says count who comes in and who goes out. If the numbers do not match, something stayed.' },
      { id: 'gate', kind: 'visit', spot: 'gate', radius: 14, objective: 'Take your post at the Monster Gate',
        journal: 'I stood at the gate and counted. Things came out. Nothing went back in.' },
      { id: 'watch', kind: 'kill', types: ['slime', 'voidslime', 'wraith', 'boar'], count: 8, objective: 'Hold the gate: slay 8 creatures that come through',
        lines: [
          'Three. My hammer is heavy and my shield is up and the numbers still do not match.',
          'Eight. The light from my hammer and the light from the gate are not the same color. I am glad.',
        ] },
      { id: 'mira', kind: 'talk', npc: 'guild', objective: 'Report the watch to Mira',
        lines: [
          'Eight out, nothing back. That matches what my hunters report. A paladin\'s count I can trust.',
          'Tell Ser Aldous the guild thanks him. He will pretend it does not matter.',
        ],
        journal: 'Mira says eight out and nothing back matches her hunters\' reports. She trusts a paladin\'s count. Ser Aldous will pretend her thanks does not matter.' },
    ],
  },
  {
    id: 'paladin-rest', name: 'Those Who Cannot Rest', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 3, giver: 'Ser Aldous Brightmere', giverNpc: 'gtr_paladin', requires: ['paladin-watch'], minLevel: 9, level: 9, size: 2,
    blurb: 'A fishing captain has a brother walking in the jungle oasis who should have been buried years ago.',
    opening: 'Ser Aldous had a letter from the fishing village. The captain there wants a paladin, not a hunter. He says that is a difference she understands.',
    steps: [
      { id: 'aldous-rest', kind: 'talk', npc: 'gtr_paladin', objective: 'Ask Ser Aldous about the letter',
        lines: [
          'Captain Mera at the fishing village. She asked for a paladin by name. Go and hear her.',
        ],
        journal: 'Captain Mera at the fishing village asked for a paladin. Ser Aldous sent me to hear her.' },
      { id: 'mera', kind: 'talk', npc: 'windwardCaptain', objective: 'Speak with Captain Mera at the fishing village',
        lines: [
          'My brother sailed under a black flag. He died at the jungle gate. He did not stay dead.',
          'They walk the oasis now, in their old coats. Put him down. I do not care which one he is. Put all of them down.',
        ],
        journal: 'Mera\'s brother sailed with pirates and died at the jungle gate. He walks the jungle oasis now with the other cursed dead. She wants them all put down.' },
      { id: 'cursed', kind: 'kill', types: ['cursedpirate'], count: 6, objective: 'Lay 6 Cursed Pirates to rest in the jungle oasis',
        lines: [
          'The first one got up again. The holy light kept the second one down.',
          'Six. One of them had a net-mender\'s knot tied in his bandana. Mera ties hers the same way.',
        ] },
      { id: 'mera-back', kind: 'talk', npc: 'windwardCaptain', objective: 'Return to Captain Mera',
        lines: [
          'Did you find him?',
        ],
        choices: [
          { id: 'tell', label: 'Tell her about the knot.',
            reply: 'My knot. I taught him that when we were small. Then he is resting. Thank you for telling me.',
            journal: 'I told Mera about the net-mender\'s knot in the bandana. She taught it to her brother when they were small. She thanked me for telling her, and turned to the water.' },
          { id: 'spare', label: 'Tell her they are all at rest.',
            reply: 'All of them. Then he is too. I do not need to know which. Thank you.',
            journal: 'I told Mera they are all at rest. I did not tell her about the knot. She said she does not need to know which one. I think she knew.' },
        ] },
      { id: 'aldous-rest-back', kind: 'talk', npc: 'gtr_paladin', objective: 'Return to Ser Aldous',
        lines: [
          'Whatever you told her, you told her kindly. I can see it on you.',
          'There is a paladin in Falenstine who should meet you. Dame Oriel Sunward. Go when you are ready.',
        ],
        journal: 'Ser Aldous says he can see I spoke kindly. He wants me to meet Dame Oriel Sunward in Falenstine.' },
    ],
  },
  {
    id: 'paladin-sunward', name: 'Dame Oriel', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 3, giver: 'Ser Aldous Brightmere', giverNpc: 'gtr_paladin', requires: ['paladin-rest'], minLevel: 10, level: 10, size: 2,
    blurb: 'Cross the sea to Dame Oriel Sunward, who will send you to a shrine, a pilgrim and a village with a leaking roof.',
    opening: 'Ser Aldous says Dame Oriel was his student once and is better than him now. He says that is the point of having students.',
    steps: [
      { id: 'aldous-sea', kind: 'talk', npc: 'gtr_paladin', objective: 'Ask Ser Aldous about Dame Oriel',
        lines: [
          'Captain Merrow sails from the Pirate Shore. Dame Oriel will be in Falenstine. Tell her I said she was right about the shield.',
        ],
        journal: 'Ser Aldous wants me to sail with Merrow and tell Dame Oriel she was right about the shield.' },
      { id: 'merrow', kind: 'talk', npc: 'merrow-shore', objective: 'Ask Captain Merrow for passage to Falenstine',
        lines: [
          'A paladin. Good. The crew behaves when there is one aboard. Come on.',
        ],
        journal: 'Merrow says his crew behaves when a paladin is aboard. I am on the Tidecaller.' },
      { id: 'oriel', kind: 'talk', npc: 'ftr_paladin', objective: 'Find Dame Oriel Sunward in Falenstine',
        lines: [
          'He said I was right about the shield? Twelve years. Twelve years to say it, and he sends a student.',
          'Go to the shrine on the King\'s Road. Brother Aldous keeps it. Not that Aldous, the other one. Then Saltwick. Granny Wick\'s people are sick and the physician will not walk that far.',
        ],
        journal: 'Dame Oriel waited twelve years for Ser Aldous to admit she was right. She sent me to Brother Aldous at the shrine on the King\'s Road, then to Saltwick, where Granny Wick\'s people are sick.' },
      { id: 'pilgrim', kind: 'talk', npc: 'falenstine_pilgrim', objective: 'Speak with Brother Aldous at the shrine on the King\'s Road',
        lines: [
          'The first king left his sword on this stone. People ask me where it went. I tell them it does not matter. He left it.',
          'A paladin is the one who puts the sword down when the work is done. Remember that in Saltwick.',
        ],
        journal: 'Brother Aldous says the first king left his sword on the shrine stone, and that leaving it was the point. A paladin puts the sword down when the work is done.' },
      { id: 'wick', kind: 'talk', npc: 'falenstine_salt-wick', objective: 'Bring 2 Large Health Potions to Granny Wick in Saltwick',
        deliver: { id: 'potion_large', n: 2 },
        lack: 'Oriel sent you with empty hands? Two of the large draughts, dear. The roof leaks on the sick ones.',
        lines: [
          'Two. That is one for each of the little ones with the fever. Sit. You will drip on the floor like the rest of us.',
        ],
        journal: 'I gave Granny Wick two large draughts for the children with the fever. She told me to sit and drip on the floor like everyone else. I did.' },
      { id: 'oriel-back', kind: 'talk', npc: 'ftr_paladin', objective: 'Return to Dame Oriel',
        lines: [
          'You sat with them. Good. The hammer is for the field. The sitting is for after.',
        ],
        journal: 'Dame Oriel says the hammer is for the field and the sitting is for after. I sat.' },
    ],
  },
  {
    id: 'paladin-temple', name: 'The Fallen Temple', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 3, giver: 'Dame Oriel Sunward', giverNpc: 'ftr_paladin', requires: ['paladin-sunward'], minLevel: 15, level: 15, size: 2,
    blurb: 'The elves\' temple in the Silverrun Canopy fell long ago. Dame Oriel asks whether it should be raised or remembered.',
    opening: 'Dame Oriel says there was a temple in the Canopy on my side of the sea, older than any she knows. The elves lost it. She wants a paladin to go and ask them what they want done.',
    steps: [
      { id: 'oriel-temple', kind: 'talk', npc: 'ftr_paladin', objective: 'Ask Dame Oriel about the temple',
        lines: [
          'Silverleaf. Ask the singer, Faelor. Do not offer to rebuild anything until they ask. Paladins are bad at that.',
        ],
        journal: 'Dame Oriel sent me to Faelor at Silverleaf about the fallen temple. I am not to offer to rebuild anything until they ask.' },
      { id: 'faelor', kind: 'talk', npc: 'silverleaf-singer', objective: 'Find Faelor, the Silverleaf singer',
        lines: [
          'The Canopy was ours. The tigers have it now. They are not evil. They are just there, and they do not let anyone near.',
          'Make the path safe for a while. Then the elder will tell you what we want.',
        ],
        journal: 'Faelor says the tigers hold the Canopy now. They are not evil, they are just there. Make the path safe for a while and the elder will say what they want.' },
      { id: 'tigers', kind: 'kill', types: ['tiger'], count: 6, objective: 'Clear 6 Bengal Tigers from the path to the Canopy',
        journal: 'Six tigers. I took no joy in it. The path is open for a season. The tigers will come back, and Faelor says that is right too.' },
      { id: 'nimri', kind: 'talk', npc: 'silverleaf-child', objective: 'Speak with Nimri on your way back through Silverleaf',
        lines: [
          'You went to the temple? Is it big? Is it scary? Will you take me? No? When I am bigger?',
        ],
        journal: 'Nimri wanted to know if the temple was big and scary. I said when she is bigger. She made me promise.' },
      { id: 'aelwen', kind: 'talk', npc: 'silverleaf-elder', objective: 'Ask Lady Aelwen what the elves want done',
        lines: [
          'The path is open. Thank you. Now you will want to rebuild it. Paladins always do.',
          'What would you do, if it were yours to choose?',
        ],
        choices: [
          { id: 'raise', label: 'Raise it again.',
            reply: 'Then we will raise it, slowly, over a hundred years. You will not see it finished. That is how temples are built.',
            journal: 'I told Lady Aelwen I would raise the temple. She said they will, over a hundred years, and I will not see it finished. That is how temples are built.' },
          { id: 'remember', label: 'Leave it, and remember it.',
            reply: 'Faelor will be glad. He has been singing to the ruin for three hundred years. He would miss it.',
            journal: 'I told Lady Aelwen I would leave the temple and remember it. She said Faelor would be glad. He has been singing to the ruin for three hundred years.' },
        ] },
      { id: 'aldous-temple', kind: 'talk', npc: 'gtr_paladin', objective: 'Tell Ser Aldous what the elves decided',
        lines: [
          'You asked them first. Oriel taught you that, not me. Good. I am going to steal it.',
        ],
        journal: 'Ser Aldous says asking first is Oriel\'s lesson, not his, and he is going to steal it.' },
    ],
  },
  {
    id: 'paladin-dawnspire', name: 'Light That Burns', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 4, giver: 'Ser Aldous Brightmere', giverNpc: 'gtr_paladin', requires: ['paladin-temple'], minLevel: 20, level: 20, size: 3,
    blurb: 'The Holy Knights of Dawnspire are what a paladin becomes without mercy. The Demon Knights of Hellspire are what they fight. Face both.',
    opening: 'Ser Aldous says there is a white castle in the ash country full of knights with holy light and no hearts. He says every paladin should see them once, so they know what not to become.',
    steps: [
      { id: 'aldous-dawn', kind: 'talk', npc: 'gtr_paladin', objective: 'Ask Ser Aldous about Dawnspire',
        lines: [
          'Holy dust sells at the Exchange. Ask Tobin Ledger who buys it. Then ask the Leafmask what the smoke from the ash country smells like.',
          'Then go to Dawnspire, and to Hellspire after. See them both.',
        ],
        journal: 'Ser Aldous wants me to ask Tobin Ledger at the Exchange who buys holy dust, ask the Leafmask chief about the smoke, then see Dawnspire and Hellspire both.' },
      { id: 'tobin', kind: 'talk', npc: 'exchange_tobin', objective: 'Ask Tobin Ledger at the Gilantre Exchange about holy dust',
        lines: [
          'Holy dust? Steady seller. The buyers are all hunters going back to Dawnspire. They want the light without the knight.',
        ],
        journal: 'Tobin Ledger says holy dust is a steady seller, bought by hunters going back to Dawnspire. They want the light without the knight.' },
      { id: 'orrin', kind: 'talk', npc: 'leafmask-chief', objective: 'Ask Chief Orrin of the Leafmask about the ash country',
        lines: [
          'When the wind turns, the leaves taste of smoke. Some days it smells of burning. Some days of hot metal and nothing else.',
          'The metal days are worse. Fire at least is alive.',
        ],
        journal: 'Chief Orrin says the smoke from the ash country smells of burning some days and hot metal others. The metal days are worse. Fire at least is alive.' },
      { id: 'dawnspire', kind: 'visit', spot: 'dawnspire', radius: 18, objective: 'Walk up to Dawnspire',
        journal: 'White stone and gold trim, blue crosses that glow. It is beautiful. Nothing inside it is kind.' },
      { id: 'holies', kind: 'kill', types: ['holyknight'], count: 4, objective: 'Slay 4 Holy Knights',
        journal: 'Their light comes down like mine. It does not care who is under it. Mine does. Four of them fell.' },
      { id: 'hellspire', kind: 'visit', spot: 'hellspire', radius: 18, objective: 'Walk up to Hellspire',
        journal: 'Black iron and red eyes. Honest, in its way. It does not pretend to be good.' },
      { id: 'demons', kind: 'kill', types: ['demonknight'], count: 4, objective: 'Slay 4 Demon Knights',
        journal: 'Four Demon Knights. They hit harder than the Holy Knights and they lie less.' },
      { id: 'aldous-dawn-back', kind: 'talk', npc: 'gtr_paladin', objective: 'Return to Ser Aldous',
        lines: [
          'Now you know. The light is not the good part. The one holding it is. Or is not.',
        ],
        journal: 'Ser Aldous says the light is not the good part. The one holding it is, or is not.' },
    ],
  },
  {
    id: 'paladin-vowkept', name: 'The Vow Kept', series: "The Paladin's Vow", kind: 'quest', classId: 'paladin',
    points: 5, giver: 'Ser Aldous Brightmere', giverNpc: 'gtr_paladin', requires: ['paladin-dawnspire'], minLevel: 25, level: 25, size: 4, reward: { gear: 'holyhammer' },
    blurb: 'Stand in the Endless Field and end the Wardens that keep the war going, with the people you fought for watching.',
    opening: 'Ser Aldous says the Keep Wardens are why the war between the keeps never ends. They take the light and the fire both and keep fighting. He wants it stopped, and he wants the people I fought for to know it was done.',
    steps: [
      { id: 'aldous-last', kind: 'talk', npc: 'gtr_paladin', objective: 'Ask Ser Aldous for the last task',
        lines: [
          'The Wardens on the Endless Field. Five of them, one after another. You will want to stop. Do not.',
          'Tell Marcellus first. He keeps the arena\'s book of names. Yours should be in it before you go, in case.',
        ],
        journal: 'Ser Aldous wants five Keep Wardens put down on the Endless Field. Marcellus is to write my name in the arena\'s book before I go, in case.' },
      { id: 'marcellus', kind: 'talk', npc: 'marcellus', objective: 'Have Marcellus write your name in the arena book',
        lines: [
          'In case. Everyone says it like that. There. Your name, and the date, and a space after.',
          'Come back and let me fill the space with something better than a date.',
        ],
        journal: 'Marcellus wrote my name in the arena book with a space after it. He wants to fill the space with something better than a date.' },
      { id: 'field', kind: 'visit', spot: 'warfield', radius: 18, objective: 'Walk onto the Endless Field',
        journal: 'The field is the color of both keeps at once. The Wardens were already waiting, black and white, as if they knew a paladin was coming.' },
      { id: 'wardens', kind: 'kill', types: ['keepwarden'], count: 5, objective: 'Slay 5 Keep Wardens',
        lines: [
          'One. It used the Holy Knight\'s smite on me. My shield knew it.',
          'Three. I wanted to stop. I thought about Pip in the window and Granny Wick\'s roof.',
          'Five. The field is quiet. Nobody has heard it quiet in a long time.',
        ] },
      { id: 'aldous-vow', kind: 'talk', npc: 'gtr_paladin', objective: 'Return to Ser Aldous',
        lines: [
          'Quiet on the Endless Field. I did not think I would live to hear that.',
          'Take this hammer. It came from Dawnspire, and you are the right one to carry its light. One more question, the same as the first. Mercy, or judgment?',
        ],
        choices: [
          { id: 'mercy', label: 'Mercy.',
            reply: 'The same answer as the first day, or a different one. It does not matter. You know why now. The vow is kept.',
            journal: 'Ser Aldous gave me the Smiterfall War Hammer and asked me the first question again. I said mercy. He says I know why now. The vow is kept.' },
          { id: 'judgment', label: 'Judgment.',
            reply: 'The same answer as the first day, or a different one. It does not matter. You know whom it is for now. The vow is kept.',
            journal: 'Ser Aldous gave me the Smiterfall War Hammer and asked me the first question again. I said judgment. He says I know whom it is for now. The vow is kept.' },
        ] },
    ],
  },
];

/* ---------------------------------- rogue ---------------------------------- */

const ROGUE = [
  {
    id: 'rogue-rules', name: 'Three Rules', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 2, giver: 'Sabine Farrow', giverNpc: 'gtr_rogue', requires: ['rogue-oak-letter'], minLevel: 3, level: 3, size: 2,
    blurb: 'Sabine Farrow trains Gilantre\'s rogues from a corner behind the stable. She has three rules and a way of checking whether you kept them.',
    opening: 'The rogue trainer in Gilantre stands behind the stable, under the south-west wall, where neither road goes. I walked past her twice before I saw her. She let me.',
    steps: [
      { id: 'sabine-first', kind: 'talk', npc: 'gtr_rogue', objective: 'Speak with Sabine Farrow, the Rogue Trainer in Gilantre',
        lines: [
          'Short blades, leather, and six seconds out of sight. I teach what goes with them, for gold, when your level can carry it. Your talents are your own business.',
          'Three rules. Get close. Get behind. Get gone. A blow in the back lands twice as hard, so the middle one is where the pay is. Which do you think will be hard?',
        ],
        choices: [
          { id: 'behind', label: 'Getting behind.',
            reply: 'That one I can teach. Gouge rakes the eyes and the thing stands stunned for two breaths. Walk round it. There are orc scouts camped in Brookside. First see Lyra Swiftfoot, here in the city.',
            journal: 'Sabine has three rules: get close, get behind, get gone. I said getting behind would be the hard one. She says Gouge stuns a thing for two breaths, long enough to walk round it. I am to see Lyra Swiftfoot, then the orc scouts in Brookside.' },
          { id: 'gone', label: 'Getting gone.',
            reply: 'Sharper than you look. We will come to it. First the middle rule: Gouge stuns a thing for two breaths, so walk round it. There are orc scouts camped in Brookside. See Lyra Swiftfoot before you go.',
            journal: 'Sabine has three rules: get close, get behind, get gone. I said getting gone would be the hard one. She says we will come to it. First Gouge, which stuns a thing for two breaths. I am to see Lyra Swiftfoot, then the orc scouts in Brookside.' },
        ] },
      { id: 'lyra', kind: 'talk', npc: 'lyra', objective: 'See Lyra Swiftfoot, the potion seller in Gilantre',
        lines: [
          'One of Sabine\'s. She sends me every one of you, and none of you thinks you will need me.',
          'Leather is quiet and it is light. It will not stop what plate stops. You will be hit, one day, by something you did not get behind. Carry a draught for that day.',
        ],
        journal: 'Lyra says leather is quiet and light and will not stop what plate stops. One day I will be hit by something I did not get behind. Sabine sends her every student, and none of us thinks we will need a draught.' },
      { id: 'scouts', kind: 'kill', types: ['orcscout'], count: 5, objective: 'Get behind 5 Orc Scouts at the camp in Brookside',
        lines: [
          'One. A scout watches the road. Nobody watches the scout.',
          'Three. The stun is short. If I stop to admire it, the scout turns round.',
          'Five. The rest of the camp is still watching the road.',
        ] },
      { id: 'bones', kind: 'hold', goods: [{ id: 'bones', n: 5 }], objective: 'Gather 5 bones from what you killed',
        journal: 'Sabine asked for bones and did not say why. I have five in a sack. They rattle. I have wrapped them in my spare shirt.' },
      { id: 'sabine-back', kind: 'talk', npc: 'gtr_rogue', objective: 'Return to Sabine',
        lines: [
          'Bones keep the story. This one was struck from the back. So was this. This one you hit in the face first, look at the notch.',
          'Three from behind and two from the front. That is two too many. The front is where the teeth are.',
        ],
        journal: 'Sabine read the bones. Three were struck from behind and two from the front, and she could tell which. She says two is too many. The front is where the teeth are.' },
    ],
  },
  {
    id: 'rogue-uncounted', name: 'Counted Out', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 2, giver: 'Sabine Farrow', giverNpc: 'gtr_rogue', requires: ['rogue-rules'], minLevel: 3, level: 3, size: 2,
    blurb: 'Do a night\'s work at the Monster Gate and stay out of everybody\'s report, the way the city stays out of yours.',
    opening: 'Sabine says the first two rules are for the fight and the third is for everything after it. She wants a night\'s work done at the Monster Gate, and she wants nobody able to say who did it.',
    steps: [
      { id: 'sabine-count', kind: 'talk', npc: 'gtr_rogue', objective: 'Ask Sabine about the third rule',
        lines: [
          'The guards on the bridges count everyone in and everyone out. Ask Thrain Blackwood what a count misses. He lives here and he has opinions.',
          'Then the Monster Gate, north of Oakhollow. Thin what comes through. Eight. Leave, and ask Mira at the guild what her hunters saw.',
        ],
        journal: 'Sabine wants me to ask Thrain Blackwood what a guard\'s count misses, take eight creatures at the Monster Gate without being noticed, and then ask Mira what her hunters saw.' },
      { id: 'thrain', kind: 'talk', npc: 'thrain', objective: 'Ask Thrain Blackwood in Gilantre what the guards miss',
        lines: [
          'They count heads. They do not look at faces. Pull a hood up and carry a sack and you are "one man, one sack" in every book in the city.',
          'Nobody remembers who was there. They remember who was in the way.',
        ],
        journal: 'Thrain says the guards count heads and never look at faces. With a hood and a sack I am "one man, one sack" in every book in the city. People remember who was in the way.' },
      { id: 'gate', kind: 'visit', spot: 'gate', radius: 14, objective: 'Come up to the Monster Gate without being hailed',
        journal: 'Two hunters had a fire going by the gate. I came up through the trees on the dark side of it. They were looking at the gate. Everybody looks at the gate.' },
      { id: 'thin', kind: 'kill', types: ['slime', 'voidslime', 'wraith', 'boar'], count: 8, objective: 'Thin the gate from behind: slay 8 creatures that come through',
        lines: [
          'Three. Things come out of the gate facing forward. I am standing to one side of it.',
          'Eight. The hunters at the fire think it is a quiet night. I left the way I came.',
        ] },
      { id: 'mira', kind: 'talk', npc: 'guild', objective: 'Ask Mira at the Hunter Guild what her hunters saw',
        lines: [
          'A quiet night at the gate. My two up there counted eight fewer than they expected and cannot say why. One of them thinks he saw a hood.',
          'That will be one of Sabine\'s. I shall write "weather". I usually do.',
        ],
        journal: 'Mira\'s hunters counted eight fewer creatures than they expected, and one thinks he saw a hood. She is writing it down as weather. She says she usually does.' },
    ],
  },
  {
    id: 'rogue-key', name: 'Received Nothing, With Thanks', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 3, giver: 'Sabine Farrow', giverNpc: 'gtr_rogue', requires: ['rogue-uncounted'], minLevel: 9, level: 9, size: 2,
    blurb: 'A fishing captain has lost a key to the walking dead of the jungle oasis. She wants it fetched, and she wants never to have asked.',
    opening: 'Sabine had a message from the fishing village and read it standing up. A captain there has lost something to the dead, and wrote to a rogue because she does not want the guild to know she is asking.',
    steps: [
      { id: 'sabine-key', kind: 'talk', npc: 'gtr_rogue', objective: 'Ask Sabine about the message',
        lines: [
          'Captain Mera at the fishing village. She wants a thing fetched and no talk afterwards, so she wrote to me.',
          'If you have not bought Kidney Shot from me, buy it. It holds a thing longer than Gouge does. The dead turn round quickly.',
        ],
        journal: 'Captain Mera at the fishing village wants something fetched with no talk afterwards. Sabine says to bring Kidney Shot, which stuns for longer than Gouge. The dead turn round quickly.' },
      { id: 'mera', kind: 'talk', npc: 'windwardCaptain', objective: 'Speak with Captain Mera at the fishing village',
        lines: [
          'My mate went over the side at the jungle gate with the strongbox key on a cord round his neck. He walks the jungle oasis now with the rest of the cursed dead.',
          'I could not tell you which one he is any more. Check them all. And I never asked you.',
        ],
        journal: 'Mera\'s mate drowned at the jungle gate with her strongbox key on a cord round his neck. He walks the jungle oasis now with the cursed dead. She cannot tell which one he is. She never asked me.' },
      { id: 'cursed', kind: 'kill', types: ['cursedpirate'], count: 6, objective: 'Put down 6 Cursed Pirates in the jungle oasis and search them',
        lines: [
          'The dead do not tire, and they do not look round until something strikes them. Easy backs. Hard to keep down.',
          'Four. No key. Kidney Shot gives me time to get behind one and look at its collar before I cut.',
          'Six. The sixth had a cord under its coat with a brass key on it, gone green from the salt.',
        ] },
      { id: 'mera-back', kind: 'talk', npc: 'windwardCaptain', objective: 'Bring the key to Captain Mera',
        lines: [
          'You have it. I can see the cord. How did you get it off him?',
        ],
        choices: [
          { id: 'tell', label: 'From behind. He never saw me.',
            reply: 'Good. He was a decent mate and I would not have wanted him to see it coming. There is your pay. The box was worth less than the asking.',
            journal: 'I told Mera I took the key from behind and her mate never saw me. She said he was a decent mate and she would not have wanted him to see it coming. She paid me and looked at the key for a while.' },
          { id: 'quiet', label: 'You never asked me, remember.',
            reply: 'Ha. So I did not. Then nothing happened, and I have always had this key. There is your pay, for nothing. Sabine trains them right.',
            journal: 'Mera asked how I got the key. I reminded her that she never asked me. She laughed and said that nothing happened, then, and she has always had this key. She paid me for nothing.' },
        ] },
      { id: 'sabine-key-back', kind: 'talk', npc: 'gtr_rogue', objective: 'Return to Sabine',
        lines: [
          'Mera has written to me again. One line. "Received nothing, with thanks." That is how a good job reads.',
          'There is someone across the sea you should meet. Emmet Dunnock. He taught me. Go when you are ready.',
        ],
        journal: 'Mera\'s letter to Sabine says "Received nothing, with thanks." Sabine says that is how a good job reads. She wants me to meet Emmet Dunnock in Falenstine, who taught her.' },
    ],
  },
  {
    id: 'rogue-lane', name: 'The Lane by the Anchor', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 3, giver: 'Sabine Farrow', giverNpc: 'gtr_rogue', requires: ['rogue-key'], minLevel: 10, level: 10, size: 2,
    blurb: 'Cross the sea to Emmet Dunnock, who taught Sabine. He keeps to a lane between a tavern and a tannery, and he has two errands for you.',
    opening: 'Sabine says Emmet Dunnock taught her everything except how to stand in the rain, which she worked out herself. He has not left his lane in Falenstine in years and sees no reason to.',
    steps: [
      { id: 'sabine-sea', kind: 'talk', npc: 'gtr_rogue', objective: 'Ask Sabine about Emmet Dunnock',
        lines: [
          'Captain Merrow sails from the Pirate Shore. In Falenstine there is a tavern called The Drowned Anchor with a tannery beside it. Emmet is in the lane between. Tell him the stable roof still leaks.',
        ],
        journal: 'Sabine wants me to sail with Merrow and find Emmet Dunnock in the lane between The Drowned Anchor and the tannery in Falenstine. I am to tell him the stable roof still leaks.' },
      { id: 'merrow', kind: 'talk', npc: 'merrow-shore', objective: 'Ask Captain Merrow for passage to Falenstine',
        lines: [
          'One passenger, no luggage, paid in advance. I have carried your sort before. I did not see them either. Come aboard.',
        ],
        journal: 'Merrow says he has carried my sort before and did not see them either. I am on the Tidecaller.' },
      { id: 'emmet', kind: 'talk', npc: 'ftr_rogue', objective: 'Find Emmet Dunnock in the lane beside The Drowned Anchor in Falenstine',
        lines: [
          'The stable roof still leaks. Then she is still standing under the dry end of it. She was always sensible about weather.',
          'I teach the late skills, for gold, when your level can carry them. Two errands first. Bodmin the tanner is next door. Let him look at your leathers.',
          'Then there is a beggar on the corner by the Anchor. Tobias. Take him two large draughts for his chest. Sit if he tells you to.',
        ],
        journal: 'Emmet Dunnock stands in the lane between the tavern and the tannery. He sent me next door to Bodmin the tanner about my leathers, then to Tobias, a beggar on the corner by the Anchor, with two large draughts for his chest.' },
      { id: 'bodmin', kind: 'talk', npc: 'falenstine_bodmin', objective: 'Show your leathers to Bodmin at the tannery',
        lines: [
          'Dunnock\'s. Stand still. Walk. Stop. Hear that? That is a buckle. You have four of them and every one talks.',
          'Wrap the buckles in cloth. Oil the seams. Soft at the joints. Leather will not stop a great deal. What it does is let you move as if you had nothing on.',
        ],
        journal: 'Bodmin heard all four of my buckles. Wrap them in cloth, oil the seams, keep the joints soft. He says leather will not stop a great deal. What it does is let me move as if I had nothing on.' },
      { id: 'tobias', kind: 'talk', npc: 'falenstine_tobias', objective: 'Bring 2 Large Health Potions to Tobias, the beggar by The Drowned Anchor',
        deliver: { id: 'potion_large', n: 2 },
        lack: 'A hood and empty hands. Emmet\'s, then. He said two of the large draughts, for the chest. I shall be here. I am always here.',
        lines: [
          'Two. He remembers. Sit down. Lower. On the step, as if you had nowhere to be.',
          'Now watch the street. A hundred people an hour pass this corner, and not one of them could tell you what I look like.',
        ],
        journal: 'I gave Tobias two large draughts and he made me sit on the step beside him. A hundred people an hour pass that corner. None of them looked at either of us. He says not one could tell me what he looks like.' },
      { id: 'emmet-back', kind: 'talk', npc: 'ftr_rogue', objective: 'Return to Emmet',
        lines: [
          'He made you sit. Good. Stealth lasts six seconds, and then you are a person in a street again. What Tobias does lasts all day.',
        ],
        journal: 'Emmet says Stealth lasts six seconds and then I am a person in a street again. What Tobias does on his corner lasts all day.' },
    ],
  },
  {
    id: 'rogue-tiger', name: 'The Better Rogue', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 3, giver: 'Emmet Dunnock', giverNpc: 'ftr_rogue', requires: ['rogue-lane'], minLevel: 15, level: 15, size: 2,
    blurb: 'The tigers of the Silverrun Canopy do a rogue\'s work better than any rogue. Emmet wants you hunted by one, so you know how it feels.',
    opening: 'Emmet says there is a thing in the Canopy on my side of the sea that gets behind people for a living and has never paid a trainer. He sent Sabine to it once. Now it is my turn.',
    steps: [
      { id: 'emmet-tiger', kind: 'talk', npc: 'ftr_rogue', objective: 'Ask Emmet about the Canopy',
        lines: [
          'Silverleaf. Ask Thalion, the warden, where the tigers come up. Then walk into the Canopy and find out what it is like to be the one in front.',
        ],
        journal: 'Emmet sent me back across the sea to Thalion, the warden at Silverleaf, and then into the Silverrun Canopy to learn what it is like to be the one in front.' },
      { id: 'thalion', kind: 'talk', npc: 'silverleaf-warden', objective: 'Ask Thalion, the Silverleaf Warden, about the tigers',
        lines: [
          'Dunnock sent one here before. She sat in a tree for a week and left without a word.',
          'A tiger does not chase. It goes where you are going and waits there with the wind in its face. You will not see the first one. Try to see the second.',
        ],
        journal: 'Thalion says a tiger does not chase. It goes where I am going and waits there with the wind in its face. I will not see the first one. Emmet\'s last student sat in a tree for a week and left without a word.' },
      { id: 'tigers', kind: 'kill', types: ['tiger'], count: 6, objective: 'Hunt 6 Bengal Tigers in the Silverrun Canopy before they hunt you',
        lines: [
          'The first one was behind me before I knew there was a first one. Evasion took half of it off me.',
          'Three. I have stopped walking in straight lines. I stop, and wait, and let them come round to look.',
          'Six. The last one was watching the path where I should have been. I was behind it.',
        ] },
      { id: 'nimri', kind: 'talk', npc: 'silverleaf-child', objective: 'Speak with Nimri on your way back through Silverleaf',
        lines: [
          'I am hiding. You are not supposed to see me. Thalion never sees me.',
          'It is easy. You stand where the tree already is, and you think about being a tree. Can round ears think about things? Try it.',
        ],
        journal: 'Nimri was hiding behind a root in plain view and was cross that I saw her. Her method is to stand where the tree already is and think about being a tree. I tried it. She said I was a bad tree.' },
      { id: 'aelwen', kind: 'talk', npc: 'silverleaf-elder', objective: 'Tell Lady Aelwen what the tigers taught you',
        lines: [
          'Thalion says you went into the Canopy loud and came out quiet. The tigers do that to people. To the ones who come out.',
          'What did they teach you?',
        ],
        choices: [
          { id: 'wait', label: 'To be there first, and wait.',
            reply: 'Yes. The tiger is early. It has no need to be fast. Tell your teacher the elves agree with her, and that we said it first.',
            journal: 'I told Lady Aelwen the tigers taught me to be there first and wait. She says the tiger is early and has no need to be fast. The elves agree with Sabine and want it known that they said it first.' },
          { id: 'leave', label: 'To be gone before anyone turns.',
            reply: 'Then you watched the right end of the animal. A tiger that is seen leaving has made a mistake. Tell your teacher that.',
            journal: 'I told Lady Aelwen the tigers taught me to be gone before anyone turns. She says I watched the right end of the animal. A tiger that is seen leaving has made a mistake.' },
        ] },
      { id: 'sabine-tiger', kind: 'talk', npc: 'gtr_rogue', objective: 'Tell Sabine what you learned in the Canopy',
        lines: [
          'I sat in a tree above those tigers for a week. Thalion still thinks I left without saying goodbye. I said it. He did not hear me.',
          'Shadowstep puts you behind a thing in one step. The tiger gets there by being early. Learn both.',
        ],
        journal: 'Sabine was the student who sat in the tree for a week. She did say goodbye to Thalion. He did not hear her. Shadowstep puts me behind a thing in one step, and the tiger gets there by being early. She wants me to learn both.' },
    ],
  },
  {
    id: 'rogue-plate', name: 'Plate Rings', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 4, giver: 'Sabine Farrow', giverNpc: 'gtr_rogue', requires: ['rogue-tiger'], minLevel: 20, level: 20, size: 3,
    blurb: 'Two keeps full of knights in plate are at war in the ash country. Walk between them, take some of each, and leave neither side a description.',
    opening: 'Sabine says there are two castles in the ash country full of people in plate armour who can be heard from the next valley. She called it the best classroom on the continent and asked if my buckles were wrapped.',
    steps: [
      { id: 'sabine-plate', kind: 'talk', npc: 'gtr_rogue', objective: 'Ask Sabine about the two keeps',
        lines: [
          'Dawnspire is the white one. Hellspire is the black one. I can teach Eviscerate from your nineteenth level. It lands far harder on a thing that is stunned. Stun, get behind, finish.',
          'Before you go, ask Odila Vane at the Exchange what the hunters say about the knights. Then ask Tama, the Leafmask carver, what he hears when the wind turns.',
        ],
        journal: 'Sabine is sending me to Dawnspire and Hellspire, the two keeps at war in the ash country. Eviscerate lands far harder on a stunned foe. First I am to ask Odila Vane at the Exchange and Tama, the Leafmask carver, about the knights.' },
      { id: 'odila', kind: 'talk', npc: 'exchange_odila', objective: 'Ask Odila Vane at the Gilantre Exchange about the knights',
        lines: [
          'Parts from Dawnspire sell. Parts from Hellspire sell. The Exchange has no opinion on the war.',
          'The hunters who bring them in all say one thing. You hear a knight a long time before you see one.',
        ],
        journal: 'Odila Vane says parts from both keeps sell and the Exchange has no opinion on the war. Every hunter who brings them in says the same thing: you hear a knight long before you see one.' },
      { id: 'tama', kind: 'talk', npc: 'leafmask-carver', objective: 'Ask Tama, the Leafmask carver, what he hears from the ash country',
        lines: [
          'When the wind turns you can hear them from the ridge. Steel on steel, all day. It carries further than the smoke does.',
          'Our scouts go barefoot. Nobody at Dawnspire has ever heard a Leafmask.',
        ],
        journal: 'Tama can hear the keeps from the ridge when the wind turns. Steel on steel, all day, further than the smoke carries. The Leafmask scouts go barefoot, and nobody at Dawnspire has ever heard one.' },
      { id: 'dawnspire', kind: 'visit', spot: 'dawnspire', radius: 18, objective: 'Come up on Dawnspire without being seen',
        journal: 'I heard the patrol before I saw the wall. Plate rings at every step. I sat behind a rock and counted four of them by ear.' },
      { id: 'holies', kind: 'kill', types: ['holyknight'], count: 4, objective: 'Get behind 4 Holy Knights',
        journal: 'A knight in plate turns like a cart. Gouge, two steps, and I was looking at the straps on his back. Four of them. None finished turning.' },
      { id: 'hellspire', kind: 'visit', spot: 'hellspire', radius: 18, objective: 'Come up on Hellspire the same way',
        journal: 'Black iron where the other was white stone. It rings the same. I came in from the side they were not fighting on.' },
      { id: 'demons', kind: 'kill', types: ['demonknight'], count: 4, objective: 'Get behind 4 Demon Knights',
        journal: 'The Demon Knights hit harder. My leather would not have turned one clean blow from the front. It did not have to. Four.' },
      { id: 'sabine-plate-back', kind: 'talk', npc: 'gtr_rogue', objective: 'Return to Sabine',
        lines: [
          'Plate turns a blade and tells the whole field where you are. Leather turns very little and tells nobody. You chose your side of that bargain when you picked up a dagger.',
          'You walked between two armies and neither has your description. That is worth more to me than the eight knights.',
        ],
        journal: 'Sabine says plate turns a blade and tells the whole field where you are, and leather turns very little and tells nobody. I walked between two armies and neither has my description. That matters more to her than the eight knights.' },
    ],
  },
  {
    id: 'rogue-noname', name: 'No Name in the Book', series: 'The Quiet Trade', kind: 'quest', classId: 'rogue',
    points: 5, giver: 'Sabine Farrow', giverNpc: 'gtr_rogue', requires: ['rogue-plate'], minLevel: 25, level: 25, size: 4, reward: { gear: 'darkdagger' },
    blurb: 'Kill the Darksycle Dragon three times in its own cave, and see to it that the arena\'s book of great deeds has no name beside it.',
    opening: 'Sabine says there is a dragon with scythes for horns in a cave by Southford, and that hunters go in the front of it and come out in pieces. She wants it killed three times, and she wants nobody to be able to say who did it.',
    steps: [
      { id: 'sabine-last', kind: 'talk', npc: 'gtr_rogue', objective: 'Ask Sabine for the last task',
        lines: [
          'The Darksycle Dragon, in the cave by Southford. Three times. It comes back. Each time it will know a little more about hunters and nothing at all about you.',
          'See Marcellus at the arena first. He keeps a book of names for hunters who do large things. Make sure yours is not in it.',
        ],
        journal: 'Sabine wants the Darksycle Dragon killed three times in its cave by Southford. First I am to see Marcellus at the arena, who keeps a book of names for hunters who do large things, and make sure mine is not in it.' },
      { id: 'marcellus', kind: 'talk', npc: 'marcellus', objective: 'Ask Marcellus to leave your name out of the arena book',
        lines: [
          'They come to me to have a name put in. You are the first to come about leaving one out.',
          'Very well. I shall write "Darksycle Dragon, Southford cave, three times" and leave the line beside it empty. People will ask me about that line for years.',
        ],
        journal: 'Marcellus says I am the first hunter to come about leaving a name out of the arena book. He will write the deed and leave the line beside it empty. He expects to be asked about it for years.' },
      { id: 'cave', kind: 'visit', spot: 'darksycle-door', radius: 14, objective: 'Go to the Darksycle cave mouth near Southford',
        journal: 'The cave mouth is wide enough for the dragon, so it is wide enough to hear me in. I went in along the wall, on the side away from the draught.' },
      { id: 'dragon', kind: 'kill', types: ['darksycledragon'], count: 3, objective: 'Slay the Darksycle Dragon three times in the Southford cave',
        lines: [
          'One. Both scythes swing forward. There is nothing on the back of it but back.',
          'Two. Kidney Shot holds it for two breaths. That is the walk round to the tail, if I do not waste any of it.',
          'Three. It never saw what was cutting it. Marcellus has his empty line.',
        ] },
      { id: 'sabine-trade', kind: 'talk', npc: 'gtr_rogue', objective: 'Return to Sabine',
        lines: [
          'Three times. Marcellus tells me there is a line in his book with nothing on it. He is delighted. He thinks it is a mystery.',
          'Take this dagger. It is cut from that dragon\'s own scythe horn. Now, the question from the first day. Which rule was the hard one?',
        ],
        choices: [
          { id: 'behind', label: 'Getting behind.',
            reply: 'Then you have been good at leaving without noticing it. It does not matter which you say. You did all three, and nobody has your name. The trade is yours.',
            journal: 'Sabine gave me a hooked dagger cut from the dragon\'s scythe horn and asked the first question again. I said getting behind. She says I have been good at leaving without noticing it. I did all three, and nobody has my name. The trade is mine.' },
          { id: 'gone', label: 'Getting gone.',
            reply: 'Yes. Anyone with a knife gets close by accident. You left a dragon dead three times and an empty line in a book. The trade is yours.',
            journal: 'Sabine gave me a hooked dagger cut from the dragon\'s scythe horn and asked the first question again. I said getting gone. She says anyone with a knife gets close by accident. I left a dragon dead three times and an empty line in a book. The trade is mine.' },
        ] },
    ],
  },
];

export const CLASS_QUEST_SERIES = {
  warrior: "The Warrior's Oath",
  ranger: "The Ranger's Path",
  mage: 'The Arcane Road',
  paladin: "The Paladin's Vow",
  rogue: 'The Quiet Trade',
};

export const CLASS_QUESTS = [
  ...OAK_WARRIOR, ...WARRIOR, ...withFar(withFar(WARRIOR_LATE, WARRIOR_MID, 'warrior-dwarf-measure'), WARRIOR_FAR, 'warrior-unbreakable'),
  ...OAK_RANGER, ...RANGER, ...withFar(withFar(RANGER_LATE, RANGER_MID, 'ranger-stone-tracks'), RANGER_FAR, 'ranger-tyrant'),
  ...OAK_MAGE, ...MAGE, ...withFar(withFar(MAGE_LATE, MAGE_MID, 'mage-runes'), MAGE_FAR, 'mage-working'),
  ...OAK_PALADIN, ...PALADIN, ...withFar(withFar(PALADIN_LATE, PALADIN_MID, 'paladin-steps'), PALADIN_FAR, 'paladin-relief'),
  ...OAK_ROGUE, ...ROGUE, ...withFar(withFar(ROGUE_LATE, ROGUE_MID, 'rogue-mountain'), ROGUE_FAR, 'rogue-throne'),
].map((q) => ({ ...q, line: 'class' }));
