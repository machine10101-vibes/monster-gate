/** Starter story for Oakhollow. Steps run in order. The journal keeps the pages. */
import { CLASS_QUESTS } from './classQuests.js';

export const QUESTS = [
  {
    id: 'restless',
    name: 'The Restless Gate',
    series: 'Oakhollow',
    kind: 'quest',
    points: 1,
    giver: 'Mira',
    requires: [],
    reward: { gold: 20 },
    blurb: 'The guild receptionist has a name on her board and a story she does not like telling.',
    opening:
      'The road into Oakhollow ends at a guild hall with a teal roof and a board of names. Mine was not on it yet. North of the houses the trees turn the wrong color, and something in that color has been keeping the receptionist at her desk past dusk.',
    steps: [
      {
        id: 'mira-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira at the Hunter Guild',
        lines: [
          'You have the look of someone who has not run from the north road yet. Good. The board is short a name.',
          'The Monster Gate used to sleep. This season it does not. Things come through that were never born in these fields.',
        ],
        choices: [
          {
            id: 'lore',
            label: 'Tell me what the gate is.',
            reply: 'An old arch in the north wood. It opens onto somewhere else. We posted hunters. The hunters stopped coming back with clean reports. Walk up and see it, then come and tell me you still want the work.',
            journal:
              'Mira called it an arch in the north wood that opens onto somewhere else. The hunters she posted there have stopped coming back with clean reports. She asked me to walk up and see the gate before I put my name on the board.',
          },
          {
            id: 'blade',
            label: 'Put my name on the board.',
            reply: 'Bold, and maybe foolish, which is how most hunters start. I will write you down. First walk north and look at the gate with your own eyes. I do not send the blind.',
            journal:
              'I told Mira to put my name on the board. She did, and then she told me I was not allowed to be blind about it. The gate is north of the houses. She wants me to see it before the work begins.',
          },
        ],
      },
      {
        id: 'see-gate',
        kind: 'visit',
        spot: 'gate',
        radius: 14,
        objective: 'Walk up to the Monster Gate',
        journal:
          'The arch is black stone cut with runes that glow like coals, ringed by purple torches, and the fire in its opening turns the wrong way. The wind coming through it smells of pine and high cold places. I could hear something moving on the far side, and once, very far off, a sound like great wings. The grass around the stones is beaten flat by things that do not leave bootprints.',
      },
      {
        id: 'mira-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'You came back on your own feet. That already puts you ahead of last week\'s volunteer.',
          'The board pays for five of whatever comes through. Slimes, boars, the shades after dark. Not the chickens. The chickens were here before the gate and they have done nothing wrong.',
          'Do the five. Bring me the count. Then we will talk about the pit, and about staying alive.',
        ],
        journal:
          'Mira listened without writing anything down, which I think means she believed me. The guild will pay for five creatures from the gate. Chickens do not count. She said the pit comes after, and so does staying alive.',
      },
    ],
  },
  {
    id: 'board',
    name: 'Five for the Board',
    series: 'Oakhollow',
    kind: 'quest',
    points: 2,
    giver: 'Mira',
    requires: ['restless'],
    reward: { gold: 30 },
    blurb: 'The guild pays for five gate creatures. The chickens are not invited.',
    opening:
      'Five marks on a board, and a receptionist who will not count a chicken among them. The gate is north. The things it sends are already in the grass.',
    steps: [
      {
        id: 'slay-five',
        kind: 'kill',
        exclude: ['chicken'],
        count: 5,
        objective: 'Slay 5 gate creatures',
        lines: [
          'The first one is down. My hands are still deciding whether to shake.',
          'Two. The guild board looks shorter from this side of the fight.',
          'Three. Whatever is sending them has not noticed me yet, or it has and does not care.',
          'Four. The grass here remembers every fight. I am trying not to add my own shape to it.',
          'Five. I can go back to Mira with a number she will write in ink.',
        ],
      },
      {
        id: 'report',
        kind: 'talk',
        npc: 'guild',
        objective: 'Report the five to Mira',
        lines: [
          'Five. I will mark the board, and I will pay you what the guild promised.',
          'There is a smith on the rim of Greyrock Pit, just outside town. Bram. He moved the forge out of the square so the ore would not have to walk so far.',
          'Take him the copper from the pit. One lump, smelted into a bar. A hunter with no plate is a story I am tired of telling.',
        ],
        journal:
          'Mira marked the board and paid the guild\'s price. She sent me to Bram. He has moved the forge to the rim of Greyrock Pit, and she wants a copper bar in my hands before she will call me equipped.',
      },
    ],
  },
  {
    id: 'pit',
    name: 'Copper from the Pit',
    series: 'Oakhollow',
    kind: 'quest',
    points: 2,
    giver: 'Bram',
    requires: ['board'],
    reward: { gold: 25 },
    blurb: 'Bram works the forge on the south rim of Greyrock Pit. He wants a copper bar, not a promise.',
    opening:
      'Mira\'s directions were plain. East out of the houses, the ground rises into a ring of stone, and the ring has a hole in it. The smith is on the south lip, with the town at his back and the ore at his feet.',
    steps: [
      {
        id: 'meet-bram',
        kind: 'talk',
        npc: 'smith',
        objective: 'Speak with Bram at Greyrock Pit',
        lines: [
          'Mira sends me the ones who have already bled a little. You qualify.',
          'The pit is the round hole behind me. The orange rocks are copper. Hit one until it gives.',
          'Bring the ore to the smithy door and smelt a copper bar. Then come back and show me the bar. I will not take it. A smith who keeps the first bar is a thief.',
        ],
        journal:
          'Bram stands by a forge on the rim, close enough to the pit that the ore is still warm in the story he tells. He wants one copper ore, smelted at the smithy into a bar, and he says he will not take the bar from me.',
      },
      {
        id: 'ore',
        kind: 'hold',
        goods: [
          { id: 'copper_ore', n: 1 },
        ],
        also: [{ id: 'copper_bar', n: 1 }],
        alsoJournal:
          'I already had a copper bar in the bag. Bram\'s rocks can wait. The smithy has done this work once, and the bar is the part he asked to see.',
        objective: 'Mine 1 copper ore',
        journal:
          'The pit floor is gravel and old stone, and the orange rocks give up their color if you hit them long enough. I have copper. The smithy door is on the rim above me.',
      },
      {
        id: 'bar',
        kind: 'hold',
        goods: [{ id: 'copper_bar', n: 1 }],
        also: [{ id: 'iron_bar', n: 1 }],
        alsoJournal:
          'I already had an iron bar from the old copper-and-tin recipe. Bram asked to see a bar, and this one still counts.',
        objective: 'Smelt a copper bar at the smithy',
        journal:
          'The hearth took the ore and gave back one bar, orange and heavy. It looks too simple for the trouble, which is what Bram said copper always looks like.',
      },
      {
        id: 'show-bar',
        kind: 'talk',
        npc: 'smith',
        objective: 'Show the copper bar to Bram',
        lines: [
          'That is a true bar. Keep it. Armor and blades both start there, and so do arrowheads if you ever decide to be clever.',
          'The forge beside me will shape it when you are ready. Monster parts, too, if the gate gives you any. I hammer what you bring. I do not hunt.',
        ],
        journal:
          'Bram turned the bar in the light and gave it back. The forge next to him will make it into a blade or a plate when I ask. He hunts nothing himself. He only keeps the people who do from breaking.',
      },
    ],
  },
  {
    id: 'lira',
    name: "Lira's Quiet Shelf",
    series: 'Oakhollow',
    kind: 'miniquest',
    points: 1,
    giver: 'Lira',
    requires: ['pit'],
    reward: { gold: 15 },
    blurb: 'The alchemist on the south road wants a feather and will not say why until she has it.',
    opening:
      'South of the well, a stall smells like crushed leaves and hot glass. Lira sells draughts to hunters and does not enjoy being hurried.',
    steps: [
      {
        id: 'lira-ask',
        kind: 'talk',
        npc: 'alchemist',
        objective: 'Speak with Lira on the south road',
        lines: [
          'You smell like ore and gate-smoke. Sit nowhere near the philters.',
          'I am short a feather. A plain chicken feather, the kind the road-birds drop when they are offended. Bring me one and I will tell you why the shelf has been quiet.',
        ],
        journal:
          'Lira would not stand near me until the ore-smell faded. She wants a chicken feather, and she says the reason is on the other side of the errand.',
      },
      {
        id: 'feather',
        kind: 'hold',
        goods: [{ id: 'feather', n: 1 }],
        objective: 'Pluck a feather from a chicken',
        journal:
          'The chicken objected, then remembered it is a chicken, and left a feather in my hand. Lira\'s stall is back on the south road.',
      },
      {
        id: 'lira-give',
        kind: 'talk',
        npc: 'alchemist',
        objective: 'Bring the feather to Lira',
        deliver: { id: 'feather', n: 1 },
        lack: 'That is a hand, not a feather. The white birds by the fences will donate one if you insist.',
        lines: [
          'Good. The quiet on that shelf was a draught that would not take. Feathers remind the mixture which way is up.',
          'Healing draughts for the cuts. Spirit philters for the bolt. Buy them when you are bleeding, not after. I dislike eulogies. They take so long.',
        ],
        journal:
          'Lira took the feather as if it were a tool and not a joke. The quiet shelf was a draught that would not settle. She sells healing when I am cut and spirit when the bolt runs dry, and she would like me to buy them before the eulogy.',
      },
    ],
  },
  {
    id: 'fence',
    name: "Tobin's Fence",
    series: 'Oakhollow',
    kind: 'quest',
    points: 2,
    giver: 'Old Tobin',
    requires: ['pit'],
    reward: { gold: 25 },
    blurb: 'Slimes have found the wheat. The farmer has found the end of his patience.',
    opening:
      'Old Tobin keeps a red tunic and a field that used to be only wheat. Something green has been hopping the fence, and the wheat is taking it personally.',
    steps: [
      {
        id: 'tobin-ask',
        kind: 'talk',
        npc: 'farmer',
        objective: 'Speak with Old Tobin',
        lines: [
          'If you are here to tell me the slimes are harmless, the wheat would like a word.',
          'They come from the gate and they bounce until they find a warm place. My field is warm. Three of them. I am not particular about the color, so long as they stop landing in the rows.',
        ],
        journal:
          'Tobin talks to the wheat more kindly than he talks to hunters. Three slimes have been using his field as a landing. He does not care if they are the green ones or the gate-glow ones. He cares that they stop.',
      },
      {
        id: 'slimes',
        kind: 'kill',
        types: ['slime', 'voidslime'],
        count: 3,
        objective: 'Slay 3 slimes',
        lines: [
          'One slime fewer, and the fence looks a little taller.',
          'Two. They burst like bad fruit and then the ground pretends nothing happened.',
          'Three. Tobin can have his rows back.',
        ],
      },
      {
        id: 'tobin-back',
        kind: 'talk',
        npc: 'farmer',
        objective: 'Tell Old Tobin the field is clear',
        lines: [
          'Three. I will believe you when the rows stay empty until supper, and I will pay you now because I am old and impatient.',
          'If they come back I will be here. The wheat is not going anywhere. That is the trouble with wheat.',
        ],
        journal:
          'Tobin paid me before supper and said he would believe the field was safe when the field agreed. The slimes may come back. He will still be by the fence. Wheat, he says, is not famous for leaving.',
      },
    ],
  },
  {
    id: 'shiny',
    name: "Pip's Shiny Stone",
    series: 'Oakhollow',
    kind: 'miniquest',
    points: 1,
    giver: 'Pip',
    requires: ['pit'],
    reward: { gold: 10 },
    blurb: 'The apprentice wants a stone from the pit and will not be talked out of it.',
    opening:
      'Pip is smaller than his opinions. He has decided that hunters bring back shiny things, and he has decided that I am a hunter.',
    steps: [
      {
        id: 'pip-ask',
        kind: 'talk',
        npc: 'child',
        objective: 'Speak with Pip',
        lines: [
          'You went to the gate. I saw the way you walked back. That is a gate-walk.',
          'Bring me a shiny stone from the pit. The orange ones. Bram says they are ore and I say they are treasure, and I am right until he is looking.',
        ],
        journal:
          'Pip has appointed me a hunter and given me a quest he invented. He wants an orange stone from Greyrock Pit. Bram calls it ore. Pip calls it treasure whenever Bram is not in earshot.',
      },
      {
        id: 'pip-ore',
        kind: 'hold',
        goods: [{ id: 'copper_ore', n: 1 }],
        objective: 'Get a copper ore for Pip',
        journal:
          'The pit gave up an orange stone. Pip is somewhere near the square, being shorter than the stalls and louder than them.',
      },
      {
        id: 'pip-give',
        kind: 'talk',
        npc: 'child',
        objective: 'Give the copper ore to Pip',
        deliver: { id: 'copper_ore', n: 1 },
        lack: 'That is not shiny enough. The orange rocks in the pit. Bram pretends they are for hammers.',
        lines: [
          'It is warm. I am going to keep it in the pocket that does not have holes. Thank you for not telling Bram it was treasure.',
          'When I am tall I will go through the gate and bring you something better. Do not tell Mira I said tall. She will measure me.',
        ],
        journal:
          'Pip put the ore in the pocket he trusts and made me promise not to call it ore in front of Bram. He intends to cross the gate when he is tall. He also intends for Mira not to measure him.',
      },
    ],
  },
  {
    id: 'mark',
    name: "The Guild's Mark",
    series: 'Oakhollow',
    kind: 'quest',
    points: 2,
    giver: 'Mira',
    requires: ['lira', 'fence', 'shiny'],
    reward: { gold: 40 },
    blurb: 'Mira keeps one more conversation for hunters who have walked the whole town.',
    opening:
      'The pit, the field, the stall, and the boy with the ore in his pocket. Mira has been counting those errands the way she counts bodies on the board.',
    steps: [
      {
        id: 'mira-mark',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira at the guild',
        lines: [
          'Bram says you can hold a bar. Lira says you can follow a strange instruction. Tobin says the wheat survived you. Pip says you are tall, which I am choosing to ignore.',
          'This is the mark. Not a medal. A note on the board that you came back from more than one kind of work.',
          'The gate is still open. The board will keep a number on it. When that number gets heavy, you already know the pit, the forge, and the woman who sells the things that keep you standing.',
        ],
        journal:
          'Mira called it a mark, not a medal: a note that I came back from more than one kind of work. The gate is still open. The board will keep its number. I know where the iron is, and who sells the draughts, and which fence the slimes prefer. That is the whole of the starter town, and it is enough to leave it on purpose.',
      },
    ],
  },
  {
    id: 'deepdig',
    name: 'The Deep Dig',
    series: 'Oakhollow',
    kind: 'miniquest',
    points: 1,
    giver: 'Bram',
    requires: ['pit'],
    reward: { gold: 35 },
    blurb: 'Greyrock is copper. Bram wants iron from the hole they call Deepwell.',
    opening:
      'Bram has one more errand once the first bar is in your hands. The pit behind him is the starter hole. South of Southford, the desert has a bigger one, and the rocks there are not orange.',
    steps: [
      {
        id: 'deep-ask',
        kind: 'talk',
        npc: 'smith',
        objective: 'Ask Bram about the Deepwell dig',
        lines: [
          'Greyrock is copper. That is how a hunter starts. It is not how a hunter finishes.',
          'South of Southford the dunes open into a pit they call Deepwell. Iron, then coal, then mithril and adamite if you live long enough to swing at them.',
          'Bring me one iron ore from that hole. I will not take it. I want to know you found the place.',
        ],
        journal:
          'Bram sent me south of Southford, into the desert pit called Deepwell. He wants one iron ore from those rocks. Copper will not count.',
      },
      {
        id: 'iron-ore',
        kind: 'hold',
        goods: [{ id: 'iron_ore', n: 1 }],
        objective: 'Mine 1 iron ore at Deepwell',
        journal:
          'The Deepwell rocks gave up a rust-brown lump. Bram is still on the rim of Greyrock, pretending he does not care whether I found the way.',
      },
      {
        id: 'show-iron',
        kind: 'talk',
        npc: 'smith',
        objective: 'Show Bram the iron ore',
        lines: [
          'That is iron. Heavy, ugly, and honest. Smelt it here if you want another bar, or take coal from the same pit and make steel.',
          'The blue rocks are mithril. The green ones are adamite. Titanium lives in Cinderfall, platinum on Glimmerfrost. They will not open for a pick until your arms remember the work.',
        ],
        journal:
          'Bram turned the iron ore and gave it back. Deepwell also holds coal, mithril and adamite, each behind a higher Mining level. Titanium is in Cinderfall, platinum on Glimmerfrost. The smithy will take whatever I bring.',
      },
    ],
  },
  {
    id: 'burntpan',
    name: "Lira's Burnt Pan",
    series: 'Oakhollow',
    kind: 'miniquest',
    points: 1,
    giver: 'Lira',
    requires: ['lira'],
    reward: { gold: 20 },
    blurb: 'The alchemist wants a shrimp off the fire, cooked or ruined. She is collecting data.',
    opening:
      'Lira has decided that hunters who can follow a strange instruction can also follow a fire. She wants a shrimp from Mirrormere, put on a campfire, and she will take it whether it comes out gold or black.',
    steps: [
      {
        id: 'pan-ask',
        kind: 'talk',
        npc: 'alchemist',
        objective: 'Speak with Lira about the fire',
        lines: [
          'The feather settled. The next quiet on that shelf is a draught that hates guesswork.',
          'Net a shrimp at Mirrormere. Light a fire. Cook it. If you burn it I will still take it. I am measuring the difference, not your pride.',
        ],
        journal:
          'Lira wants a shrimp cooked on a campfire. A burnt shrimp still counts. She is measuring the difference, she says, not my pride.',
      },
      {
        id: 'cooked',
        kind: 'hold',
        goods: [{ id: 'cooked_shrimp', n: 1 }],
        also: [{ id: 'burnt_shrimp', n: 1 }],
        alsoJournal:
          'I burnt the shrimp. Lira said that still counted. The stall on the south road is waiting for the black one as cheerfully as it would have waited for the gold one.',
        objective: 'Cook a shrimp on a campfire',
        journal:
          'The fire took the shrimp and gave it back cooked. Lira\'s stall is on the south road, and she asked for this on purpose.',
      },
      {
        id: 'pan-give',
        kind: 'talk',
        npc: 'alchemist',
        objective: 'Bring Lira a cooked or burnt shrimp',
        deliver: { id: 'cooked_shrimp', n: 1 },
        alsoDeliver: { id: 'burnt_shrimp', n: 1 },
        lack: 'That is not a shrimp from the fire. Net one at the lake, cook it, and try not to look so wounded if it burns.',
        lines: [
          'Good. Gold or charcoal, the shelf has its sample. Hunters who never burn anything are lying, or they are not cooking.',
          'Eat the rest yourself. A cooked catch heals more than a raw one. A burnt catch heals nothing, and it still taught the fire your name.',
        ],
        journal:
          'Lira took the shrimp as a sample and told me to eat the rest. Cooked fish heal more than raw. Burnt fish teach the fire your name and still count as cooking practice.',
      },
    ],
  },
  {
    id: 'keepassault',
    name: 'The Eternal War',
    series: 'Embergate',
    kind: 'quest',
    points: 3,
    giver: 'Mira',
    requires: ['mark'],
    reward: { gold: 70, gear: 'ashenbrand' },
    blurb: 'Hellspire and Dawnspire have spilled their war onto the Endless Field. Mira wants a hunter who can walk both courtyards and put the Warden down.',
    opening:
      'The board in the guild hall has a new name on it that is not a slime. Mira has been reading reports from the north pass: black iron at one keep, white gold at the other, and something between them that answers to both.',
    steps: [
      {
        id: 'war-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the keeps',
        lines: [
          'The north pass is not a pasture. Ashen Road climbs into a wasteland the guild maps as Embergate.',
          'Hellspire is the Demon Knight\'s fortress. Dawnspire is the Holy Knight\'s castle. They have been at this longer than Oakhollow has had a name.',
          'Walk both courtyards. Put down the knights that will let you. Then stand in the field between them. The Warden waits there. If you come back with the brand it carries, the board will believe you.',
        ],
        journal:
          'Mira sent me north through Ashen Road. Hellspire first, then Dawnspire, then the Endless Field between them. The Keep Warden carries a brand she wants on the board.',
      },
      {
        id: 'see-hell',
        kind: 'visit',
        spot: 'hellspire',
        radius: 28,
        objective: 'Enter the courtyard of Hellspire',
        journal:
          'Hellspire is a mouth of black iron. The courtyard smells like old heat. The knights on the posts did not look surprised to see a hunter from the south.',
      },
      {
        id: 'kill-demon',
        kind: 'kill',
        types: ['demonknight'],
        count: 2,
        objective: 'Slay 2 Demon Knights at Hellspire',
        journal:
          'Two of the black knights went down. The keep did not. I still had the white castle west of the field to walk, and Mira does not take half a report.',
      },
      {
        id: 'see-dawn',
        kind: 'visit',
        spot: 'dawnspire',
        radius: 28,
        objective: 'Enter the courtyard of Dawnspire',
        journal:
          'Dawnspire is white stone and blue fire. The courtyard is quieter than Hellspire and somehow worse for it. The Holy Knights watch the same war from the other side.',
      },
      {
        id: 'kill-holy',
        kind: 'kill',
        types: ['holyknight'],
        count: 2,
        objective: 'Slay 2 Holy Knights at Dawnspire',
        journal:
          'Two of the white knights fell. The field between the keeps is a grave of banners. That is where Mira said the Warden would be.',
      },
      {
        id: 'see-field',
        kind: 'visit',
        spot: 'warfield',
        radius: 22,
        objective: 'Stand on the Endless Field',
        journal:
          'The Endless Field is swords in the ash, two colours of banner, and a knight in mixed plate that does not belong to either keep. It was waiting.',
      },
      {
        id: 'kill-warden',
        kind: 'kill',
        types: ['keepwarden'],
        count: 1,
        objective: 'Defeat the Keep Warden',
        journal:
          'The Warden used both keeps\' tricks: a hammer of light and a line of hellfire. It went down harder than a posted knight and cleaner than a dragon. The brand it carried is ugly, honest steel.',
      },
      {
        id: 'war-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira with the report',
        lines: [
          'You walked both keeps and the dirt between them. That is more than most names on this board will ever do.',
          'Keep the brand. It is not dusk steel and it is not a starter hammer. It is what a hunter carries after the war has looked at them.',
          'The knights will still be there tomorrow. The Warden too. The board does not need you to end eternity. It needed you to stand in it.',
        ],
        journal:
          'Mira took the report and left me the brand. Hellspire and Dawnspire are still at war. The guild board has a name that has been to both courtyards.',
      },
    ],
  },
  {
    id: 'budgenest',
    name: 'The Nest Above Oakhollow',
    series: 'Oakhollow',
    kind: 'quest',
    points: 3,
    giver: 'Mira',
    requires: ['keepassault'],
    minLevel: 15,
    reward: { gold: 90 },
    blurb: 'The Monster Gate opens onto a mountain above the clouds, and something on its summit is the mother of every Budge Dragon in the fields.',
    opening:
      'Mira has stopped counting Budge Dragons on the board. She says they are not wandering through the gate any more. They are being sent.',
    steps: [
      {
        id: 'nest-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the Monster Gate',
        lines: [
          'The gate in the north wood has changed. The old arch is gone and there is black stone in its place, cut with runes. Walk through it and you come out on a mountain, above the clouds.',
          'The Green Budge Dragons in our fields come from up there. Something on the summit has been laying them. The hunters who climbed back down call it the Giant.',
          'It does not fight like its young. When it moves, it hits everyone around it at once. Do not stand together in front of it, and do not stand still.',
          'Bring me back its horn if it drops one. Every Budge smith in Oakhollow is waiting on a Giant Budge Horn.',
        ],
        journal:
          'Mira says the Monster Gate opens onto a mountain above the clouds, and that the Green Budge Dragons in the fields come from a nest on its summit. Something she calls the Giant Budge Dragon laid them. It hits everyone near it at once.',
      },
      {
        id: 'nest-climb',
        kind: 'visit',
        spot: 'budgenest',
        radius: 20,
        objective: 'Walk through the Monster Gate and climb to the Budge Nest',
        journal:
          'The gate let me out on a ledge with nothing below it but cloud. A path wound up the mountain past ledges where the young dragons sleep. At the top there is a nest made of whole trees, and eggs as tall as I am.',
      },
      {
        id: 'nest-guards',
        kind: 'kill',
        types: ['budgedragon'],
        count: 3,
        objective: 'Slay 3 Green Budge Dragons',
        journal:
          'The young ones guard the way up. They came at me in threes and fours along the path.',
      },
      {
        id: 'nest-giant',
        kind: 'kill',
        types: ['giantbudgedragon'],
        count: 1,
        objective: 'Defeat the Giant Budge Dragon',
        journal:
          'The Giant swept its tail all the way round, beat a gale off its wings and slammed the summit hard enough to shake the eggs. It went down in the middle of its own nest.',
      },
      {
        id: 'nest-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'You went through the gate and came back. Most do not do both.',
          'It will lay again, and it will be back on its nest. That is how Budge Dragons are. But the board knows a name that has stood on that summit.',
          'If you have a Giant Budge Horn, take it to the forge. Every piece of Budge gear needs one.',
        ],
        journal:
          'Mira put my name on the board under the gate. The Giant will be back on its nest soon enough. Every piece of Budge gear at the forge needs one of its horns.',
      },
    ],
  },
  {
    id: 'ironhide',
    name: 'The Unbreakable',
    series: 'Noreldin',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['budgenest'],
    minLevel: 70,
    reward: { gold: 1200 },
    blurb: 'A black gate has risen out of the sand west of the Oasis, and the ground under the dunes has started to shake.',
    opening:
      'Caravans from the Oasis have stopped coming in. The drivers who did arrive say the dunes move at night, and that the water in the Oasis rings like a struck bowl.',
    steps: [
      {
        id: 'ironhide-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate at the Oasis',
        lines: [
          'A Monster Gate has come up through the sand west of the Oasis. Amber crystal is growing round it, and beetles the size of ponies have been seen dragging shed armour plates down into the ground.',
          'The old stories have a name for what sleeps under there. Varkarn. Two of the Primordials fell into a living crystal vein, the great mammoth and the beetle lord, and the vein made one beast of them. Tusks and a trunk, chitin plates, and eyes like a hive.',
          'They call it the Unbreakable because its plates grow back. Hunters who have hurt it and stepped away to rest came back to find it whole. If you start that fight, do not let it rest.',
          'It gores in a line, sweeps its trunk in a ring, charges the length of its vault and brings the roof down when it rears. Read the ground and move. Bring back what plates and tusk it leaves. The forge has never had anything like them.',
        ],
        journal:
          'Mira says a Monster Gate has risen west of the Oasis, in the desert of Noreldin. Under it sleeps Varkarn the Unbreakable, a Primordial beast made of the mammoth Mammothar and the beetle lord Xylith. Its plates regrow if it is left alone.',
      },
      {
        id: 'ironhide-descend',
        kind: 'visit',
        spot: 'ironhidehollow',
        radius: 32,
        objective: 'Walk through the gate west of the Oasis and reach the vault of the Ironhide Hollow',
        journal:
          'The gate let me out in a burrow of sandstone lit by amber crystal growing from the walls. It wound down past hollows full of eggs to a vault with no roof, where sand falls through a shaft of daylight onto plates of shed armour as big as houses.',
      },
      {
        id: 'ironhide-beetles',
        kind: 'kill',
        types: ['tuskbeetle'],
        count: 5,
        objective: 'Slay 5 Tusk Beetles',
        journal:
          'The Tusk Beetles nest in the hollows along the burrow. They lower their tusks and run at whatever comes down the passage.',
      },
      {
        id: 'ironhide-varkarn',
        kind: 'kill',
        types: ['varkarn'],
        count: 1,
        objective: 'Defeat Varkarn the Unbreakable',
        journal:
          'It stood in front of the heart of the crystal vein like a walking fortress. Every time I backed away its plates began to knit. I stayed on it until it knelt, and the vault went quiet.',
      },
      {
        id: 'ironhide-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The caravans say the Oasis has stopped ringing. So it is true. You broke the Unbreakable.',
          'It will not stay broken. The vein will knit it back together under the sand, as it always has. But now we know it can be brought to its knees.',
          'Take its plates, tusks and the vein crystal to the forge. Ironhide gear is the heaviest work a smith in Noreldin has ever been asked for.',
        ],
        journal:
          'Mira wrote my name on the board beside the Oasis gate. Varkarn will grow whole again under the dunes. The forge can work its plates, tusks and vein crystal into Ironhide weapons and armour.',
      },
    ],
  },
  {
    id: 'barrow',
    name: 'The Barrow Stag',
    series: 'Falenstine',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 75,
    reward: { gold: 1400 },
    blurb: 'Green lights burn on Wyndmere Moor at night, and the farmers of the Marches hear a stag belling under the ground.',
    opening:
      'The shepherds of the Falenstine Marches have stopped taking their flocks onto Wyndmere Moor. They say a black gate stands among the old grave mounds now, and that hounds made of smoke run the heather after dark.',
    steps: [
      {
        id: 'barrow-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate on Wyndmere Moor',
        lines: [
          'A Monster Gate has risen on Wyndmere Moor, north-east of Falenstine, at the end of the old track past Marrow Farm. It stands in front of a barrow that was old before the city had walls.',
          'The Marches tell of a stag that was buried with a king, antlers and all, so it could carry him into the dark. The king rotted. The stag did not. They call it Morrowgaunt, the Barrow Stag.',
          'It is bigger than a house, with green fire in its ribs and grave lanterns hanging from its antlers. It rakes with those antlers, rears and stamps fire through the floor, charges the length of its tomb, rings its lanterns to pull hands up out of the earth, and bellows hard enough to throw a hunter off their feet.',
          'Its hounds run the passage in packs. When one howls, they all come. Bring back its antler and its bones. The forge will want them.',
        ],
        journal:
          'Mira says a Monster Gate has risen on Wyndmere Moor in the Falenstine Marches, in front of an ancient barrow. Under it waits Morrowgaunt, the Barrow Stag, a colossal undead stag with grave-fire in its ribs. Its Gloamhounds run the passage in packs.',
      },
      {
        id: 'barrow-descend',
        kind: 'visit',
        spot: 'antleredbarrow',
        radius: 32,
        objective: 'Walk through the gate on Wyndmere Moor and reach the burial chamber of the Antlered Barrow',
        journal:
          'The gate let me down into a passage grave under the moor: standing stones, lintels split by roots, bones stacked in niches, and green corpse-lights drifting in the fog. It opened into a round chamber with a broken ring of stones and a throne heaped with antlers.',
      },
      {
        id: 'barrow-hounds',
        kind: 'kill',
        types: ['gloamhound'],
        count: 5,
        objective: 'Slay 5 Gloamhounds',
        journal:
          'The Gloamhounds lie up in the wide hollows of the passage. The first one to see you howls, and the whole pack comes at once.',
      },
      {
        id: 'barrow-morrowgaunt',
        kind: 'kill',
        types: ['morrowgaunt'],
        count: 1,
        objective: 'Defeat Morrowgaunt, the Barrow Stag',
        journal:
          'It stood up from the cairn of antlers and the lanterns in its crown all swung toward me. When it was hurt its antlers caught fire. It went down on its knees in the middle of the stone ring, and the green fire went out of it.',
      },
      {
        id: 'barrow-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The shepherds say the lights on Wyndmere have gone out. You laid the Barrow Stag down.',
          'It will rise again. Whatever keeps it walking is older than the barrow. But the Marches can sleep for a while.',
          'Take its antler, its bones and the grave-fire to the forge. Barrowhorn gear will be the strangest thing the smiths have ever worked.',
        ],
        journal:
          'Mira put my name on the board beside the Wyndmere gate. Morrowgaunt will rise again under the moor. The forge can work its antler, bones and grave-fire into Barrowhorn weapons and armour.',
      },
    ],
  },
  {
    id: 'belfry',
    name: 'The Drowned Belfry',
    series: 'Falenstine',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 85,
    reward: { gold: 1400 },
    blurb: 'A black gate has risen on Greywatch Strand, where the East Road ends above the sea, and a bell rings under the shore at low tide.',
    opening:
      'Fishermen of the Falenstine coast will not put out from Greywatch Strand. At every low tide a bell tolls under their feet, and their lanterns, helmets and jars walk off down the beach on crab legs.',
    steps: [
      {
        id: 'belfry-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate on Greywatch Strand',
        lines: [
          'A Monster Gate has come up on Greywatch Strand, at the end of the East Road past Falenstine. Under the shore there is a sea cave, and in it a church the sea took three hundred years ago, bell tower and all.',
          'The tower did not stay put. Something crawled into it. A hermit crab the size of a chapel, wearing the belfry for a shell. The coast people call it the Bellwarden.',
          'Its bell still rings. When it tolls, the sound comes off it in rings you can see, and they throw a grown hunter off their feet. It slams with one great claw, cuts with the other, rides the tide at you and spits brine and barnacles. Hurt it badly and the windows light up and the floor starts to blow.',
          'The little ones, the Shellscuttlers, live in whatever the sea brings down: lanterns, old diving helmets, jars. They pinch and they spit. Mind the line on the ground.',
        ],
        journal:
          'Mira says a Monster Gate has risen on Greywatch Strand, the east coast of the Falenstine Marches. Under it is a sea cave with a drowned church, and in the church Bellwarden, a giant hermit crab that has taken the church\'s bell tower for its shell.',
      },
      {
        id: 'belfry-descend',
        kind: 'visit',
        spot: 'sunkenbelfry',
        radius: 32,
        objective: 'Walk through the gate on Greywatch Strand and reach the drowned church of the Sunken Belfry',
        journal:
          'The gate let me down into a tunnel of wet black rock that the tide still washes. Kelp, tide pools, the ribs of wrecked boats. It opened into a flooded church: pews half under the water, broken arches, and light coming in through an arch in the sea wall.',
      },
      {
        id: 'belfry-scuttlers',
        kind: 'kill',
        types: ['shellscuttler'],
        count: 6,
        objective: 'Slay 6 Shellscuttlers',
        journal:
          'The Shellscuttlers stand in packs along the tunnel, each in its lantern or helmet or jar. They come at you sideways.',
      },
      {
        id: 'belfry-bellwarden',
        kind: 'kill',
        types: ['bellwarden'],
        count: 1,
        objective: 'Defeat Bellwarden, the Drowned Belfry',
        journal:
          'It sat where the church\'s own tower should have been. Every toll of its bell came off it in green rings. When I had it half beaten its windows blazed and the floor burst in geysers, but I kept out of the rings and brought the tower down.',
      },
      {
        id: 'belfry-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The fishermen say the bell has stopped. They put out from the Strand this morning for the first time in a month.',
          'Another crab will find that tower one day. The sea does not waste a good shell. But the coast will have its quiet for a while.',
          'Take its plate, its claws and the bell bronze to the forge. Tidetoll gear rings when it strikes. You will hear it.',
        ],
        journal:
          'Mira wrote my name on the board beside the Greywatch gate. The forge can work Bellwarden\'s plate, claws and bell bronze into Bellwarden weapons and armour.',
      },
    ],
  },
  {
    id: 'briarheart',
    name: 'The Briar Queen',
    series: 'Noreldin',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 80,
    reward: { gold: 1500 },
    blurb: 'Woodcutters in Elmstead Wood have stopped coming home, and a black gate stands under the oldest elm in the Marches.',
    opening:
      'The charcoal burners of Elmstead Wood have abandoned their camps. The last of them came into Falenstine with thorns in his boots and pollen in his hair, saying the wood had started to hunt.',
    steps: [
      {
        id: 'briarheart-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate in Elmstead Wood',
        lines: [
          'A Monster Gate has opened in a clearing of Elmstead Wood, north of Falenstine, right under the great elm the foresters never dared to fell. Brambles have grown round it overnight, thick as a man\'s arm.',
          'The foresters have a story about that elm. A queen of the mantis kind went to ground among its roots when the world was young, and the tree grew through her. Bark for armour, briars for sinew, flowers for a crown. Velthra, they call her. The Briar Queen.',
          'She is quick for her size. She cuts with both scythes faster than you can count, drives one through you from a distance you will not believe, brings thorns up out of the ground and breathes pollen that leaves you choking and slow. When her wings open, she is about to leap.',
          'Wound her and her flowers turn the colour of blood. Then she does not stop. Bring back her scythes and her blooms. The forge has never worked living wood like hers.',
        ],
        journal:
          'Mira says a Monster Gate has opened under the ancient elm in Elmstead Wood, the north of the Falenstine Marches. Beneath it lies Velthra, the Briar Queen, a mantis queen grown through by the elm and its brambles.',
      },
      {
        id: 'briarheart-descend',
        kind: 'visit',
        spot: 'briarhearthollow',
        radius: 32,
        objective: 'Walk through the gate in Elmstead Wood and reach the great hollow under the elm',
        journal:
          'The gate let me out in a tunnel of roots under briar arches, lit by pools of glowing sap and giant fungi, with fireflies everywhere. It opened into a hollow inside the elm\'s root bowl, tall as a cathedral, with a shaft of green-gold light falling through the trunk onto a throne of thorns.',
      },
      {
        id: 'briarheart-thornlings',
        kind: 'kill',
        types: ['thornling'],
        count: 5,
        objective: 'Slay 5 Thornlings',
        journal:
          'The Thornlings nest in packs in the root chambers. Wake one and the whole pack comes, snapping close in and spitting thorns from further off.',
      },
      {
        id: 'briarheart-velthra',
        kind: 'kill',
        types: ['velthra'],
        count: 1,
        objective: 'Defeat Velthra, the Briar Queen',
        journal:
          'She swayed in the light before her throne like a mantis watching a fly. When her flowers turned red she came faster than anything I have fought. I watched the ground and her wings, and in the end she folded up among her roots.',
      },
      {
        id: 'briarheart-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The charcoal burners are going back into Elmstead Wood. They say the brambles round the gate have dropped their flowers.',
          'The elm will grow her back. That is what it does. But the wood is quiet again, and now we know she can be cut down.',
          'Take her scythes, bark and blooms to the forge. Briarqueen gear is living wood, and it will want to keep growing.',
        ],
        journal:
          'Mira wrote my name on the board beside the Elmstead gate. Velthra will grow back under the elm. The forge can work her scythes, bark and blooms into Briarqueen weapons and armour.',
      },
    ],
  },
  {
    id: 'thunderhold',
    name: 'The Tempest Gryphon',
    series: 'Noreldin',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 90,
    reward: { gold: 1600 },
    blurb: 'Lightning keeps falling on the same oak on Highreach Downs, and the shepherds say it falls out of a clear sky.',
    opening:
      'The drovers on Highreach Downs have brought their flocks down early. One of them came into Falenstine with his crook burnt black at the tip, swearing the thunder over the downs had a voice, and that it screamed like a hawk.',
    steps: [
      {
        id: 'thunderhold-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate on Highreach Downs',
        lines: [
          'A Monster Gate has opened on Highreach Downs, in the far north-west of the Marches, beside the oak the lightning split in two. Nothing grows in the ring of scorched turf round it, and the air there tastes of copper.',
          'The downs folk have a name for what lives under that chalk. Skyrend, the Tempest Gryphon. Half eagle, half lion, big as a barn, with a crest that holds the storm like a lantern holds a flame. They say it was born in a thunderhead and came down to roost.',
          'It rakes with both forefeet and lashes with its tail. It bounds across a field in one leap and lands where you stood. It beats its wings and the wind throws you off your feet, and it calls the lightning down on ground it has marked. Watch for the marks. Watch its crest.',
          'Wound it and the storm wakes over the whole aerie. Then the sky itself strikes at you. Bring back its talons, plumes and storm eyes. The forge has never had feathers that hold a charge.',
        ],
        journal:
          'Mira says a Monster Gate has opened beside the lightning-split oak on Highreach Downs, the far north-west of the Falenstine Marches. Beneath it roosts Skyrend, the Tempest Gryphon, a storm-born gryphon that calls down the lightning.',
      },
      {
        id: 'thunderhold-descend',
        kind: 'visit',
        spot: 'thunderholdaerie',
        radius: 32,
        objective: 'Walk through the gate on Highreach Downs and reach the storm-wracked eyrie',
        journal:
          'The gate let me out on a winding chalk path under wind-holed arches, past copper rods humming with static and rain that never stopped. It climbed to a cliff-top eyrie open to the sky, ringed by stone spires that the lightning keeps striking, with a nest of broken spars and bones at its heart.',
      },
      {
        id: 'thunderhold-fledglings',
        kind: 'kill',
        types: ['stormfledgling'],
        count: 5,
        objective: 'Slay 5 Stormfledglings',
        journal:
          'The Stormfledglings roost in packs in the chalk hollows. Wake one and the whole flock comes, pecking close in, beating gusts that throw you back, and spitting sparks from further off.',
      },
      {
        id: 'thunderhold-skyrend',
        kind: 'kill',
        types: ['skyrend'],
        count: 1,
        objective: 'Defeat Skyrend, the Tempest Gryphon',
        journal:
          'It paced its eyrie like a cat and watched me like a hawk. When its crest flared white the storm broke over the whole cliff, and lightning fell wherever I stood. I watched the marks and its wings, and in the end it came down out of the rain and did not rise.',
      },
      {
        id: 'thunderhold-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The drovers are taking their flocks back up onto Highreach Downs. They say the sky over the split oak has gone clear and quiet.',
          'A storm does not die. It blows itself out and gathers again. Skyrend will roost there again. But now the downs know it can be brought to earth.',
          'Take its talons, hide and plumes to the forge. Tempest gear holds the storm, and it will spark when you strike.',
        ],
        journal:
          'Mira wrote my name on the board beside the Highreach gate. Skyrend will return to its aerie with the next storm. The forge can work its talons, hide and plumes into Tempest weapons and armour.',
      },
    ],
  },
  {
    id: 'drownedfen',
    name: 'The Mire Hydra',
    series: 'Noreldin',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 95,
    reward: { gold: 1700 },
    blurb: 'Will-o\'-wisps burn over the salt marsh at Saltmarch Hollow, and a black gate has risen among the reeds.',
    opening:
      'The eel-fishers of Saltmarch Hollow have pulled their boats up and will not go out. One came into Falenstine soaked to the chest, with a drowned lantern in his hand that would not go out, saying the mere had three heads now.',
    steps: [
      {
        id: 'drownedfen-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate in Saltmarch Hollow',
        lines: [
          'A Monster Gate has opened in the salt marsh at Saltmarch Hollow, west of Falenstine, among the reed beds and the mire pools where the old village drowned. The fishers say the water round it glows at night.',
          'The marsh folk used to set a lantern adrift on the mere every midwinter, to keep something in the deep water. Then the sea came over the dyke and the lanterns stopped. It came up through the drowned graveyard looking for them, and ate everything down there. Quagmaw, they call her. The Mire Hydra.',
          'Three heads, each its own beast. The gator bites, the toad spits bog that burns and clings, and the eel breathes marsh gas that will leave you wading. Her necks reach further than you think, and when she sinks into the mire, move: she comes up under you.',
          'Hurt her badly and the peat grows her a new head, and the gas in her gills catches fire. Bring back her hide, her teeth and those lanterns. The forge has never had anything like them.',
        ],
        journal:
          'Mira says a Monster Gate has opened in the salt marsh at Saltmarch Hollow, west of Falenstine. Beneath it, in the drowned village, lies Quagmaw, the Mire Hydra, a three-headed water-worm that ate the lanterns the marsh folk used to pay it.',
      },
      {
        id: 'drownedfen-descend',
        kind: 'visit',
        spot: 'drownedfen',
        radius: 34,
        objective: 'Walk through the gate in Saltmarch Hollow and reach the mire at the heart of the Drowned Fen',
        journal:
          'The gate let me out on rotting boardwalks over black water, under gnarled bog-oak roots, with drowned lantern posts still burning and wisps drifting over the reeds. The boardwalk wound down to a vast flooded cavern round a mire that bubbled with green light.',
      },
      {
        id: 'drownedfen-boglings',
        kind: 'kill',
        types: ['bogling'],
        count: 5,
        objective: 'Slay 5 Boglings',
        journal:
          'The Boglings lie half sunk in the reeds, waving their lures. Wake one and the whole pack comes, biting and slamming close in and spitting mud that leaves me slow from further off.',
      },
      {
        id: 'drownedfen-quagmaw',
        kind: 'kill',
        types: ['quagmaw'],
        count: 1,
        objective: 'Defeat Quagmaw, the Mire Hydra',
        journal:
          'Her three heads came at me one after another, then all at once when the gator head grew back. I kept out of the toad\'s pools and the eel\'s gas, watched for the mire to boil under my feet, and in the end she sank into the mire and did not come up.',
      },
      {
        id: 'drownedfen-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The eel-fishers are putting their boats back out at Saltmarch Hollow. They say the wisps have gone out over the mere.',
          'The peat will grow her heads back, given time. But the marsh folk are talking about setting a lantern adrift again this midwinter, just in case.',
          'Take her hide, her teeth and those drowned lanterns to the forge. Mirehide gear never quite dries, and the lanterns in it never go out.',
        ],
        journal:
          'Mira wrote my name on the board beside the Saltmarch gate. Quagmaw will grow back in the mire. The forge can work her hide, teeth and drowned lanterns into Mirehide weapons and armour.',
      },
    ],
  },
  {
    id: 'lastsheaf',
    name: 'The Wicker Harvester',
    series: 'Noreldin',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 100,
    reward: { gold: 1800 },
    blurb: 'Crows have been gathering over the burned tithe barn in Hollin Fields, and a black gate stands in its doorway.',
    opening:
      'The farmers of Hollin Fields will not cut their last row of barley. Something walks the stubble at night with a scythe, and every morning another scarecrow is gone from its post.',
    steps: [
      {
        id: 'lastsheaf-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate in Hollin Fields',
        lines: [
          'A Monster Gate has opened in Hollin Fields, east of the King\'s Road, right in the doorway of the old tithe barn that burned. The farmers walk the long way round it, and you can see why: the crows will not leave it.',
          'Hollin had a harvest custom. The last sheaf of the year was woven into a figure, dressed in a coat and hat and stood in the tithe barn to guard the grain. Every year a new one, woven on the old one\'s bones. The year the harvest rotted, nobody came to weave it. It went out to bring the harvest in itself. Grimthresh, the farmers call it now. The Wicker Harvester.',
          'It is slow, but its reach is enormous. It reaps all the way round itself, brings its fist down hard enough to split the floor, swings a burning flail, sends its crows down at you in a line and throws bales of burning straw. Watch the ground: grain comes up through it in a ring and holds your feet.',
          'Hurt it and the fire in its ribs roars. Then it reaps faster and faster. Bring back its wicker and its iron. The forge could use a fire that never goes out.',
        ],
        journal:
          'Mira says a Monster Gate has opened in the doorway of the burned tithe barn in Hollin Fields, east of the King\'s Road. Under it walks Grimthresh, the Wicker Harvester: the harvest figure the farmers stopped weaving, gone out to reap on its own.',
      },
      {
        id: 'lastsheaf-descend',
        kind: 'visit',
        spot: 'lastsheaf',
        radius: 32,
        objective: 'Walk through the gate in the tithe barn and reach the harvest hall below',
        journal:
          'The gate let me out on a sunken lane between walls of standing corn, threshing floors opening off it with scarecrows nailed to their posts. It ended in a vast barn hall under the earth, bales stacked to the rafters, candles burning in the straw and a wicker sun-wheel over the altar at the far end.',
      },
      {
        id: 'lastsheaf-strawlings',
        kind: 'kill',
        types: ['strawling'],
        count: 5,
        objective: 'Slay 5 Strawlings',
        journal:
          'The scarecrows on the threshing floors are not scarecrows. When one turns its sackcloth head the whole pack comes down off its stakes, raking with sickle hands and throwing burning straw torn from their own chests.',
      },
      {
        id: 'lastsheaf-grimthresh',
        kind: 'kill',
        types: ['grimthresh'],
        count: 1,
        objective: 'Defeat Grimthresh, the Wicker Harvester',
        journal:
          'It stood in its hall with the fire roaring in its ribs and its crows wheeling round its hat. When the fire flared it reaped faster than I could count. I watched the ground and the crows, and in the end it went down in a heap of burning straw.',
      },
      {
        id: 'lastsheaf-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The farmers in Hollin Fields cut their last row this morning. They say the crows have gone quiet.',
          'They will weave a new sheaf this year, I think. They will not forget again. And it will be back, one way or another: a harvest always comes round.',
          'Take its wicker, iron and embers to the forge. Wickerheart gear burns warm, and the coal in it never quite goes out.',
        ],
        journal:
          'Mira wrote my name on the board beside the Hollin Fields gate. The Wicker Harvester will rise again with the next harvest. The forge can weave and work its wicker, iron and embers into Wickerheart weapons and armour.',
      },
    ],
  },
  {
    id: 'gilan-pick',
    name: 'The Missing Pick',
    series: 'Gilantre',
    kind: 'quest',
    points: 1,
    giver: 'Grimbold Ironfist',
    giverNpc: 'grimbold',
    requires: [],
    reward: { gold: 25 },
    blurb: 'A pick walked out of Ironhaven and into Ragnar\'s stall.',
    opening:
      'Grimbold keeps the anvil in front of Ironhaven, on the south side of the well. He says his best pick is not on the bench. He says Ragnar has it, and that Ragnar will call it a loan.',
    steps: [
      {
        id: 'ask-grimbold',
        kind: 'talk',
        npc: 'grimbold',
        objective: 'Speak with Grimbold at Ironhaven',
        lines: [
          'You have the look of someone who swings a pick. Good. Mine is missing.',
          'Ragnar Stonebeard keeps the mining stall on the north side of the well. He will tell you it was a loan. Ask him whose name was on the handle, then come back.',
        ],
        journal:
          'Grimbold\'s best pick is not on the Ironhaven bench. He sent me to Ragnar Stonebeard, who will call it a loan. I am to ask whose name was on the handle.',
      },
      {
        id: 'ask-ragnar',
        kind: 'talk',
        npc: 'ragnar',
        objective: 'Ask Ragnar about the pick',
        lines: [
          'The iron one with the split handle? It was on my bench so a hunter could see what a Gilantre pick looks like. Grimbold lent it. He has forgotten the lending.',
          'Tell him the handle still says Ironhaven. I do not keep what I do not sell. The picks I do sell are the plain ones, and you already carry one of those if you have been in a pit.',
        ],
        journal:
          'Ragnar says the split-handled pick was a loan for the stall, and that the handle still reads Ironhaven. He does not sell that one. He sells the plain picks, and I already carry one.',
      },
      {
        id: 'pick-back',
        kind: 'talk',
        npc: 'grimbold',
        objective: 'Tell Grimbold what Ragnar said',
        lines: [
          'A loan. I did say that, last month, and then I said it again to the coal and not to him.',
          'Leave it on his bench. A stall with no iron on it looks closed. Take the coin. The anvil is here when you have bars.',
        ],
        journal:
          'Grimbold remembered the loan once I repeated it. The split-handled pick stays on Ragnar\'s bench so the stall does not look closed. The anvil is there when I have bars.',
      },
    ],
  },
  {
    id: 'gilan-bowl',
    name: 'Onto the Sand',
    series: 'Gilantre',
    kind: 'quest',
    points: 1,
    giver: 'Marcellus Valerius',
    giverNpc: 'marcellus',
    requires: [],
    reward: { gold: 30 },
    blurb: 'The arena master wants a hunter standing on the sand, not talking about it.',
    opening:
      'The bowl north of the well is older than the brick wall. Marcellus Valerius keeps the doors. He does not explain the place to people who have not stood in it.',
    steps: [
      {
        id: 'ask-marcellus',
        kind: 'talk',
        npc: 'marcellus',
        objective: 'Speak with Marcellus at the arena',
        lines: [
          'You can see the arches from the well. That is not the same as standing on the sand.',
          'Walk in through the south gate. If the gate turns you around, we will both have learned something. Then come and tell me the color of the lowest course of stone.',
        ],
        journal:
          'Marcellus will not talk about the arena until I have been in it. The south gate faces the well. He wants the color of the lowest course of stone.',
      },
      {
        id: 'stand-sand',
        kind: 'visit',
        spot: 'coliseum',
        radius: 8,
        objective: 'Stand on the sand of the arena',
        journal:
          'The sand is pale and beaten flat. The lowest course of the wall is a yellower stone than the seats, and the joints are wider. Elwynn was right about the age. She was wrong about there being a stair.',
      },
      {
        id: 'bowl-back',
        kind: 'talk',
        npc: 'marcellus',
        objective: 'Tell Marcellus you stood on the sand',
        lines: [
          'You came back through the same gate. Most people do. A few try the seats and learn why the seats have no stairs on the inside.',
          'The old stone stays. I keep the doors and the banners. If you want a fight, the prairie outside the wall has more of them than I do.',
        ],
        journal:
          'Marcellus took the report and paid the door fee the other way around. The old stone stays. The fights, he says, are still out on the prairie.',
      },
    ],
  },
  {
    id: 'gilan-roots',
    name: 'Thin Fields',
    series: 'Gilantre',
    kind: 'quest',
    points: 1,
    giver: 'Gwyneth Earthsong',
    giverNpc: 'gwyneth',
    requires: [],
    reward: { gold: 20 },
    blurb: 'Gwyneth will not cross the moat. She wants eyes on the west wood.',
    opening:
      'Gwyneth Earthsong walks the cobbles with a basket she does not fill. The fields outside the west bridge are thin this season, and she will not go and look.',
    steps: [
      {
        id: 'ask-gwyneth',
        kind: 'talk',
        npc: 'gwyneth',
        objective: 'Speak with Gwyneth in the square',
        lines: [
          'The wheat outside the west bridge came up and then stopped. I can see the color from the gate. I cannot see the roots.',
          'Cross the drawbridge and walk to the trees on the north side of the road. Tell me if the soil is bare. I am not carrying a basket across that moat.',
        ],
        journal:
          'Gwyneth can see the color of the west fields from the gate and nothing else. She wants me across the drawbridge, at the trees on the north side of the road, to look at the soil.',
      },
      {
        id: 'see-grove',
        kind: 'visit',
        spot: 'westwood',
        radius: 16,
        objective: 'Look at the trees west of the bridge',
        journal:
          'The trees are standing. The grass under them is short and pale, and the soil at the roots is open in patches, as if something pulled instead of grazed. It is not a blight I have a name for. It is enough to tell Gwyneth the field is thin and the wood is not dead.',
      },
      {
        id: 'roots-back',
        kind: 'talk',
        npc: 'gwyneth',
        objective: 'Tell Gwyneth what the west wood looks like',
        lines: [
          'Standing trees and open soil. That is better than a fire and worse than a harvest.',
          'I will keep the basket for the prairie on the east road. Take the coin. You walked farther than I would, which is the whole of the work.',
        ],
        journal:
          'Gwyneth kept the basket for the east prairie. The west wood is thin and still standing. She paid for the walk she would not take.',
      },
    ],
  },
  {
    id: 'gilan-timber',
    name: 'The Marked Oak',
    series: 'Gilantre',
    kind: 'quest',
    points: 1,
    giver: 'Elara Moonwhisper',
    giverNpc: 'elara',
    requires: [],
    reward: { gold: 20 },
    blurb: 'Elara marked an oak on the east road and wants it seen before someone else claims it.',
    opening:
      'Elara Moonwhisper sells the axes and keeps the marks. There is an oak past the east drawbridge with her cut in the bark, and she does not trust the road to leave it alone.',
    steps: [
      {
        id: 'ask-elara',
        kind: 'talk',
        npc: 'elara',
        objective: 'Speak with Elara at the wood stall',
        lines: [
          'The axe you carry will fell birch and oak. Maple waits until your arm is less hopeful.',
          'Past the east bridge, on the south side of the road, there is an oak with a fresh cut in the bark and a sign under it. Go and see that the sign is still mine. Do not swing at it.',
        ],
        journal:
          'Elara marked an oak past the east drawbridge, south of the road. I am to see that her sign is still there. I am not to swing at the tree.',
      },
      {
        id: 'see-oak',
        kind: 'visit',
        spot: 'markoak',
        radius: 12,
        objective: 'Find Elara\'s marked oak',
        journal:
          'The cut in the bark is fresh and the sign is still standing. The oak is large enough for a hall beam. The prairie around it is open, and nothing else on the road has a mark.',
      },
      {
        id: 'timber-back',
        kind: 'talk',
        npc: 'elara',
        objective: 'Tell Elara the oak is still marked',
        lines: [
          'Still standing, then. Good. The hall can wait a season. A tree cut in a hurry is a beam that twists.',
          'If you need the axe sharpened, the bench is here. I do not charge a hunter for looking at a tree I asked them to look at.',
        ],
        journal:
          'Elara left the oak for another season. The sign stays. She does not charge for a look she asked for, and the axe bench is there when the edge goes dull.',
      },
    ],
  },
  {
    id: 'gilan-reed',
    name: 'The East Reed',
    series: 'Gilantre',
    kind: 'quest',
    points: 1,
    giver: 'Lyra Swiftfoot',
    giverNpc: 'lyra',
    requires: [],
    reward: { gold: 15 },
    blurb: 'Lyra dries one reed on the east bank. She wants it looked at, not pulled.',
    opening:
      'Lyra Swiftfoot sells the same draughts Lira does, from a stall on the south road inside the wall. The reed she dries grows on the east bank of the moat, and she will not say it is still good until someone has looked at the water.',
    steps: [
      {
        id: 'ask-lyra',
        kind: 'talk',
        npc: 'lyra',
        objective: 'Speak with Lyra at her stall',
        lines: [
          'Draughts for the cuts, philters for the bolt. The prices are the same as the south road in Oakhollow. The herbs are not.',
          'On the east bank of the moat, past the bridge and a little south, there is a stand of reed I cut for drying. Look at the water around it. If it is brown, tell me. If it is clear, also tell me. Do not pull the reed.',
        ],
        journal:
          'Lyra cuts one stand of reed on the east bank, south of the bridge. I am to look at the water and leave the reed in the mud.',
      },
      {
        id: 'see-reed',
        kind: 'visit',
        spot: 'reed',
        radius: 12,
        objective: 'Look at the reed on the east bank',
        journal:
          'The reed is green at the tips and pale at the waterline. The moat around it is dark and clear enough to show the brick of the inner bank. Nothing brown is moving in it. Lyra can dry this cutting.',
      },
      {
        id: 'reed-back',
        kind: 'talk',
        npc: 'lyra',
        objective: 'Tell Lyra the water is clear',
        lines: [
          'Clear, then. I will cut it in the morning, when the guards are bored and not watching the bank.',
          'Buy a draught if you are bleeding. Looking at a reed does not close a cut, whatever the old stories say.',
        ],
        journal:
          'The east reed is fit to dry. Lyra will cut it when the guards are bored. A draught is still the thing that closes a cut.',
      },
    ],
  },
];


