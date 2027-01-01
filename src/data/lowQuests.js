/**
 * The quest lines of Noreldin's two instances for younger hunters, two quests each, one opening the next:
 *
 *   The Long Row     the Rimewake, given by Sela Thornwick, who keeps Gilantre's stable and rides up to the ice
 *   The Dry Season   the Dry Cistern, given by Sabine Farrow, who has it from a caravan
 *
 * Between them they go to every hall and every boss of src/data/lowDens.js. They are part of the gate line
 * (src/data/gateQuests.js); rewards come from level and size (src/data/questRewards.js). Casindora's two
 * lines of the same kind are in src/data/lowCasQuests.js and joined on here.
 */
import { LOW_CAS_QUESTS } from './lowCasQuests.js';

const talk = (id, npc, objective, lines, journal) => ({ id, kind: 'talk', npc, objective, lines, journal });
const visit = (id, spot, objective, journal, radius) => ({ id, kind: 'visit', spot, objective, journal, ...(radius ? { radius } : {}) });
const kill = (id, types, count, objective, journal) => ({ id, kind: 'kill', types: [].concat(types), count, objective, journal });
const quest = (id, series, name, giver, giverNpc, level, minLevel, size, requires, blurb, opening, steps) => ({
  id, line: 'gate', giverNpc, level, size, name, series, kind: 'quest', points: size + 1, giver, requires, minLevel, blurb, opening, steps,
});

const ROW = 'The Long Row';
const DRY = 'The Dry Season';
const SELA = 'gtr_ranger', SABINE = 'gtr_rogue';

