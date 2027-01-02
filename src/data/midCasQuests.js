/**
 * The quest lines of Casindora's two instances for hunters in their middle years, three quests each, one opening the next:
 *
 *   One Night Only      the Midnight Carnival, given by Tofi Barleybeard, who brews at Kragmor and sold them the ale
 *   To Be Continued     the Unwritten Tale, given by Naeris Dawnpetal, who keeps the gardens of Sylvaranth
 *
 * Between them they go to every hall and every boss of src/data/midCasDens.js. They are part of the gate line
 * (src/data/gateQuests.js); rewards come from level and size (src/data/questRewards.js).
 */
const talk = (id, npc, objective, lines, journal) => ({ id, kind: 'talk', npc, objective, lines, journal });
const visit = (id, spot, objective, journal, radius) => ({ id, kind: 'visit', spot, objective, journal, ...(radius ? { radius } : {}) });
const kill = (id, types, count, objective, journal) => ({ id, kind: 'kill', types: [].concat(types), count, objective, journal });
const quest = (id, series, name, giver, giverNpc, level, minLevel, size, requires, blurb, opening, steps) => ({
  id, line: 'gate', giverNpc, level, size, name, series, kind: 'quest', points: size + 1, giver, requires, minLevel, blurb, opening, steps,
});

const NIGHT = 'One Night Only';
const TALE = 'To Be Continued';
const TOFI = 'cas_kragmor_tofi', NAERIS = 'cas_sylvaranth_naeris';

