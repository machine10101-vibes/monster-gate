/**
 * The Barrow Gates: six Monster Gates that rose late, each over an old grave or ruin, each with a boss
 * of level 360 and up behind it. They open once the Ironhide Hollow is cleared and sit beside the story,
 * not inside it, so a hunter can take them in any order. Rewards come from level and size like every
 * other quest (src/data/questRewards.js).
 */
export const GATE_QUESTS = [
  {
    id: 'barrow',
    line: 'gate',
    giverNpc: 'guild',
    level: 75,
    size: 4,
    name: 'The Barrow Stag',
    series: 'The Barrow Gates',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 75,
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
    line: 'gate',
    giverNpc: 'guild',
    level: 85,
    size: 4,
    name: 'The Drowned Belfry',
    series: 'The Barrow Gates',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 85,
    blurb: 'A black gate has risen on Wreckers Strand on the east coast of Casindora, south of Gullhaven, and a bell rings under the shore at low tide.',
    opening:
      'Fishermen of the east coast will not put out from Wreckers Strand. At every low tide a bell tolls under their feet, and their lanterns, helmets and jars walk off down the beach on crab legs.',
    steps: [
      {
        id: 'belfry-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate on Wreckers Strand',
        lines: [
          'A Monster Gate has come up on Wreckers Strand, on the east coast of Casindora south of Gullhaven. Under the shore there is a sea cave, and in it a church the sea took three hundred years ago, bell tower and all.',
          'The tower did not stay put. Something crawled into it. A hermit crab the size of a chapel, wearing the belfry for a shell. The coast people call it the Bellwarden.',
          'Its bell still rings. When it tolls, the sound comes off it in rings you can see, and they throw a grown hunter off their feet. It slams with one great claw, cuts with the other, rides the tide at you and spits brine and barnacles. Hurt it badly and the windows light up and the floor starts to blow.',
          'The little ones, the Shellscuttlers, live in whatever the sea brings down: lanterns, old diving helmets, jars. They pinch and they spit. Mind the line on the ground.',
        ],
        journal:
          'Mira says a Monster Gate has risen on Wreckers Strand, on the east coast of Casindora south of Gullhaven. Under it is a sea cave with a drowned church, and in the church Bellwarden, a giant hermit crab that has taken the church\'s bell tower for its shell.',
      },
      {
        id: 'belfry-descend',
        kind: 'visit',
        spot: 'sunkenbelfry',
        radius: 32,
        objective: 'Walk through the gate on Wreckers Strand and reach the drowned church of the Sunken Belfry',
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
          'Mira wrote my name on the board beside the Wreckers Strand gate. The forge can work Bellwarden\'s plate, claws and bell bronze into Bellwarden weapons and armour.',
      },
    ],
  },
  {
    id: 'briarheart',
    line: 'gate',
    giverNpc: 'guild',
    level: 80,
    size: 4,
    name: 'The Briar Queen',
    series: 'The Barrow Gates',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 80,
    blurb: 'Woodcutters in the Oldroot Forest have stopped coming home, and a black gate stands under the oldest elm in Casindora.',
    opening:
      'The charcoal burners of the Oldroot Forest have abandoned their camps. The last of them came into Falenstine with thorns in his boots and pollen in his hair, saying the wood had started to hunt.',
    steps: [
      {
        id: 'briarheart-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate in the Oldroot Forest',
        lines: [
          'A Monster Gate has opened in a clearing of the Oldroot Forest in western Casindora, off the Greenway north-east of Elandor, right under the great elm the foresters never dared to fell. Brambles have grown round it overnight, thick as a man\'s arm.',
          'The foresters have a story about that elm. A queen of the mantis kind went to ground among its roots when the world was young, and the tree grew through her. Bark for armour, briars for sinew, flowers for a crown. Velthra, they call her. The Briar Queen.',
          'She is quick for her size. She cuts with both scythes faster than you can count, drives one through you from a distance you will not believe, brings thorns up out of the ground and breathes pollen that leaves you choking and slow. When her wings open, she is about to leap.',
          'Wound her and her flowers turn the colour of blood. Then she does not stop. Bring back her scythes and her blooms. The forge has never worked living wood like hers.',
        ],
        journal:
          'Mira says a Monster Gate has opened under the ancient elm in the Oldroot Forest, in western Casindora near Elandor. Beneath it lies Velthra, the Briar Queen, a mantis queen grown through by the elm and its brambles.',
      },
      {
        id: 'briarheart-descend',
        kind: 'visit',
        spot: 'briarhearthollow',
        radius: 32,
        objective: 'Walk through the gate in the Oldroot Forest and reach the great hollow under the elm',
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
          'The charcoal burners are going back into the Oldroot Forest. They say the brambles round the gate have dropped their flowers.',
          'The elm will grow her back. That is what it does. But the wood is quiet again, and now we know she can be cut down.',
          'Take her scythes, bark and blooms to the forge. Briarqueen gear is living wood, and it will want to keep growing.',
        ],
        journal:
          'Mira wrote my name on the board beside the Oldroot gate. Velthra will grow back under the elm. The forge can work her scythes, bark and blooms into Briarqueen weapons and armour.',
      },
    ],
  },
  {
    id: 'thunderhold',
    line: 'gate',
    giverNpc: 'guild',
    level: 90,
    size: 4,
    name: 'The Tempest Gryphon',
    series: 'The Barrow Gates',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 90,
    blurb: 'Lightning keeps falling on the same oak on Thunderhold Shelf, and the shepherds say it falls out of a clear sky.',
    opening:
      'The drovers on Thunderhold Shelf have brought their flocks down early. One of them came into Falenstine with his crook burnt black at the tip, swearing the thunder over the downs had a voice, and that it screamed like a hawk.',
    steps: [
      {
        id: 'thunderhold-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate on Thunderhold Shelf',
        lines: [
          'A Monster Gate has opened on Thunderhold Shelf, high in the peaks east of Glasmere above the highland road, beside the oak the lightning split in two. Nothing grows in the ring of scorched turf round it, and the air there tastes of copper.',
          'The downs folk have a name for what lives under that chalk. Skyrend, the Tempest Gryphon. Half eagle, half lion, big as a barn, with a crest that holds the storm like a lantern holds a flame. They say it was born in a thunderhead and came down to roost.',
          'It rakes with both forefeet and lashes with its tail. It bounds across a field in one leap and lands where you stood. It beats its wings and the wind throws you off your feet, and it calls the lightning down on ground it has marked. Watch for the marks. Watch its crest.',
          'Wound it and the storm wakes over the whole aerie. Then the sky itself strikes at you. Bring back its talons, plumes and storm eyes. The forge has never had feathers that hold a charge.',
        ],
        journal:
          'Mira says a Monster Gate has opened beside the lightning-split oak on Thunderhold Shelf, high in the peaks east of Glasmere. Beneath it roosts Skyrend, the Tempest Gryphon, a storm-born gryphon that calls down the lightning.',
      },
      {
        id: 'thunderhold-descend',
        kind: 'visit',
        spot: 'thunderholdaerie',
        radius: 32,
        objective: 'Walk through the gate on Thunderhold Shelf and reach the storm-wracked eyrie',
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
          'The drovers are taking their flocks back up onto Thunderhold Shelf. They say the sky over the split oak has gone clear and quiet.',
          'A storm does not die. It blows itself out and gathers again. Skyrend will roost there again. But now the downs know it can be brought to earth.',
          'Take its talons, hide and plumes to the forge. Tempest gear holds the storm, and it will spark when you strike.',
        ],
        journal:
          'Mira wrote my name on the board beside the Thunderhold gate. Skyrend will return to its aerie with the next storm. The forge can work its talons, hide and plumes into Tempest weapons and armour.',
      },
    ],
  },
  {
    id: 'drownedfen',
    line: 'gate',
    giverNpc: 'guild',
    level: 95,
    size: 4,
    name: 'The Mire Hydra',
    series: 'The Barrow Gates',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 95,
    blurb: 'Will-o\'-wisps burn over the salt marsh at Quagmire Hollow, and a black gate has risen among the reeds.',
    opening:
      'The eel-fishers of Quagmire Hollow have pulled their boats up and will not go out. One came into Falenstine soaked to the chest, with a drowned lantern in his hand that would not go out, saying the mere had three heads now.',
    steps: [
      {
        id: 'drownedfen-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate in Quagmire Hollow',
        lines: [
          'A Monster Gate has opened in the salt marsh at Quagmire Hollow, in the Mirewater marsh south-west of Falenstine beside the Westway, among the reed beds and the mire pools where the old village drowned. The fishers say the water round it glows at night.',
          'The marsh folk used to set a lantern adrift on the mere every midwinter, to keep something in the deep water. Then the sea came over the dyke and the lanterns stopped. It came up through the drowned graveyard looking for them, and ate everything down there. Quagmaw, they call her. The Mire Hydra.',
          'Three heads, each its own beast. The gator bites, the toad spits bog that burns and clings, and the eel breathes marsh gas that will leave you wading. Her necks reach further than you think, and when she sinks into the mire, move: she comes up under you.',
          'Hurt her badly and the peat grows her a new head, and the gas in her gills catches fire. Bring back her hide, her teeth and those lanterns. The forge has never had anything like them.',
        ],
        journal:
          'Mira says a Monster Gate has opened in the salt marsh at Quagmire Hollow, in the Mirewater marsh south-west of Falenstine beside the Westway. Beneath it, in the drowned village, lies Quagmaw, the Mire Hydra, a three-headed water-worm that ate the lanterns the marsh folk used to pay it.',
      },
      {
        id: 'drownedfen-descend',
        kind: 'visit',
        spot: 'drownedfen',
        radius: 34,
        objective: 'Go through the Quagmire Hollow gate to the heart of the Drowned Fen',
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
          'The eel-fishers are putting their boats back out at Quagmire Hollow. They say the wisps have gone out over the mere.',
          'The peat will grow her heads back, given time. But the marsh folk are talking about setting a lantern adrift again this midwinter, just in case.',
          'Take her hide, her teeth and those drowned lanterns to the forge. Mirehide gear never quite dries, and the lanterns in it never go out.',
        ],
        journal:
          'Mira wrote my name on the board beside the Quagmire gate. Quagmaw will grow back in the mire. The forge can work her hide, teeth and drowned lanterns into Mirehide weapons and armour.',
      },
    ],
  },
  {
    id: 'lastsheaf',
    line: 'gate',
    giverNpc: 'guild',
    level: 99,
    size: 4,
    name: 'The Wicker Harvester',
    series: 'The Barrow Gates',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: ['ironhide'],
    minLevel: 100,
    blurb: 'Crows have been gathering over the burned tithe barn in the eastern meadows, and a black gate stands in its doorway.',
    opening:
      'The farmers of the eastern meadows will not cut their last row of barley. Something walks the stubble at night with a scythe, and every morning another scarecrow is gone from its post.',
    steps: [
      {
        id: 'lastsheaf-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate in the eastern meadows',
        lines: [
          'A Monster Gate has opened in the far eastern meadows of Casindora, south of the Coldbrook, right in the doorway of the old tithe barn that burned. The farmers walk the long way round it, and you can see why: the crows will not leave it.',
          'Hollin had a harvest custom. The last sheaf of the year was woven into a figure, dressed in a coat and hat and stood in the tithe barn to guard the grain. Every year a new one, woven on the old one\'s bones.',
          'The year the harvest rotted, nobody came to weave it. It went out to bring the harvest in itself. Grimthresh, the farmers call it now. The Wicker Harvester.',
          'It is slow, but its reach is enormous. It reaps all the way round itself, brings its fist down hard enough to split the floor, swings a burning flail, sends its crows down at you in a line and throws bales of burning straw. Watch the ground: grain comes up through it in a ring and holds your feet.',
          'Hurt it and the fire in its ribs roars. Then it reaps faster and faster. Bring back its wicker and its iron. The forge could use a fire that never goes out.',
        ],
        journal:
          'Mira says a Monster Gate has opened in the doorway of the burned tithe barn in the far eastern meadows of Casindora. Under it walks Grimthresh, the Wicker Harvester: the harvest figure the farmers stopped weaving, gone out to reap on its own.',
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
          'The farmers in the eastern meadows cut their last row this morning. They say the crows have gone quiet.',
          'They will weave a new sheaf this year, I think. They will not forget again. And it will be back, one way or another: a harvest always comes round.',
          'Take its wicker, iron and embers to the forge. Wickerheart gear burns warm, and the coal in it never quite goes out.',
        ],
        journal:
          'Mira wrote my name on the board beside the Tithe Barn gate. The Wicker Harvester will rise again with the next harvest. The forge can weave and work its wicker, iron and embers into Wickerheart weapons and armour.',
      },
    ],
  },
  {
    id: 'primevalbasin',
    line: 'gate',
    giverNpc: 'guild',
    level: 62,
    size: 4,
    name: 'The River King',
    series: 'The Primeval Gate',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: [],
    minLevel: 60,
    blurb: 'A black gate has opened in the Southmead jungle, right on the ground the Tyrant Rex walks. Even the Rex gives it a wide berth.',
    opening:
      'The rangers who watch the Tyrant Rex say he has changed his path. He used to walk straight down through Southmead; now he swings wide round one clearing, where ribs taller than a house stand out of the ferns and a black gate hums between them.',
    steps: [
      {
        id: 'primevalbasin-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate in the Southmead jungle',
        lines: [
          'A Monster Gate has opened in the jungle of Southmead, beside the ground where the Tyrant Rex comes out of the trees. You will know it by the ribs: something very large died there a very long time ago, and the gate stands between its bones.',
          'It lets out at the top of a sinkhole. The Primeval Basin, the rangers call it: a gorge of ferns and cycads older than any forest up here, with amber weeping out of the walls. Sickleclaw Raptors nest all the way down it. They hunt as a pack, they come at you from both sides, and they jump.',
          'At the bottom the gorge opens into a flooded hall under a waterfall, and that is where he lies. Sobekar. The River King. A jaw like a crocodile, a claw like a sword on each thumb and a sail down his back taller than you are.',
          'He snaps, he rakes with both claws, he swings his tail right round him and he charges the length of the pool. Stand well off and he drinks the river and spits it down a lane at you.',
          'When he rears up on his hind legs, get in close under his chest or get right out: the wave goes out in a ring.',
          'Hurt him enough and his sail lights up like a forge. Then he roars, and everything near him goes flying. Bring back his hide, his spines and his teeth, and we will see what the forge makes of a river king.',
        ],
        journal:
          'Mira says a Monster Gate has opened in the Southmead jungle, among giant ribs beside the Tyrant Rex\'s ground. Beyond it is the Primeval Basin, a sinkhole full of Sickleclaw Raptors, and at the bottom of it Sobekar, the River King.',
      },
      {
        id: 'primevalbasin-descend',
        kind: 'visit',
        spot: 'primevalbasin',
        radius: 32,
        objective: 'Go through the Southmead gate and reach the flooded hall below',
        journal:
          'The gate let me out high on the rim of a sinkhole. I went down a gorge of tree ferns and cycads under arches of ribs, past nests of eggs as big as helmets and amber glowing in the rock, until it opened into a great drowned hall with a waterfall coming down the back wall and light falling through the roof.',
      },
      {
        id: 'primevalbasin-raptors',
        kind: 'kill',
        types: ['sickleraptor'],
        count: 6,
        objective: 'Slay 6 Sickleclaw Raptors',
        journal:
          'They stand quite still with their heads cocked, watching with one eye. Then one screams, the rest answer, and they come in low from both sides. When one drops onto its haunches with that great claw cocked up, it is about to jump: I learned to step off the line.',
      },
      {
        id: 'primevalbasin-sobekar',
        kind: 'kill',
        types: ['sobekar'],
        count: 1,
        objective: 'Defeat Sobekar, the River King',
        journal:
          'He came up out of the pool with water pouring off his sail. I kept off the marks on the water: the jaws, the claws, the tail, the long charge, the jet he spat the length of the hall. When his sail caught fire he roared the whole pool into the air. He went over on his side in the end, and the waterfall kept falling.',
      },
      {
        id: 'primevalbasin-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The rangers say the Tyrant Rex walked straight through that clearing this morning. First time in a month.',
          'He will be back, mind. Something that old does not stay dead; the river will carry him up again. But you know his tricks now.',
          'Take his hide, spines, sail and teeth to the forge. And keep your eyes open down there: hunters have come back with things the forge cannot make. A shield cut from his sail. One of his teeth for a dagger. A bow of two spines, and a quiver to go with it.',
        ],
        journal:
          'Mira wrote my name on the board beside the Primeval Basin gate. The River King will rise from the pool again. The forge can work his hide, spines, sail and teeth into weapons and armour, and he sometimes carries rarer things: a shield, a dagger, a bow and a quiver.',
      },
    ],
  },
  {
    id: 'blacktidecove',
    line: 'gate',
    giverNpc: 'guild',
    level: 65,
    size: 4,
    name: 'The Pirate King',
    series: 'The Blacktide Gate',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: [],
    minLevel: 60,
    blurb: 'A black gate has opened in a sea cave under Blacktide Rock, on the Shellbeach coast, and the pirates on the beach have stopped raiding. They are guarding something, three caves deep.',
    opening:
      'The fishermen say the raids along Pirate Shore stopped a fortnight ago. The pirates have not gone. Up the coast at Shellbeach a great rock stands in the sea where the jungle meets the water, and there is a black gate in the cave mouth at its foot. They carry gold in and nothing out.',
    steps: [
      {
        id: 'blacktidecove-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate under Blacktide Rock',
        lines: [
          'A Monster Gate has opened on the Shellbeach coast, north-west of the pirate dock. Look for the great rock standing in the sea with a black flag on its crown. The gate is in the cave mouth at its foot, right on the water.',
          'It lets out in a sea cave under the rock. Blacktide Cove, they call it. Three caves, one after another: their powder store, their quarters and their hoard. Then a black beach, and the whole back of the place is flooded.',
          'You will not slip through. A curtain of black water hangs across the way out of each cave, and it stands for as long as one of that cave\'s crew does.',
          'Put down every pirate in the cave and it falls. They rise again together after a while, so do not dawdle once it is down.',
          'The crew down there are not the rabble from the beach. Blacktide Corsairs in black coats and red sashes, quicker than any pirate on the beach. Gunners in grey behind them, who will not come to you: when one levels a pistol, get off the line.',
          'And in the water at the end, Drowned Deckhands, who went down with their ship and did not stay down.',
          'The ship is still there. The Sovereign Tide, broken in two on the rocks at the back of the cove, with her stern standing out of the water and a gangway of her own planks leading up to the deck.',
          'The First Mate holds the foot of it with a gunner at each shoulder. Ironjaw, they call him, and you will see why. The last curtain is his.',
          'Her captain has not left her. Captain Blacktide. The Pirate King.',
          'He cuts in front of him and he sweeps right round him. Stand off and he fires that great gun down a lane, or comes the length of the deck at you with his shoulder. When he throws powder at his own feet, get in close or get right out: it goes off in a ring.',
          'Hurt him enough and the tide comes up through the deck round him. Do not be standing there. Bring him down, and bring back what his crew were carrying.',
        ],
        journal:
          'Mira says a Monster Gate has opened in the cave mouth of Blacktide Rock, the great rock in the sea on the Shellbeach coast. Beyond it is Blacktide Cove: three caves of corsairs and gunners, each shut by a ward that falls only when its crew does, then a flooded grotto and the wreck of the Sovereign Tide. First Mate Ironjaw holds the gangway, and Captain Blacktide, the Pirate King, still walks her deck.',
      },
      {
        id: 'blacktidecove-corsairs',
        kind: 'kill',
        types: ['corsair', 'gunner'],
        count: 10,
        objective: 'Slay 10 Blacktide Corsairs or Gunners',
        journal:
          'The corsairs wear black coats and red sashes, and they do not wait their turn. When one draws his scimitar back across his chest, the cut comes from the side: I learned to step away, not stand. The gunners hang back and mark a line on the floor before they fire, and the ball goes where the line was.',
      },
      {
        id: 'blacktidecove-descend',
        kind: 'visit',
        spot: 'blacktidecove',
        radius: 34,
        objective: 'Fight through the three caves and reach the flooded grotto',
        journal:
          'The gate let me out in a tunnel lit by torches. Three caves lay beyond it, powder kegs in the first, hammocks and cook-fires in the second and more gold than I have ever seen in the third, and I had to clear each one before the black water across the way on would fall. Then the rock opened into a great flooded grotto. The stern of a ship stood out of the water at the back of it, black and red and gold, with her lanterns still lit.',
      },
      {
        id: 'blacktidecove-deckhands',
        kind: 'kill',
        types: ['drownedpirate'],
        count: 3,
        objective: 'Slay 3 Drowned Deckhands',
        journal:
          'The deckhands stand in the shallows with weed hanging off them and seawater running out of their coats. A blue light like deep water burns in them when they wind up. They are slow to fall, and the two-handed blow they bring down is not one to be under.',
      },
      {
        id: 'blacktidecove-mate',
        kind: 'kill',
        types: ['firstmate'],
        count: 1,
        objective: 'Defeat First Mate Ironjaw at the foot of the gangway',
        journal:
          'Ironjaw stood in the shallows at the foot of the gangway, a head taller than any of them, with a plate of iron where his jaw should be and a gunner at each shoulder. He does not hurry and he does not stop. When he and his two gunners were down the last curtain fell, and the way up to the deck was open.',
      },
      {
        id: 'blacktidecove-king',
        kind: 'kill',
        types: ['pirateking'],
        count: 1,
        objective: 'Defeat Captain Blacktide, the Pirate King',
        journal:
          'He was waiting on the deck with his back to the cabin doors and gold heaped on the sterncastle above him. I kept off the marks on the planks: the cut, the sweep, the shot down the length of the ship, the charge, the ring of powder. When the tide came up round him I was already at the rail. He went down on his own deck in the end, under his own black sail.',
      },
      {
        id: 'blacktidecove-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The fishermen put out from the shore this morning and nobody stopped them. First time in a fortnight.',
          'He will be back, mind. A captain who would not leave his ship when she broke will not leave her because you asked. The tide will stand him up again.',
          'Keep what his crew were carrying. Their gold spends, and the forge has uses for their steel and their bones.',
        ],
        journal:
          'Mira wrote my name on the board beside the Blacktide Cove gate. The Pirate King will rise with the tide and walk his deck again. His crew carry pirate gold, scimitars and bones.',
      },
    ],
  },
  {
    id: 'sunlesscourt',
    line: 'gate',
    giverNpc: 'guild',
    level: 75,
    size: 4,
    name: 'The Dark Prince',
    series: 'The Drowned Stair',
    kind: 'quest',
    points: 6,
    giver: 'Mira',
    requires: [],
    minLevel: 65,
    blurb: 'There is a hole in the sea off Vinecrest. A stair goes down into it between walls of standing water, and at the bottom, under the water line, is a gate to the court of the dark elves.',
    opening:
      'The boats that fish off Vinecrest came back early and would not go out again. In the bay at the north-west corner the sea has drawn back from a stair, and stands round it like glass. The stair goes down. Nobody who lives up here built it.',
    steps: [
      {
        id: 'sunlesscourt-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the hole in the sea off Vinecrest',
        lines: [
          'Go north through Fernreach to Vinecrest and follow the shore to the bay at its north-west corner. You will see the wards before you see the stair: tall black spines standing out of the sea with a violet light at the tip of each.',
          'Between them the sea is held back. A stair goes down west through the beach to a round floor on the sea bed, with the water standing in a wall all round it. The gate is at the bottom, and all of it is below the water line.',
          'It lets out in the Sunless Court. The dark elves went under the sea rather than live under the sun, and they took their court with them.',
          'Three halls, one after another: the Drowned Gallery, the Moonless Cloister and the Hall of Veils. A veil of shadow hangs across the way out of each, and it stands for as long as one of that hall\'s guard does.',
          'Put down every elf in the hall and it falls. They return together after a while, so do not dawdle once it is down.',
          'Sunless Blades, in midnight coats with white hair. They are quick, and the cut comes from the side. Behind them, Hexers in plum hoods who will not come to you: when one marks a line on the floor, get off it.',
          'The last hall is held by Vael, the Shadowguard, the captain of the Prince\'s guard. Half as tall again as the rest, in black, with a crest on the helm. The last veil is Vael\'s.',
          'Beyond it is the throne, and Prince Noctyr. The Dark Prince.',
          'He rends in front of him and he sweeps a crescent right round him. Stand off and he throws a lance of shadow down a lane, or steps through the dark the length of the hall. When he lifts the black sun over his head, get in close or get right out: the eclipse comes down in a ring.',
          'Hurt him enough and the sun goes out. Night falls on the ground round him. Do not be standing there. Bring him down, and bring back what his court were carrying.',
        ],
        journal:
          'Mira says the sea has parted off Vinecrest, in the bay at its north-west corner. A stair goes down between walls of water to a Monster Gate below the water line. Beyond it is the Sunless Court of the dark elves: three halls of Sunless Blades and Hexers, each shut by a veil that falls only when its guard does. Vael, the Shadowguard, holds the last hall, and Prince Noctyr, the Dark Prince, holds the throne.',
      },
      {
        id: 'sunlesscourt-stair',
        kind: 'visit',
        spot: 'court-door',
        radius: 12,
        objective: 'Go down the Drowned Stair to the gate under the sea',
        journal:
          'The wards stand out of the bay like black thorns, each with a violet light at its tip, and between them the sea simply stops. I went down the stair with the water standing over my head on both sides, fish moving in it like birds behind glass. The floor at the bottom is dry flagstone, and the gate stands on it with its whole height under the sea.',
      },
      {
        id: 'sunlesscourt-guard',
        kind: 'kill',
        types: ['darkelfblade', 'darkelfhexer'],
        count: 10,
        objective: 'Slay 10 Sunless Blades or Hexers',
        journal:
          'The Blades have ash-grey skin, white hair and eyes that burn violet, and they do not speak. When one draws the blade back across the chest the cut comes from the side: I stepped away, not back. The Hexers stand behind them with a knot of shadow in the open hand, mark a line on the floor, and throw it down the line.',
      },
      {
        id: 'sunlesscourt-vael',
        kind: 'kill',
        types: ['shadowguard'],
        count: 1,
        objective: 'Defeat Vael, the Shadowguard, in the Hall of Veils',
        journal:
          'Vael stood in the middle of the Hall of Veils under the banners of the black sun, with four Blades and two Hexers. The captain does not hurry. The sabre comes straight down from over the helm, and it is as long as I am. When all seven were down the last veil thinned and fell, and I could see the throne.',
      },
      {
        id: 'sunlesscourt-throne',
        kind: 'visit',
        spot: 'sunlesscourt',
        radius: 34,
        objective: 'Pass the last veil and enter the throne hall',
        journal:
          'The throne hall is round and higher than the rest, and the floor moves with a cold light that comes down through the sea above it. A black sun is set in the flagstones in the middle, ringed in violet. The throne stands on a dais at the far end, between two cold fires, and he was standing in front of it.',
      },
      {
        id: 'sunlesscourt-prince',
        kind: 'kill',
        types: ['darkprince'],
        count: 1,
        objective: 'Defeat Prince Noctyr, the Dark Prince',
        journal:
          'He is taller than any of his guard, crowned in silver spines, with a blade that has no shine in it and a black sun turning over his other hand. I kept off the marks on the floor: the rend, the crescent, the lance of shadow, the step through the dark, the ring of the eclipse. When the sun went out and night fell round him I was already clear. He went down in front of his own throne.',
      },
      {
        id: 'sunlesscourt-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'The boats went out from Vinecrest this morning. They gave the bay a wide berth, but they went.',
          'The stair is still there, mind. Those wards are older than the Prince, and they hold the roof of his court up as well as the sea back. He will stand again in front of that throne.',
          'Keep what his court were carrying. Their silver has never seen the sun and their silk does not let light through. Somebody will find a use for both.',
        ],
        journal:
          'Mira wrote my name on the board beside the Sunless Court gate. The Dark Prince will stand again before his throne. His court carry sunless silver and shadowsilk, and he carries shards of the black sun.',
      },
    ],
  },
  {
    id: 'dawnthrone',
    line: 'gate',
    giverNpc: 'guild',
    level: 45,
    size: 4,
    name: 'The Holy Juggernaut',
    series: 'The Eternal War',
    kind: 'quest',
    points: 5,
    giver: 'Mira',
    requires: [],
    minLevel: 34,
    blurb: 'A Monster Gate has risen in the courtyard of Dawnspire. It leads into the halls of the white castle, where the leader of the Holy Knights sits on the Dawn Throne.',
    opening:
      'Nobody has ever gone further into Dawnspire than its courtyard, because the great door does not open. Now there is a gate standing in front of it, lit blue, and it does.',
    steps: [
      {
        id: 'dawnthrone-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate inside Dawnspire',
        lines: [
          'You know the war between the two keeps out in the wasteland. Everybody takes it for weather. It is not weather. Somebody is giving the orders.',
          'In Dawnspire that is the Holy Juggernaut. He leads the Holy Knights, he has never once come out, and nobody living has seen his face.',
          'A Monster Gate has come up in the white castle\'s own courtyard, between the fountain and the steps. It takes you past the great door and into the halls behind it.',
          'Three halls on the way to him: the Hall of Banners, the Blue Cloister and the Chapel of Oaths. A ward of blue light hangs across the way out of each, and it stands for as long as one of that hall\'s knights does.',
          'His Throneguard carry glaives and stand in ranks, so take them from one end. Behind them are Lightbearers in white hoods. They will not come to you. When one marks a line on the floor, get off it.',
          'Ser Aurelion, the Dawn Marshal, holds the chapel. Every knight in that castle swore to his face. The last ward is his.',
          'Then the throne. The Juggernaut is a wall that walks. He brings the maul down in front of him, sweeps it across, and runs a line down the hall with his shoulder. Stand off and a pillar of light comes down where you are standing.',
          'When he drives the maul into the floor, holy fire goes out in a ring: get in close or get right out. Hurt him enough and he calls the dawn down in lines. Stand between them. Bring him down, and take what falls.',
        ],
        journal:
          'Mira says a Monster Gate has risen in the courtyard of Dawnspire, the white castle of the Holy Knights. Beyond it are three halls of Throneguard and Lightbearers, each shut by a ward that falls only when its company does. Ser Aurelion, the Dawn Marshal, holds the Chapel of Oaths, and the Holy Juggernaut, who leads them all, holds the Dawn Throne.',
      },
      {
        id: 'dawnthrone-gate',
        kind: 'visit',
        spot: 'dawnthrone-door',
        radius: 9,
        objective: 'Find the Monster Gate in the courtyard of Dawnspire',
        journal:
          'The gate stands in the white courtyard with the fountain in front of it and the steps of the keep behind. The knights on the walls saw me go up to it. I think they had been told to let somebody through sooner or later, and were waiting to see who.',
      },
      {
        id: 'dawnthrone-guard',
        kind: 'kill',
        types: ['holythroneguard', 'holylightbearer'],
        count: 10,
        objective: 'Defeat 10 Holy Knight Throneguards or Lightbearers',
        journal:
          'The Throneguard wear the blue of the banners over their plate and do not say a word. The glaive goes back over the shoulder and then it comes across, and there is time to be somewhere else. The Lightbearers stand behind with a sun on a staff. They mark a line on the flagstones first. I suppose they think that is fair.',
      },
      {
        id: 'dawnthrone-marshal',
        kind: 'kill',
        types: ['dawnmarshal'],
        count: 1,
        objective: 'Defeat Ser Aurelion, the Dawn Marshal, in the Chapel of Oaths',
        journal:
          'Ser Aurelion was standing where the arms of the chapel meet, gilded from helm to heel, with a burning star on the end of his staff. He bowed. Then he brought the star down where I had been. When he and his company were all on the floor the last ward went out like a lamp, and I could see the throne.',
      },
      {
        id: 'dawnthrone-throne',
        kind: 'visit',
        spot: 'dawnthrone',
        radius: 22,
        objective: 'Pass the last ward and enter the Dawn Throne',
        journal:
          'The throne hall is a basilica of white stone and gold with a rose window over the far end as wide as a house, and the light that comes through it is blue on the floor. The throne stands on its steps in the round of the wall behind. He was not sitting on it. He was standing in front of it, and he had been expecting me.',
      },
      {
        id: 'dawnthrone-lord',
        kind: 'kill',
        types: ['holyjuggernaut'],
        count: 1,
        objective: 'Defeat the Holy Juggernaut',
        journal:
          'He is a castle in the shape of a man: battlements for shoulders, a sun on his breast, a maul carved like a cathedral. I kept off the marks on the floor. The blow, the sweep, the charge, the pillar, the ring of holy fire. When the dawn came down in lines I stood between two of them. He went down on one knee, and then he went down, and the window went on shining as if nothing had happened.',
      },
      {
        id: 'dawnthrone-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'I heard. The knights on the walls laid their hammers down for the length of a prayer and then picked them up again. That is as close to surprise as they come.',
          'He will stand up again. That is the whole trouble with that war: nobody in it is allowed to finish losing.',
          'Keep what you carried out. His own maul has fallen to a hunter before now, and his mantle, and the star his knights swear on. It does not happen often. The other keep has a throne too, if you are wondering.',
        ],
        journal:
          'Mira wrote my name on the board beside the Dawnspire gate. The Holy Juggernaut will stand before the Dawn Throne again. He and his marshal carry arms, a mantle and trinkets that very rarely fall whole.',
      },
    ],
  },
  {
    id: 'hellthrone',
    line: 'gate',
    giverNpc: 'guild',
    level: 50,
    size: 4,
    name: 'The Shadow King',
    series: 'The Eternal War',
    kind: 'quest',
    points: 5,
    giver: 'Mira',
    requires: [],
    minLevel: 40,
    blurb: 'A Monster Gate has risen in the courtyard of Hellspire. It leads into the halls of the black fortress, where the leader of the Demon Knights holds the Shadow Throne.',
    opening:
      'There is a gate standing in the courtyard of Hellspire, in front of a door that has been shut since the fortress was built. The lava round it has stopped lighting the ground behind it.',
    steps: [
      {
        id: 'hellthrone-ask',
        kind: 'talk',
        npc: 'guild',
        objective: 'Speak with Mira about the gate inside Hellspire',
        lines: [
          'Dawnspire has its Juggernaut. Hellspire has something else. The Demon Knights call it the Shadow King, and they say it quietly.',
          'A Monster Gate has come up in the black fortress\'s own courtyard, between the fountain and the steps. It takes you past the door and into the halls behind it.',
          'Three of them: the Hall of Fangs, the Pit of Chains and the War Forge. There is lava let into the floors, so watch your feet as well as the knights. A ward of hellfire burns across the way out of each until the last of that hall\'s knights is down.',
          'His Throneguard wear a bull\'s horns and hit like one. Behind them stand Hellcasters in red cowls with a coal burning over one hand. When one marks a line on the floor, get off it.',
          'Malgrath, the Hell Marshal, holds the forge. He took the horns off a demon that would not kneel, and wears the rest of the lesson on his shoulders. The last ward is his.',
          'Then the throne, and the King. There is nobody in the armour. Hunters who have looked say there is a light in there and no more.',
          'He reaps across his front and brings the blade straight down. Stand off and he goes into his own shadow and comes up out of the floor by you, or hands come up where you are standing. When he puts the sword in the ground, dread goes out in a ring: get in close or get right out.',
          'And when he holds it over his head and goes still, do not be close. Hurt him enough and the lights go out, and the dark comes down in lines. Stand between them. Bring him down, and take what falls.',
        ],
        journal:
          'Mira says a Monster Gate has risen in the courtyard of Hellspire, the black fortress of the Demon Knights. Beyond it are three halls of Throneguard and Hellcasters, each shut by a ward of hellfire that falls only when its company does. Malgrath, the Hell Marshal, holds the War Forge, and the Shadow King, who leads them all, holds the Shadow Throne.',
      },
      {
        id: 'hellthrone-gate',
        kind: 'visit',
        spot: 'hellthrone-door',
        radius: 9,
        objective: 'Find the Monster Gate in the courtyard of Hellspire',
        journal:
          'The gate stands in the black courtyard between the fountain and the steps, and the fire in it burns without giving any light to the stones. The knights on the walls did not try to stop me. One of them laughed.',
      },
      {
        id: 'hellthrone-guard',
        kind: 'kill',
        types: ['demonthroneguard', 'demonhellcaster'],
        count: 10,
        objective: 'Defeat 10 Demon Knight Throneguards or Hellcasters',
        journal:
          'The Throneguard are horned like bulls, with a skull burnt into their capes. The sword goes back a long way before it comes across, and I learned to move when it stopped. The Hellcasters stand at the back in red cowls and throw fire down a line they have drawn on the floor. I put one of them in the lava by accident. He seemed to think that was funny.',
      },
      {
        id: 'hellthrone-marshal',
        kind: 'kill',
        types: ['hellmarshal'],
        count: 1,
        objective: 'Defeat Malgrath, the Hell Marshal, in the War Forge',
        journal:
          'Malgrath was among the anvils with fire standing in his crown and coming out through the cracks in his plate. He did not bow. When he and his company were all down the ward across the last arch guttered and went out, and it was very dark on the other side of it.',
      },
      {
        id: 'hellthrone-throne',
        kind: 'visit',
        spot: 'hellthrone',
        radius: 22,
        objective: 'Pass the last ward and enter the Shadow Throne',
        journal:
          'The throne hall has eight sides and two rivers of lava, and a skull the size of a house looks down from the far wall. The throne is a stand of black spikes under it. All the light in the place comes up from below. He was at the foot of the steps with his sword upright in front of him, and he did not have a shadow, or he did not have anything else.',
      },
      {
        id: 'hellthrone-lord',
        kind: 'kill',
        types: ['shadowking'],
        count: 1,
        objective: 'Defeat the Shadow King',
        journal:
          'A crown of nine spikes over two lights in an empty helm, and a cloak that comes apart into smoke. I kept off the marks on the floor: the reaping, the stroke, the place he would step out of, the hands, the ring of dread, the eclipse round his own feet. When the lights went out I stood between two lines of the dark and waited. In the end the armour came down in pieces, and there was nothing in any of them.',
      },
      {
        id: 'hellthrone-back',
        kind: 'talk',
        npc: 'guild',
        objective: 'Return to Mira',
        lines: [
          'Empty. You are sure? Well. I will write down empty.',
          'He will be back on his feet by the time the ink dries. You cannot kill a thing like that, you can only show it the door for an evening. It was still worth doing.',
          'Keep what you carried out. They say his sword has fallen to a hunter once or twice, and his shroud, and the black stone he had for a heart. If you wear that one, sit where I can see you.',
        ],
        journal:
          'Mira wrote my name on the board beside the Hellspire gate. The Shadow King will stand before the Shadow Throne again. He and his marshal carry arms, a shroud and trinkets that very rarely fall whole.',
      },
    ],
  },
  {
    id: 'blackrockdelve',
    line: 'gate',
    giverNpc: 'durnhal_thrain',
    level: 85,
    size: 4,
    name: 'The Dark Dwarf King',
    series: 'The Sundered Door',
    kind: 'quest',
    points: 6,
    giver: 'King Thrainar',
    requires: [],
    minLevel: 65,
    blurb: 'The door Durnhal walled up nine hundred years ago has been opened from the other side. King Thrainar wants the dark dwarfs behind it broken, and their King with them.',
    opening:
      'There is a hammering under the south face of Mount Durnhal that is not Durnhal\'s. The Hold has heard it for a year. Last month the old wall beside the King\'s Road came down from the inside, and a gate stands where it was.',
    steps: [
      {
        id: 'blackrockdelve-ask',
        kind: 'talk',
        npc: 'durnhal_thrain',
        objective: 'Speak with King Thrainar Stonebeard in Durnhal Hold',
        lines: [
          'You have come up the King\'s Road, so you have walked past it. Below my town, on the west side, a bay cut into the cliff. That is the Sundered Door.',
          'They were ours. Nine hundred years ago a clan of this Hold dug south after a vein my fathers had forbidden. They found fire at the bottom of it, and they did not come back up. We walled the way behind them.',
          'Now the wall is down, from their side, and a Monster Gate stands in the gap. Their halls are behind it. We call the place the Blackrock Delve.',
          'Three halls, one after another: the Outer Watch, the Slag Halls and the Underforge. An iron gate is down across the way out of each, and it stays down while one of that hall\'s garrison stands.',
          'Put down every dwarf in the hall and the gate lifts. They return together after a while, so do not sit on your axe once it is up.',
          'Ironbreakers, in black mail with horned helms. Short, and they hit like a rockfall: the axe goes well back and comes straight down. Behind them, Arbalests with iron crossbows. When one marks a line down the floor, get off it.',
          'The Underforge is held by Gorrim, the Slagmaster, who made their gates. He wears an iron mask and carries an axe with two heads. The last gate is his.',
          'Beyond it is the Black Throne, and their King. My miners named him the day the wall fell. Black Rock.',
          'He brings the hammer down in front of him and he sweeps it across. Stand off and he charges, or tears a block from the floor and throws it. When he strikes the ground the quake goes out in a ring: be close to him or well away.',
          'Hurt him enough and the mountain wakes under him. The floor splits in three lines of fire. Do not be standing on one. Break him, hunter, and Durnhal will remember it.',
        ],
        journal:
          'King Thrainar says the dark dwarfs were Durnhal\'s own, walled in under the mountain nine hundred years ago. They have broken the wall at the Sundered Door, the bay beside the King\'s Road below the Hold, and a Monster Gate stands in it. Beyond is the Blackrock Delve: three halls of Ironbreakers and Arbalests, each shut by an iron gate that lifts only when its garrison is down. Gorrim, the Slagmaster, holds the last. Then the Black Throne, and their King, Black Rock.',
      },
      {
        id: 'blackrockdelve-door',
        kind: 'visit',
        spot: 'blackrock-door',
        radius: 12,
        objective: 'Go down the King\'s Road to the Sundered Door',
        journal:
          'The bay is cut square into the cliff on the west side of the road, a short walk below the Hold. The Hold\'s rune stones still stand either side of it, burning blue, and the old wall lies in blocks on the floor between them. The gate stands against the cliff where the wall was, and the light in it is the colour of a forge.',
      },
      {
        id: 'blackrockdelve-garrison',
        kind: 'kill',
        types: ['darkdwarfaxe', 'darkdwarfbolt'],
        count: 10,
        objective: 'Slay 10 Blackrock Ironbreakers or Arbalests',
        journal:
          'They are dwarfs, and they are not Durnhal\'s: ash-grey, black-bearded, with eyes like coals. The Ironbreakers come no higher than my chest and I felt every blow in my teeth. When the axe goes back over the shoulder it comes straight down, and I stepped aside. The Arbalests stand behind with iron crossbows, mark a line down the floor, and shoot along it.',
      },
      {
        id: 'blackrockdelve-gorrim',
        kind: 'kill',
        types: ['slagmaster'],
        count: 1,
        objective: 'Defeat Gorrim, the Slagmaster, in the Underforge',
        journal:
          'Gorrim stood among the anvils of the Underforge with the hearths roaring behind him, in an iron mask, with rings of hot iron in his beard. The axe has two heads and both of them glow. He swings it right over and it does not stop for an anvil. When he and all his garrison were down the last gate lifted, slowly, and I could see the throne.',
      },
      {
        id: 'blackrockdelve-throne',
        kind: 'visit',
        spot: 'blackdelve-throne',
        radius: 26,
        objective: 'Pass the last gate and enter the hall of the Black Throne',
        journal:
          'The last hall is the greatest: pillars of black stone banded with fire, banners with a hammer on them, and a runner of red stone up the middle to a dais. The throne on it is cut from the rock of the mountain, and behind it a lake of fire lights the whole end of the hall. He was standing in front of it with the hammer on his shoulder.',
      },
      {
        id: 'blackrockdelve-king',
        kind: 'kill',
        types: ['blackrockking'],
        count: 1,
        objective: 'Defeat Black Rock, the Dark Dwarf King',
        journal:
          'He is twice the size of his garrison, in black plate and gold, with coals burning in his crown. I kept off the marks on the floor: the hammerfall, the sweep, the charge, the place where the block would land, the ring of the quake. When the mountain woke the floor split in three lines of fire, and I stood between two of them. Then he fell, and the hammer rang on the stone.',
      },
      {
        id: 'blackrockdelve-back',
        kind: 'talk',
        npc: 'durnhal_thrain',
        objective: 'Return to King Thrainar',
        lines: [
          'The hammering has stopped. My runecarver came to tell me, and I had already heard it not be there.',
          'It will start again. A king who can break a wall nine hundred years thick does not stay broken. He will stand again before that throne, and you will be welcome to break him again.',
          'Keep what his garrison were carrying. It is good iron, and it galls me to say so. The glass and the coals I would not have in my hall, but a hunter may find a use for them.',
        ],
        journal:
          'King Thrainar had my name cut on a king-stone by the Gate, which Dvalin says has not been done for an outsider before. Black Rock will stand again before the Black Throne. His garrison carry Blackrock iron and slagglass, and he wears heartcoals in his crown.',
      },
    ],
  },
  {
    id: 'titanfold',
    line: 'gate',
    giverNpc: 'cas_oneye_gorm',
    level: 95,
    size: 4,
    name: 'The Cyclops King',
    series: 'The Rolled Stone',
    kind: 'quest',
    points: 6,
    giver: 'Old Gorm',
    requires: [],
    minLevel: 75,
    blurb: 'The stone Oneye Mesa rolled across its old king\'s cave has been rolled back from the inside. Old Gorm wants the herd under the mesa broken, and Urgoth with it.',
    opening:
      'The cyclopes of Oneye Mesa have lost eleven goats in a month, and two of the herders who went to look for them. A Monster Gate stands at the west side of the camp, where the ground used to be flat stone.',
    steps: [
      {
        id: 'titanfold-ask',
        kind: 'talk',
        npc: 'cas_oneye_gorm',
        objective: 'Speak with Old Gorm at Oneye Mesa',
        lines: [
          'Sit, small one. No. Stand. You will want to be standing for this.',
          'We had a king once. Urgoth. He was twice my height when I was a child and I do not think he has stopped growing. He ate the herd, and then the dunes, and then he started on the camp.',
          'My grandmothers waited until he slept in the caves under the mesa. Then forty of them rolled a stone across the mouth. That was the end of kings here.',
          'The stone is rolled back. From inside. There is a gate in the ground on the west side of the camp, and the ones who went with him are down there with him. We call it the Titan\'s Fold.',
          'Three caves, one behind another: the Fold, the Larder and the Rockery. He has rolled a stone across the way out of each. It will not move while one giant of that cave is standing.',
          'Brutes, with clubs. A Brute draws the club right back and brings it across you. Behind them, Hurlers. One eye judges a throw very well. When a Hurler marks a line on the floor, do not be on it.',
          'The Larder is Brakk\'s. He keeps the King\'s herd and wears a ram\'s skull. The Rockery is Mogra\'s. She was our Stone-Seer before she was his. Her stone hits like a wall falling.',
          'Past the last stone is the King\'s Hearth. He brings the oak down in front of him and sweeps it across. Stand off and he runs at you, or pulls a boulder out of the floor. When he stamps, be at his feet or far away.',
          'Hurt him and his eye catches fire. What it looks along, burns. Step out of its line. That is all the wisdom I have, and my grandmothers had less.',
        ],
        journal:
          'Old Gorm says the cyclopes of Oneye Mesa had a king, Urgoth, and that their grandmothers shut him in the caves under the mesa behind a rolled stone. The stone has been rolled back from inside, and a Monster Gate stands on the west side of the camp. Beyond is the Titan\'s Fold: three caves of One-Eyed Brutes and Hurlers, each shut by a great stone that rolls aside only when every giant of that cave is down. Brakk, the Herdmaster, holds the Larder and Mogra, the Stone-Seer, the Rockery. Past the last stone Urgoth, the Cyclops King, sits at his hearth.',
      },
      {
        id: 'titanfold-gate',
        kind: 'visit',
        spot: 'titanfold-gate',
        radius: 12,
        objective: 'Go to the Monster Gate on the west side of the camp',
        journal:
          'The gate stands at the edge of the camp\'s level ground, facing the huts, and the light in it is the amber of a cyclops\'s eye. The camp keeps its goats on the far side now.',
      },
      {
        id: 'titanfold-herd',
        kind: 'kill',
        types: ['cyclopsbrute', 'cyclopshurler'],
        count: 10,
        objective: 'Slay 10 One-Eyed Brutes or Hurlers',
        journal:
          'They are twice my height and I come up to the belt. A Brute\'s club was a tree last year: when it goes right back over the shoulder it comes across flat, and I got under it or well away. The Hurlers stand at the back with a boulder always in the left hand, mark a line down the floor, and throw along it.',
      },
      {
        id: 'titanfold-brakk',
        kind: 'kill',
        types: ['herdmaster'],
        count: 1,
        objective: 'Defeat Brakk, the Herdmaster, in the Larder',
        journal:
          'Brakk stood among the hanging racks with a ram\'s skull on his head and its horns round his jaw, a head taller than his Brutes. The crook is a whole ash shod with an iron hook, and he brings it straight over and down. When he and all his cave were down the stone rolled off into the wall by itself.',
      },
      {
        id: 'titanfold-mogra',
        kind: 'kill',
        types: ['stoneseer'],
        count: 1,
        objective: 'Defeat Mogra, the Stone-Seer, in the Rockery',
        journal:
          'Mogra is grey as the standing stones she keeps, with a ring of white clay painted round her eye. She did not come near me once. The stone over her left hand has an eye cut in it that burns, and when she had marked her line it came down it faster than I could run. I learned to be moving before she finished.',
      },
      {
        id: 'titanfold-hearth',
        kind: 'visit',
        spot: 'titanfold-hearth',
        radius: 26,
        objective: 'Pass the last stone and enter the King\'s Hearth',
        journal:
          'The last cave is the greatest. Standing stones cut with the eye ring the walls, and in the middle a fire of whole trees burns in a pit the size of a house, with something large on a spit across it. Behind it is a seat of stacked boulders with a tusk for each arm, and behind that a black tarn. He was standing in front of the fire with an oak over his shoulder.',
      },
      {
        id: 'titanfold-king',
        kind: 'kill',
        types: ['cyclopsking'],
        count: 1,
        objective: 'Defeat Urgoth, the Cyclops King',
        journal:
          'He is twice the size of his own giants, in a crown beaten out of shields, with copper bands on his tusks. I kept off the marks on the floor: the oak coming down, the sweep, the charge, the place the boulder would land, the ring of the stamp. When his eye caught fire it burned a line the whole length of the cave, and I was beside it and not in it. Then he went down on his knees, and the floor shook.',
      },
      {
        id: 'titanfold-back',
        kind: 'talk',
        npc: 'cas_oneye_gorm',
        objective: 'Return to Old Gorm',
        lines: [
          'The goats came back to the west side this morning. Goats know.',
          'He will get up. He always got up. My grandmothers did not kill him either; they only shut the door. You have done better than a door, and you may do it again whenever he stands.',
          'Keep the hide and the knucklebones. A giant\'s hide makes a coat nothing bites through. And if you took a tusk off him, hunter, wear it where Tharra can see. She will be unbearable about it.',
        ],
        journal:
          'Old Gorm had the camp roast a goat, which he says is the highest honour a cyclops has and also the only one. Urgoth will stand again at his hearth. His herd are skinned for giant\'s hide and carry knucklebones, and the King and his two keepers have tusks banded in copper.',
      },
    ],
  },
  {
    id: 'emberdeep',
    line: 'gate',
    giverNpc: 'cas_cindereye_ashka',
    level: 99,
    size: 4,
    name: 'The Magma Lord',
    series: 'The Scorched Stair',
    kind: 'quest',
    points: 6,
    giver: 'Ashka',
    requires: [],
    minLevel: 85,
    blurb: 'Something has woken in the fire under the caldera, and the burning river is running the wrong way. Ashka the Fire-Watcher wants it put back to sleep.',
    opening:
      'The burning river over the north cliffs has run backward for three nights. On the fourth morning a Monster Gate was standing on the west side of Cindereye Camp, and the ground round it was too hot to kneel on.',
    steps: [
      {
        id: 'emberdeep-ask',
        kind: 'talk',
        npc: 'cas_cindereye_ashka',
        objective: 'Speak with Ashka the Fire-Watcher at Cindereye Camp',
        lines: [
          'I have watched this mountain\'s fire since before your grandmother was a thought. It breathes out over the north cliffs and it breathes in. Three nights ago it breathed in and did not stop.',
          'The mountain is a person. We have always said so. It sleeps. Brontes says it turned over the year the dark dwarfs dug too deep, and I say a part of it has now got up.',
          'There is a gate on the west side of the camp. I have looked down it. Stairs, burned black, and halls of fire under us that were not there a month ago. We are calling it the Emberdeep.',
          'Three halls: the Cinder Gallery, the Slag Falls and the Brimstone Vault. A curtain of fire stands across the way out of each. It will not die while one of that hall\'s cinderkin is standing.',
          'Thralls. Black crust over molten rock, with an arm grown into a blade of glass. They walk at you and cut across. Behind them, Casters, whose heads are open flame. When one marks a line on the floor, it is about to throw fire down it.',
          'The Slag Falls is kept by a thing of iron and slag with a grate for a face. Brontes has named it the Furnace Warden and is half in love with its hammer. The Vault belongs to the one who sings. The Flamecaller. Do not let her finish a line with you on it.',
          'Beyond the last curtain is the heart of the mountain, and the one who woke. A lord of living fire bound in black rock, with a maul. He strikes the floor ahead of him and he sweeps. Stand off and he comes down the hall like a lava flow, or throws molten rock.',
          'When he strikes the ground, fire comes up in a ring. Be at his feet or far off. And when he is hurt, three rivers of fire will run from him across the hall. Stand between two of them. Then come back and tell me the mountain is breathing out.',
        ],
        journal:
          'Ashka the Fire-Watcher says the mountain is a person, and that part of it has woken. A Monster Gate stands on the west side of Cindereye Camp, and under it is the Emberdeep: three halls of Cinder Thralls and Ember Casters, each shut by a curtain of fire that dies only when every cinderkin of that hall is down. Skorr, the Furnace Warden, holds the Slag Falls and Ashara, the Flamecaller, the Brimstone Vault. Past the last curtain Kharzul, the Magma Lord, stands in the Heart of the Mountain.',
      },
      {
        id: 'emberdeep-gate',
        kind: 'visit',
        spot: 'emberdeep-gate',
        radius: 12,
        objective: 'Go to the Monster Gate on the west side of the camp',
        journal:
          'The gate stands at the edge of the camp\'s level ground, facing the huts. The light in it is the colour of the inside of Brontes\'s forge, and the ash round its foot has melted to glass.',
      },
      {
        id: 'emberdeep-host',
        kind: 'kill',
        types: ['cinderthrall', 'embercaster'],
        count: 10,
        objective: 'Slay 10 Cinder Thralls or Ember Casters',
        journal:
          'They are twice my height, black as the inside of a chimney, and every crack in them is lit from within. A Thrall does not hurry. It walks straight at me and brings the glass arm across, and where it has stood the floor smokes. The Casters keep back with a ball of fire in the left hand, mark a line, and throw.',
      },
      {
        id: 'emberdeep-skorr',
        kind: 'kill',
        types: ['furnacewarden'],
        count: 1,
        objective: 'Defeat Skorr, the Furnace Warden, at the Slag Falls',
        journal:
          'Skorr stood between two falls of slag with fire burning on both shoulders, banded in black iron, the furnace showing through the grate of his face. The maul is a block of basalt on a beam and he brings it right over. When he and all his hall were down the curtain sank into its trench and went out.',
      },
      {
        id: 'emberdeep-ashara',
        kind: 'kill',
        types: ['flamecaller'],
        count: 1,
        objective: 'Defeat Ashara, the Flamecaller, in the Brimstone Vault',
        journal:
          'Ashara is tall and narrow, robed in ash that hangs without moving, crowned with seven flames. She was singing when I came in, and she did not stop. The white sun over her left hand goes down the line she marks like a furnace door opening. I kept moving, and I did not stand where I had just been.',
      },
      {
        id: 'emberdeep-heart',
        kind: 'visit',
        spot: 'emberdeep-heart',
        radius: 26,
        objective: 'Pass the last curtain and enter the Heart of the Mountain',
        journal:
          'The last hall is the greatest. Columns of basalt as tall as towers stand round the walls, rings of the floor are cracked and glowing, and at the far end seven standing stones ring a well where the mountain\'s own fire comes up white. Behind it there is nothing but a sea of fire. He was standing before the well, and the air round him shook.',
      },
      {
        id: 'emberdeep-lord',
        kind: 'kill',
        types: ['magmalord'],
        count: 1,
        objective: 'Defeat Kharzul, the Magma Lord',
        journal:
          'He is a body of fire four times my height, bound in bands of black rock, with a mask of basalt and horns of flame. I kept off the marks on the floor: the maul coming down, the sweep, the surge, the place the molten rock would land, the ring of the eruption. When the mountain burned in him three rivers of fire ran across the hall, and I stood between two of them. Then the fire in him went dark, band by band, and he fell.',
      },
      {
        id: 'emberdeep-back',
        kind: 'talk',
        npc: 'cas_cindereye_ashka',
        objective: 'Return to Ashka the Fire-Watcher',
        lines: [
          'It breathed out an hour ago. I felt it in my feet before I saw the river turn. So. You have put a mountain back to bed.',
          'It will not stay there. What has woken once wakes easier. He will stand again in the heart of it, and I will send for you, or you will come without being sent for. Hunters do.',
          'Take what the cinderkin leave. The stone works like pumice and holds heat for a week. Brontes will want to see an ember that does not go out, and if you carried out a heart, let him hold it. Once. Then take it back off him.',
        ],
        journal:
          'Ashka marked my name in soot on the watch-stone, beside every other night the river has run right. Kharzul will stand again in the Heart of the Mountain. The cinderkin break into cinderstone and living embers, and the Magma Lord and his two keepers burn round a heart of magma.',
      },
    ],
  },
  {
    id: 'riddletomb',
    line: 'gate',
    giverNpc: 'cas_gorthrak_zugra',
    level: 99,
    size: 4,
    name: 'The Great Sphinx',
    series: 'The Buried Sphinx',
    kind: 'quest',
    points: 6,
    giver: 'Zugra Bonereader',
    requires: [],
    minLevel: 90,
    blurb: 'The dunes south of the Sunwell have blown off a stone lion as long as a ship, and every orc who sleeps near it dreams the same question. Zugra Bonereader wants to know who is asking.',
    opening:
      'A sandstorm took the top off the southern dunes, and there was a face under it. Between the paws of the thing a Monster Gate is standing, and the light in it is the colour of noon.',
    steps: [
      {
        id: 'riddletomb-ask',
        kind: 'talk',
        npc: 'cas_gorthrak_zugra',
        objective: 'Speak with Zugra Bonereader in Gor\'Thrak',
        lines: [
          'Sit. You have slept badly. Everyone has slept badly. Tell me: in the dream, was there a question?',
          'South of the Sunwell the storm took a dune away and left a lion. Stone. As long as a ship, with a woman\'s face. The scouts from Sandtusk slept in its shade and all six woke up answering something, and none of them remembers what was asked.',
          'The dune people buried their dead under her. Not the poor ones. They cut halls, square and straight, and filled them with gold, and then they picked a guard to go in with it. We call it the Tomb of Riddles now, because we have to call it something.',
          'Three halls: the Court of Jackals, the Hall of Pillars and the Hall of Scales. A stone door stands across the way out of each. It sinks when every guard of that hall is down and not before.',
          'Jackals carry the hooked blade. They draw it right back and bring it flat across. Behind them stand Embalmers, wound in their own bandages. When one marks a line on the floor, it is about to send a swarm of gold beetles down it. Do not be polite. Get off the line.',
          'The Hall of Scales belongs to the falcon, the Sun-Vizier. He weighed their hearts. He does not come to you. He marks a line and sends the noon down it.',
          'Behind the last door she lies. Not stone. She brings a paw down in front of her, and rakes with both. Stand off and she springs the length of the hall, or looks up, and an obelisk falls where she looked. When her wings open, be under her chest or far away.',
          'And when she is hurt she opens her eyes properly. Three lines of light. Stand between two. Then come back, and tell me what the question was. I have a bet with the bones.',
        ],
        journal:
          'Zugra Bonereader says a sandstorm has uncovered a stone sphinx on the southern dunes, and that everyone who sleeps near it dreams a question. A Monster Gate stands between its paws. Under it is the Tomb of Riddles: three halls of Tomb Jackals and Embalmers, each shut by a stone door that sinks only when every guard of that hall is down. Horemkhu, the Sun-Vizier, holds the Hall of Scales. Past the last door, in the Sanctum of the Question, is Ankharet, the Great Sphinx.',
      },
      {
        id: 'riddletomb-gate',
        kind: 'visit',
        spot: 'riddletomb-gate',
        radius: 12,
        objective: 'Go to the Monster Gate between the paws of the Buried Sphinx',
        journal:
          'She is still half under the sand. Her paws come out either side of the gate, each as long as a cart and team, and her face looks out over my head at the Sunwell. The sand round the gate is warm even in the shade.',
      },
      {
        id: 'riddletomb-guard',
        kind: 'kill',
        types: ['tombjackal', 'embalmer'],
        count: 10,
        objective: 'Slay 10 Tomb Jackals or Embalmers',
        journal:
          'They do not say anything. A Jackal walks up, sets its feet like a soldier on a parade ground, draws the hook back and brings it across, and I got under it or well away. The Embalmers stay behind them with a censer swinging. When one marks a line the beetles come down it like thrown gold, and they do not turn.',
      },
      {
        id: 'riddletomb-horemkhu',
        kind: 'kill',
        types: ['sunvizier'],
        count: 1,
        objective: 'Defeat Horemkhu, the Sun-Vizier, in the Hall of Scales',
        journal:
          'He stood in front of a gold scale as tall as a house, with a feather in one pan. He looked at me, and at the other pan, and shook his head. The light he sends is white, and it is hot long after it has gone past. When he and all his watch were down the last door went into the floor without a sound.',
      },
      {
        id: 'riddletomb-sanctum',
        kind: 'visit',
        spot: 'riddletomb-sanctum',
        radius: 26,
        objective: 'Pass the last door and enter the Sanctum of the Question',
        journal:
          'The last hall is the greatest. Painted pillars as thick as towers go up out of the light, and kings in stone sit along both walls with their hands on their knees. Sand falls from somewhere in two long threads. At the far end is a dais of gold, and a pool behind it without a ripple, and she was lying in front of it with her paws crossed, waiting for me to be near enough to hear.',
      },
      {
        id: 'riddletomb-sphinx',
        kind: 'kill',
        types: ['greatsphinx'],
        count: 1,
        objective: 'Defeat Ankharet, the Great Sphinx',
        journal:
          'She asked. I answered. She said, quite kindly, that it was the usual answer, and stood up. I kept off the marks on the floor: the paw coming down, the claws raking across, the spring, the place the obelisk would land, the ring of light under her wings. When her eyes opened three beams went down the hall, and I stood between two of them. Then she lay down again, slowly, like a cat, and closed them.',
      },
      {
        id: 'riddletomb-back',
        kind: 'talk',
        npc: 'cas_gorthrak_zugra',
        objective: 'Return to Zugra Bonereader',
        lines: [
          'Well? What does she ask?',
          'Hah. That? I have been asked that by goblins. The bones said it would be the one about the feet, and I owe them a chicken.',
          'She will be lying there again when the sand settles. You do not kill a question, hunter. Keep the linen and the teeth. The dune people wrapped their kings in the one and capped them with the other, and both will outlast you. If she dropped a feather, that is the thing to have. It is always a little warm.',
        ],
        journal:
          'Zugra says the question was not worth the bad sleep, and paid the bones a chicken. Ankharet will lie in the Sanctum again. Her guard leave grave linen and gold-capped jackal\'s fangs, and she and her Vizier shed plumes of gold and lapis.',
      },
    ],
  },
  {
    id: 'hellmaw',
    line: 'gate',
    giverNpc: 'cas_grimhollow_bodvar',
    level: 99,
    size: 4,
    name: 'The Pit Tyrant',
    series: 'The Broken Seal',
    kind: 'quest',
    points: 6,
    giver: 'Bodvar Grimm',
    requires: [],
    minLevel: 95,
    blurb: 'Something under the ash country has broken a seal the dwarfs cut nine hundred years ago, and it was broken from below. Bodvar Grimm wants whatever came up put back down.',
    opening:
      'The ground north of the Emberjaw Trail tore open in the night. In the morning there was a ring of black fangs standing round the hole, each as tall as a tower, and a Monster Gate in the middle of them, and the light in it was red.',
    steps: [
      {
        id: 'hellmaw-ask',
        kind: 'talk',
        npc: 'cas_grimhollow_bodvar',
        objective: 'Speak with Bodvar Grimm in Grimhollow',
        lines: [
          'Shut the door behind you. Good. You will have heard the Obsidian Works is empty. Forty dwarfs walked home from it in one night without stopping for their coats.',
          'There is a seal in the ash north of the Emberjaw Trail. Was. My people cut it nine hundred years ago, and holy folk lettered it, and nobody wrote down why, except to say: do not dig here. Please. It says please. Dwarfs do not write please on stone.',
          'Nobody dug. It broke upward. The Works call what is under it the Hellmaw, because the hole has teeth.',
          'Three halls: the Hall of Chains, the Bone Nave and the Gaol. There is a jaw across the way out of each, and I mean a jaw, with fangs. It opens when every demon of that hall is down.',
          'Ravagers first. Red, horned, a cleaver like a barn door. One hauls it back and takes the whole ground in front of it. Behind them are Callers, who talk to skulls. When a Caller marks a line, it is about to throw one, and it will be on fire.',
          'The Gaol has a gaoler. Krazhul, the seal calls him, so he was there when it was cut. Iron on his face and chains on his arms, and a hooked glaive that comes straight over and down.',
          'And behind the last jaw is the one the seal is about. Malzagoth. The Pit Tyrant. He strikes ahead of him and he sweeps. Stand off and he comes down the hall behind his horns, or throws brimstone. When he stamps, fire goes out in a ring. Be at his feet or far off.',
          'Hurt him and he breathes. Three tongues of it, right down the hall. Stand between two. I have a mason cutting a new seal. Buy her some time.',
        ],
        journal:
          'Bodvar Grimm says a seal his people cut nine hundred years ago in the ash country has broken from below. A Monster Gate stands in the hole, off the Emberjaw Trail, inside a ring of black fangs. Under it is the Hellmaw: three halls of Hellmaw Ravagers and Hellcallers, each shut by a jaw that opens only when every demon of that hall is down. Krazhul, the Chain-Warden, holds the Gaol. Past the last jaw Malzagoth, the Pit Tyrant, sits on the Pit Throne.',
      },
      {
        id: 'hellmaw-gate',
        kind: 'visit',
        spot: 'hellmaw-gate',
        radius: 12,
        objective: 'Go to the Monster Gate in the Broken Seal',
        journal:
          'The pieces of the seal are lying round the hole like a dropped plate. I could read one: it says please. The fangs lean in over the gate, and the cracks in the ground between them are lit from below.',
      },
      {
        id: 'hellmaw-host',
        kind: 'kill',
        types: ['hellbrute', 'hellcaller'],
        count: 10,
        objective: 'Slay 10 Hellmaw Ravagers or Hellcallers',
        journal:
          'A Ravager is twice my height and most of that is shoulder. When the cleaver goes back it is coming across, and the floor in front of it is not a place to be. The Callers stand at the back whispering to a skull on a chain. They mark a line and throw, and the skull laughs as it goes by.',
      },
      {
        id: 'hellmaw-krazhul',
        kind: 'kill',
        types: ['chainwarden'],
        count: 1,
        objective: 'Defeat Krazhul, the Chain-Warden, in the Warden\'s Gaol',
        journal:
          'He came out from between the cages dragging his chains, in a coat made of keys, with an iron muzzle riveted on. The glaive goes right over his head, and he likes to wait with it there. When he and all his host were down the jaw opened, and it sighed.',
      },
      {
        id: 'hellmaw-throne',
        kind: 'visit',
        spot: 'hellmaw-throne',
        radius: 26,
        objective: 'Pass the last jaw and enter the Pit Throne',
        journal:
          'The last hall is the greatest. Ribs as thick as oaks go up the walls and meet in the dark, and red fire stands in black iron bowls between them. At the far end is a throne of horn and iron with a lake behind it, and the lake is burning. He was standing in front of it, and he opened his wings to see if I would run.',
      },
      {
        id: 'hellmaw-tyrant',
        kind: 'kill',
        types: ['pittyrant'],
        count: 1,
        objective: 'Defeat Malzagoth, the Pit Tyrant',
        journal:
          'He is five times my height with his wings shut. I kept off the marks on the floor: the sword coming down, the sweep, the rush behind the horns, the place the brimstone would land, the ring of fire from his hoof. When he was hurt he filled his chest and breathed, and three rivers of it went down the hall, and I stood between two. Then he went down on one knee, and then on both, and the fire between his horns went out.',
      },
      {
        id: 'hellmaw-back',
        kind: 'talk',
        npc: 'cas_grimhollow_bodvar',
        objective: 'Return to Bodvar Grimm',
        lines: [
          'The ground stopped humming about an hour ago. The mason noticed first. She has very good feet.',
          'He will be back on that chair. The old folk did not kill him either, and they were better than us and had better chisels. But every time you put him down is another week of cutting, and she is up to the word please.',
          'Take what they leave. That red hide does not burn, and there is a claw on every finger. As for the horn, if he left you one: do not hold it to your ear. I did. I know several new words.',
        ],
        journal:
          'Bodvar\'s mason has reached the word please. Malzagoth will sit on the Pit Throne again. His demons leave hellhide and black claws, and he and his gaoler carry horn with hellfire still burning up the core of it.',
      },
    ],
  },
  // ------------------------------------------------------------------------------------ Casindora's two grand instances
  {
    id: 'orrery-fallen',
    line: 'gate',
    giverNpc: 'cas_copperhold_hesta',
    level: 97,
    size: 2,
    name: 'Something Fell Up',
    series: 'The Starfall Orrery',
    kind: 'quest',
    points: 3,
    giver: 'Hesta Coalbright',
    requires: [],
    minLevel: 95,
    blurb: 'A brass ball as big as a house has come up through the high meadows, and a shepherd has sold a piece of it to the assayer at Copperhold. It ticks.',
    opening:
      'The shepherds of the high meadows heard a star come down in the night, except that it came from the wrong direction. In the morning there was a hole in the grass, something brass in it as big as a house, and a Monster Gate standing in the break.',
    steps: [
      {
        id: 'orrery-ask',
        kind: 'talk',
        npc: 'cas_copperhold_hesta',
        objective: 'Speak with Hesta Coalbright, the assayer in Copperhold',
        lines: [
          'You are a hunter. Good. Hold this to your ear. Go on, it does not bite. It ticks. I have been an assayer for thirty years and no metal has ever been in a hurry before.',
          'A shepherd brought it down from the high meadows and asked what it was worth. It is brass, mostly. Dwarven, and nobody has mixed it that way since before this town had a name. And it is full of starlight. I do not have a column in the book for starlight.',
          'He says a star fell in the night. Then he says it fell upward. He had been drinking, but so had everyone else who saw it, and they were all standing in different places.',
          'There is a ball of the stuff lying up there as big as a house, split like an egg, with a Monster Gate in the crack. South of the Highland Road. Go and look at it for me. Do not lick anything.',
        ],
        journal:
          'Hesta Coalbright of Copperhold has a lump of old dwarven brass that ticks and is full of starlight. It came off a ball as big as a house that is lying split open in the high meadows, south of the Highland Road, with a Monster Gate in the break. She would like to know what it is. I am not to lick it.',
      },
      {
        id: 'orrery-gate',
        kind: 'visit',
        spot: 'orrery-gate',
        radius: 12,
        objective: 'Go to the Fallen Sphere in the high meadows',
        journal:
          'It is not a ball, it is a world. Somebody has engraved seas on it, and mountains, and one very small town. It is lying in the hole it came up by with the turf hanging over the edge, and it is still trying to turn. There are words round the middle in two scripts. One is dwarven. I know somebody who can read the other.',
      },
      {
        id: 'orrery-thaon',
        kind: 'talk',
        npc: 'cas_sylvaranth_thaon',
        objective: 'Ask Thaon Starglass in Sylvaranth what the sphere is',
        lines: [
          "Write it out for me. No, the elven. ... 'Fourth from the lamp. Please return.' Oh dear.",
          'There was a quarrel once, between my people and the dwarves of Durnhal, about whether the stars were nailed on. Neither side would give way, so they built a model to settle it. It is the only thing the two of us have ever made together, and we have never agreed whose idea it was.',
          'They did it too well. Make a thing exactly like the heavens, wheel for wheel, and after a time the heavens cannot tell which of you is the original. While the Starfall Orrery was wound, the stars kept their places. So nine Keepers were set to wind it, a House for each, and a sun in the middle.',
          'And then, I am ashamed to say, each side thought the other was looking after it. That was nine hundred years ago. Something in there has broken. It is running ahead of itself, and the pieces have begun to come loose.',
          'Go down and tell me how bad it is. If you hear ticking, that is as it should be. If it stops, run.',
        ],
        journal:
          "Thaon Starglass read the words: 'Fourth from the lamp. Please return.' The elves and the dwarves once built a model of the heavens to settle an argument, and it came out so exact that the stars took to following it. Nine Keepers wind it, each in a House of their own. Nobody has looked in for nine hundred years. It is called the Starfall Orrery, and it is coming apart.",
      },
      {
        id: 'orrery-vestibule',
        kind: 'visit',
        spot: 'orrery-vestibule',
        radius: 16,
        objective: 'Go down through the gate to the Vestibule of Hours',
        journal:
          'The shaft it came up by goes down a long way. At the bottom is a round hall with a water clock in the middle of it, telling a time I have never heard of. The floor is blue stone and brass, and where the floor has gone there are stars. I dropped a copper into them. I have not heard it land.',
      },
      {
        id: 'orrery-watch',
        kind: 'kill',
        types: ['cogmite', 'clockhound', 'brasssentinel'],
        count: 8,
        objective: 'Slay 8 Cogmites, Clockwork Hounds or Brass Sentinels',
        journal:
          'Nothing down there is alive and all of it is busy. The cogmites run along the wall and jump. The hounds wind themselves back first, and you can hear the spring. A Sentinel takes two steps, brings the blade back, and cuts where you were standing, always in the same time. Anyone who can count to three can live through a Sentinel.',
      },
      {
        id: 'orrery-told',
        kind: 'talk',
        npc: 'cas_copperhold_hesta',
        objective: 'Return to Hesta Coalbright',
        lines: [
          'A clock. The sky is run by a clock, it is under a sheep field, and nobody has oiled it since before my grandmother\'s grandmother. I am going to sit down.',
          'Berric wants to know if it can be mined. I told him what would happen to the stars. He asked whether it would affect the night shift.',
          'Here is your pay. I weighed the shepherd\'s lump again while you were gone, and it is lighter. It is ticking itself away. I should think whatever it came from is doing the same, only larger. Go and tell your elf.',
        ],
        journal:
          'Hesta has decided not to write it in the book. Her lump of brass is lighter than it was: it is ticking itself away, and so is the rest of the machine. Foreman Berric has been told that he may not mine it. Thaon Starglass will want to hear.',
      },
    ],
  },
  {
    id: 'orrery-keepers',
    line: 'gate',
    giverNpc: 'cas_sylvaranth_thaon',
    level: 99,
    size: 4,
    name: 'The Nine Keepers',
    series: 'The Starfall Orrery',
    kind: 'quest',
    points: 8,
    giver: 'Thaon Starglass',
    requires: ['orrery-fallen'],
    minLevel: 95,
    blurb: 'The Starfall Orrery has nine Houses with a Keeper in each, wound up with the rest of the works and unable to stop. Thaon Starglass would like somebody to let them sit down.',
    opening:
      'Nine Houses stand round the wheel of the Orrery: the Lantern, the Bull, the Archer, the Twins, the Tide, the Scales, the Sting, the Lion and the Wright. Each has a Keeper. None of them has sat down in nine hundred years.',
    steps: [
      {
        id: 'keepers-ask',
        kind: 'talk',
        npc: 'cas_sylvaranth_thaon',
        objective: 'Speak with Thaon Starglass in Sylvaranth',
        lines: [
          'I have found the plans. Well. I have found the menu they were drawn on the back of. Roast duck, and then the universe.',
          'The Houses stand round the rim and you take them in order, from the Lantern to the Wright\'s. Brass rings shut the way on out of each, and they fold up when the Keeper and the household are down. Not before.',
          'Four of the Keepers were elves, if you count the Twins as one, and you should not do that to their faces. One was a dwarf. Four were built. They were good company, by their letters. They were wound with the rest of it and cannot stop, and it has been a long time.',
          'Mind the floors. Every gallery has a side that is still there and a side that is not, and a wheel in the middle that will not wait for you. And watch what they mark out before they strike. They are Keepers. They were always punctual.',
          'The ones who were people will leave what they wore, whole, and I think they would like it worn. The ones who were built will come to pieces, and a good smith can do something with the pieces.',
        ],
        journal:
          'Thaon Starglass found the plans of the Orrery on the back of a menu. Nine Houses stand round the rim, and each is shut until its Keeper and household are down: Ilvane of the Lantern, Korvaus the Brass Bull, Seretha Farshot, Vaelis Twainblade, Brachyon the Tide Engine, Justicar Oramund, Skathrix the Midnight Sting, Regulon the Clockwork Lion, and Orsolen the Starwright. The five who were people leave their gear whole. The four who were built leave parts.',
      },
      {
        id: 'keepers-lantern',
        kind: 'kill',
        types: ['lanternmaiden'],
        count: 1,
        objective: 'Defeat Ilvane in the House of the Lantern',
        journal:
          'She said good evening. She carries a lantern on a crook, and every lamp in the hall bent toward it. Then she put them out, one at a time, starting with the ones near me. When the last of the light went out from her in a ring I was standing at her feet, which was the only safe place in the room. She looked relieved.',
      },
      {
        id: 'keepers-bull',
        kind: 'kill',
        types: ['brassbull'],
        count: 1,
        objective: 'Defeat Korvaus in the House of the Bull',
        journal:
          'He has a furnace where you would want a heart, and he has been round that ring so often that he has worn a path in the brass. Stand off and he comes at you. Stand behind him and he kicks. When the pipes on his back whistled I got out from in front of his face. His legs went on walking for some time after he was down.',
      },
      {
        id: 'keepers-archer',
        kind: 'kill',
        types: ['stararcher'],
        count: 1,
        objective: 'Defeat Seretha Farshot in the House of the Archer',
        journal:
          'The roof of that House is mostly holes. She did them. She shoots at whatever crosses the hall, and for nine hundred years nothing had, so I was very welcome. When I got close she was suddenly somewhere else and there was an arrow in the place where I had been. She missed me by a hand, once, and apologised for it.',
      },
      {
        id: 'keepers-twins',
        kind: 'kill',
        types: ['twainblade'],
        count: 1,
        objective: 'Defeat Vaelis Twainblade in the House of the Twins',
        journal:
          'One half of him is gold and the other half is silver, and they are not on speaking terms. The swords come from both sides and cross in the middle, so that is not the place to be. When he threw them I thought I had him. They came back. At the end both halves said the same thing at the same time, which I gather was a first.',
      },
      {
        id: 'keepers-tide',
        kind: 'kill',
        types: ['tidecrab'],
        count: 1,
        objective: 'Defeat Brachyon in the House of the Tide',
        journal:
          'There is a moat in there with real sea in it, coming in and going out by the clock. The crab that sees to it is as big as a cottage and has a pump house on its back. It only goes sideways, and it does that very fast. When the tide went out in a ring I stood right against the shell, and it went over my head and off to the walls.',
      },
      {
        id: 'keepers-scales',
        kind: 'kill',
        types: ['weigher'],
        count: 1,
        objective: 'Defeat Justicar Oramund in the House of the Scales',
        journal:
          'He asked me to stand on the scales before we began, and I did, and he wrote it down. He is blindfolded, so everything he does is fair. He gives his verdict straight ahead, and then he gives it to both sides. When he held up the balance the only place in the hall that was not guilty was next to him. I was found wanting by about a pound.',
      },
      {
        id: 'keepers-sting',
        kind: 'kill',
        types: ['midnightsting'],
        count: 1,
        objective: 'Defeat Skathrix in the House of the Sting',
        journal:
          'It is dark in that House, and I took the lights for stars, and then they turned round. They are on its back. The sting comes down a good way in front of it, so it is safer close in, which is not what any part of me wanted to hear. Once it went under the floor. I watched the floor.',
      },
      {
        id: 'keepers-lion',
        kind: 'kill',
        types: ['clockworklion'],
        count: 1,
        objective: 'Defeat Regulon in the House of the Lion',
        journal:
          'He was sitting up when I came in, like something over a gate. He pounced, he shook his mane out in every direction, and he opened his mouth and the sun was in it. Then he sat back and breathed in, and I ran for the wall. It was the ninth roar. When it was over the clock in his chest went on to ten, and he lay down and put his head on his paws.',
      },
      {
        id: 'keepers-wright',
        kind: 'kill',
        types: ['starwright'],
        count: 1,
        objective: "Defeat Orsolen in the Wright's House",
        journal:
          'An old elf with chalk on his sleeves, who asked me to hold something for a moment. It was a planet. He throws whatever he is working on, and none of it is finished, so it goes where it likes. He told me twice that he knows how to stop it all and that he has written it down. Afterwards I looked through his pockets. It was a shopping list.',
      },
      {
        id: 'keepers-told',
        kind: 'talk',
        npc: 'cas_sylvaranth_thaon',
        objective: 'Return to Thaon Starglass',
        lines: [
          'All nine. Then for one night nobody is winding it. Come to the window. ... There. Did you see that one go? It was not due until the spring.',
          'They will be back at their posts by breakfast. The machine winds its Keepers up again for as long as it turns, and it turns for as long as the mainspring holds. So it is the mainspring we have to see about.',
          "Orsolen's list. May I? Chalk, oil, string, 'tell somebody about the wyrm'. Underlined twice. ... What wyrm?",
        ],
        journal:
          "With the nine Keepers down the stars over Sylvaranth began to slip, and Thaon made me watch. The Orrery winds its Keepers up again for as long as it turns. The trouble is in the middle, at the mainspring. On Orsolen's shopping list, under chalk, oil and string, it says to tell somebody about the wyrm. Nobody was told.",
      },
    ],
  },
  {
    id: 'orrery-sunwyrm',
    line: 'gate',
    giverNpc: 'cas_sylvaranth_thaon',
    level: 99,
    size: 4,
    name: 'The Sunwound Wyrm',
    series: 'The Starfall Orrery',
    kind: 'quest',
    points: 6,
    giver: 'Thaon Starglass',
    requires: ['orrery-keepers'],
    minLevel: 95,
    blurb: 'The mainspring of the heavens is cracked, and according to a shopping list there is a wyrm in it. The dwarves of Durnhal may have the other half of the plans.',
    opening:
      'The elves drew the heavens and the dwarves made the spring. If anybody knows what is coiled round the sun at the middle of the Starfall Orrery, it is written down in Durnhal Hold, under a pile of something.',
    steps: [
      {
        id: 'sunwyrm-ask',
        kind: 'talk',
        npc: 'cas_sylvaranth_thaon',
        objective: 'Speak with Thaon Starglass in Sylvaranth',
        lines: [
          'I have been through everything Orsolen ever wrote, and it is mostly ducks. My people did the heavens part. The dwarves did the spring. So there must be a dwarven half to the plans, and it will be in Durnhal.',
          'Try Dvalin Runecarver. He keeps the old drawings. Ask politely. Say that the elves of Sylvaranth would be obliged for a sight of them.',
          'If that does not work, say we have always understood that the whole thing was our idea. He will be so cross that he will fetch them to prove you wrong.',
        ],
        journal:
          'The elves drew the heavens and the dwarves made the spring, so the other half of the plans must be in Durnhal Hold. Thaon Starglass says to ask Dvalin Runecarver politely. If that does not work I am to say it was all the elves\' idea.',
      },
      {
        id: 'sunwyrm-dvalin',
        kind: 'talk',
        npc: 'durnhal_dvalin',
        objective: 'Ask Dvalin Runecarver in Durnhal Hold for the dwarven plans',
        lines: [
          'Their idea. THEIR idea. Wait there.',
          "Sheet nine, the Sun Engine. One mainspring, blue steel, four hundred paces of it, wound round one brass sun. And here in the corner, in the old hand: 'Something has crawled in and gone to sleep round the sun. It is warm there and does no harm. Have allowed for it in the reckoning.'",
          'They built him in. A live wyrm. They counted him as a part. And when the spring cracked, it cracked across whatever was lying on it. Nine hundred years wound up in that, hunter. You would be in a temper too.',
          'The songs call him Auronax. He bites a long way in front of him and breathes further. The tail goes right round once. When he throws his head back, look up: the works are coming down, and they come down behind him as well.',
          'The Escapement is held by Winders. That is what we did with old dwarves, and we do not talk about it. Be quick with them.',
        ],
        journal:
          'Dvalin Runecarver fetched the dwarven plans at a run. A wyrm called Auronax crawled into the Orrery while it was being built and went to sleep round the brass sun, and the makers allowed for him in the reckoning and wound the mainspring over him. Now it has cracked across his back. Winders hold the Escapement on the way in. The dwarves made them out of old dwarves and would rather not talk about it.',
      },
      {
        id: 'sunwyrm-winders',
        kind: 'kill',
        types: ['springwinder', 'starreader'],
        count: 8,
        objective: 'Slay 8 Winders or Lost Star-Readers',
        journal:
          'A Winder lifts the key over its head, holds it there, and brings it down, and then it looks to see whether it has wound anything. The Star-Readers stand at the back, mark a line on the floor and send a star along it. One of them told me my fortune. I am to beware of a tall ship. It was somebody else\'s.',
      },
      {
        id: 'sunwyrm-escapement',
        kind: 'visit',
        spot: 'orrery-escapement',
        radius: 13,
        objective: 'Go through the Escapement, past the Wright\'s House',
        journal:
          'This is where the tick comes from. You do not hear it so much as get shaken by it. The whole weight of the sky leans on one tooth, and lets go, and leans on the next. It skips one now and then, and everyone in the world who is asleep turns over.',
      },
      {
        id: 'sunwyrm-engine',
        kind: 'visit',
        spot: 'orrery-sun',
        radius: 30,
        objective: 'Enter the Sun Engine at the hub of the wheel',
        journal:
          'Nine pylons stand round the hub, one for each House, and between them there is no floor. The sun hangs in the middle in its rings, broken open and still too bright to look at. I took the thing coiled underneath it for part of the works. So had everybody. Then it raised its head.',
      },
      {
        id: 'sunwyrm-kill',
        kind: 'kill',
        types: ['sunwyrm'],
        count: 1,
        objective: 'Defeat Auronax, the Sunwound Wyrm',
        journal:
          'He is six times my height, and there is a spring down the length of him that he was never meant to have. I kept off the marks: the bite, the breath in three tongues, the tail going round, the wings, the wheels coming down out of the roof. When he was hurt he struck the hours, one line of light after another round the floor like the hand of a clock, and I walked round ahead of it. Then he uncoiled, all the way, for the first time in nine hundred years, and lay there.',
      },
      {
        id: 'sunwyrm-spring',
        kind: 'visit',
        spot: 'orrery-mainspring',
        radius: 12,
        objective: 'Look at the broken Mainspring behind the Sun Engine',
        journal:
          'The spring is as wide as a road and it goes round until you lose count. The crack is about as long as my hand. Somebody has been here before me, a long time ago, and tied a piece of string round it.',
      },
      {
        id: 'sunwyrm-back',
        kind: 'talk',
        npc: 'cas_sylvaranth_thaon',
        objective: 'Return to Thaon Starglass',
        lines: [
          'String. He was so proud of that string.',
          'Auronax will be back round his sun, I am afraid. The Orrery counts him as a part, and it replaces its parts. Take what he sheds. There is nine hundred years of daylight in those scales, and a smith will not need to light the forge.',
          'So it comes down to the spring. Dvalin writes that Durnhal could draw a new one. It would take forty years, and they want it in writing that the Orrery was their idea.',
          'Or we leave it alone, and it runs down by itself in a thousand years or so, and we find out whether the sky needs it. What do you think?',
        ],
        choices: [
          {
            id: 'wind',
            label: 'Put it in writing. Forty years is not long, for the sky.',
            reply:
              "I was afraid that you would say that. Very well. 'The Starfall Orrery was the idea of the dwarves of Durnhal.' Look at my hand, it is shaking. ... 'With some help.' There. It has only taken us nine hundred years, and it is the second thing we have ever done together.",
            journal:
              "Auronax will wind himself round his sun again, because the Orrery counts him as a part. I told Thaon Starglass to put it in writing, and he did: the Starfall Orrery was the idea of the dwarves of Durnhal, with some help. They will start drawing a new mainspring in the spring. It will take forty years, and until then there is Orsolen's piece of string.",
          },
          {
            id: 'rest',
            label: 'Let it run down. The sky can keep its own time.',
            reply:
              'And if it turns out that the stars were following it all along? ... No. You may be right. My teacher used to say that the best clock is the one nobody has to look at. We shall find out, in a thousand years. Write your name down somewhere, so that they know whom to thank. Or otherwise.',
            journal:
              'Auronax will wind himself round his sun again, because the Orrery counts him as a part. I told Thaon Starglass to let the spring run down by itself, and the sky can keep its own time. We shall find out in about a thousand years whether I was right. He has written my name down so that they know whom to thank, or otherwise.',
          },
        ],
      },
    ],
  },
  {
    id: 'sangrave-invitation',
    line: 'gate',
    giverNpc: 'cas_sylvaranth_faelar',
    level: 98,
    size: 3,
    name: 'An Invitation to Dinner',
    series: 'Castle Sangrave',
    kind: 'quest',
    points: 4,
    giver: 'Faelar Swiftbow',
    requires: [],
    minLevel: 97,
    blurb: 'Bells ring under the eastern woods at midnight, and invitations to dinner have begun to arrive in Sylvaranth. They are for people three hundred years dead. One is for you.',
    opening:
      'The wardens of Sylvaranth found the first one pinned to a beech in the eastern woods: a black card, red wax and silver ink. Lord Vorkhail Sangrave requests the pleasure of your company at dinner. There has been nobody of that name in those woods for three hundred years.',
    steps: [
      {
        id: 'sangrave-ask',
        kind: 'talk',
        npc: 'cas_sylvaranth_faelar',
        objective: 'Speak with Faelar Swiftbow, the Warden of Sylvaranth',
        lines: [
          'This came for you. It was pinned to a tree a day from the nearest road, so I would not take it as a comment on your fame. Black card, red wax, silver ink. The ink is still wet.',
          'Lord Vorkhail Sangrave, at dinner, this evening. We have had nineteen of these. Eighteen were for elves who have been dead for three centuries. One was for my mother, who is not, and who wants to know what to wear.',
          'At midnight there are bells. Under the ground. I have walked those woods for two hundred years and I know every stone in them, and last month there was a new one. It is the top of a gatehouse. Two black towers, a rusted portcullis, roses all over it, and a Monster Gate standing in the doorway.',
          'My wardens will not go near it. The deer will not either, and the deer have more sense. Go and look. Do not accept anything to drink.',
        ],
        journal:
          'Faelar Swiftbow gave me an invitation to dinner with Lord Vorkhail Sangrave, for this evening. Eighteen more came for elves three hundred years dead. Bells ring under the eastern woods at midnight, and the top of a gatehouse has come up among the trees with a Monster Gate in its doorway. I am not to accept anything to drink.',
      },
      {
        id: 'sangrave-gate',
        kind: 'visit',
        spot: 'sangrave-gate',
        radius: 12,
        objective: 'Go to the Sable Gatehouse in the eastern woods',
        journal:
          'Two black towers lean together among the trees, sunk up to their top windows. The roses on them are red, and they should not be out at this time of year. Nothing sings there. The Monster Gate stands between the towers, and somebody has swept the leaves off the path in front of it.',
      },
      {
        id: 'sangrave-lirien',
        kind: 'talk',
        npc: 'cas_sylvaranth_lirien',
        objective: 'Ask Lirien Moonwhisper who the Sangraves were',
        lines: [
          'Sangrave. I had hoped that the moonwell had forgotten that name. Some nights it shows me a lighted window. It is a long way down.',
          'They held those woods before we would have them back, and Vorkhail was the best of them. Then came the Long Winter, the hardest there had ever been. He opened his gates. He took in everyone he could find, two hundred of them, and there was food in the castle for sixty.',
          'There is a font under that castle, and it is older than the castle. Something in it made him an offer: that nobody under his roof would die. He was a good lord. He drank to it. By morning the whole place had gone down into the ground, as quietly as a stone into a pond.',
          'It kept its word. Nobody has died in there. Not one, not of anything, in three hundred years. Think about that for a moment, hunter. And then think about what they have been having for dinner.',
        ],
        journal:
          'Lirien Moonwhisper knew the name. In the Long Winter Lord Vorkhail Sangrave took two hundred people in out of the snow, and something in an old font under his castle promised him that nobody beneath his roof would die. He drank to it. The castle sank into the wood that same night. Nobody in it has died in three hundred years, and nobody has left it either.',
      },
      {
        id: 'sangrave-porch',
        kind: 'visit',
        spot: 'sangrave-gatehouse',
        radius: 12,
        objective: 'Go down through the gate to Castle Sangrave',
        journal:
          'The gate lets you out in a porch with the candles lit. There was a card on a stand with my name on it, in that silver ink, and a small drawing of where I would be sitting. It is very clean down there. A long way off people were laughing at something. I listened for a while, and it was always the same laugh.',
      },
      {
        id: 'sangrave-footmen',
        kind: 'kill',
        types: ['palefootman', 'kennelhound'],
        count: 8,
        objective: 'Slay 8 Sangrave Footmen or Kennel Hounds',
        journal:
          'The footmen bow first. The cut comes out of the bow, and I have learned not to bow back. The hounds do not bark at all. When one of them flattens itself on the floor and looks the other way, it is not being shy.',
      },
      {
        id: 'sangrave-aldric',
        kind: 'kill',
        types: ['bleedingknight'],
        count: 1,
        objective: 'Defeat Ser Aldric Vane in the Barbican',
        journal:
          'He was standing in the middle of the yard with his sword point down, and he asked me, very civilly, to try harder than the last one. He cleaves, he comes in behind the point, and where he has bled the floor stands up in spikes. When he knelt on his sword I went and stood beside him, and the ring went out past me. He thanked me. He was already getting up again when I left.',
      },
      {
        id: 'sangrave-told',
        kind: 'talk',
        npc: 'cas_sylvaranth_faelar',
        objective: 'Return to Faelar Swiftbow',
        lines: [
          'So they are all still in there, laying the table. My grandfather used to ride with Aldric Vane. He said it was the only human he ever met who was never late.',
          'He swore to hold that gate until his lord was dead. There it is, then. While the bargain stands not one of them can lie down, and the bargain stands for as long as Vorkhail sits at the head of the table.',
          'Lirien wants you. She has been at the well since you left, and she has drawn eight more faces. She looks tired. Take her something that is not a flower. Everybody takes her flowers.',
        ],
        journal:
          'Ser Aldric swore to hold the gate until his lord was dead, and his lord cannot die, and so nor can he. The bargain stands for as long as Lord Vorkhail sits at the head of his table. Lirien Moonwhisper has seen eight more of the household in the moonwell and wants to speak to me.',
      },
    ],
  },
  {
    id: 'sangrave-household',
    line: 'gate',
    giverNpc: 'cas_sylvaranth_lirien',
    level: 99,
    size: 4,
    name: 'The Household',
    series: 'Castle Sangrave',
    kind: 'quest',
    points: 8,
    giver: 'Lirien Moonwhisper',
    requires: ['sangrave-invitation'],
    minLevel: 97,
    blurb: 'Eight of the household keep the doors between Lord Sangrave\'s gate and his table. None of them can die. Lirien Moonwhisper would like somebody to give them an evening off.',
    opening:
      'The moonwell has shown Lirien eight faces, one to a night, each in a lighted room a long way down: the master of the hunt, the cook, the lady of the garden, the abbess, the headsman, a guest, something in the library, and something in the bells.',
    steps: [
      {
        id: 'household-ask',
        kind: 'talk',
        npc: 'cas_sylvaranth_lirien',
        objective: 'Speak with Lirien Moonwhisper by the moonwell in Sylvaranth',
        lines: [
          'Eight of them. I have drawn the rooms as well as I could. Most of the halls come in pairs, one either side: the kennels and the larder, the chapel and the dungeon, the ballroom and the library. A door does not open until everyone who holds it is down. Whoever built the place liked things to match.',
          'The garden is a maze. Rosaline Thorne planted it, and she did not want anyone to find the way out. No gap is ever opposite the next. Keep walking, and do not pick the roses. She counts them.',
          'Each of them was somebody. The cook had two hundred to feed. The abbess said the words. The Count only came for the evening, and he was dancing when it happened. Be quick, and be kind if there is time.',
          'They will show you where the blow is going to fall. They were brought up properly. What those people wore they leave to you as it is; what the beasts leave you will have to take to a forge.',
        ],
        journal:
          'Lirien Moonwhisper drew me the castle. The kennels and the larder lie either side of the drowned ward, the chapel and the dungeon either side of the Red Garden, the ballroom and the library either side of the Great Hall, and the Belfry comes after them. Each door opens when everyone who holds it is down. The household leave the clothes they stood in, whole, and the beasts leave what a forge can use.',
      },
      {
        id: 'household-kennels',
        kind: 'kill',
        types: ['moonbound'],
        count: 1,
        objective: 'Defeat Lupharr in the Kennels',
        journal:
          'The moon is out in the Kennels, and there is no window. He was the master of the hunt. Somebody had put him on a silver chain, for everyone\'s good, and the chain had not lasted. He leaps half the room. When he howled I went over backward. When he swung what was left of the chain I was right underneath it, which is where to be.',
      },
      {
        id: 'household-larder',
        kind: 'kill',
        types: ['larderthing'],
        count: 1,
        objective: 'Defeat Gristle in the Larder',
        journal:
          'There was a feast that night, and nothing in the castle would die, and that turned out to include the feast. The cook made the best of it. It is as big as a barn, it is sewn up with kitchen string, and it wanted to give me something to eat. Mind the hook, which brings back whatever it finds. Mind the ceiling too.',
      },
      {
        id: 'household-garden',
        kind: 'kill',
        types: ['redhuntress'],
        count: 1,
        objective: 'Defeat Rosaline Thorne in the Red Garden',
        journal:
          'It took me a long time to find her, and she had been watching for all of it. She shoots roses. They arrive thorns first. When she shut the thicket round herself I was inside it, and we looked at each other for a while. I asked if the roses had always been red. She said no, they had been white, and I should ask her how she did it. I did not ask.',
      },
      {
        id: 'household-chapel',
        kind: 'kill',
        types: ['bloodabbess'],
        count: 1,
        objective: 'Defeat Abbess Marrowen in the Chapel of the Long Night',
        journal:
          'She does not touch the floor. She was reading the office for the dead to a chapel full of people who were not, and she did not lose her place when I came in. The cups on the floor fill up by themselves. When the bell tolls the place to be is right beside her, and if you get there in time she says bless you.',
      },
      {
        id: 'household-dungeon',
        kind: 'kill',
        types: ['headsman'],
        count: 1,
        objective: 'Defeat Mordrake in the Dungeon',
        journal:
          'He has a list. One name a day for three hundred years, and every one of them has got up again, so he ticks them off and starts over. He apologised for the state of the axe. It falls in one straight line, and there is time to leave it. When the chains go out, stand between two of them. He seemed glad of a new face.',
      },
      {
        id: 'household-ballroom',
        kind: 'kill',
        types: ['maskedcount'],
        count: 1,
        objective: 'Defeat Count Lucent Vey in the Ballroom',
        journal:
          'He asked if I danced, and I said that I did not, and he said that it was only walking with better manners, and then he was fifteen paces nearer with the point at my collar. For a time there were five of him. When he took his bow I was close enough to be bowed to, and it went over my head. He kissed the sword and fell down beautifully.',
      },
      {
        id: 'household-library',
        kind: 'kill',
        types: ['chandelierwidow'],
        count: 1,
        objective: 'Defeat Veshkara in the Library',
        journal:
          'The spider in the library wears a chandelier, and she is better read than I am. She asked me what had happened since the third shelf. I was telling her about the Falenstine sewers when she drew her legs in and looked up. So did I, and we both got out of the way of it. The little ones come down on threads with their candles lit.',
      },
      {
        id: 'household-belfry',
        kind: 'kill',
        types: ['belfryfiend'],
        count: 1,
        objective: 'Defeat Noctharyx in the Belfry',
        journal:
          'It was carved to frighten things away, and it had been waiting three hundred years for something to frighten. I did what I could. It dives the length of the tower and pulls the masonry down. When it hits the bell with its own fist the sound goes out like a wall, and right underneath it is quite quiet. That was the bell they hear in Sylvaranth.',
      },
      {
        id: 'household-told',
        kind: 'talk',
        npc: 'cas_sylvaranth_lirien',
        objective: 'Return to Lirien Moonwhisper',
        lines: [
          'The window went dark for an hour. Do you know how long I have waited for one of them to put out a light and go to bed?',
          'They will be up again. You know that. Nobody lies down for good under that roof while the bargain stands. But an hour is an hour.',
          'Lord Aerendil wants to see you. He has asked me four times what you found down there, and each time he pretended that he was asking about something else. He knew Vorkhail. He will not tell you about it unless you ask him about the chair.',
        ],
        journal:
          'For one hour the window in the moonwell was dark, and Lirien Moonwhisper cried and said that it was the smoke. The household will be up again. Lord Aerendil knew Lord Vorkhail, and he will not talk about it unless I ask him about the chair.',
      },
    ],
  },
  {
    id: 'sangrave-lord',
    line: 'gate',
    giverNpc: 'cas_sylvaranth_aerendil',
    level: 99,
    size: 4,
    name: 'The Last Course',
    series: 'Castle Sangrave',
    kind: 'quest',
    points: 6,
    giver: 'Lord Aerendil',
    requires: ['sangrave-household'],
    minLevel: 97,
    blurb: 'Lord Aerendil was asked to dinner at Castle Sangrave three hundred years ago, and he did not go. There is still a chair with his name on it. He would like somebody to make his apologies.',
    opening:
      'There is an empty chair at Lord Sangrave\'s right hand, and the card in front of it has gone yellow. Lord Aerendil has known about it for three hundred years. He has never spoken of it, because nobody has ever asked.',
    steps: [
      {
        id: 'lord-ask',
        kind: 'talk',
        npc: 'cas_sylvaranth_aerendil',
        objective: 'Ask Lord Aerendil of Sylvaranth about the empty chair',
        lines: [
          'At his right hand. With a card. ... Yes. That one is mine.',
          'He sent a rider to us in the Long Winter. He had two hundred people and food for sixty, and he asked us for grain. I was a careful lord. I wrote back that the matter would be considered.',
          'So he asked me to dinner, to see for myself. I did not go. I told myself that it was the snow.',
          'A good man asked his neighbour for help, and then he asked the thing in the font. The font answered first. I have had three hundred years to consider the matter.',
          'He will be polite. The courtesies come first, and they have a long reach. He goes to mist and comes out of it behind you. When he lifts the cup, everything in the hall that bleeds goes to him, and the only safe place is at his feet.',
          'Give him my apologies. Then put an end to dinner.',
        ],
        journal:
          "The empty chair beside Lord Sangrave is Lord Aerendil's. In the Long Winter Vorkhail asked him for grain, and he answered that the matter would be considered. So Vorkhail asked the font. Aerendil wants me to make his apologies, and then to put an end to dinner.",
      },
      {
        id: 'lord-guard',
        kind: 'kill',
        types: ['castlehalberd', 'redhandmaid', 'candlecrawler'],
        count: 10,
        objective: 'Slay 10 Castle Halberdiers, Crimson Handmaids or Candle Crawlers',
        journal:
          'The guard salutes before it lifts the halberd, and then holds it up there long enough to be fair. The handmaids keep to the far side of the room and flick something off their fingers, and they say that it is only the light. The candles have grown legs. Somebody had to carry them.',
      },
      {
        id: 'lord-table',
        kind: 'visit',
        spot: 'sangrave-throne',
        radius: 28,
        objective: 'Pass the last door and stand before the Long Table',
        journal:
          'It is the last hall and the greatest. The banners go up further than I could see, and down either side of the floor there is a channel with something red going slowly along it to a door behind the high seat. He was on his feet with a cup in his hand. He was waiting for me to find my place, because he would not sit down first.',
      },
      {
        id: 'lord-kill',
        kind: 'kill',
        types: ['undyinglord'],
        count: 1,
        objective: 'Defeat Lord Vorkhail Sangrave, the Undying',
        journal:
          "I made Lord Aerendil's apologies. He thought about it, and said that it had been a very bad winter and he quite understood, and then he picked up his sword. I kept off the marks: the long cut, the mist, the blow that went out in six directions, the bats out of his cloak in three. When he drank I stood at his feet. When he was hurt the night came in from the walls, and the last of it closed where he was standing. Then he sat down in his chair, carefully, as if somebody were asleep, and the cup went over.",
      },
      {
        id: 'lord-font',
        kind: 'visit',
        spot: 'sangrave-font',
        radius: 9,
        objective: 'Look into the Font behind the high seat',
        journal:
          'Behind the high seat is a small bare room with a basin in the floor, and that is where the red goes. It was quite still. It showed me my own face. Then it asked me, in a very reasonable voice, whether there was anybody I would rather did not die. I thought of several. Then I went back upstairs.',
      },
      {
        id: 'lord-back',
        kind: 'talk',
        npc: 'cas_sylvaranth_aerendil',
        objective: 'Return to Lord Aerendil',
        lines: [
          'You told him. What did he say?',
          'A very bad winter. Yes. He would say that. He always let other people off.',
          'And the font asked you as well. It asks everyone. He will be back in his chair by tonight, hunter, and so the question is what should be done about it.',
          'I can have it filled with stone, and every one of them will go, in their beds, as they ought to have gone that spring. Or it can be let alone. You have met them. I have only written letters.',
        ],
        choices: [
          {
            id: 'stone',
            label: 'Fill it with stone. They have been ready for a long time.',
            reply:
              'Then I shall go down and see to it myself, and sit in that chair while it is done. It will take years. Whatever we drop in, it will give back in the morning, very politely. But I have the time, and this once I am not going to consider the matter.',
            journal:
              'Lord Aerendil has sent for masons. He means to fill the font with stone, and to sit in his own chair at that table until it is done, which will take years, because the font gives everything back in the morning. Until then Lord Vorkhail will be in his place every evening, and there will be a card with my name on it.',
          },
          {
            id: 'ask',
            label: 'Ask them. It is their dinner.',
            reply:
              'Ask them. ... In three hundred years that did not occur to one of us. Very well. I shall accept the invitation. I shall take some grain with me, and go round the table, and write down what each of them says. It will be slow. Most of them only have a moment before the soup.',
            journal:
              'Lord Aerendil has accepted the invitation at last. He is taking a sack of grain, and he means to go round the table and ask every one of them what they want done about the font. It will be slow, because most of them only have a moment before the soup. Until he is finished Lord Vorkhail will be in his place every evening, and there will be a card with my name on it.',
          },
        ],
      },
    ],
  },
];
