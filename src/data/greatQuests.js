/**
 * The quest lines of Casindora's two great instances, five quests each, one opening the next:
 *
 *   The Sunless Duke   Castle Hollowmere, given by the elves of Sylvaranth who kept the record of it
 *   The Loom-Mother    the Loomdeep, given by Elandor, which watches the temple, and by a weaver
 *
 * Between them they go to every hall and every boss of src/data/greatDens.js and tell what happened there. They are
 * part of the gate line (src/data/gateQuests.js); rewards come from level and size (src/data/questRewards.js).
 */
const talk = (id, npc, objective, lines, journal, more) => ({ id, kind: 'talk', npc, objective, lines, journal, ...more });
const visit = (id, spot, objective, journal, radius) => ({ id, kind: 'visit', spot, objective, journal, ...(radius ? { radius } : {}) });
const kill = (id, types, count, objective, journal) => ({ id, kind: 'kill', types: [].concat(types), count, objective, journal });
const quest = (id, series, name, giver, giverNpc, level, minLevel, size, requires, blurb, opening, steps) => ({
  id, line: 'gate', giverNpc, level, size, name, series, kind: 'quest', points: size + 1, giver, requires, minLevel, blurb, opening, steps,
});

const DUKE = 'The Sunless Duke';
const LOOM = 'The Loom-Mother';
const THAON = 'cas_sylvaranth_thaon', FAELAR = 'cas_sylvaranth_faelar', LIRIEN = 'cas_sylvaranth_lirien';
const NAERIS = 'cas_sylvaranth_naeris', AERENDIL = 'cas_sylvaranth_aerendil', ILYRA = 'cas_sylvaranth_ilyra';
const CAELITH = 'cas_elandor_caelith', EOLAN = 'cas_elandor_eolan', MIRAVEL = 'cas_elandor_miravel', ORIEL = 'ftr_paladin';

