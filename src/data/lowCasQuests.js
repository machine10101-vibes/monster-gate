/**
 * The quest lines of Casindora's two instances for younger hunters, two quests each, one opening the next:
 *
 *   Market Day     the Undercap, given by Yaviel Softstep, the scout at Thalindel
 *   Short Fuses    the Squibworks, given by Molly Lampwick, who keeps the lamps at Copperhold
 *
 * Between them they go to every hall and every boss of src/data/lowCasDens.js. src/data/lowQuests.js joins them to its own.
 */
const talk = (id, npc, objective, lines, journal) => ({ id, kind: 'talk', npc, objective, lines, journal });
const visit = (id, spot, objective, journal, radius) => ({ id, kind: 'visit', spot, objective, journal, ...(radius ? { radius } : {}) });
const kill = (id, types, count, objective, journal) => ({ id, kind: 'kill', types: [].concat(types), count, objective, journal });
const quest = (id, series, name, giver, giverNpc, level, minLevel, size, requires, blurb, opening, steps) => ({
  id, line: 'gate', giverNpc, level, size, name, series, kind: 'quest', points: size + 1, giver, requires, minLevel, blurb, opening, steps,
});

const MARKET = 'Market Day';
const FUSES = 'Short Fuses';
const YAVIEL = 'cas_thalindel_yaviel', MOLLY = 'cas_copperhold_molly';

const UNDERCAP_QUESTS = [
  quest('hollow-stump', MARKET, 'The Hollow Stump', 'Yaviel Softstep', YAVIEL, 23, 21, 2, [],
    'There is a bell ringing under the wood east of Thalindel. Yaviel Softstep has walked every yard of that wood, and there is nothing there to hang a bell in.',
    'Yaviel Softstep was sitting very still with one hand flat on the ground. I was told to wait. Then I felt it too, in the soles of my feet: eight strokes, slow, and a good way down.',
    [
      talk('ask', YAVIEL, 'Speak with Yaviel Softstep in Thalindel', [
        'There was a village. Mossbury. Human people, farmers, and very stubborn. When the wood sickened we told them to leave, and they said that it was harvest. By the time that we went back there was moss on the doors.',
        'I can find anything in this forest and I never found one of them. They did not go by the road. Now there is a stump across the Westway with a light in it, and a bell underneath, and last night I heard somebody calling the price of eggs.',
        'The ways between the halls are shut with toadstools, as thick as a hedge. They draw back when everybody in that hall is down, and not before.',
        'The small stout ones swing low and wide. Roll, or be elsewhere. And there is a toad in there. When he thumps the mud with both feet, go and stand against him. It is not nice, but it is dry.',
      ], 'The village of Mossbury would not leave the sick wood, and was never seen again. Yaviel Softstep has found a hollow stump east of the Westway with a light in it, and heard a bell underneath, and somebody selling eggs. Every hall down there is shut by a hedge of toadstools that draws back only when all its folk are down.'),
      visit('gate', 'undercap-gate', 'Find the Hollow Stump, in the old wood east of Thalindel',
        'It must have been the biggest tree in the forest. You could stable six horses in what is left. Someone has swept in front of it. There is a board beside the gate with the days of the week on it, and every one of them has been crossed out and MARKET written in.'),
      kill('caplings', 'capling', 6, 'Defeat 6 Capling Billmen',
        'The first one took off his hat to me. I had not expected that, and it was nearly the end of me, because then he put it back on and picked up the bill. They have the stalls all set out. There are eggs. They are made of chalk, and somebody has dusted them.'),
      kill('puffgut', 'puffgut', 1, 'Defeat Puffgut, the Bellows Toad, in his wallow',
        'At the back of the mud there is a smithy, with a hollow in the floor beside the forge that is exactly the size of a toad. When he had got tired of me he crawled over and sat in it and blew, twice, at the cold coals, and looked to see if there was anything.'),
      talk('back', YAVIEL, 'Return to Yaviel Softstep', [
        'Chalk eggs. Then it is not them. It is somebody being them.',
        'I have seen a young bird do it. It sits in an old nest, turning over an acorn. It does not know what it is doing and it is doing it as well as it can.',
        'I should like to know whether anybody has told them. Sit down a while. I am going to ask the Elder about a wedding, because I have just remembered that we were sent an invitation.',
      ], 'The folk of the Undercap are not the people of Mossbury. They are mushrooms, and they are keeping the village going as well as they know how, down to eggs made of chalk. Yaviel has remembered that Thalindel was once sent an invitation to a wedding there.'),
    ]),
  quest('moot-mossbury', MARKET, 'All Present', 'Yaviel Softstep', YAVIEL, 25, 23, 3, ['hollow-stump'],
    'Yaviel Softstep has found the invitation, ninety years late, and a list of everybody who lived in Mossbury. Somebody ought to take them the answer.',
    'Yaviel Softstep had a card in one hand, gone brown, with a pressed flower on it. It asked for the pleasure of the company of Thalindel. Nobody had ever written back.',
    [
      talk('ask', YAVIEL, 'Speak with Yaviel Softstep again', [
        'A girl called Amanita, and the smith\'s boy. It was to be the day after the first frost. There was no day after, for them.',
        'Something is wearing the dress. She has two knives for the cake, and she turns with them. When the red caps come up in a ring, you are either in there with her or you are a long way out. Do not be undecided.',
        'Past her is the Moot, under the roots of the great bole. Every village has a Reeve to keep the roll. That will be who rings the bell. When he lifts his hand to ring for last orders, get in under his elbow.',
        'Here are the names. All sixty-one. I do not know what you should do with them. I only think that somebody other than mushrooms should have read them out.',
      ], 'Amanita of Mossbury was to marry the smith\'s boy on the day after the first frost. What is wearing her dress keeps the Fairy Ring, and beyond her the Reeve holds the Moot and rings the bell. Yaviel has given me the names of everybody who lived there.'),
      kill('lampbearers', 'glowgill', 4, 'Defeat 4 Glowgill Lampbearers',
        'They light a lamp, and go on to the next one, and by the time that they have got to the end of the row the first has gone out. I watched one do it three times before it saw me. It held up the lantern to see my face, and I think that it was disappointed.'),
      kill('amanita', 'amanita', 1, 'Defeat Amanita, the Veiled Bride, in the Fairy Ring',
        'There are sixty chairs, in rows, with a hat on each. She asked me whether I was for the bride or for the groom. I said that I had come from Thalindel, with an answer, and that the answer was yes. She was so pleased that she dropped one of the knives. Then she wanted to dance.'),
      kill('bolete', 'bolete', 1, 'Defeat Grandfather Bolete in the Moot Under the Bole',
        'He was reading the roll. He said a name, and waited, and something in the hall said HERE, and he made a mark. I stood and waited until he had got to the end, which I think was the right thing to do. Then he asked what name I was, and looked down the list for it, and it was not there.'),
      visit('heart', 'undercap-heart', 'See what lies among the Sleeping Roots, beyond the Moot',
        'They are all there. The roots have grown round them, quite gently, the way that you would pull up a blanket, and there is a blue light over the water. They are holding hands. One of them is a big lad with a burnt thumb, and he has the end of his sleeve pulled over it so that nobody should worry. Every one has a mushroom growing by their head, with a hat on.', 14),
      talk('back', YAVIEL, 'Return to Yaviel Softstep', [
        'Did you read them? You do not have to tell me. I heard the bell stop, and then it rang once, which is for one o\'clock, or for thank you.',
        'They will be up again and sweeping by tonight. I do not mind it now. It is a kind thing to do for somebody, to keep their shop open. I only wish that they would sell better eggs.',
        'I am going to answer that card. I shall put it under the stump, where the post would go. You may take what he left you. He would want it worn on a Sunday.',
      ], 'The people of Mossbury are asleep in the roots, holding hands, and the mushrooms that grew there have been answering to their names for ninety years. The bell rang once after the Moot was over. Yaviel Softstep is going to write back to the invitation.'),
    ]),
];