/** The tide ledger is a separate progression from the guild's combat board. */
QUESTS.push(
  {
    id: 'fish-first-net', name: 'A Net from Oak Hallow', series: 'The Tide Ledger', kind: 'quest',
    points: 2, giver: 'Mira', requires: [], reward: { gold: 15 },
    blurb: 'Mira lends a first net and asks for a real catch from Mirrormere.',
    opening: 'Mira has a salt-stiff net folded under the guild board. It belonged to a hunter who learned the lake before the road.',
    steps: [
      { id: 'net-gift', kind: 'talk', npc: 'guild', objective: 'Ask Mira for your first small net',
        toolReward: 'fishnet', lines: [
          'The hunter who left this net knew every inlet of Mirrormere. I promised it would find another pair of hands.',
          'Take it. Set the mesh in the shallows by the dock, wait for the water to pull, and bring me two shrimp. They must be your own catches.',
        ], journal: 'Mira put the small net in my hands. Its knots still smell of lake reeds. She wants two shrimp caught at Mirrormere, not bought at a stall.' },
      { id: 'first-shrimp', kind: 'gather', fish: 'shrimp', count: 2, objective: 'Catch 2 shrimp with the small net at Mirrormere',
        journal: 'Two shrimp from the water, each one caught with the net Mira entrusted to me. I know now why a patient fisher watches the current.' },
      { id: 'net-report', kind: 'talk', npc: 'guild', objective: 'Tell Mira about the shrimp',
        lines: ['Keep the net. It is yours now.', 'Lira wants to show you why a catch matters after it leaves the water. Speak to her before you follow the river.'],
        journal: 'Mira signed my name in the tide ledger. The net is mine to keep. She pointed me toward Lira and the fires beside Oak Hallow.' },
    ],
  },
  {
    id: 'fish-fire', name: 'The Fire and the Lake', series: 'The Tide Ledger', kind: 'quest',
    points: 2, giver: 'Lira', requires: ['fish-first-net'], reward: { gold: 30 },
    blurb: 'Learn the pole and the campfire before following the current downstream.',
    opening: 'Lira has a pan blackened by many expeditions and a reason to care about what the lake feeds.',
    steps: [
      { id: 'lira-pole', kind: 'talk', npc: 'alchemist', objective: 'Ask Lira about Mirrormere trout',
        lines: ['The net taught you what lives close to shore. A trout waits farther out. Take a fishing pole to the lake dock when your Fishing reaches level 3.',
          'Bring me one you catch yourself. Then cook it over a campfire; even a burnt attempt teaches you where the heat goes.'],
        journal: 'Lira says trout keep clear of the net. I need Fishing level 3 and a pole at Mirrormere. She wants to hear of a catch, then see it cooked.' },
      { id: 'lake-trout', kind: 'gather', fish: 'trout', count: 1, objective: 'Catch a trout at Mirrormere (Fishing 3)',
        journal: 'The line bent and the trout broke the lake surface. It was alive in my hands for a moment before I stowed it.' },
      { id: 'trout-fire', kind: 'hold', goods: [{ id: 'cooked_trout', n: 1 }], also: [{ id: 'burnt_trout', n: 1 }],
        objective: 'Cook or attempt to cook a trout over a campfire',
        journal: 'The pan hissed when the trout touched it. A meal or a mistake, the fire taught me something useful.' },
      { id: 'lira-report', kind: 'talk', npc: 'alchemist', objective: 'Report the trout and the fire to Lira',
        lines: ['A fisher brings home more than a tale if they know the fire.', 'Follow the Silverrun. Lyra in Gilantre knows where the current turns from minnows to salmon.'],
        journal: 'Lira sent me east toward Gilantre and the Silverrun. The river holds fish the lake cannot keep.' },
    ],
  },
  {
    id: 'fish-silverrun', name: 'The River Remembers', series: 'The Tide Ledger', kind: 'quest',
    points: 3, giver: 'Lyra Swiftfoot', giverNpc: 'lyra', requires: ['fish-fire'], reward: { gold: 55 },
    blurb: 'Lyra reads the Silverrun in two directions: small fish in the reeds, salmon against the current.',
    opening: 'At her Gilantre stall, Lyra keeps a map of the Silverrun scratched on a strip of dried reed.',
    steps: [
      { id: 'lyra-current', kind: 'talk', npc: 'lyra', objective: 'Ask Lyra where the Silverrun feeds',
        lines: ['Pike minnows hide in the reeds. Use the small net once your Fishing reaches level 8.',
          'Salmon push against the current. At level 12, take your pole to a riverbank. Catch both yourself, then come back with the story of which fought harder.'],
        journal: 'Lyra marked two river reaches: net the pike minnow at Fishing 8, then pole a salmon at Fishing 12.' },
      { id: 'river-minnow', kind: 'gather', fish: 'pikeminnow', count: 2, objective: 'Net 2 pike minnows in the Silverrun (Fishing 8)',
        journal: 'The small fish flashed silver between the reeds. Twice I drew the net without tearing the bank.' },
      { id: 'river-salmon', kind: 'gather', fish: 'salmon', count: 1, objective: 'Catch a salmon in the Silverrun (Fishing 12)',
        journal: 'The salmon ran upstream while the line pulled downstream. The river decided which of us would tire first.' },
      { id: 'lyra-report', kind: 'talk', npc: 'lyra', objective: 'Return to Lyra with the river report',
        lines: ['The minnow knows the bank; the salmon knows the whole river.', 'For sea fish find Captain Merrow on the Pirate Shore pier. His ship watches the jungle coast.'],
        journal: 'Lyra sent me to Captain Merrow where the jungle meets the sea. The next water has tides instead of banks.' },
    ],
  },
  {
    id: 'fish-pirate-shore', name: 'Salt on the Line', series: 'The Tide Ledger', kind: 'quest',
    points: 3, giver: 'Captain Merrow', giverNpc: 'merrow-shore', requires: ['fish-silverrun'], reward: { gold: 85 },
    blurb: 'Captain Merrow watches the jungle coast, where tuna and stingrays follow the tide.',
    opening: 'The Pirate Shore has a long dock, a deep channel and a captain who measures the weather by the gulls.',
    steps: [
      { id: 'merrow-tide', kind: 'talk', npc: 'merrow-shore', toolReward: 'ocean_reel', objective: 'Ask Captain Merrow about coastal fishing',
        lines: ['Take this ocean fishing reel. The tide draws tuna past the pier at Fishing 18. They fight in a straight line until the last pull.',
          'Stingrays lie flat beneath the chop at Fishing 26. Bring a steady pole and keep clear of the barb. Catch one of each.'],
        journal: 'Merrow warned me where the tide runs beside the Pirate Shore dock. Tuna at Fishing 18, stingrays at 26, both by pole.' },
      { id: 'shore-tuna', kind: 'gather', fish: 'tuna', count: 1, objective: 'Catch a tuna from the Pirate Shore dock (Fishing 18)',
        journal: 'The tuna pulled like a rope tied to a running horse. The pier shook when it landed.' },
      { id: 'shore-ray', kind: 'gather', fish: 'stingray', count: 1, objective: 'Catch a stingray from the Pirate Shore dock (Fishing 26)',
        journal: 'The ray rose from the sand like a shadow. I kept my hands clear of its tail.' },
      { id: 'merrow-report', kind: 'talk', npc: 'merrow-shore', objective: 'Report the coastal catches to Merrow',
        lines: ['Good. You now know the difference between strength and a hidden barb.', 'A tiger shark may take that same line at Fishing 34. North on Glimmerfrost, a different kind of giant waits beneath the ice.'],
        journal: 'Merrow marked my coastal catches. He warned me of tiger sharks and the ice water on Glimmerfrost.' },
    ],
  },
  {
    id: 'fish-frozen-water', name: 'Beneath the Ice', series: 'The Tide Ledger', kind: 'quest',
    points: 4, giver: 'Lyra Swiftfoot', giverNpc: 'lyra', requires: ['fish-pirate-shore'], reward: { gold: 110 },
    blurb: 'The Glimmerfrost holes hide pike and ancient sturgeon beneath a roof of ice.',
    opening: 'Lyra heard of a lake on Glimmerfrost where the surface does not move, but the water beneath it never rests.',
    steps: [
      { id: 'lyra-ice', kind: 'talk', npc: 'lyra', toolReward: 'large_reel', objective: 'Ask Lyra about the Glimmerfrost lake',
        lines: ['Pike strike below the ice holes at Fishing 20. Sturgeon wait deeper at Fishing 30.', 'Use this large reel for sturgeon. Watch the edge of the ice, and bring me word of both. A falling hunter catches nothing.'],
        journal: 'Lyra sent me to the Glimmerfrost ice holes. Pike need Fishing 20; the great sturgeon waits until Fishing 30.' },
      { id: 'ice-pike', kind: 'gather', fish: 'pike', count: 1, objective: 'Catch a pike through Glimmerfrost ice (Fishing 20)',
        journal: 'The pike broke the dark circle in the ice and threw water across the snow.' },
      { id: 'ice-sturgeon', kind: 'gather', fish: 'sturgeon', count: 1, objective: 'Catch a sturgeon through Glimmerfrost ice (Fishing 30)',
        journal: 'The old sturgeon took all the line before it rose. Its plated back held the pale light from under the ice.' },
      { id: 'lyra-ice-back', kind: 'talk', npc: 'lyra', objective: 'Tell Lyra what waits beneath the ice',
        lines: ['The river and the sea taught you to pull. The ice taught you to wait.', 'Take that patience back to Merrow. The shark on his coast has not learned it.'],
        journal: 'Lyra closed the ice page in the ledger. Merrow still has one dangerous mark waiting on the coast.' },
    ],
  },
  {
    id: 'fish-shark', name: 'The Striped Tide', series: 'The Tide Ledger', kind: 'quest',
    points: 4, giver: 'Captain Merrow', giverNpc: 'merrow-shore', requires: ['fish-frozen-water'], reward: { gold: 160 },
    blurb: 'The captain asks for a true tiger shark catch from the Pirate Shore.',
    opening: 'Merrow ties a second line to the dock cleat. This one is for what hunts beyond the tuna.',
    steps: [
      { id: 'merrow-shark', kind: 'talk', npc: 'merrow-shore', objective: 'Ask Merrow about the striped tide',
        lines: ['At Fishing 34 a tiger shark may take the line from this dock. Keep the pole low and the crew back.', 'I want the report from the hunter who hooked it, not a trophy bought in Gilantre.'],
        journal: 'Merrow challenged me to catch a tiger shark myself at Fishing 34 on the Pirate Shore.' },
      { id: 'shark-catch', kind: 'gather', fish: 'tigershark', count: 1, objective: 'Catch a tiger shark from the Pirate Shore dock (Fishing 34)',
        journal: 'The striped shark struck hard enough to bow the pole. When it came alongside, the whole pier went silent.' },
      { id: 'merrow-shark-back', kind: 'talk', npc: 'merrow-shore', objective: 'Tell Merrow about the tiger shark',
        lines: ['That was no market tale. Your hands still shake.', 'There are bigger waters past this shore. Keep the ledger. Someday a charter captain may ask for it.'],
        journal: 'Merrow signed the salt-stained page. The tide ledger now carries a shark, but leaves room for the open ocean.' },
    ],
  },
);


