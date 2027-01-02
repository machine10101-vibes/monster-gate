/**
 * The quest lines of Gidra's three raids, three quests each, one opening the next. All three are given at the camp behind
 * Hydra's Landing (src/world/gidraCamp.js), and any of them can be taken first:
 *
 *   The Colour of Nothing    the Prism Vault, given by Odalys Wren, who is drawing the chart
 *   A Visitor                the Jade Court, given by Lanying Marsh, who came to sell tea
 *   Fifth Voice              the Bone Choir, given by Hob Marlow, cook of the Ninth Wave
 *
 * Between them they go to every boss of src/data/gidraBosses.js. They are for a hunter at the end of the road, with nine others. They are
 * part of the gate line (src/data/gateQuests.js); rewards come from level and size (src/data/questRewards.js).
 */
const talk = (id, npc, objective, lines, journal) => ({ id, kind: 'talk', npc, objective, lines, journal });
const visit = (id, spot, objective, journal, radius) => ({ id, kind: 'visit', spot, objective, journal, ...(radius ? { radius } : {}) });
const kill = (id, types, count, objective, journal) => ({ id, kind: 'kill', types: [].concat(types), count, objective, journal });
const quest = (id, series, name, giver, giverNpc, level, minLevel, size, requires, blurb, opening, steps) => ({
  id, line: 'gate', giverNpc, level, size, name, series, kind: 'quest', points: size + 2, giver, requires, minLevel, blurb, opening, steps,
});

const LIGHT = 'The Colour of Nothing', TEA = 'A Visitor', SONG = 'Fifth Voice';
const ODALYS = 'gidra_odalys', LANYING = 'gidra_lanying', HOB = 'gidra_hob';