const SQUIBWORKS_QUESTS = [
  quest('powder-door', FUSES, 'The Powder Door', 'Molly Lampwick', MOLLY, 33, 31, 2, [],
    'Copperhold paid the goblins for a hundred kegs of blasting powder. Molly Lampwick has had nine picture postcards and a bang.',
    'Molly Lampwick had nine postcards in a row along the shelf with the lamps. They were hand painted, and every one was of an explosion. She turned over the last of them for me. It said GETTING ON VERY WELL.',
    [
      talk('ask', MOLLY, 'Speak with Molly Lampwick in Copperhold', [
        'They are good powder men, goblins. We always buy from them. Plain black, no questions. Then last spring it starts to come pink. You cannot bring a roof down with pink. Berric lit one and it wrote his name.',
        'Now it has stopped coming at all. There is a door in the bank south of the road with our mark on it, crossed out. I can see a glow over the meadow from my window, and I know every light in this valley, and that is not one of mine.',
        'There are two big halls and a blast door after each. It goes up when the whole shift is down. That is goblin rules, and it is about the only rule they have, so they are strict.',
        'They had a boar to pull the cart. Kegtusk. He was there for the big bang, poor beast, and he still has the cart\'s load on him. He only goes one way when he goes. Be somewhere off to the side.',
      ], 'Copperhold\'s blasting powder began to come pink, and then it stopped. Molly Lampwick says that the goblins who make it have a mill behind a door in the bank south of the East Way, and that every hall is shut by a blast door that goes up only when the whole shift is down.'),
      visit('gate', 'squibworks-gate', 'Find the Powder Door, south of the road at Copperhold',
        'There is a notice. NO SMOKING. NO RUNNING. NO OPEN FLAMES. Under that somebody has written, in chalk, EXCEPT FOR WORK. There are handcarts, and a heap of empty kegs as high as a house, and a great many burnt sticks, all over the grass, as if it had been raining them.'),
      kill('sappers', 'squibsapper', 6, 'Defeat 6 Squibworks Sappers',
        'They wear a bowl on their heads, and when something goes off they all look at each other, and then they cheer. One of them dropped the fizzing thing and we both looked at it. He got behind me.'),
      kill('kegtusk', 'kegtusk', 1, 'Defeat Kegtusk, the Powder Boar, in his sty',
        'He has a good dry bed and a mountain of turnips and a picture of a field, painted on the wall at the height of a boar\'s eye. He never looked at me once. He was looking past me, all the time, to see where the noise was going to come from. When he lay down at last I found that I was whispering.'),
      talk('back', MOLLY, 'Return to Molly Lampwick', [
        'They painted him a field. Well. I suppose they would.',
        'So there is one hall more, and a range that they shoot down, and I have been sitting here adding it up. A hundred kegs paid for. Fifty more that they make for themselves. You could take the top off Copperbluff. What would anybody want with that much all in one place?',
        'I had another card this morning. Look. It is not a bang, this one. It is the moon, and there is a little cross on it.',
      ], 'The goblins have a hundred and fifty kegs of powder all in one place, and Molly Lampwick has had a tenth postcard. It is a picture of the moon with a cross on it.'),
    ]),
  quest('grand-finale', FUSES, 'The Grand Finale', 'Molly Lampwick', MOLLY, 35, 33, 3, ['powder-door'],
    'The goblins are going to let off one rocket, and it has Copperhold\'s whole order in it. Molly Lampwick would like somebody to have a word.',
    'Molly Lampwick had turned down every lamp in the shop, and was standing at the window. She said that you could see it better in the dark. There was something over the meadow that went green, and then gold, and a very small noise of people saying oh.',
    [
      talk('ask', MOLLY, 'Speak with Molly Lampwick again', [
        'Bangbottle. He has made our powder for thirty years. He came to my father\'s funeral, and he stood at the back, and let off one white one, and it did not make a sound. I did not know that you could do that.',
        'It is for the moon, this one. He means it. He has a shaft cut, and it is standing in there, as tall as a church. If it goes up, then very well. If it does not go up, then it goes off, and it is nine hundred yards from my bed.',
        'There is a lady who tests them. Madam Squib. She rides on them. If she sits down, get out of her way. Then there is him, in that suit. When it starts to whistle get right up against its legs. It lets go over the top of you.',
        'I do not want him hurt more than he has to be. I want the match. Bring me the match.',
      ], 'Bangbottle has put Copperhold\'s whole order of powder into one rocket, and means to send it to the moon. If it does not go up, it goes off, nine hundred yards from the town. Molly Lampwick wants me to stop him, and to bring her the match.'),
      kill('fireworkers', 'squibgunner', 5, 'Defeat 5 Squibworks Fireworkers',
        'One of them went wide and hit the roof, and it opened out into a flower, blue, with a gold middle. I said that it was very good. I could not help it. He took his hat off, and bowed, and the others were so jealous that two of them missed me altogether.'),
      kill('madamsquib', 'madamsquib', 1, 'Defeat Madam Squib on the Test Range',
        'There are marks all down the far wall, with dates, and every one is higher than the last. At the top there is a hole. She told me about the mountain. She said that you could see both seas, and that it was so quiet up there that she could hear her own ears, and that she had thought: I shall have to come back and tell somebody.'),
      kill('bangbottle', 'bangbottle', 1, 'Defeat Grand Fusemaster Bangbottle on the Launching Floor',
        'I asked him what would happen afterwards, if it worked. He had the suit halfway through a punch, and it stopped. He said that there had never been an afterwards in the plan. He thought about it for so long that the gauge went right round. I got in against its legs.'),
      visit('silo', 'squibworks-silo', 'Look at what is standing in the Moonshot, behind the launching floor',
        'It has been painted by everybody, and there is a handprint from each of them as far up as they could reach. There is a seat. It has a strap, and a cushion, and a tin with sandwiches in it, and beside it there is a second seat, a good deal larger, that would just about fit a boar.', 14),
      talk('back', MOLLY, 'Return to Molly Lampwick', [
        'Is that it? It is only a match. I do not know what I thought it would be.',
        'He will be up and about by tomorrow, and he has more matches. But he will have to do his sums again, with afterwards in them, and he is slow at sums. That is ten years. I shall be able to sleep, and he will be happy.',
        'I have written to say that we will take the pink. For holidays. Berric can go back to using a pick. You keep what he gave you. And come to the window, before you go. I think that one is for you.',
      ], 'I have brought Molly Lampwick the match. Bangbottle had never put an afterwards into the plan, and he will be a long time working one out. Copperhold will take the pink powder, for holidays. There was a white one over the meadow that night, and it did not make a sound.'),
    ]),
];

export const LOW_CAS_QUESTS = [...UNDERCAP_QUESTS, ...SQUIBWORKS_QUESTS];