const RIMEWAKE_QUESTS = [
  quest('frozen-prow', ROW, 'The Frozen Prow', 'Sela Thornwick', SELA, 18, 16, 2, [],
    'A longship has come up through the ice of Icewind Reach, bow first. Sela Thornwick rode up to look at it, and her horse would not go within a mile.',
    'Sela Thornwick had her saddle in pieces on the bench and was not mending it. She said that there was a ship on the lake at Icewind Reach, that there had not been one on Friday, and that you could hear somebody calling the stroke.',
    [
      talk('ask', SELA, 'Speak with Sela Thornwick at the stable in Gilantre', [
        'North of the walls, past the pines, there is a lake that never thaws. I take the young horses up there to teach them about ice. There is a dragon\'s head standing out of it now, as high as a barn.',
        'My grandmother had a song about it. Jarl Hrodvar went down with his ship, four hundred years ago, and his crew went in after him, because nobody had told them that they could stop rowing.',
        'There is a gate under the bow. The halls behind it are shut with shields, and the shields only come down when the whole crew of that hall is down. So do not leave one standing at your back.',
        'And there is a walrus. The ship\'s own, with an iron band on his tusk. When the ice cracks out from under him in a ring, stand right up against him.',
      ], 'A longship\'s prow has come up through the lake at Icewind Reach, north of Gilantre. Sela Thornwick says it is Jarl Hrodvar\'s, drowned four hundred years ago with all her crew. There is a gate under the bow. Each hall behind it is shut by a wall of shields that comes down only when its whole crew has fallen.'),
      visit('gate', 'rimewake-gate', 'Find the Frozen Prow at Icewind Reach, north of Gilantre',
        'It is a good ship. Somebody carved every scale on that neck. There are oars shipped along the side with ice on the blades, and when I put my hand on the wood it was warm, as a bench is warm when somebody has just got up from it.'),
      kill('raiders', 'rimeraider', 5, 'Defeat 5 Rimewake Raiders',
        'They get up when you come in. You can see that they are tired. They have green lights where their eyes were and ice in their beards, and one of them moved his shield so that I should not trip on it, and then hit me with the axe.'),
      kill('walrus', 'brineback', 1, 'Defeat Brineback, the Ice-Breaker, on his floe',
        'He went the length of the floe on his stomach with his tusks out in front of him. When the ice went I was leaning on his shoulder. He smells of four hundred years of herring. Somebody had scratched a name into the iron on his tusk, and it was not a fierce name. It was Button.'),
      talk('back', SELA, 'Return to Sela Thornwick', [
        'Button. Well. That is just what you would call him, if you had had him from a calf.',
        'They will be back on their benches by the time you have got your boots dry. It is the Jarl that keeps them at it. Nobody can go home until he says so, and he cannot say so, because he is ashamed.',
        'There is a verse about a woman, too. I had forgotten it. I am going to try and remember it, and you are going to have a hot dinner.',
      ], 'The walrus was called Button. Sela thinks the crew will go on rowing until the Jarl tells them that they can stop, and that he is too ashamed to do it. There is a verse of the song about a woman, and she is trying to remember it.'),
    ]),
  quest('long-row', ROW, 'Ship Your Oars', 'Sela Thornwick', SELA, 20, 18, 3, ['frozen-prow'],
    'Sela Thornwick has remembered the rest of the song. It is an order, and somebody has to go down and give it.',
    'Sela Thornwick was singing to a horse when I came in. She stopped, and the horse looked round. She said that it was not a lament at all, it was a list of who sat where.',
    [
      talk('ask', SELA, 'Speak with Sela Thornwick again', [
        'The woman is Sigrunn. She was the Jarl\'s shield, and she was ashore when the ship went down. She walked out on the ice in all her mail and stood there until it let her through.',
        'She holds the second hall. She will bring her spear down in four places at once, so watch the floor and not the spear. When she lowers that shield she is coming the length of the hall.',
        'Then him. He pulls. Everything in the hall goes towards him, all but what is already at his feet: so be at his feet.',
        'And say it to him, if you get the chance. Ship your oars. That is all it is. It is what you say when you have got there.',
      ], 'Sigrunn Palefrost was the Jarl\'s shieldmaiden. She was ashore when the ship was lost, and walked out onto the ice after it. She holds the Longship Hall, and Jarl Hrodvar sits beyond her by the black water. The last line of the song is the order a crew is given when it has got home: ship your oars.'),
      visit('runes', 'rimewake-runes', 'Read the stones in the Rune Hollow, west of the Longship Hall',
        'There is a stone for each of them. The skalds cut them after they were dead, and they have been careful about it, and every one says the same: he rowed well. There is one with nothing on it but a line under where a name would go. It is the Jarl\'s, and I think he told them not to.', 12),
      kill('skalds', 'rimesinger', 3, 'Defeat 3 Rimewake Skalds',
        'They play one note, very long, and then it is a piece of ice and it is coming at you. In between I could hear the words. It is the same song that Sela has. She has two of the lines the wrong way round, and I think I shall not tell her.'),
      kill('sigrunn', 'sigrunn', 1, 'Defeat Sigrunn Palefrost in the Longship Hall',
        'She put her shield between me and the way on, and there was a raven on it that had been painted over and over, a little better each time. She fights like somebody shutting a door. At the end she looked past me to see whether he was all right.'),
      kill('jarl', 'rimejarl', 1, 'Defeat Jarl Hrodvar, the Icebound, in his howe',
        'The steering oar is leaning behind his seat, where he let go of it, and he cannot look at it. I said it to him. I had to shout. He looked at me for so long that the ice stopped growing on him, and I thought that would be the end of it. Then he hit me with the axe. But he had heard, and when he went down he said it, very low, and every bench in that place creaked at once.'),
      talk('back', SELA, 'Return to Sela Thornwick', [
        'I know. I was up on the ridge with the mare. It stopped. You do not notice a drum until it stops.',
        'They will start again. It is a hard thing to leave off, if you have done it for four hundred years. But they have been told now, and they will not be able to say that they were not.',
        'Take what they left you to somebody with a forge. That iron has been in the sea since before there was a Gilantre and there is not a speck of rust on it. They looked after their things.',
      ], 'The drum stopped while I was still under the ice, and Sela heard it from the ridge. The crew of the Rimewake will take up their oars again, but they have been told that they are home. She says that a forge will know what to do with rimebound iron.'),
    ]),
];