const PRISM_QUESTS = [
  quest('cracked-brow', LIGHT, 'The Cracked Brow', 'Odalys Wren', ODALYS, 97, 92, 3, [],
    "Odalys Wren has drawn the north-west of Gidra four times, and each time the same hill has had its eyes in a different place.",
    'Odalys Wren had four sheets pinned to the table with crab claws. They were all of one hill, all very neat, and she had put a ruler across them. She asked me whether I would say that it looked more surprised in the third.',
    [
      talk('ask', ODALYS, "Speak with Odalys Wren at the camp behind Hydra's Landing", [
        'You have seen the shape of this place on the chart. Four necks. Everybody laughs at that and then they go quiet. I have measured the north-west one. It has a brow. It has two ridges over two hollows. I make it a little under a mile from chin to crown.',
        'Since we landed, a crack has opened down the middle of the forehead, and there is light coming out of it. I held a sheet of white paper up in it, and I have never seen a white like that, and when I took the paper home it was seven stripes.',
        'I think that it is asleep. And I think that what is in there is what it is dreaming. I do not say that to people who have not climbed up on to it themselves.',
        'Do not go by yourself. Ten, at the very least, and somebody among you who can mend people. The halls lie round the middle like the cells of a comb, and a wall of glass stands in each way until all of that hall is down.',
      ], "The north-west head of Gidra has a crack in its brow with light coming out, and Odalys Wren believes that the halls inside are what it is dreaming. It is no place for one party: she says ten hunters at the least. The ways between the halls are shut by walls of glass until each hall is clear."),
      visit('gate', 'prismvault-gate', 'Climb to the Cracked Brow, in the north-west of Gidra',
        'It does have eyes. They are shut. Somebody has set one of the red gates right in the crack, or else it grew there, and there is crystal coming out on both sides of it in every colour. I put my hand flat on the rock beside it, and after a good while I felt it breathe in.'),
      kill('sentries', 'prismguard', 8, 'Defeat 8 Prism Sentries in the Prism Vault',
        'They were all facing outward. I got round behind one, and it was quite hollow. The whole of it is only a front.'),
      kill('hound', 'splithound', 1, 'Defeat Glint, the Split Hound, in the Kennel of Halves',
        'One head lay down a moment before the other. The blue one waited, and looked at the pink one until it had put its chin down as well.'),
      kill('geodeback', 'geodeback', 1, 'Defeat Old Geodeback in the Quiet Quarry',
        'One of the geodes on his back was a tin button. I have no idea where he found it. He had put it right at the top.'),
      talk('back', ODALYS, 'Return to Odalys Wren', [
        'A button. There you are, then. Nobody has been on this rock before us, and there is a button.',
        'Glass where there ought to be bone, and a dog with two minds that does not know it. Do you see what it is doing? It has heard that there is such a thing as light, and it is trying to think what that would be like.',
        'I had better begin a fifth sheet. It has raised one eyebrow.',
      ], 'Odalys Wren thinks that the sleeping head has only ever been told about light, and is trying to work out what it is. The halls go on round to the middle.'),
    ]),
  quest('seven-stripes', LIGHT, 'Seven Stripes', 'Odalys Wren', ODALYS, 98, 94, 3, ['cracked-brow'],
    'The sheet of paper that Odalys Wren held up to the light has gone on changing in her map case, and she wants to know who is looking at whom.',
    "Odalys Wren had put the paper in a box with a lid, and the box inside another box. There was a bright line all round the edge of both lids. She said that she had been sitting with her back to it and could tell.",
    [
      talk('ask', ODALYS, 'Speak with Odalys Wren again', [
        'I took the lid off this morning to look at it, and it was showing me the inside of the lid. Upside down. It is not a piece of paper any more, it is what it looks like to be looked at.',
        'There is somebody in there with lenses. He is hunting for something. I should very much like him not to find this camp through the other end of one.',
        'And past him there is a moth, which I have to say I am sorry about, because I am fond of moths. And a thing in a mirror. If that one bows to you, bow back, and then move. It does everything twice.',
      ], 'The paper that Odalys held up to the light of the Vault has begun to look back. There is a giant in there with a lens, looking for something; a great moth of glass; and something that lives in mirrors and does everything twice.'),
      kill('callers', 'lightcaller', 6, 'Defeat 6 Callers of Colours',
        'The last of them said one to me before it went out. I have been trying to think how I would tell anybody what it was. It was a little like the sound of somebody putting down a heavy bag.'),
      kill('shards', 'shardling', 12, 'Defeat 12 Shardlings',
        'They go off like a dropped tray. I had got to eleven before I noticed that we were all hitting them in time, and that it was very nearly a tune.'),
      kill('lens', 'lensbearer', 1, 'Defeat the Lensbearer in the Hall of Lenses',
        'I looked through the big one, afterwards, where he had been pointing it. A long way off and very small there was a child looking up with a hand over its eyes. I think that it may have been the first time that anybody did.'),
      kill('moth', 'glasswing', 1, 'Defeat Ysolune Glasswing in the Lamp Loft',
        'I had a candle end in my pocket, so I lit it, and stood it on the floor for her. She put her face right down beside it. Then she folded up.'),
      kill('echo', 'hollowecho', 1, 'Defeat the Hollow Echo in the Gallery of Mirrors',
        'When it was broken there was still somebody standing in the glass where I was, and a moment after I had gone I looked back, and they were only just turning to go.'),
      talk('back', ODALYS, 'Return to Odalys Wren', [
        'With its hand over its eyes. Oh, that is good. You have to have a hand first, and then you have to have a sun.',
        'It is trying to remember something that has not happened to it. That is what he has been looking for. Poor man, no wonder that he could not find it.',
        'I have burnt the paper. It was quite polite about it. It went up in seven different flames and there was no ash.',
      ], 'The Lensbearer has been looking for the first time that anybody ever saw the sun. The Head has never seen it, and so it is always just to one side. What is left is the middle of the Vault.'),
    ]),
  quest('the-light-comes-apart', LIGHT, 'The Light Comes Apart', 'Odalys Wren', ODALYS, 99, 95, 4, ['seven-stripes'],
    'The crack in the brow is a yard wider than it was. Odalys Wren would like to know what happens to everybody who is standing on it if the thing wakes up.',
    "Odalys Wren was not drawing. I had not seen that before. She had walked up to the brow in the night, by herself, and she had stood there and read it the shipping news.",
    [
      talk('ask', ODALYS, 'Speak with Odalys Wren a last time', [
        'It likes it. The crack goes quiet when I read. I did it all, the tides and everything.',
        'But it is dreaming harder than it was, and there is a dragon in the middle. That will be what it thinks it looks like. It is going to be beautiful, and I do not want you to stand there. They all stand there.',
        'When she puts up her head and it starts to come apart, it falls in front of her. All seven, one side to the other. So be behind her, and close, because there is a ring of it afterwards.',
        'If it wakes up cross then I do not know what becomes of us. I would like somebody to go and see that it has had a nice dream.',
      ], 'Odalys has been reading aloud to the sleeping head, and it seems to like it. In the middle of the Vault is the dream that it has of itself. When the light comes apart it falls in front of her, all seven colours from one side to the other: I am to be behind her and close in.'),
      kill('geodons', 'geodon', 4, 'Defeat 4 Geode Breakers',
        'The last one stood up straight to show me the inside of his chest. It was lovely. I said so, and he was still looking pleased when he fell over.'),
      kill('worm', 'veinworm', 1, 'Defeat Veinmaw, the Seam Worm, in the Seam',
        'It had eaten a tunnel the whole way round the heart of the place and met its own tail. I think that it had been following itself for some while, and getting hungrier.'),
      kill('candles', 'candelabrum', 1, 'Defeat the Thousand-Light in the Chandlery',
        'There is a table laid in the corner for a great many people. Every place has a card with a name on it. They are all the same name, and it is only a very careful drawing of what a name might look like.'),
      kill('vaelith', 'vaelith', 1, 'Defeat Vaelith, the Dream of the First Head',
        'I stood there. Odalys said that I would. It was all ten of us. She looked down at us from the top of all that violet glass, and her eyes were shut. At the end she opened them. They were quite an ordinary brown.'),
      visit('heart', 'prismvault-heart', 'Stand in the Dreaming Facet, where she was',
        'There is one place on the floor where all the colours run back together, and if you stand in it there is no colour on you at all. It was warm. I stayed for a bit. It was exactly like sitting against a wall in April, and I said so, out loud, in case it was any use to anybody.', 30),
      talk('back', ODALYS, 'Return to Odalys Wren', [
        'Brown.',
        'I was up there. About noon. The crack shut until it was only as wide as my hand, and the whole brow went smooth. I mean it stopped frowning. I had never realised that it was frowning, I have been putting it down to weather.',
        'And it turned over. Did you feel that? They will have felt it at the Landing, we lost a teapot.',
        'I will have to draw it all again. I do not mind. Look, I have got it smiling.',
      ], 'The First Head has stopped frowning and turned over in its sleep. It has been told what the sun is like, by somebody who had sat in it. Odalys Wren has begun her chart again from the beginning.'),
    ]),
];