QUESTS.push(
  {
    id: 'fish-estuary', name: 'The Shoal at the Mouth', series: 'The Tide Ledger', kind: 'quest',
    points: 2, giver: 'Lyra Swiftfoot', giverNpc: 'lyra', requires: ['fish-shark'], reward: { gold: 65 },
    blurb: 'Find the bait fish where fresh water first tastes the sea.',
    opening: 'Lyra says every great hunter of the water must first learn what the larger fish are chasing.',
    steps: [
      { id: 'shoal-ask', kind: 'talk', npc: 'lyra', objective: 'Ask Lyra about the river mouth',
        lines: ['Near the lower Silverrun, bait fish gather in a shoal. A small net and Fishing 5 will do.', 'Catch three yourself. Watch which direction the shoal breaks; the bigger fish will follow it.'],
        journal: 'Lyra marked the lower Silverrun on her map. Bait fish gather there at Fishing 5, and the small net can take them.' },
      { id: 'shoal-catch', kind: 'gather', fish: 'baitfish', count: 3, objective: 'Net 3 bait fish in the lower Silverrun (Fishing 5)',
        journal: 'The shoal scattered at the river mouth. I learned to set the net where the fresh current folds beneath the tide.' },
      { id: 'shoal-back', kind: 'talk', npc: 'lyra', objective: 'Tell Lyra how the shoal moved',
        lines: ['They broke toward the reef? Then the grouper will be there.', 'Ask Merrow about heavy reels and the rocky bottom; a net alone will not handle what lives there.'],
        journal: 'The shoal broke toward the coast. Lyra sent me back to Merrow to learn the reef.' },
    ],
  },
  {
    id: 'fish-reef', name: 'Ropes Over the Reef', series: 'The Tide Ledger', kind: 'quest',
    points: 3, giver: 'Captain Merrow', giverNpc: 'merrow-shore', requires: ['fish-estuary'], reward: { gold: 140 },
    blurb: 'A grouper pulls hard above the reef; a lobster waits in a pot below.',
    opening: 'Merrow lays out two pieces of gear: a heavy reel for the reef edge and a lobster pot for the stone below.',
    steps: [
      { id: 'reef-ask', kind: 'talk', npc: 'merrow-shore', toolReward: 'lobster_pot', objective: 'Ask Merrow about reef gear',
        lines: ['A grouper is a stubborn stone that swims. Use a large fishing reel at Fishing 24.', 'Take this lobster pot to the Windward charter at Fishing 32 and set it on the reef seabed. Keep your fingers clear of the claws when you bring it in.'],
        journal: 'Merrow taught me the reef routes. Grouper need a large reel at Fishing 24; lobster need a lobster pot at 32.' },
      { id: 'grouper-catch', kind: 'gather', fish: 'grouper', count: 1, objective: 'Reel in a grouper at the reef (Fishing 24, large reel)',
        journal: 'The grouper bolted for a rock shelf. The heavier reel kept the line from parting.' },
      { id: 'lobster-catch', kind: 'gather', fish: 'lobster', count: 1, objective: 'Lift a lobster pot from the reef seabed (Fishing 32)',
        journal: 'The pot scraped over stone. A lobster snapped at its bars all the way to the surface.' },
      { id: 'reef-back', kind: 'talk', npc: 'merrow-shore', objective: 'Report the reef catches to Merrow',
        lines: ['The reef gives up its secrets slowly.', 'The colder seabed farther north shelters king crabs. Bring a crab pot, and ask Lyra which current reaches them.'],
        journal: 'Merrow signed the reef page and pointed north to the colder seabed.' },
    ],
  },
  {
    id: 'fish-cold-depths', name: 'Claws in Cold Water', series: 'The Tide Ledger', kind: 'quest',
    points: 4, giver: 'Lyra Swiftfoot', giverNpc: 'lyra', requires: ['fish-reef'], reward: { gold: 210 },
    blurb: 'Follow the cold current to king crab, then return to the reef for a giant eel.',
    opening: 'Lyra places two stones on her map: one where the cold seabed begins, the other where the reef drops into darkness.',
    steps: [
      { id: 'cold-ask', kind: 'talk', npc: 'lyra', toolReward: 'crab_pot', objective: 'Ask Lyra about the deep current',
        lines: ['King crabs sit on the cold seabed. A crab pot and Fishing 40 will bring one up.', 'The giant eel is a different danger: it winds through the deep reef. Bring a large reel when you reach Fishing 45.'],
        journal: 'Lyra marked the cold seabed for a crab pot at Fishing 40 and a deep reef for a giant eel on the large reel at 45.' },
      { id: 'crab-catch', kind: 'gather', fish: 'king_crab', count: 1, objective: 'Catch a king crab on the cold seabed (Fishing 40, crab pot)',
        journal: 'The crab pot rose heavy in the cold current. The king crab filled it from corner to corner.' },
      { id: 'eel-catch', kind: 'gather', fish: 'giant_eel', count: 1, objective: 'Land a giant eel at the deep reef (Fishing 45, large reel)',
        journal: 'The eel coiled around the line and fought in circles. I waited for it to tire before I turned the reel.' },
      { id: 'cold-back', kind: 'talk', npc: 'lyra', objective: 'Report the deep current to Lyra',
        lines: ['The sea has taught you the weight below the waves.', 'Merrow knows a boat that can cross beyond the break. Take a large net for drifting jellyfish and ask him about the passage.'],
        journal: 'Lyra sent me toward the offshore current and Merrow once more.' },
    ],
  },
  {
    id: 'fish-offshore', name: 'The Charter Beyond the Break', series: 'The Tide Ledger', kind: 'quest',
    points: 5, giver: 'Captain Merrow', giverNpc: 'merrow-shore', requires: ['fish-cold-depths'], reward: { gold: 350 },
    blurb: 'On a paid ocean charter, work the drifting water before the deep begins.',
    opening: 'The coast falls behind the rail. Merrow says the open water charges passage and gives no promises.',
    steps: [
      { id: 'offshore-ask', kind: 'talk', npc: 'merrow-shore', toolReward: 'large_net', objective: 'Ask Merrow about an ocean fishing charter',
        lines: ['Book passage on an ocean fishing charter when a vessel is ready. Take this large net to Captain Mera at Windward Haven; the fare buys a berth, not a catch.', 'At Fishing 48 the jellyfish drift beyond the break. At Fishing 55, a sea turtle crosses the warmer offshore current. Handle it carefully.'],
        journal: 'Merrow says the charter charges a fare. A large net will take jellyfish at Fishing 48 and sea turtles in warm offshore water at 55.' },
      { id: 'jelly-catch', kind: 'gather', fish: 'jellyfish', count: 1, objective: 'Net a jellyfish offshore (Fishing 48, large net)',
        journal: 'The jellyfish pulsed below the moving hull. I raised the net slowly so its bell would not tear.' },
      { id: 'turtle-catch', kind: 'gather', fish: 'sea_turtle', count: 1, objective: 'Carefully net a sea turtle on the warm charter route (Fishing 55, large net)',
        journal: 'The turtle moved with the swell. For a moment its shell was another island in the blue water.' },
      { id: 'offshore-back', kind: 'talk', npc: 'merrow-shore', objective: 'Tell Merrow what followed the boat',
        lines: ['You have seen what the sunlit sea gives.', 'For a giant squid you need the ocean reel, Fishing 72 and a charter over the deepest water. Do not take a small boat alone.'],
        journal: 'Merrow marked the offshore page. The last page lies beyond the shallows, over water deep enough for a giant squid.' },
    ],
  },
  {
    id: 'fish-abyss', name: 'The Last Line', series: 'The Tide Ledger', kind: 'quest',
    points: 6, giver: 'Captain Merrow', giverNpc: 'merrow-shore', requires: ['fish-offshore'], reward: { gold: 600 },
    blurb: 'Take an ocean reel on a charter into the deep and bring back the tale of a giant squid.',
    opening: 'Merrow has kept the final page blank. He says the water beyond the shelf should write it.',
    steps: [
      { id: 'abyss-ask', kind: 'talk', npc: 'merrow-shore', objective: 'Ask Merrow about the deep-ocean run',
        lines: ['The giant squid lives beyond the shelf. Your ocean fishing reel must hold against its arms.', 'At Fishing 72, book with Captain Mera at Windward Haven to reach deep offshore water. Watch the line, and ask the crew to bring you home when the work is done.'],
        journal: 'The final hunt calls for Fishing 72, an ocean reel and a charter to the deep offshore ground.' },
      { id: 'squid-catch', kind: 'gather', fish: 'giant_squid', count: 1, objective: 'Catch a giant squid on the deep-ocean charter (Fishing 72, ocean reel)',
        journal: 'The line went straight down, then rose alive with arms. The giant squid pulled against every turn of the reel until the crew shouted and the sea let go.' },
      { id: 'abyss-back', kind: 'talk', npc: 'merrow-shore', objective: 'Return to Merrow with the giant squid account',
        lines: ['I have sailed all my life and never seen one close enough to count its arms.', 'The ledger began with Mira and a net. It ends with a captain writing your name beside the deepest water on the chart. Keep fishing. The sea has more pages.'],
        journal: 'Merrow signed the last page. The first shrimp from Mirrormere and the giant squid from the deep ocean now belong to the same story.' },
    ],
  },
);