const CARNIVAL_QUESTS = [
  quest('admit-one', NIGHT, 'Admit One', 'Tofi Barleybeard', TOFI, 58, 55, 2, [],
    'Tofi Barleybeard sold six barrels to a fair at Highmead and has not been paid. He would let it go, but he can still hear them drinking it.',
    'Tofi Barleybeard was standing at the door of the brewhouse with a hand behind one ear. There was a barrel organ playing, somewhere down towards Highmead. He said that it had been playing that tune when he was forty. He is a hundred and ten.',
    [
      talk('ask', TOFI, 'Speak with Tofi Barleybeard in Kragmor', [
        'One night only, it said. I took them down six of the brown and they said to come round after the show. I sat on a wall. There was a great cheer, and all the lamps went out, and I was sitting on a wall in a field.',
        'I thought that they had done a flit. Then the next spring I am going by, and there is a bit of canvas standing up in the grass, and a gate in it, and a light. And I can hear them calling for another barrel.',
        'I have not gone in. I do not mind telling you why. I went to go in, and a fellow in a mask held the rope up for me and he said, good evening Mister Barleybeard, we have kept your seat.',
        'If you are going, mind the big fellow with the barbell. He used to let the children swing on his arms. And when he goes and stands at that machine with the bell, do not be anywhere along the front of it.',
      ], 'A fair came to Highmead for one night, sixty years ago, and Tofi Barleybeard sold it six barrels of ale. It went out like a lamp, with everybody in it. Now there is a torn tent in the meadow with a gate in it and the organ still playing. Each act is roped off until all of its company are down.'),
      visit('gate', 'carnival-gate', "Find the Torn Tent, south of Highmead Crossing",
        "It is only the corner of a tent, as if the rest of it had been folded away somewhere. Red and cream, once. There is a ticket booth with the shutter down and the lamp lit, and on the counter is a roll of tickets, a saucer for the pennies, and one ticket already torn off with my name on it."),
      kill('clowns', 'malletclown', 8, 'Defeat 8 Midnight Clowns',
        'They laugh before they hit you. After the third I found that I had begun to laugh too, a moment early, in the right place. I stopped and counted to ten and ate an apple. I would advise anybody to take an apple.'),
      kill('strongman', 'strongman', 1, 'Defeat the Great Bolo at the High Striker',
        'He shook my hand when it was over, or I thought that he was going to, and he only turned it over and looked at my arm, and nodded. All along the back of the pitch there are pictures of him with children hanging off his arms. In the last one he is looking at somebody out of the frame, and he is not smiling.'),
      talk('back', TOFI, 'Return to Tofi Barleybeard', [
        'Bolo. That was him. He carried all six in at once, two under each arm, and I said, what about the other two, and he said, give them here in my teeth.',
        'Was he well? No. No, it is a silly question.',
        'You have a look at that ticket of yours. Does it say anywhere what time it finishes? They always used to say what time it finished. People had cows to get home to.',
      ], 'Bolo, the strong man, was always kind to children, and it was after he had met somebody stronger that he asked the Ringmaster for one more night. Tofi wants to know what time it says on the ticket that the show will finish. There is no time on the ticket.'),
    ]),
  quest('round-and-round', NIGHT, 'Round and Round', 'Tofi Barleybeard', TOFI, 59, 57, 2, ['admit-one'],
    'There were children at that fair, and a horse that went round, and a lady in a box who told fortunes for a penny. Tofi Barleybeard had his told, and never told anybody what it said.',
    'Tofi Barleybeard had a card in his hand, very old and soft. He had had it in his hat for sixty years. He said that he had been thinking that I had better see it.',
    [
      talk('ask', TOFI, 'Speak with Tofi Barleybeard again', [
        'I had my fortune, you know. While I was waiting. I put in a penny and she gave me this. Read it. YOU WILL BE LATE, AND IT WILL SAVE YOU. I had gone back for my hat.',
        'She is not a person. She is a machine, there is a handle. But she looked at me, and she had another card behind it, and she put that one back.',
        'You have to go by the roundabout to get to her. There is one horse short on it. He is the one that you have got to mind. When the tune changes he goes right round the floor, and you want to be stepping in behind where he has just been.',
        'I should like to know what the other card was. If it is all the same to her.',
      ], 'The Penny Seer told Tofi that he would be late and that it would save him. He went back for his hat, and the lamps went out while he was sitting on the wall. She had another card, and did not give it to him.'),
      kill('dapplegrin', 'dapplegrin', 1, 'Defeat Dapplegrin, the Runaway, at the Gilded Roundabout',
        "There is one brass pole on the roundabout with nothing on it, and a ring of bare boards below, worn into a groove. It goes all the way round the hall. At one place there is a mark where he stopped, I think once, and stood facing the door."),
      kill('bears', 'dancingbear', 3, 'Defeat 3 Dancing Bears',
        'They dance very well. It is a slow sort of a waltz. I could not hear any music, and then for a moment I thought that I could, and I took care not to listen after that.'),
      kill('pennyseer', 'pennyseer', 1, 'Defeat Madame Ninepence in the Penny Arcade',
        'When the lights had gone out in the cabinet there was a click, and a card came out of the slot. I had not put in a penny. It had Tofi\'s name on it. It said: YOU ARE THE ONLY ONE WHO GOT HOME. I HAVE BEEN SO PLEASED ABOUT IT.'),
      talk('back', TOFI, 'Return to Tofi Barleybeard', [
        'Oh.',
        'Give me a minute. I have got something in my eye. It is the hops.',
        'I have been sixty years thinking that it would be something dreadful. And all that time she has been sat in there being pleased. Well. Somebody has got to go and stop that clock.',
      ], 'The other card said that Tofi was the only one who got home, and that she had been so pleased about it. Somebody ought to stop the clock.'),
    ]),
  quest('the-last-house', NIGHT, 'The Last House', 'Tofi Barleybeard', TOFI, 60, 58, 3, ['round-and-round'],
    'The Farrows are still in the air and the Ringmaster still has the paper. Tofi Barleybeard has drawn up an account for six barrels, with sixty years of interest, and he wants it delivered.',
    'Tofi Barleybeard had written it out properly, with a ruler. Six barrels best brown. Sixty years. At the foot of it, where the sum should have been, he had put: PAID IN FULL, GO HOME.',
    [
      talk('ask', TOFI, 'Speak with Tofi Barleybeard a last time', [
        'The Farrows, they were on last but one. He threw and she flew. There was a big breath from the whole tent, and that was when the lamps went. So I have always thought, she never came down.',
        'If she goes up where you cannot see her, do not stand there looking for her. And there are the clubs.',
        'Then it is him. I do not think that he is a bad man. He asked for a full house, and somebody gave him one. When he does the hoops, every other one is alight, and then it is the others. You have got to keep changing your mind.',
        'Give him this. I have thought about what I want for it, and that is what I want.',
      ], 'The lamps went out when Tumble Farrow was in the air, and she has never come down. The Ringmaster has the contract. I am to give him Tofi\'s account for the ale, marked paid in full.'),
      kill('knives', 'knifethrower', 4, 'Defeat 4 Blindfold Knife-Throwers',
        'The last of them had a board set up at the back with the shape of somebody on it in knife marks, arms out, very neat and close. There was an apple on the shelf beside it, and it was fresh.'),
      kill('farrows', 'farrows', 1, 'Defeat Tick and Tumble, the Flying Farrows, under the High Wire',
        'She came down. He was under her. I do not know how to put it any better than that. They stood there holding on to each other and laughing, out of breath, and then they both looked up at the wire, and I think that they had forgotten that I was there.'),
      kill('ringmaster', 'ringmaster', 1, 'Defeat Mister Midnight, the Ringmaster, in the Big Top',
        'Every seat is taken. They are painted on, row above row, right up into the dark, and every one of them is clapping. He bowed to them, and to me. Then he took the hat off, and the mask, and there was quite an ordinary tired man under it, and he asked me what time it was.'),
      visit('wagon', 'carnival-wagon', "Look for the contract in the Ringmaster's Wagon, behind the Big Top",
        "It is in a frame on the wall, over the bed. ONE NIGHT ONLY. His name is at the bottom with a flourish, and there is another name next to it that I could not make myself read. I put Tofi's account in the frame on top of it. It fits exactly. The clock on the shelf was stopped at midnight, and when I had shut the glass it said one minute past.", 12),
      talk('back', TOFI, 'Return to Tofi Barleybeard', [
        'It stopped. About an hour ago. I was mashing, and I thought that I had gone deaf.',
        'And then it started again, I know. I heard it. But it was a different tune. I have not heard that one since I was a lad. They always used to play it when it was time to go home.',
        'You keep what he gave you. I have tapped a barrel. It is the brown. I laid it down the year of the fair, and I have never cared to open it until today.',
      ], "The Ringmaster asked me what time it was. Tofi's account is in the frame on top of the contract, and the clock in the wagon says one minute past midnight. The organ has gone back to playing, but it is the tune for going home."),
    ]),
];

