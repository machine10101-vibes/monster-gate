/**
 * The bestiary pages of Noreldin's two instances for younger hunters: the Rimewake and the Dry Cistern (src/data/lowDens.js).
 * src/data/grandBestiary.js joins them to its own; names and levels are the ones in src/data/lowBosses.js.
 */
import { LOW_CAS_PAGES } from './lowCasBestiary.js';

const SHIP = 'the Rimewake, under the Frozen Prow at Icewind Reach, north of Gilantre';
const WELL = 'the Dry Cistern, under the Broken Wellhead by the Oasis';

/** [type, temper, style, habitat, desc, lore] */
export const LOW_PAGES = [
  // ------------------------------------------------------------------------------------------ the Rimewake
  ['rimeraider', 'Dogged', 'Melee', `The Frozen Strand and the Longship Hall of ${SHIP}`,
    'A drowned oarsman, broad, and stooped with the weight of the water. He has a spectacle helm with the ice grown down over one side of it, two green lights a long way back behind the eye-holes, and his beard frozen in three plaits. He carries a round shield of painted planks and a bearded axe, and is in no hurry with either.',
    'There were forty benches and there are forty of them. When one is knocked down another moves up, and the stroke does not change. Nobody has told them that they have arrived.'],
  ['rimesinger', 'Mournful', 'Ranged', `The back of each hall of ${SHIP}`,
    'A long thin man in sealskin to the floor, white along every edge, with a hood that stands up to a point as a wave does. He has a harp of driftwood strung with ice. He draws out one note, marks a line down the floor with it, and what goes down the line is as long as an arm and has a point on it. A step off the line and it goes past.',
    'A skald went on every ship to remember who had been brave. This one is still at it. He has got to the end of everybody he knew, so he looks up when you come in with something like relief.'],
  ['brineback', 'Greedy', 'Breaker', `Brineback's Floe, off the first hall of ${SHIP}`,
    'A walrus as big as a cart, scarred all over like an old chopping block, with ice and barnacles on his back, a broken harpoon in the hump of it, and an iron band round the stump of one tusk. He lifts himself up and comes down on the points; puts his chin on the ice and goes the length of the floe on it; slaps behind him with his flukes; and blows a mouthful of the sea at you. When he pounds the ice and it splits away from him in a ring, the place to be is up against him.',
    'He was the ship\'s, from a calf. They fed him over the side. He broke the ice for them every spring, and he is still breaking it, and he cannot understand why it does not get them anywhere. There is a name on the band.'],
  ['sigrunn', 'Steadfast', 'Melee', `The Longship Hall of ${SHIP}`,
    'A tall dead-white woman in a coat of grey scale, a wing at each temple of her helm and a pale plait to her belt, with a raven on a shield as long as a door and a spear that is longer than she is. She thrusts a very long way, turns the shield round on whoever has got in under it, and sweeps the whole ring of the floor about her. She throws up four spears of ice that come down where the floor is marked. When she sets her shoulder behind the shield, get out from in front of it.',
    'She was the Jarl\'s shield, and she was ashore with a broken ankle on the day that the ship went down. She waited until it had mended. Then she put all her mail on and walked out on the ice, and stood there until it let her through.'],
  ['rimejarl', 'Ashamed', 'Breaker', `The Jarl's Howe, at the far end of ${SHIP}`,
    'A drowned lord twice a hunter\'s height and more, grown into the ice from the shoulder down one side, with a dragon prow for a helm, icicles for a beard, his ship\'s own sail on his back and a great axe in the hand that he has left. He cleaves with it, drags it along the floor so that a wake of ice goes down the hall, and pulls it round like an oar, and three oars that are not there pull with him. He calls bergs out of the roof. When his other fist goes into the floor and he hauls on the chain, everything slides towards him: be at his feet already, for it is the one place that he is not pulling from.',
    'Hrodvar held the steering oar, and he saw the ice, and he thought that there was room. That was four hundred years ago. He has been going to tell them so ever since. Until he does they will not stop, and until they stop he cannot bear to.'],
  // ------------------------------------------------------------------------------------------ the Dry Cistern
  ['dustviper', 'Sly', 'Melee', `Every hall of ${WELL}`,
    'A lean desert robber with the head and hood of a cobra, who has gone more than half way over to it. Copper scales, a plum sash, sand cloth wound round whatever has to be quiet, and a tail that came last. He has a shamshir in one hand and a buckler no bigger than a plate on the other. He sways before he cuts, and he cuts twice.',
    'They rob caravans, but only of the water. The Queen gives each of them one cup of hers when they are sworn in. The hood comes in about a week. It is said not to hurt, by the ones who can still say it.'],
  ['fangcaster', 'Dreamy', 'Ranged', `The back of each hall of ${WELL}`,
    'An old tall snake-charmer in a robe striped like a market tent, with a turban as wide as his shoulders and a beard forked like a tongue. On his back is a basket with the lid off, and she who lives in it looks out over his shoulder. He pipes a line down the floor and she spits along it. A step off the line and it goes past.',
    'He used to work the square in front of the wellhead, for coppers. He says that he taught her everything she knows. She lets him say it.'],
  ['wellbreaker', 'Bitter', 'Breaker', `The Wellbreaker's Dig, off the first hall of ${WELL}`,
    'A quarryman as wide as a door, bald, and burnt by thirty summers, with all the rope and chain that he went down on wound round him, a well-bucket for a shoulder-plate, and for a maul the whole rim-stone of the first well he broke, on the beam that used to be over it. He brings it down, takes it right round, and puts his head down and comes at you. He hits the wall and the roof falls where the floor is marked; and he hits the floor and it splits in five directions, with room to stand between.',
    'If you were at war with a town he was cheaper than an army. He did not like it, and nobody ever asked him that. He went down each one first, by himself, and drank from it, so that somebody should remember what it had tasted of.'],
  ['urnback', 'Patient', 'Breaker', `Urnback's Pool, beside the Hall of Arches in ${WELL}`,
    'A tortoise the size of a cottage. He was the hod-carrier: there is a brick well-house on his back still, with a tiled roof and a windlass, and seven water jars roped down. He snaps, a good deal faster than you would think; goes into his shell and spins; and lets the jars go, to burst where they come down. He fills his cheeks from the pool and sends it down the hall in one line. When he drops his whole weight the floor jumps in a ring, and next to him it does not.',
    'He carried every brick in the place, and it took him ninety years, and they gave him a pool of his own at the end of it. He has been asleep since. He thinks that you have come about the roof.'],
  ['viperqueen', 'Just', 'Breaker', `The Serpent Court, at the far end of ${WELL}`,
    'A queen to the waist, armoured to the chin in copper scale and gold, and below that forty feet of green snake heaped under her for a throne. A hood stands open behind her with two great eyes painted on it. She has four arms, and in the upper two a blade like a new moon. She crosses the moons and cuts with them three times in a fan, spits a rain that burns where the floor is marked, and goes down the hall like an arrow. When she rears up and throws her coils open, get away from her. When she sinks down and lays her tail out along the floor, get right in against her, and it goes round behind you.',
    'She kept the keys when the cistern was full. In a drought they asked her to share the water out fairly. She did that, and it was less than some of them were used to, and they put her down the well. She knows to a cup what she is owed.'],
  ...LOW_CAS_PAGES,
];