/** Class quest lines (one chain per class, tagged with `classId`). */
QUESTS.push(...CLASS_QUESTS);

export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

export const QUEST_POINTS_TOTAL = QUESTS.reduce((n, q) => n + q.points, 0);

/** Display-name → NPC def id. Used when a quest lists a giver but no giverNpc. */
export const QUEST_GIVER_NPC = {
  Mira: 'guild',
  Bram: 'smith',
  Lira: 'alchemist',
  'Old Tobin': 'farmer',
  Pip: 'child',
  'Grimbold Ironfist': 'grimbold',
  'Ragnar Stonebeard': 'ragnar',
  'Elara Moonwhisper': 'elara',
  'Lyra Swiftfoot': 'lyra',
  'Marcellus Valerius': 'marcellus',
  'Gwyneth Earthsong': 'gwyneth',
};

export const QUEST_MARK_OFFER = 'offer';
export const QUEST_MARK_STEP = 'step';

export function questById(id) {
  return QUEST_BY_ID[id] || null;
}

/** NPC id the gold ! sits on while this quest is available / first talk. */
export function questGiverNpc(q) {
  if (!q) return '';
  if (q.giverNpc) return q.giverNpc;
  if (q.giver && QUEST_GIVER_NPC[q.giver]) return QUEST_GIVER_NPC[q.giver];
  const talk = (q.steps || []).find((s) => s.kind === 'talk');
  return talk?.npc || '';
}