const JADE_QUESTS = [
  quest('up-the-stair', TEA, 'Up the Stair', 'Lanying Marsh', LANYING, 97, 92, 3, [],
    'Lanying Marsh came to Gidra with nine chests of tea and nobody to sell it to. Then she found a flight of steps with a lion on either side.',
    'Lanying Marsh had laid a cloth on a crate and put out two cups. She had brushed her coat. She told me that she had been in trade for thirty years, and had never in her life been turned away from a door by a dog.',
    [
      talk('ask', LANYING, "Speak with Lanying Marsh at the camp behind Hydra's Landing", [
        'I say to myself, where there is a stair there is a house. So I go up. It is a very good stair, until the eleventh step, and then it is a good stair with pieces missing. And still it goes up. There are lanterns lit. Somebody is trimming those wicks.',
        'I knock. I have my card. A big green lion looks at me, and he has got a pearl as big as a cartwheel, and he puts his foot on it. And all along the wall behind him they are standing in rows, with the white feathers, and one says: pass.',
        'I have not got a pass. I ask who gives out the passes. He says that there has never been any occasion to.',
        'In a house like that there is a master, and he has no idea what goes on at his own gate. They never do. You will need to be ten or more, and go in as if you were expected. Each court has gates that stay barred until everybody in it has been seen to.',
      ], 'Lanying Marsh was turned away from the gate of a great court above the clouds for want of a pass, and nobody there has ever issued one. She is sure that the master of the house does not know. I am to go with nine others at least. Each court is barred until it has been cleared.'),
      visit('gate', 'jadecourt-gate', 'Find the Cloud Stair, among the Jade Pillars of Gidra',
        'There is a red gate house on the grass with nothing behind it but the bottom of a stair. The stair goes up. You can count the steps until about the twentieth, and there is cloud then, and a small warm light a good way above it, and another one above that.'),
      kill('halberds', 'jadehalberd', 8, 'Defeat 8 Jade Halberdiers in the Jade Court',
        'I did ask. He stopped with the halberd up in the air and he thought about it. He said that it was a very irregular question and he would have to refer it. Then he remembered what he had been doing.'),
      kill('lion', 'thresholdlion', 1, 'Defeat Old Threshold, the Gate Lion',
        'The pearl had got away down the steps. So I went and fetched it back, and I put it by his paw. He looked at me. I had never really seen a lion be ashamed of himself.'),
      kill('kettle', 'brotherkettle', 1, 'Defeat Brother Kettle in the House of Nine Cups',
        'He poured me a cup, at the end. It was the fourth. He said that it was the one for peace of mind, and he was so sorry to have been such a time about it.'),
      talk('back', LANYING, 'Return to Lanying Marsh', [
        'He poured you the fourth? Sit. Sit down. Do you know what that is? It is two thousand years old, and somebody has been keeping it warm.',
        'What did it taste of?',
        'Yes. It would. I have a chest of that here and I have been wondering why it did not sell.',
      ], 'Brother Kettle poured out the fourth cup, which nobody has ever been given. Lanying Marsh says that there are still a great many people between her and the master of the house.'),
    ]),
  quest('the-proper-form', TEA, 'The Proper Form', 'Lanying Marsh', LANYING, 98, 94, 3, ['up-the-stair'],
    "Lanying Marsh has written a letter of introduction, and sealed it, and she has found out that there is a carp who is waiting for very much the same thing.",
    'Lanying Marsh had written it with a brush, and it was beautiful. She had signed it with four different names so that it should look as if there had been a meeting.',
    [
      talk('ask', LANYING, 'Speak with Lanying Marsh again', [
        'This is to certify. You see? It does not say what. I have left room. In an office it is best not to put a person on the spot.',
        'A novice ran down here last night, a little thin one, crying. He says the bell wakes them. Not the ringing of it. It comes round the beds. I gave him some biscuits.',
        'He told me who there is. There is a lady who dances, and she was hurt once by somebody who looked when he had said that he would not. And an empress, in the pond, who climbed up the falls and was never made into a dragon, because nobody came with the paper.',
        'Now, that I can do something about. Give her this one. It says: APPROVED.',
      ], 'Lanying Marsh is giving me papers. The Abbot is a bell, and goes round at night waking the novices himself. There is a dancer, and a carp who climbed the falls and has been waiting ever since for somebody to come and make her a dragon.'),
      kill('novices', 'incensenovice', 6, 'Defeat 6 Incense Novices',
        'One of them had it written on his sleeve, the word that he could never remember. He had written it there himself. It said: compassion.'),
      kill('puppies', 'liondog', 8, 'Defeat 8 Lion-Dogs',
        'They sit down and look at you first. Nobody had told me about that. They go back to being stone ones, with their heads on their paws, and I have been telling myself that they are only asleep.'),
      kill('crane', 'whitefeather', 1, 'Defeat Lady Whitefeather, the Crane Dancer',
        'When her mask came off I shut my eyes. All ten of us did. There was a good long quiet, and then something like a hand, very light, on the top of my head. When I looked there was only one feather, standing up by itself on the floor.'),
      kill('bell', 'greatbell', 1, 'Defeat Abbot Greatbell in the Bell Court',
        'He asked me if it was morning. I said that it was. He said that he would just sit down for a minute, in that case.'),
      kill('koi', 'koiempress', 1, 'Defeat the Koi Empress in the Lotus Water',
        'I held it up for her to read. She went over it twice. She asked me whether it was the original, and I said yes. I do not know what became of her after that, I was too wet. But there was something long and gold up over the lanterns, and it was going up.'),
      talk('back', LANYING, 'Return to Lanying Marsh', [
        'And she took it! Naturally. It was a very good seal. It is off a jar of plums.',
        'People will wait for a thing like that for a thousand years, and do you know, it costs nothing. You only have to tell somebody that they have done it.',
        'I am going to need more paper. That one on the parade ground has got eight thousand men to be told.',
      ], 'The Koi Empress has her paper, and she has gone up over the lanterns. It was signed by nobody and sealed with the lid of a jar of plums. Somebody has still to tell the General that his war is over.'),
    ]),
  quest('a-visitor', TEA, 'A Visitor', 'Lanying Marsh', LANYING, 99, 95, 4, ['the-proper-form'],
    'The master of the Jade Court goes round every evening and lights all of his lamps, in case somebody should come. Lanying Marsh has packed a basket.',
    'Lanying Marsh had the good teapot wrapped up in her other coat. She had been told that there was a throne at the top of everything, above the clouds, and that the second seat beside it had never been sat in. She said that it was the saddest thing that she had ever heard about a chair.',
    [
      talk('ask', LANYING, 'Speak with Lanying Marsh a last time', [
        'I have asked the little novice. The master is a dragon, and very kind, and everybody is afraid of him because he is so careful.',
        'He goes round and looks at each lamp. He says good evening. And nobody in the whole house has ever said it back, because it is not in the orders.',
        'He dreamed the roads, and the gates, and the people to keep the gates. And then he could not dream anybody who would come in by them. How would he? He would have to be surprised.',
        'He will fight you. It is what one does with a stranger in the throne room. When he goes round you with that river, do not stay in the middle to admire it. Where he began, that is where it opens first. Go out there.',
        'And then tell him that I am downstairs. Say that I have brought the tea.',
      ], 'The Second Head dreams of a perfect country, and has never been able to dream a visitor, because a visitor is somebody you do not expect. When the river closes round me I am to go out over the place where it began. I am to tell him that there is somebody downstairs with the tea.'),
      kill('doors', 'doorguardian', 4, 'Defeat 4 Door Guardians',
        'There is another of him painted on the door that he was standing in front of, and the painted one was looking the other way.'),
      kill('general', 'ninefold', 1, 'Defeat General Ninefold on the Parade of the Ninefold',
        'I gave him the paper, and he read it, and had it read again, and asked for the date. Then he turned round to all those thousands of them along the walls, and he did not shout it. He said it in quite a low voice. I heard it go back and back, from one to the next, for a long time after he had sat down.'),
      kill('ape', 'peachstone', 1, 'Defeat Grandfather Peachstone in the Orchard That Waits',
        'There is a peach. There is just one, as big as a walnut, on the smallest tree. He showed it to me. He said that he had not told anybody, and that he had not even smelled it.'),
      kill('oruyen', 'oruyen', 1, 'Defeat Oruyen, the Dream of the Second Head, on the Throne Above the Clouds',
        'He came down and round and round, and lay along all nine of the steps with his chin on the top one. I said: good evening. He lifted up his whole head. I said that there was somebody downstairs. I have never in my life seen anyone look so frightened.'),
      visit('throne', 'jadecourt-throne', "Look at the second seat, on the Throne Above the Clouds",
        'There is no dust on it. It is a plain sort of chair, rather low, with a cushion on it that somebody has tried to embroider. You can see all the lanterns from up here, the whole way down the stair to the grass, every one of them lit, and a small person with a basket coming up.', 32),
      talk('back', LANYING, 'Return to Lanying Marsh', [
        'Four hours! I could not get away. He wanted to know all about Merrow, and what we do about the drains.',
        'He had never had it with milk. I said, you need not finish it. He drank it all up. He said that it was very surprising.',
        'I sat in the chair. Somebody ought to. I am to come on Thursdays. And I have sold all nine of the chests, but do you know, I had forgotten that that was what I went for.',
      ], "Lanying Marsh has had tea with the Second Head of Gidra, who had never been surprised before. She is to go on Thursdays. There are passes at the gate now, and they have begun to practise saying good evening."),
    ]),
];