const STORYBOOK_QUESTS = [
  quest('open-book', TALE, 'The Open Book', 'Naeris Dawnpetal', NAERIS, 68, 65, 2, [],
    'Naeris Dawnpetal went to plant bluebells in the wood south of Sylvaranth, and the first tree that she leaned on folded flat.',
    'Naeris Dawnpetal had a leaf on the palm of her hand. It was quite the right shape, and it was paper. On the back of it, in very small writing, it said: leaf.',
    [
      talk('ask', NAERIS, 'Speak with Naeris Dawnpetal in the gardens of Sylvaranth', [
        'I have known that wood for three hundred years. There is a clearing in it that I had never seen, and a book lying in the grass, open. It is about as big as the council hall. All the trees round the edge of it are cut out with scissors.',
        'I turned over a stone. There was nothing underneath, not earth, not even dark. It had not been thought of. It was only white.',
        'There is a doorway standing up in the middle of the page, as they do in the books that one gives to children. I looked in. It says ONCE UPON A TIME, and then it goes on for quite a while, and I do not think that anybody is holding the pen.',
        'The ways between the chapters are sealed with wax. A seal breaks when everybody in that chapter has been dealt with. And there is a knight. If he takes hold of the edge of the floor, dear, go round behind him.',
      ], 'There is an enormous book lying open in the wood south of Sylvaranth, and the wood around it is turning into paper. Naeris turned over a stone and there was nothing under it, because nobody had thought of it. There is a way in. Each chapter is sealed with wax until everybody in it is down.'),
      visit('gate', 'storybook-gate', 'Find the Open Book, in the wood south of Sylvaranth',
        'You walk up on to it over the edge of the cover, and the page gives a little, like a floor laid on sand. The writing is as big as I am. I followed a line of it to see where it went. It said that somebody was walking along a line of writing to see where it went, and I got off.'),
      kill('hares', 'marginhare', 8, 'Defeat 8 Marginal Hares',
        'They blow a horn when they have got you. I had always thought that it was rather unfair, hunting hares. I still think so, and I have now seen it from both sides.'),
      kill('foldedknight', 'foldedknight', 1, 'Defeat Sir Crease, the Folded Knight, in the Folded Keep',
        'He saluted first. When he fell he came undone, one crease after another, until he was only a very large sheet of paper lying on the floor. There is a note on it in pencil, in the corner. It says: GIVE HIM SOMETHING TO DO.'),
      talk('back', NAERIS, 'Return to Naeris Dawnpetal', [
        'In pencil. So they meant to come back to it.',
        'I do that. I put in a stick with a label on it, where something is going to go. And then it is another year, and there is the stick.',
        'Did it seem to you that he was sad? I do not know why I ask. He was a piece of paper. Sit down for a moment. I want to go and look at a flower bed that I have been meaning to see to.',
      ], 'Sir Crease was the hero of the Tale, and had nothing written for him to do. Naeris Dawnpetal knows about leaving a stick with a label on it where something is going to go.'),
    ]),
  quest('chapter-four', TALE, 'The Trouble with Chapter Four', 'Naeris Dawnpetal', NAERIS, 69, 67, 2, ['open-book'],
    'The paper has got as far as the brook. Naeris Dawnpetal has been reading what came off the trees, in order, and there is a chapter with a hole in it.',
    'Naeris Dawnpetal had pegged them all out on a washing line: leaves, dozens of them, with a word on each. She had got most of a page together. In the middle of the line there were nine pegs in a row with nothing on them.',
    [
      talk('ask', NAERIS, 'Speak with Naeris Dawnpetal again', [
        'It begins very well. There is a knight, and a castle, and a river. And then somebody has knocked over the ink. There was a whole village, I think, and you can read the first half of one person\'s name.',
        'What was spilt has got up and is walking about. If it folds itself in half, then whatever falls on one side of it will fall on the other, too. Stand on the crease. But not for long.',
        'After that there is a Queen. She is the wicked one. I have read every word that there is about her and she does not do anything wicked. It only says so, three times, and it is underlined.',
        'I should like you to be polite to her, if there is time. You will have to fight her anyway. That is how that sort of chapter goes.',
      ], 'The ink was spilt over chapter four, and the people in it were lost. What was spilt has got up. Beyond it is the Queen, who was put in to be wicked, and nobody ever wrote down what she did.'),
      kill('inkblot', 'inkblot', 1, 'Defeat the Blot in the Spill',
        'Just at the end it held still, and there was a face in it. It was an old man with a hat on, and it was very good, every line, and he looked surprised, and pleased. Then it ran. It tried again, twice, before it was all gone into the floor.'),
      kill('scribes', 'inkscribe', 5, 'Defeat 5 Blotted Scribes',
        'I looked over the shoulder of one to see what he had put. It was me, as far as the elbows. He had got my boots wrong.'),
      kill('paperqueen', 'paperqueen', 1, 'Defeat Vellora, the Paper Queen, in the Paper Court',
        'I was polite. I said that I was sorry, and that I did not know what she was supposed to have done. She said that nor did she. She said it was a great relief to have it said out loud. Then she asked if I would prefer black or white.'),
      talk('back', NAERIS, 'Return to Naeris Dawnpetal', [
        'I had a letter to write once, and I was three hundred years about it. I told everybody that I was busy. One can be, you know. There is always weeding.',
        'It is a dreadful thing to do to people, to begin them and then not go on.',
        'There is one chapter more, and then the writing stops in the middle of a line. I have turned it over and looked on the back. I am afraid that you will have to go and see who is there.',
      ], 'The Blot has been trying to draw the people that it drowned. The Queen was glad to have it said aloud that she never did anything. The Tale stops one chapter further on, in the middle of a line, and somebody is there.'),
    ]),
  quest('the-end', TALE, 'The End', 'Naeris Dawnpetal', NAERIS, 70, 68, 3, ['chapter-four'],
    'The paper has reached the gardens. Naeris Dawnpetal has folded something, rather badly, and she wants it taken to the last page.',
    'Naeris Dawnpetal was sitting on the edge of a flower bed. Half of the roses had gone white, and rustled. She was folding a piece of paper with her tongue between her teeth, and it was not going well.',
    [
      talk('ask', NAERIS, 'Speak with Naeris Dawnpetal a last time', [
        'Somebody has folded nine hundred and ninety-nine cranes out of the last chapter. They are all one animal now. When they come at you in lines, there is always a gap. Be in the gap.',
        'You get a wish, for a thousand. I have only ever made flowers. This is meant to be a crane. I know that it looks like a boat. Will you put it with the others?',
        'And then there is the one at the desk. I have thought about what I would want somebody to say to me. I think I would only want to be told that it did not have to be good. It just had to have an end.',
        'They will try to put a full stop on you. I should move, if I were you.',
      ], 'Naeris has folded a crane, or a boat, to make up the thousand. At the desk on the last page is whoever began all this, and could not finish. She thinks that they ought to be told that it need not be good, and only needs an end.'),
      kill('snails', 'joustsnail', 3, 'Defeat 3 Jousting Snails',
        'I won. I should like it written down somewhere that I won. It went on for so long that by the end we had both sat down for a while in the middle.'),
      kill('cranewyrm', 'cranewyrm', 1, 'Defeat Thousandfold, the Paper Wyrm, in the Paper Sky',
        'When it had come down I put Naeris\'s crane beside its head. It looked at it for a good while, with one eye and then the other. It looks very like a boat. Then every single fold of it took off at once, and went round the ceiling, and out.'),
      kill('unfinished', 'unfinished', 1, 'Defeat the Unfinished Author on the Last Page',
        'They kept asking me what happens next. I said that I did not know. They said, but what would you LIKE to happen, and I had to stop and think about it, and I very nearly had a full stop on my head. I told them what Naeris said. They put the quill down. It was quite a small voice. They said: oh. Is that allowed?'),
      visit('well', 'storybook-well', 'See what is written by the Inkwell, beyond the desk',
        'There is a sheet of paper on the edge of the well with the ink still wet. The knight has a horse in it, and a sister. The old man with the hat is asleep outside his own front door. The Queen has been let off. It is not very good. It goes on a bit, and there are a great many cranes. At the bottom, quite firmly, it says THE END. And under that, smaller: (for now).', 13),
      talk('back', NAERIS, 'Return to Naeris Dawnpetal', [
        'Look. Look at that. It is a real one, it has greenfly on it.',
        'I know that it will all be there again tomorrow. You cannot finish a thing like that only once. But they know how it is done, now, and that is most of it.',
        'I have taken all of the sticks out of the empty bed, by the way. I have put in beans. I have always wanted to grow beans, and nobody has ever asked me why there are none.',
      ], 'The Author asked whether it was allowed, and wrote an end. It is not very good, and it is finished. The roses at Sylvaranth have greenfly on them again, and Naeris Dawnpetal has planted beans.'),
    ]),
];

export const MID_QUESTS = [...CARNIVAL_QUESTS, ...STORYBOOK_QUESTS];