const HOLLOWMERE_QUESTS = [
  quest('drowned-road', DUKE, 'The Drowned Road', 'Thaon Starglass', THAON, 96, 90, 3, [],
    'There is a road on the south shore of Hollowmere that goes down into the water and does not come out. Thaon Starglass has found out where it went.',
    'Thaon Starglass had a map of Hollowmere on his table that was three hundred years old. There was no lake on it. There was a castle, and four hundred roofs, and somebody had written the word "noon" beside them and crossed it out.',
    [
      talk('ask', THAON, 'Speak with Thaon Starglass in Sylvaranth', [
        'You have walked round Hollowmere. Everyone has. Did you never wonder why a lake that size has a road going into it?',
        'It was a duchy. Duke Valdric Corvane, a good one, by every account. Then a plague winter came. He made a bargain that nobody else in Hollowmere should die, and what he paid with was the morning.',
        'It was honoured to the letter. Nobody died. The sun did not come up. Everything he owned went down into the dark, and the water came in over the top because the water had to go somewhere.',
        'This month the lake dropped a yard and a Monster Gate was standing at the end of the drowned road with a light in it like a banked fire.',
        'They will all be there. The guard, the priests, the ones who died before the bargain and were not covered by it. Ten in his court are worth being afraid of. Go in company.',
        'The first is only the gravedigger. If he knocks on the ground, look where the hands come up and be between them.',
      ], 'Thaon Starglass says Hollowmere was a duchy. In a plague winter Duke Valdric Corvane bargained that none of his people would die, and paid with the morning. The castle went down into the dark and the lake closed over it. A Monster Gate now stands at the end of the Drowned Road on the south shore. Ten of the Duke\'s court are dangerous, and a hunter should not go alone.'),
      visit('gate', 'hollowmere-gate', 'Follow the Drowned Road to the Monster Gate on Hollowmere\'s south shore',
        'The road goes down to the water between two lamp posts and keeps going. The gate stands where the last dry stone is. There is weed on it up to the height of my head, and none of it is wet.', 12),
      visit('causeway', 'hollowmere-causeway', 'Go down through the gate and cross the Causeway',
        'It is a castle, right way up, with a black sky over it that turned out to be the underside of the lake. The causeway doubles back on itself twice, so that whoever is on the wall has time to look at you. Somebody was on the wall.'),
      kill('guard', ['courtthrall', 'bloodacolyte', 'gravehusk'], 10, 'Slay 10 of the Duke\'s guard, priests or dead',
        'The Thralls are polite. They set their feet, and then they bring the halberd round. The priests stand behind them and mark a line on the floor, and I learned to be off it. The Husks are the ones the plague took before the bargain was signed. Nobody has told them they are allowed to lie down.'),
      kill('gravewright', 'gravewright', 1, 'Defeat Mortimer Vane, the Gravewright, in the Lychyard',
        'He took his hat off to me. Then he threw a coffin the length of the yard. He dug four hundred graves in one winter and then nobody in Hollowmere died again, and I think he had been bored for three hundred years. When he went over he fell into one he had ready.'),
      talk('back', THAON, 'Return to Thaon Starglass', [
        'He took his hat off? Yes. That is in the record. "Vane, a courteous man."',
        'Four hundred is right, too. I have the parish roll. It goes down the page in his handwriting, and then the handwriting stops being needed.',
        'Beyond his yard there is a garden. It was a rose maze, for the ladies of the court. Talk to Faelar before you go into it. The warden has been listening to something at night and has not wanted to say what.',
      ], 'Thaon checked what I told him against the parish roll of Hollowmere, and it agreed. Past the Lychyard is the Blackrose Maze. I am to talk to Faelar Swiftbow before I go in, because the warden has been hearing something at night.'),
    ]),
  quest('blackrose-maze', DUKE, 'The Blackrose Maze', 'Faelar Swiftbow', FAELAR, 97, 90, 3, ['drowned-road'],
    'Every wolf on the lakes runs west at dusk. Faelar Swiftbow has worked out what they are running from.',
    'Faelar Swiftbow had moved the night watch to the lake side of the city and would not say why in front of the watch. We walked a little way out along the wall. After a while the warden held up a hand, and I heard it as well.',
    [
      talk('ask', FAELAR, 'Speak with Faelar Swiftbow, warden of Sylvaranth', [
        'There. Did you hear it? That is a hound, and it is under the lake.',
        'I have shot wolves off those shores for a hundred years and never asked what they were running from. The Duke bred hounds. The last one he bred was too big for the pack, and they put the chain on it and stopped going into the kennel.',
        'It leaps. It comes down where you were standing, so do not be standing there. When it puts its head back to howl, get in close. It is worst a dozen paces off.',
        'On the other side of the maze is the headsman\'s yard. Hask. He is slow, and it does not help as much as you would think. Both of them must be down before the hall will open.',
        'And in the hall there is a knight. Go carefully with that one. He was the only one of them who said no.',
      ], 'Faelar says what I can hear at night is a hound, under the lake, and that the wolves have been running from it for a hundred years. It is called Grimmaul. On the other side of the Blackrose Maze is Hask, the headsman. When both are down the Great Hall opens, and the captain of the Duke\'s guard is in it: the only one of the court who told the Duke no.'),
      visit('maze', 'hollowmere-maze', 'Find a way to the middle of the Blackrose Maze',
        'The roses are black because nothing has shone on them in three hundred years, and they are in flower because nothing here may die. There is a dry fountain in the middle. I sat on it to count the turnings and somebody had scratched the same count into the rim, and got a different answer.', 14),
      kill('grimmaul', 'grimmaul', 1, 'Defeat Grimmaul in the Kennels, west of the maze',
        'The chain was still on it. It had taken the wall along. There were small collars hung up on a row of nails by the door, eleven of them, each with a name, and the twelfth nail had nothing on it because no collar had ever gone round that neck that it did not want.'),
      kill('headsman', 'headsman', 1, 'Defeat Hask, the Red Headsman, in his yard east of the maze',
        'He keeps a list on the wall with a line through every name. Then there is a second list with the same names on it. He told me it was only a trade. He wiped the axe down before he started, and I have the feeling he would have wiped it down afterwards.'),
      kill('sercorvin', 'sercorvin', 1, 'Defeat Ser Corvin, the Headless, in the Great Hall',
        'He saluted, with the hand that had his head in it. When the ring of green fire went up I was standing on his feet, which is the only good place in that hall. At the end he put his head down on the step very gently and it looked at me, and I think it was glad of the rest.'),
      talk('back', FAELAR, 'Return to Faelar Swiftbow', [
        'It is quiet. Listen. No, you cannot hear it, that is what I mean. The wolves are lying up on the shore in the open.',
        'It will howl again. I know that. Nothing down there stays down. But I have had one night of it, and so have the wolves.',
        'So Corvin saluted you. Thaon has a letter of his. He asks to be let go from the Duke\'s service, and there is a note in the margin in another hand: "Refused. Too good."',
        'Lirien wants you at the Moonwell. There is something wrong with the reflection.',
      ], 'For one night there was no howling under the lake, and Faelar let the watch sleep. Ser Corvin once wrote asking to leave the Duke\'s service, and was refused for being too good at it. The Great Hall has a wing on either side of it. Lirien Moonwhisper wants to see me at the Moonwell first.'),
    ]),
  quest('gallery-of-the-living', DUKE, 'The Gallery of the Living', 'Lirien Moonwhisper', LIRIEN, 98, 92, 3, ['blackrose-maze'],
    'The Moonwell shows what the stars see. Lirien Moonwhisper has found a place where they do not see anything, and it has a west wing.',
    'Lirien Moonwhisper did not look up from the Moonwell. She said there was a hole in the reflection the size of a castle, that it had always been there, and that she had taken it for a bit of leaf.',
    [
      talk('ask', LIRIEN, 'Speak with Lirien Moonwhisper at the Moonwell', [
        'Every star is in this water. Here, over Hollowmere, there is a piece with none. It is not dark. Dark would be something. It is a place the sky has been told not to look.',
        'The Duke had a sister, Isaura. She sat for a portrait every spring from the age of nineteen. Go through the gallery, and look at them in order. They stop getting older.',
        'She will not let you near her. She uses the bath. The waves go out from her with room to stand between them, and there is always more room on the far side than you think.',
        'And above the baths is a parapet where something is crying. I can hear that from here. It is stone, and it is the only thing in that castle that has never stopped being sorry.',
      ], 'There is a hole in the Moonwell\'s reflection where Hollowmere should be. Lirien says the sky has been told not to look there. In the west wing are the Duke\'s sister, Countess Isaura, who was afraid of growing old and keeps to the Red Baths, and above her on the parapet a gargoyle that weeps.'),
      visit('gallery', 'hollowmere-gallery', 'Walk the Gallery of the Living, west of the Great Hall',
        'Thirty-one portraits of the same woman. She gets older for eleven of them, and then she does not, and the painter goes on putting the date on. In the last one she is not looking at the painter. She is looking at the frame, as if she were checking how much of it was left.'),
      kill('countess', 'countess', 1, 'Defeat Countess Isaura, the Red Bath, in the Red Baths',
        'She asked me how old I thought she was. There is no answer to that. I said three hundred and she sent the bath at me. When she was down the water went clear for about as long as it takes to breathe in, and I saw the floor of it, which is tiled with little suns.'),
      visit('library', 'hollowmere-library', 'Look for the Duke\'s record in the Unread Library',
        'The books have not been opened since the sun went. One is lying out on the lectern: the household accounts, in the Duke\'s own hand. Every page of that winter is a list of names, with a price beside each for the burial, and he paid them all himself. On the last page there is only one line. "I have asked what it would cost to stop."', 13),
      kill('vorgrath', 'vorgrath', 1, 'Defeat Vorgrath, the Weeping Gargoyle, on the Weeping Parapet',
        'It looked up, and I got out from under. When it broke the water kept running out of the two halves of its face for a time. There is a mason\'s mark on the back of the head where nobody would see, and under it: "I am sorry. I saw it in the stone."'),
      talk('back', LIRIEN, 'Return to Lirien Moonwhisper', [
        'Come and look. There. That is a star. It was not there this morning. It is a very small one and it has gone again now, but you saw it.',
        '"What it would cost to stop." Yes. I had always thought of him as a proud man. That is not what a proud man writes.',
        'Leave the lace and the bottles alone unless you mean to wear them. And go and see Naeris in the gardens. She has something she has not told anybody for three hundred years, and she has started to weed the same bed twice.',
      ], 'For a moment there was one star in the water where Hollowmere is. The Duke\'s accounts end with the words "I have asked what it would cost to stop." Lirien says to talk to Naeris Dawnpetal in the gardens of Sylvaranth, who has been keeping something to herself.'),
    ]),
  quest('quiet-ward', DUKE, 'The Quiet Ward', 'Naeris Dawnpetal', NAERIS, 98, 92, 3, ['gallery-of-the-living'],
    'Three hundred years ago a doctor wrote to Sylvaranth for herbs. Naeris Dawnpetal sent them, and has not said so until now.',
    'Naeris Dawnpetal was weeding a bed that had nothing in it. She put the trowel down, picked it up again, and said that before I went into the east wing there was a letter I ought to hear, because she was the one who had answered it.',
    [
      talk('ask', NAERIS, 'Speak with Naeris Dawnpetal in the gardens of Sylvaranth', [
        'His name was Malachai Thorne. He wrote to ask for feverwort and moonpetal, as much as I could cut. He said they were having a hard winter.',
        'I knew what it was. I knew it would not help. I sent four carts, and a note to say so. He wrote back: "I know. They sleep better when I bring them something."',
        'He was a kind man. He is down there with a saw. If he breathes out, stand close to him and it goes over your head. Then watch the saw.',
        'There is somebody above him, in the Stitchery. That was the Doctor\'s last idea. When the rods on his shoulders light up, stand between the lines of it. Please be quick with him. I do not think he asked to be there.',
      ], 'Doctor Malachai Thorne wrote to Naeris for herbs in the plague winter. She sent them and told him they would not work, and he wrote back that he knew. He is in the Infirmary, in the east wing of Castle Hollowmere. Above him in the Stitchery is his last idea: Old Patchwork, the Stitched Giant.'),
      visit('ward', 'hollowmere-cloister', 'Walk through the Quiet Ward, east of the Great Hall',
        'Two rows of beds, made. There is a card at the foot of every one, with a name, and what was tried, and underneath in the same small writing: slept well. Slept well. Slept well. On one of the pillows there was a sprig of moonpetal that has not been allowed to wither.'),
      kill('doctor', 'doctorthorne', 1, 'Defeat Doctor Malachai Thorne in the Infirmary',
        'He asked me where it hurt. He was crying behind the glass. When he was down I found her note in his breast pocket, folded so many times that it had come apart into nine pieces, and he had kept all nine.'),
      kill('patchwork', 'patchwork', 1, 'Defeat Old Patchwork, the Stitched Giant, in the Stitchery',
        'Two men and a horse. He swung at me with whichever of them was nearest. When the lightning went out of him he sat down against the wall and looked at his hands, which did not match, and then he held one of them with the other.'),
      talk('back', NAERIS, 'Return to Naeris Dawnpetal', [
        'He kept it. All of it. Oh, that is so much worse, and thank you for telling me.',
        'I am going to plant this bed now. Feverwort. It does not do anything. It smells of rain, and I think that is what he was after.',
        'There is one more thing I sent to Hollowmere. White roses, eighty of them, for a wedding. They were to be thrown into the lake off the barge at noon. Lord Aerendil had an invitation. You should ask him about it.',
      ], 'The Doctor had kept the letter from Naeris in nine pieces. She is planting feverwort in the empty bed. She also sent eighty white roses to Hollowmere for a wedding on the lake, and Lord Aerendil had been invited to it.'),
    ]),
  quest('last-sunset', DUKE, 'The Last Sunset', 'Lord Aerendil', AERENDIL, 99, 94, 4, ['quiet-ward'],
    'Lord Aerendil was invited to a wedding at Hollowmere and arrived an hour late. He has the invitation still, and he knows what is on the other paper.',
    'Lord Aerendil had two papers on the arm of his chair. One was an invitation with a pressed white rose in it. The other was under a sheet of glass, and he had turned his chair so that he did not have to look at it.',
    [
      talk('ask', AERENDIL, 'Speak with Lord Aerendil of Sylvaranth', [
        'Lady Evaine was to marry the Duke\'s son in the middle of the lake, at noon. I was late. I came over the hill at an hour past, and it was night, and there were eighty roses on the water.',
        'This other is the bargain. The watch on the Rimewatch picked it out of the snow that same week. Valdric signed it with his palm. The second signature is still wet. Four scholars have read it to me, and each of them read me his own name.',
        'The bride is in the chapel. When she wails, stand between the voices. She walks the aisle in a straight line and she does not stop.',
        'Then the Duke. He will come apart into bats and be behind you. When he closes his fist on the light, be at his feet or be well away.',
        'One thing more. He was a careful man. He kept something back from the bargain: one hour. When he is losing, he will spend it. Five long lines, hunter, the colour of evening. Stand between them. I should like to know what it looked like.',
      ], 'Lord Aerendil was invited to the wedding of Lady Evaine and the Duke\'s son, and came an hour too late. He keeps the Duke\'s bargain under glass: Valdric\'s mark is in blood, and the second signature is still wet and reads as the reader\'s own name. The Duke held one hour of daylight back from the bargain. When he is losing he will spend it.'),
      kill('evaine', 'evaine', 1, 'Defeat Lady Evaine, the Drowned Bride, in the Drowned Chapel',
        'She asked me if it was noon yet. I said it was not. She said she would wait, then, and came down the aisle at me with the lake behind her. There is a place laid at the altar beside hers, with a man\'s glove on it, and the glove is dry.'),
      visit('throne', 'hollowmere-throne', 'Enter the hall of the Sunless Throne',
        'All the windows are painted with mornings. Every one is a different morning, with the date on it, done from memory by somebody who was good at it to begin with and then forgot what yellow was. He was sitting under a black sun with his chin on his fist, like a man waiting for a bill.', 26),
      kill('duke', 'sunlessduke', 1, 'Defeat Duke Valdric Corvane, the Sunless',
        'He asked how many there were in Hollowmere now. I said nobody had died. He nodded as if that were a figure in a column. He came apart into bats and put himself together behind me; the iron came up in eight places; and when he was nearly done he opened his hand and let the hour out. Five lines of it went down the hall, gold, and for that long every one of the painted windows was right. I nearly did not move.'),
      talk('back', AERENDIL, 'Return to Lord Aerendil', [
        'Gold. Not red? They told me it was red. I came over the hill an hour late, and I have thought for three hundred years that it was red.',
        'He will be sitting there again by the next bell. It is what he bought. But he has had to spend that hour, and I do not think he can have saved up another, so it must be the same one every time. Think of that. He gets it back.',
        'Look at the paper. Do you see? His mark has dried a little at the edge.',
        'What his court leaves, keep and wear. The plate and the lace were made for daylight. Somebody should take them out in it.',
      ], 'It was gold, not red, and Lord Aerendil had wondered for three hundred years. Duke Valdric will sit on the Sunless Throne again, because that is what he paid for, and the hour comes back to him with the rest. But on the bargain under the glass his mark has begun to dry. Aerendil says to wear what the court leaves out in the daylight it was made for.'),
    ]),
];