const CISTERN_QUESTS = [
  quest('broken-wellhead', DRY, 'The Broken Wellhead', 'Sabine Farrow', SABINE, 28, 26, 2, [],
    'The Oasis has gone down by the height of a hand. Sabine Farrow has a caravan that swears it can hear digging.',
    'Sabine Farrow had a cup of water in front of her. She had made a small scratch on the side of it, and she was looking at the scratch and not at me.',
    [
      talk('ask', SABINE, 'Speak with Sabine Farrow in Gilantre', [
        'I buy news from the caravans. Mostly it is about camels. This one says that the Oasis is going down. A hand since spring. It has never gone down.',
        'There are cisterns under that sand, brick, older than anything. The people who built them knew what they were doing. Somebody has got in and is taking them apart, and the water goes somewhere, and it is not coming up.',
        'Snake people. Dustvipers. They were people first, I am told. They drank something. The ones in striped robes play a pipe, and what comes out of it goes in a line, so do not stand in the line.',
        'And they have hired a man, or he has hired them. Harrat. He broke wells for the sultans. When he rushes you, let him: he cannot turn. It is a bad trade, his, and he is very good at it.',
      ], 'The Oasis has fallen by a hand since spring. Sabine Farrow says that there are old brick cisterns under the sand to the north-east of it, and that the Dustvipers have got in and are draining them, with Harrat, who breaks wells for a living. Every hall down there is shut by a sluice that lifts only when its keepers are down.'),
      visit('gate', 'drycistern-gate', 'Find the Broken Wellhead, north-east of the Oasis',
        'It was a handsome thing. There is a band of blue tile round it at the height of a child\'s eyes, with a pattern of fishes. Somebody has gone at it from the inside with a hammer. The bricks have all been thrown outwards.'),
      kill('cutthroats', 'dustviper', 6, 'Defeat 6 Dustviper Cutthroats',
        'You do not hear them. You hear the sand stop. They have copper sewn on them where the scales have not come yet, and they are proud of it, in the way that a boy is of a beard.'),
      kill('harrat', 'wellbreaker', 1, 'Defeat Harrat, the Wellbreaker, in his dig',
        'He was hitting the wall when I came in and he finished the course before he turned round. The roof comes down where he looks. He had one full skin of water on him, sealed, with a date on it from thirty years ago, and he had never drunk from it. I do not know whose well it was.'),
      talk('back', SABINE, 'Return to Sabine Farrow', [
        'Thirty years. Then he had one that he was sorry about. That is one more than I would have given him.',
        'It is still going down. So Harrat was only the hammer. There is a hand on the other end of it, and I have started to hear a name, and people look behind them before they say it.',
        'Let me ask a few people who do not like being asked. Come back when you are thirsty.',
      ], 'Harrat carried a skin of water from one well he had broken thirty years ago, and had never drunk it. The Oasis is still falling, so somebody else is taking the water. Sabine is asking after a name that people do not like to say aloud.'),
    ]),
  quest('viper-queen', DRY, 'The Last of the Water', 'Sabine Farrow', SABINE, 30, 28, 3, ['broken-wellhead'],
    'Sabine Farrow has the name. It belongs to a woman who was sent to the bottom of a well a long time ago, and who drank it.',
    'Sabine Farrow had moved her chair so that her back was against the wall. The cup was still in front of her. There were three scratches on it now.',
    [
      talk('ask', SABINE, 'Speak with Sabine Farrow again', [
        'Nazreth. She kept the keys of the cistern when it was full. In a drought the city above asked her to share the water out fairly, and she did, and they put her down the well for it, because fair was less than some of them were used to.',
        'There was one spring left at the bottom, and something lived in it. She drank with it. That was the bargain. She has been taking the water back ever since, a cup at a time, from everybody.',
        'When she winds herself up to throw that tail out, get in close, right in against the coil. It goes over your head. When she opens her arms to you, do not be close. You will have to know which is which.',
        'There is an old tortoise in the way. He carried the bricks. I do not suppose that he has any idea which side he is on.',
      ], 'Nazreth kept the keys of the cistern. When she shared the water out fairly in a drought, the city put her down the well for it. She drank with whatever lived at the bottom, and is taking all of the water back. Old Urnback, who carried the bricks when the place was built, lies between me and her.'),
      kill('charmers', 'fangcaster', 4, 'Defeat 4 Dustviper Charmers',
        'The snake in the basket does not dance to the pipe. I watched. It is the other way about: she nods, and he plays it.'),
      kill('urnback', 'urnback', 1, 'Defeat Old Urnback, the Cistern Tortoise, by his pool',
        'He has a whole well-house on his back, with a roof on it, and jars that somebody left up there one evening, meaning to come back. When he goes into his shell and spins, be somewhere else. When he had had enough he drew his head in and I heard him sigh, and then he drank.'),
      kill('nazreth', 'viperqueen', 1, 'Defeat Nazreth, the Viper Queen, in the Serpent Court',
        'The whole floor is one snake, laid out in tile, and she sits at the head of it with the spring behind her where nobody else can get to it. I asked her how much was enough. She counted it out for me: so many houses, so many cups. She had it right to the last one. Then she opened her coils.'),
      talk('back', SABINE, 'Return to Sabine Farrow', [
        'Look. The top scratch. It is wet. It came up in the night, and I did not touch it.',
        'She will take it back. She is owed it, I suppose, is the trouble. I would not know who to send the bill to. They have all been dead a long time.',
        'But somebody goes down now and then, and she loses a little, and the palms get a drink. I can live with that. I have run on worse arrangements. Here is your share, and I counted it twice.',
      ], 'The water in Sabine\'s cup has come up again to the top scratch. Nazreth will not stay down, and she is owed something, if there were anybody left to pay it. As long as a hunter goes down to the Dry Cistern now and then, the Oasis will have water in it.'),
    ]),
];

export const LOW_QUESTS = [...RIMEWAKE_QUESTS, ...CISTERN_QUESTS, ...LOW_CAS_QUESTS].map((q) => ({ ...q, steps: q.steps.map((s) => ({ ...s, id: `${q.id}-${s.id}` })) }));