const BONE_QUESTS = [
  quest('the-open-throat', SONG, 'Something Singing', 'Hob Marlow', HOB, 97, 92, 3, [],
    "Hob Marlow, the cook of the Ninth Wave, can hear singing from the east of the island at low water. He had thought that it was the kettle.",
    'Hob Marlow was stirring a pot with nothing in it. He stopped, and held up the spoon, and told me to listen. I could only hear the sea. He said yes, and what is it doing on the tune?',
    [
      talk('ask', HOB, "Speak with Hob Marlow at the camp behind Hydra's Landing", [
        'Our family was all boats. There were five of us brothers, and we used to sing. Four of us went out after herring in the year of the big blow, and I had the mumps, so I was in bed. That is the whole story, really.',
        'We had a thing that we did in parts. I was the top line. It does not make any sense, that one, without the top line. It sounds as if somebody has walked out of the room.',
        "There is a great beach of bones over in the east, and at the end of it a mouth, wide open, with the gate down its throat. I went there on Sunday. They are singing that tune in there. They have got all the parts right, and there is a hole in it, just where I go.",
        'I would only go in and stand there and be no use to anybody. You take nine more, and you go down. There is a curtain of sea in every door, and it does not draw back until the chapel is quiet.',
      ], "Hob Marlow's four brothers were drowned when he was a boy in bed with the mumps. Now he can hear them, down the throat of the dead thing on the Bonewhite Strand, singing a song of theirs with one part missing. Ten hunters or more. Water hangs in every door until the chapel before it is cleared."),
      visit('gate', 'bonechoir-gate', 'Find the Open Throat, on the Bonewhite Strand',
        'You go in between the jaws, and the teeth are as long as I am. There is a wind comes up out of it, in, and out, and it smells of cold stone and weed. I could not make out a word. But I noticed that we had all ten of us begun to walk in time.'),
      kill('wardens', 'coralwarden', 8, 'Defeat 8 Coral Wardens in the Bone Choir',
        'One of them had a name cut inside the rim of his helm. I wrote it down. I thought that there ought to be somebody who was writing them down.'),
      kill('toll', 'tollkeeper', 1, "Defeat Barnabas Toll, the Drowned Sexton, in his yard",
        'There are all of these graves, dug very square, and every one of them is empty, and swept. He had a list. He asked me which one I was. I told him that I was just visiting, and he took his hat off.'),
      kill('lantern', 'lanternjaw', 1, 'Defeat Lanternjaw in the Unlit Trench',
        'It does look kind. I knew exactly what it was, and I still took a step. Then when it was over the light went out, and I am ashamed to say it, but for a moment I felt sorry to be left in the dark.'),
      talk('back', HOB, 'Return to Hob Marlow', [
        'Barney Toll. Well, I never. He was sexton on Gull Rock when my old dad was a lad. They said that he went out in a flat calm, swearing that there was somebody out there calling.',
        'Well, there would be.',
        'Did they, when you were down there. Did they sound all right?',
      ], 'Hob Marlow wanted to know whether they sounded all right. I said that they were in tune. He seemed to think that it was a good answer. They are further in.'),
    ]),
  quest('the-old-tune', SONG, 'The Old Tune', 'Hob Marlow', HOB, 98, 94, 3, ['the-open-throat'],
    'It is louder. They can hear it on the ship now, and two of the crew have been found standing at the rail with their boots off.',
    'Hob Marlow had put wax in his ears and tied a scarf on over the top, and he was humming. He did not know that he was. Tamsin Vane was sitting on the end of his bunk with her arms folded, and she said that she had been there since Tuesday.',
    [
      talk('ask', HOB, 'Speak with Hob Marlow again', [
        'I am all right. I am only tired. You lie there, and it comes round to the place, and you think, I could just put it in. Just the once. Quietly.',
        'The one who has got them at it is a sort of a choirmaster. I know his kind. He will have told them that they can stop as soon as it is perfect.',
        'There is a big soft thing with a veil that sits with the ones who get upset. Tamsin had it from one of the lads before we got his boots back on. She is very gentle, he said. You do not let her get that far.',
        'And there is a prize fighter, I do not know what he is doing there. I think that he just likes a crowd.',
      ], 'The song is getting into the ship. A choirmaster has told the drowned that they may stop when it is perfect, and it never can be with a voice missing. There is somebody called Sister Veil who sits with those who will not settle.'),
      kill('singers', 'drownedsinger', 6, 'Defeat 6 Drowned Singers',
        'They hold up the book in front of them, and there is nothing on any page. One of them lost her place in it as I came up. She was so upset. I turned over a page for her, and she nodded.'),
      kill('crabs', 'reefcrawler', 10, 'Defeat 10 Reef Crawlers',
        'One of them had got into a helmet. I had only put mine down for a moment. It was very put out.'),
      kill('veil', 'sisterveil', 1, 'Defeat Sister Veil in the Veiled Cloister',
        'They were sitting all round the walls, dozens, quite quiet, with a thread across each forehead. When she came down they began to cry. I thought at first that we had done something dreadful. But it went on, and it did not sound like that kind.'),
      kill('cantor', 'bonecantor', 1, 'Defeat the Bone Cantor in the Organ Loft',
        'He said again. He said from the top. He said it to me while he was coming to pieces. I told him that I had thought it was very good, and every pipe that he had went off at once.'),
      kill('boxer', 'reefboxer', 1, 'Defeat Knuckles, the Reef Boxer, in the Reef Ring',
        'We helped him up after. He held up my arm, and then he held up everyone\'s, all round, all ten of us, and there was such a noise from the walls. I do not know who was up there.'),
      talk('back', HOB, 'Return to Hob Marlow', [
        'I felt that. It all went ragged, and then there was nobody keeping time.',
        'They have not stopped. They are singing it by themselves now. Hark. That is Davy, he always did drag it. Oh, you great pudding, Davy.',
        'I have had the scarf off. Tamsin says that I can, if I hold on to the table.',
      ], 'The choirmaster is gone, and the song goes on without him, the way that it was sung at home. Hob Marlow knew one of them by his timing.'),
    ]),
  quest('fifth-voice', SONG, 'Fifth Voice', 'Hob Marlow', HOB, 99, 95, 4, ['the-old-tune'],
    'The Fourth Head went under the sea, and has not been able to hear the others since. Hob Marlow thinks that he knows just what is wrong with it.',
    'Hob Marlow had shaved. He was wearing a clean shirt, and there was a pot on the fire with something in it. He said that he had lain awake all night, and that it had come to him what the trouble was with that animal. It was only what had been the trouble with him.',
    [
      talk('ask', HOB, 'Speak with Hob Marlow a last time', [
        'Four heads, right? And three of them up in the air, and one that went in the water. So it cannot hear them any more. And it does not know if it is them that have stopped, or if it is only him.',
        'So he has made himself a noise. He has put five heads on himself to make up for it, and he has asked in everybody that he could find. You would, you know. I talked to a broom for a year.',
        'When they breathe, they take it in turns, never the two together that are next to one another. You stand between. And stand well back from it, because they all finish on the same note.',
        "Then there is this. I want you to take it, and you sing it. I have written out the top line. It does not matter how you sound. I was never any good.",
      ], "Hob Marlow says that the Fourth Head has lost the other three, and does not know which of them has stopped singing. He has written out the top line for me. When the five heads breathe I am to stand in a gap and keep well back."),
      kill('hulks', 'sharkhulk', 4, 'Defeat 4 Undertow Hulks',
        'There was a ship\'s name on the anchor, and a good knot in the end of the rope, still tied. I cut it off and brought it back. I thought that Hob would know what sort of a hand had tied it.'),
      kill('nautilarch', 'nautilarch', 1, 'Defeat the Old Nautilarch in the Spiral Chamber',
        'He told me about the first room. It was no bigger than a pea. He had been able to hear everything from in there, he said, and it had all been about him.'),
      kill('marrow', 'longmarrow', 1, 'Defeat Long Marrow in the Marrow',
        'It was quite a small heap, when it had stopped. I put the skull on the top, facing the door, so that it can see who comes in, and half a fish in front of it, out of my bag.'),
      kill('karthoum', 'karthoum', 1, 'Defeat Karthoum, the Dream of the Fourth Head, at his altar',
        'There were five of them, and they were all roaring, and not one of them was listening. We went on until there was only the big one. Then it was so quiet that I could hear the water running out of it. I got out the paper.'),
      visit('altar', 'bonechoir-altar', "Sing Hob's line at the Altar of the Fourth Head",
        'I am no singer. I got through it, and somewhere in the second verse the others came in underneath, four of them, from up in the roof, and one dragging. And when we had got to the end, a long way off in the west, and then in the north, and then nearer than that, something answered. It was so low that I felt it in the floor. There were three of them. The great head in front of me was not awake. But it put its chin down on the step and let out its breath.', 33),
      talk('back', HOB, 'Return to Hob Marlow', [
        'We heard it. Everyone did. Odalys was out on the pier in her nightshirt, writing it down.',
        'You came in late. On the second verse. You did, you came in late, I had it all ready and I had to hold on for you.',
        'I did, yes. From here. I was stood at the table. I thought that it would be the end of me and it was only a song.',
        'Sit down, all of you. It is fish stew. There is enough for ten, I have made it for fifteen. I do not know how to make less.',
      ], "Hob Marlow sang the top line from the camp, and his brothers sang theirs, and the three other heads of Gidra answered the fourth. It is not by itself down there. Nobody had told it. There was fish stew, and enough for everybody."),
    ]),
];

export const GIDRA_QUESTS = [...PRISM_QUESTS, ...JADE_QUESTS, ...BONE_QUESTS];