const LOOMDEEP_QUESTS = [
  quest('silent-well', LOOM, 'The Silent Well', 'Caelith Fernsong', CAELITH, 97, 92, 3, [],
    'By the Temple of the Vine there is a well with a lid on it. Caelith Fernsong would like to know who has moved the lid.',
    'Caelith Fernsong said the birds at the temple have always stopped at the outer stones. This month they stop a mile off. She said it the way other people say that the milk has turned.',
    [
      talk('ask', CAELITH, 'Speak with Caelith Fernsong, Elder of Elandor', [
        'You have stood in the temple. You will have seen the wall with the song on it. Nobody asks why a temple has a well with a lid, and a stone on the lid, and a chapel built on the stone.',
        'It was built to thank somebody. Before there was a loom in Casindora there was a spider who let a girl watch her work. Ysmera. They brought her thread, and she showed them what to do with it. They built her a house.',
        'Then somebody stood far enough back to see what the cloth was a picture of. That same day they shut the well and sat down on the lid to pray. They kept it up for two hundred years.',
        'After the priests there were sisters, humans mostly, fewer each winter. Forty years ago the singing stopped. The lid is off now and there is a Monster Gate in the shaft with a light in it like the moon through a sheet.',
        'It is a hive as much as a web. The small ones run in and strike down with both front legs. There are guards with spears and pale things with lanterns. Ten of her brood have names. Take friends, and mind where the floor stops.',
      ], 'Caelith Fernsong says the Temple of the Vine was built to thank Ysmera, a spider who taught the first weavers. When they saw what her cloth was a picture of, the priests shut the well and prayed on the lid for two hundred years. The last of the singing stopped forty years ago. The lid is off, and there is a Monster Gate in the shaft of the Silent Well. Ten of her brood have names.'),
      visit('gate', 'loomdeep-gate', 'Go to the Monster Gate in the Silent Well, by the Temple of the Vine',
        'The lid is as wide as a threshing floor and it is leaning against the temple wall, as if somebody had put it to one side to dust. There are white threads tied from the well to every tree I could see. When I touched one, I felt something a very long way down stop, and then go on.', 12),
      visit('rootway', 'loomdeep-rootway', 'Go down through the gate to the Rootway',
        'The well comes out in the roof of somewhere. The roots of the whole jungle hang down through it, and the web is strung between them, so that I could not say where the one left off. Nothing down there is untidy. That is what is frightening about it.'),
      kill('brood', ['silkling', 'hiveguard', 'mothcaller'], 10, 'Slay 10 Silklings, Hive Guards or Moth-Callers',
        'The Silklings go up the walls to get round you, and rear before they strike. The Hive Guards change over every four hours, by the smell. The Moth-Callers have the temple\'s own lanterns on their sticks. When one lifts it, everything white in the room goes the same way at once, and I was not in that way.'),
      visit('warrens', 'loomdeep-warrens', 'Find the middle of the Silk Warrens',
        'It is a maze with walls that move a little when you breathe. In the middle there is a stone with the names of the priests on it, in the order that they stopped. Someone has been down since and put a neat white cross-stitch through each.', 14),
      talk('back', CAELITH, 'Return to Caelith Fernsong', [
        'Cross-stitch. She was never cruel, you know. That is what makes the old people lower their voices. She is only finishing something.',
        'West of the warrens is the pit where the priests bought their amber. East is their orchid house. Go and ask Eolan about them. He has been closer than I like, and he saw somebody go down who has not come up.',
      ], 'The names of the priests are cut on a stone in the middle of the Silk Warrens, and something has put a cross-stitch through each. Caelith says Ysmera was never cruel; she is only finishing something. Eolan Greenshade, Elandor\'s ranger, saw somebody go down the well before me.'),
    ]),
  quest('hollowed-knight', LOOM, 'The Hollowed Knight', 'Eolan Greenshade', EOLAN, 97, 92, 3, ['silent-well'],
    'A knight of Falenstine asked Eolan Greenshade the way to the Temple of the Vine. That was in the spring, and his horse came back.',
    'Eolan Greenshade had a horse tied behind his house that was much too good for the forest. The saddlecloth had the arms of Falenstine on it. He was plaiting its mane, badly, because he could not think what else to do for it.',
    [
      talk('ask', EOLAN, 'Speak with Eolan Greenshade in Elandor', [
        'His name is Ser Brannoch. He asked me the way to the temple, very civil, and whether there was still an abbess. I said that nobody had sung there for forty years.',
        'He said he had known a girl who took the veil at the Vine, Oletha, and that he had always meant to come and see how she was getting on. Humans live such a short time. I did not like to work it out in front of him.',
        'The bridge past the warrens will be shut until both sides are cleared. In the amber pit there is a scorpion older than the temple. When it stamps, stay by its legs. In the orchid house, count the flowers. One of them has sickles.',
        'If you find him on that bridge, and he does not know you, you should know that he was polite to the horse.',
      ], 'Ser Brannoch, a knight of Falenstine, went down the Silent Well in the spring to look for Oletha, a girl he had known before she took the veil at the temple. His horse came back. The way to the bridge opens when Khezzik in the Amber Pit and Siccara in the Reaping Hall are both down.'),
      kill('khezzik', 'khezzik', 1, 'Defeat Khezzik, the Amber Sting, in the Amber Pit',
        'There are people in the amber. They are standing quite comfortably, as you do when you have stopped to look at something. One has a basket. The scorpion went over like a wall coming down, and all of them caught the light at once.'),
      kill('siccara', 'siccara', 1, 'Defeat Siccara, the Pale Reaper, in the Reaping Hall',
        'I counted the orchids from the door. I got forty-one, and went round again and got forty-two. It is the most beautiful thing that has ever tried to kill me. It folded up at the end exactly as if it were going to be put away in a drawer.'),
      kill('brannoch', 'brannoch', 1, 'Defeat Ser Brannoch, the Hollowed Knight, on the Weaver\'s Span',
        'The sword arm knew its drills. Nothing else in there was him. When the plate opened and what was in it had run off, there was a glove in the bottom of the helmet with a letter in it, not sealed. "Dear Oletha," it says. "I hope this finds you well." He had not got any further.'),
      talk('oriel', ORIEL, 'Take Ser Brannoch\'s letter to Dame Oriel Sunward in Falenstine\'s cathedral', [
        'Brannoch. He was old when I was a squire. He used to fall asleep on watch standing up, and wake if a cat crossed the yard.',
        '"I hope this finds you well." Forty years to write that, and he wrote it. That is braver than most of what is on these walls.',
        'I will light the candle. That makes forty-one, and I shall have to have another stand made. If you meet her down there, and she is still anybody, tell her somebody came.',
      ], 'Dame Oriel remembered Ser Brannoch, who slept on watch standing up. She lit a candle for him; that makes forty-one. If I find Oletha, and she is still anybody, I am to tell her that somebody came.'),
    ]),
  quest('honey-and-paper', LOOM, 'Honey and Paper', 'Miravel Thornbriar', MIRAVEL, 98, 92, 3, ['hollowed-knight'],
    'A jar of honey has turned up on Miravel Thornbriar\'s step every autumn since before she was born. This year there was a bee in it, and it was the size of a cat.',
    'Miravel Thornbriar had the jar on her table under an upturned bucket, and a stone on the bucket. The bucket was humming. She said that it was very good honey and always had been.',
    [
      talk('ask', MIRAVEL, 'Speak with Miravel Thornbriar, the herbalist of Elandor', [
        'There was a beekeeper at the temple called Quill Marrow. When the priests shut the well he went down with his hives, because somebody had to. He has left a jar on this step every autumn. My grandmother told me never to look to see who.',
        'He talks to them. You should always talk to bees. But he has been down there a long time and I am afraid that they have started to answer.',
        'If the honey is where you are standing, stand somewhere else. If he rings that censer round him, let him. If he sends the swarm, it comes in a line.',
        'Beyond him is a hornet, and she is nobody\'s friend. She took the temple library to build with. When her wings start to drone get right up underneath her. You will not want to. Do it.',
        'And bring me something she has not chewed.',
      ], 'Quill Marrow kept the bees at the Temple of the Vine and went down the well with them. A jar of his honey has been left on the step in Elandor every autumn since. Beyond his Apiary, in the west wing of the Loomdeep, Vess-Kir the Hornet Matriarch has built her combs out of the temple\'s library.'),
      kill('quill', 'quillmarrow', 1, 'Defeat Quill Marrow, the Beekeeper, in the Apiary',
        'He was glad of the company and told me all their names. He said they were no trouble if I did not breathe out. When he fell the skep on his back came open, and there was not a man underneath it. There was honeycomb, as far as I could see, with a straw hat on.'),
      visit('vault', 'loomdeep-honeyvault', 'Look in the Honey Vault',
        'A row of jars on a shelf, washed, with their lids beside them. A row of labels, already written: Elandor, Elandor, Elandor, each with its year. He had got a hundred and sixty years ahead of himself. I took this autumn\'s.', 12),
      kill('vesskir', 'vesskir', 1, 'Defeat Vess-Kir, the Hornet Matriarch, in the Paper Combs',
        'The walls have writing on them. She chewed it but she kept it in order, so the whole hall says one long prayer if you walk round it the right way. It asks for the loom to stop. Near the top of the wall, where the paper is newest, it has begun to ask for something else.'),
      talk('back', MIRAVEL, 'Return to Miravel Thornbriar', [
        'You brought the jar. You did not have to do that. Look, he has put "with love from the bees."',
        'Read me what is on the newest paper. No. Slowly. "Let it be finished." That is not our prayer. The priests never wrote that. She has been taking dictation.',
        'There is a lamp down there too, or there was. Go and ask a weaver about it. Ilyra Silverleaf, in Sylvaranth. She buys silk from the moths and she does not ask them where they have been.',
      ], 'I brought up this autumn\'s jar. The newest paper in Vess-Kir\'s combs says "Let it be finished", which was never the temple\'s prayer. Miravel says to ask Ilyra Silverleaf, the weaver of Sylvaranth, about the lamp at the bottom of the well.'),
    ]),
  quest('lamp-in-the-well', LOOM, 'The Lamp in the Well', 'Ilyra Silverleaf', ILYRA, 98, 92, 3, ['honey-and-paper'],
    'The moon-moths of Sylvaranth have stopped coming to the city\'s lanterns. Ilyra Silverleaf weaves their silk, and has nothing to weave.',
    'Ilyra Silverleaf\'s loom was strung and there was no weft in the shuttle. She said that on the first warm night of the year the moths go over the city like snow going the wrong way. This year they had gone over, and had not stopped.',
    [
      talk('ask', ILYRA, 'Speak with Ilyra Silverleaf, the weaver of Sylvaranth', [
        'They went west. All of them. Something down there is brighter to a moth than we are.',
        'The priests hung a lamp at the bottom of the well, so that nobody would fall in the dark. One of the great ones went down to look at it. Lumivane. We still have a robe of her silk; it is four hundred years old and it has never needed a stitch.',
        'She will not mean to hurt you. Get out of the beam, and stand close when she flares. I would ask you to spare her if I thought that she could stop.',
        'Past her there is a larder. I do not know what is in it. But this is the first knot, the one we start every cloth with, and it is Ysmera\'s. Look. It is not a weaver\'s knot at all. It is how you tie up something you mean to keep for a child.',
      ], 'The moon-moths have all gone west, to something in the Loomdeep. Ilyra says it is the old lamp from the bottom of the well, and the great moth Lumivane who went down to it. Past her grotto is a larder. The knot every weaver starts with is Ysmera\'s own, and Ilyra says it is a knot for tying up food for a child.'),
      kill('lumivane', 'lumivane', 1, 'Defeat Lumivane, the Gloammoth, in the Gloaming Grotto',
        'She filled the whole roof. She was trying to get to the lamp, and I was between her and it, and I do not think it was any more than that. The dust she shed is still coming down. When it was over the small ones settled on her, all of them, until she was white.'),
      visit('moults', 'loomdeep-moulthall', 'Pass through the Hall of Moults',
        'Skins, hung up on pegs, from the size of a glove to the size of a barn, all the same animal. Each of them has been darned. There is an empty peg at the end that would take a church.', 12),
      kill('omm', 'omm', 1, 'Defeat Omm, the Unhatched, in the Larder',
        'It cannot see. It turned towards my voice every time I spoke, and I stopped speaking. It has been fed for two hundred years on whatever came down the well. It has a ribbon round it, silver, tied in that knot.'),
      talk('back', ILYRA, 'Return to Ilyra Silverleaf', [
        'A ribbon. Then I was right, and I wish that I had not been. It is hers. It is the only one that did not hatch.',
        'Do you see what that makes the cloth? You do not sit down for two hundred years to weave the end of the world, whatever the priests thought that they saw. You weave a thing that size to wrap something in.',
        'There were moths on my lamp last night. Four. I have enough for a sleeve.',
        'Go and tell Caelith. She will not want to know it. Tell her anyway.',
      ], 'Ilyra thinks Omm is Ysmera\'s own, the only one of her brood that did not hatch, and that the cloth she has been weaving all this time is meant to wrap it in. The first moths have come back to Sylvaranth. I am to tell Caelith Fernsong.'),
    ]),
  quest('one-row-to-do', LOOM, 'One Row To Do', 'Caelith Fernsong', CAELITH, 99, 94, 4, ['lamp-in-the-well'],
    'What Ysmera is weaving is almost finished, and it is the size of Casindora. Caelith Fernsong does not think it matters any more what it is for.',
    'Caelith Fernsong heard me out and did not say anything for some time. Then she said that a blanket the size of the world would still be over the world.',
    [
      talk('ask', CAELITH, 'Tell Caelith Fernsong what Ilyra Silverleaf thinks', [
        'A child. All that while, up here on the lid, praying at her to stop. And she could hear them, you know. That is why she took the paper.',
        'I am sorry for her. It does not change anything. When she ties it off it will be night under that cloth from the marsh to the sea, for good, and she will be very careful tucking in the edges.',
        'There is a thing in the last tangle with more legs than sense. Skolath. If it coils, get out before it closes. If it stamps, get under it.',
        'Then the cloister. If that is Oletha, she kept the door. She will think that she still does. Do not stand where she looks up.',
        'And then the Loom. When the thread comes down six ways, stand between. When the floor splits, be close to her, under all those legs. And if you hear her start to sing, there are five lines, and she has one row to do. Do not let her do it.',
      ], 'Caelith says it does not matter what the cloth is for: when Ysmera ties it off it will be night beneath it from the marsh to the sea. Skolath is in the last tangle. The abbess Oletha keeps the cloister, and thinks that she is still guarding the door. Then there is only the Loom.'),
      kill('skolath', 'skolath', 1, 'Defeat Skolath, the Hundredfold, in the Hundred Ways',
        'I never saw both ends of it. It was coming out of one hole while it went into another, and I had to work out which was which by the smell. It has worn the stone down a yard deep, all the way round, going to look at the door and coming back.'),
      kill('oletha', 'oletha', 1, 'Defeat Mother Oletha, the Silk Abbess, in the Silk Cloister',
        'I told her somebody came. I said his name. She stopped with the needles in the air, and said, "Did he take care of the horse?" in her own voice. Then the other voice came back. She was the last abbess of the Vine and she kept the door for as long as there was any of her to keep it.'),
      visit('cells', 'loomdeep-webcells', 'Look into the Sisters\' Cells beside the cloister',
        'Eleven cells, and a sister asleep in each, wrapped from her head to her feet in white. She had folded their hands. There is a twelfth cell with the bed turned down, and I put the letter on the pillow.', 12),
      visit('loom', 'loomdeep-loom', 'Go down to the Loom',
        'It hangs over the whole hall and it goes on up into the dark. I walked under it for a while before I understood it. It is everything: the lakes, the ash plain, the dunes, the towns with a light in every window, each hair of it silver. I found Elandor. I found the well, and a very small figure standing beside it. She had not known who it would be. She had left the face blank.', 26),
      kill('ysmera', 'ysmera', 1, 'Defeat Ysmera, the Loom-Mother',
        'She said that I was standing on the hem. She did not raise her voice. The web came down, and the legs, and the silver six ways across the floor; she brought the brood up out of the ground and sang to the cloth down five long lines, and I stood between two of them and thought that it was a lullaby. When she fell the last row came undone by itself, one stitch at a time, all the way across.'),
      talk('back', CAELITH, 'Return to Caelith Fernsong', [
        'I know. The birds came back. They were on the temple roof at dawn, all shouting at once, and I stood in the road and cried like a girl.',
        'One row. She will begin it again. She has never been a person to leave a thing, and there is no lid that would hold her. But a row that size is a season\'s work, and we know the way down now. Somebody will have to go every time.',
        'Keep the silk and the shell. Ilyra says that there has never been anything like it. There is a loom in Oakhollow, I am told, and another here, and a hundred more. Whatever else she was, she taught us that. Start it with her knot.',
      ], 'The birds are back at the Temple of the Vine. Ysmera will start the last row again, and somebody will have to go down each time she nears the end of it. Caelith says to keep the silk and the shell, and that whatever we make of them we should start it with her knot.'),
    ]),
];

export const GREAT_QUESTS = [...HOLLOWMERE_QUESTS, ...LOOMDEEP_QUESTS].map((q) => ({ ...q, steps: q.steps.map((s) => ({ ...s, id: `${q.id}-${s.id}` })) }));
