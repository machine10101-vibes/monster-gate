/**
 * What Gidra's three raids give up (src/data/gidraDens.js, src/data/gidraBosses.js): the best there is, for hunters who have
 * done everything else and brought nine others. Written in the same tables as the grand instances' (src/data/orreryGear.js),
 * by a rule of its own: every one of the twenty-four, person or beast, leaves whole pieces and no parts, at least two things to hope for, and a master
 * leaves a great sword, a staff, a suit and a trinket. A raid has a weapon for every class, two suits, a shield and six trinkets.
 * src/data/grandGear.js joins them.
 */
import { leaves, melee, shot, spell } from './grandGearKit.js';

/** What the raids had by them to drink. */
export const GIDRA_FLASKS = {
  bottledlight: { id: 'bottledlight', name: 'Bottled Light', desc: 'A faceted flask with seven colours in it, one on top of another, that will not mix however it is shaken. It tastes of each of them in turn and leaves your teeth bright. Drink to restore 90% of your health (at least 120).', price: 130, heal: 120, kind: 'potion', drink: true },
  ninthpouring: { id: 'ninthpouring', name: 'The Ninth Pouring', desc: 'A lidded jade cup of tea from the ninth time the same leaves were used. The first was for the throat and the second for the thirst. This one is for getting up again. Drink to restore 90% of your health (at least 120).', price: 130, heal: 120, kind: 'potion', drink: true },
  stilltide: { id: 'stilltide', name: 'Still Tide', desc: 'A conch stopped with coral, full of sea from a place with no waves in it. Hold it to your ear and there is nothing at all, which is a great rest. Drink to restore 90% of your health (at least 120).', price: 130, heal: 120, kind: 'potion', drink: true },
};

/** Whole weapons. `cls` is who each is made for; nothing stops another from carrying it. */
export const GIDRA_WEAPONS = [
  // ------------------------------------------------------------------------------------------ the Prism Vault
  {
    id: 'glintdual', wtype: 'dual', name: 'Left Bite and Right Bite', monster: 'splithound', cls: 'rogue', reqLevel: 99, reqAttack: 97,
    desc: "The two long fangs of a hound that was cut down the middle and never minded: curved blades of clear glass with a hot vein of rose down the one and a cold vein of blue down the other, gripped in cracked lilac stone and bound in silver wire. Lay them side by side and there is one shadow.",
    it: melee('dual', 112, 2.35, 1.95, 0.27, 0.11, 6, 4, "Dual blades. A Rogue's pair; they were always one dog."),
  },
  {
    id: 'geodehammer', wtype: 'hammer', name: 'Half a Mountain', monster: 'geodeback', cls: 'paladin', reqLevel: 99, reqAttack: 97,
    desc: "One geode off Old Geodeback's shell, as big as a helmet and sawn clean in two: rough grey stone at the back of it, and at the face a bowl of violet crystals with something burning low in the middle. A silver claw holds it to a short haft of lilac stone. The other half is still on him, and it knows.",
    it: melee('swordshield', 176, 2.55, 2.05, 0.53, 0.24, 12, 11, "One-handed. A Paladin's hammer; break it open and there is more of it."),
  },
  {
    id: 'lensstaff', wtype: 'staff', name: 'The Burning Glass', monster: 'lensbearer', cls: 'mage', reqLevel: 99, reqSpirit: 98,
    desc: "A lens as broad as a shield, ground by somebody who had all the time there is, hung in a double ring of silver on a tall staff and turning by itself to find the sun. There is no sun down there. It found one. Seven little lenses, one of each colour, go round the rim.",
    it: spell('staff', 110, 0.62, 6, 'burningray', 'Burning Glass', "A war staff. A Mage's staff; hold still, it is only looking."),
  },
  {
    id: 'glasswingbow', wtype: 'longbow', name: "Ysolune's Span", monster: 'glasswing', cls: 'ranger', reqLevel: 99, reqAgility: 97,
    desc: "A great bow made of one pair of moth's wings held open: panes of stained glass, violet and rose and lime, leaded in silver, two long feathered feelers curling back from the tips and a grip of white fur. Dust comes off it when it is drawn. Breathe out.",
    it: shot('longbow', 124, 0.5, 8, "A longbow. A Ranger's great bow; it goes towards the light."),
  },
  {
    id: 'echosword', wtype: 'onesword', name: 'Said Twice', monster: 'hollowecho', cls: 'warrior', reqLevel: 99, reqAttack: 98,
    desc: "A straight sword of silver mirror with no maker's mark, and a hand's breadth beside it, never touching, the same sword again in pale violet glass. The one in your hand cuts. The other cuts a moment later, in the same place, and a little better.",
    it: melee('swordshield', 154, 2.8, 2.25, 0.36, 0.15, 9, 7, "Sword and shield. A Warrior's sword; it agrees with itself."),
  },
  {
    id: 'veinmawscythe', wtype: 'scythe', name: 'Under the Hill', monster: 'veinworm', cls: 'warrior', reqLevel: 99, reqAttack: 97,
    desc: "One hooked mandible of the Seam Worm, as long as a door, on a haft of its own ringed hide: black stone down the back, and along the whole of the inner edge the raw seam that it was eating when you met it, violet and aqua and lit. It pulls towards the ground. It can smell ore.",
    it: melee('twohand', 198, 3.65, 2.85, 0.58, 0.25, 14, 11, "Two-handed. A Warrior's scythe; what it cuts was already cracked."),
  },
  {
    id: 'candledagger', wtype: 'dagger', name: 'The Last Wick', monster: 'candelabrum', cls: 'rogue', reqLevel: 99, reqAttack: 98,
    desc: "A dagger poured and not forged: a long drip of white wax gone as hard as horn, silver at the guard where the dish was, and out at the very point of it a small gold flame that leans the way that you are about to go. Nine hundred and ninety-nine others were put out first.",
    it: melee('swordshield', 114, 2.05, 1.65, 0.3, 0.11, 5, 3, "One-handed. A Rogue's dagger; the dark comes after."),
  },
  {
    id: 'vaelithgreatsword', wtype: 'twosword', name: 'Where the Light Comes Apart', monster: 'vaelith', cls: 'warrior', reqLevel: 99, reqAttack: 99,
    desc: "One scale from along Vaelith's back, as tall as a man: a blade of clear crystal a hand thick with white light going in at the guard and all seven colours coming out along the edge, each in its own facet. The guard is the two horns of the first head, in silver. Nobody made this. It was dreamed the right size.",
    it: melee('twohand', 212, 3.4, 2.65, 0.62, 0.28, 15, 14, "Two-handed. A Warrior's great sword; seven cuts, and you see only the white one."),
  },
  {
    id: 'vaelithstaff', wtype: 'staff', name: 'The First Colour', monster: 'vaelith', cls: 'mage', reqLevel: 99, reqSpirit: 99,
    desc: "A staff of lilac crystal that opens at the top into a dragon's claw of silver, and between the talons, touching none of them, a seven-sided prism that turns. Whatever comes out of it has no name in any tongue, because it was there before there was anyone to look.",
    it: spell('staff', 116, 0.62, 6, 'firstcolour', 'The First Colour', "A war staff. A Mage's staff; you will not be able to describe it."),
  },
  // ------------------------------------------------------------------------------------------ the Jade Court
  {
    id: 'thresholdhammer', wtype: 'hammer', name: "The Lion's Pearl", monster: 'thresholdlion', cls: 'paladin', reqLevel: 99, reqAttack: 97,
    desc: "The ball that Old Threshold kept under one paw for as long as there has been a gate: openwork jade, a ball within a ball within a ball, each of them turning, on a haft of red lacquer with a gold lion's mask for a collar. He let nobody play with it. That was the whole of his trouble.",
    it: melee('swordshield', 178, 2.55, 2.05, 0.53, 0.24, 12, 11, "One-handed. A Paladin's hammer; it rolls back to you."),
  },
  {
    id: 'kettlemaul', wtype: 'twohammer', name: 'The Third Pouring', monster: 'brotherkettle', cls: 'paladin', reqLevel: 99, reqAttack: 98,
    desc: "Brother Kettle's own, which he swung as often as he poured: a black iron kettle as big as a barrel, cast all over in cloud scrolls, lid wired down with gold, lashed crosswise to a pole of old bamboo. It is full and it is on the boil. Steam comes out of the spout when it is pleased with itself.",
    it: melee('twohand', 229, 3.1, 2.55, 0.72, 0.34, 16, 16, "Two-handed. A Paladin's maul; do have another."),
  },
  {
    id: 'whitefeatherdual', wtype: 'dual', name: 'Good Evening, Good Night', monster: 'whitefeather', cls: 'rogue', reqLevel: 99, reqAttack: 98,
    desc: "Lady Whitefeather's war fans, folded: each a hand's breadth of white lacquered ribs with steel let into the edge and black tips like a crane's wing, a red cord and a jade bead swinging from the pin. Opened, they have a painting on them, of a pond with somebody lying in it. It is a very good likeness.",
    it: melee('dual', 114, 2.35, 1.95, 0.27, 0.11, 6, 4, "Dual blades. A Rogue's pair; the first is a greeting."),
  },
  {
    id: 'greatbellstaff', wtype: 'staff', name: 'Nine Hundred Prayers', monster: 'greatbell', cls: 'mage', reqLevel: 99, reqSpirit: 98,
    desc: "A pilgrim's staff of dark wood with a ring of green bronze at the head of it, and hung in the ring a small copy of the Abbot, who is a bell. Every line of a very long prayer is cast round the lip. Six loose rings chime on the shoulders of the big one when it is set down, and the sound does not stop at the edge of the room.",
    it: spell('staff', 110, 0.62, 6, 'bellnote', 'One Clear Note', "A war staff. A Mage's staff; listen for where it ends."),
  },
  {
    id: 'koibow', wtype: 'longbow', name: 'Leap the Gate', monster: 'koiempress', cls: 'ranger', reqLevel: 99, reqAgility: 98,
    desc: "A bow like two carp jumping away from one another: each limb a long gold and vermilion fish in full scale, tail at the grip and mouth at the tip, whiskers flying, the string held in their lips. They say that a carp that gets over the falls becomes a dragon. Every arrow is another try.",
    it: shot('longbow', 126, 0.5, 8, "A longbow. A Ranger's great bow; upstream is the only way there is."),
  },
  {
    id: 'ninefoldspear', wtype: 'spear', name: 'Order of the Day', monster: 'ninefold', cls: 'warrior', reqLevel: 99, reqAttack: 98,
    desc: "The glaive from the General's upper hands: a broad crescent blade with a cloud cut through it, coming out of the mouth of a gilt dragon, a red horsetail at the neck, on a long pole of black lacquer shod in bronze. He gave three commands with it in two thousand years. All three were forward.",
    it: melee('twohand', 184, 3.75, 1.5, 0.48, 0.2, 12, 10, "Two-handed. A Warrior's spear; he has eight thousand more like it, and each has somebody holding it."),
  },
  {
    id: 'peachdagger', wtype: 'dagger', name: 'The Stone in the Peach', monster: 'peachstone', cls: 'rogue', reqLevel: 99, reqAttack: 98,
    desc: "A short broad knife carved from one peach stone as long as your forearm, wrinkled red-brown all down the back and ground to a bright edge on the other side, a green jade leaf for a guard and a twist of straw round the grip. Grandfather Peachstone ate the fruit off it. It took him nine hundred years and he is sorry that it is gone.",
    it: melee('swordshield', 116, 2.05, 1.65, 0.3, 0.11, 5, 3, "One-handed. A Rogue's dagger; something will grow where it goes in."),
  },
  {
    id: 'oruyengreatsword', wtype: 'twosword', name: 'The Ninth River', monster: 'oruyen', cls: 'warrior', reqLevel: 99, reqAttack: 99,
    desc: "A great sword of pale jade with a river running down the middle of it, really running, from the guard to the point and out into the air, where it is gone. Gold clouds curl along the back of the blade, and the guard is a dragon bitten on to its own tail. Eight rivers are on the map. This is the one that the others come from.",
    it: melee('twohand', 212, 3.4, 2.65, 0.62, 0.28, 15, 14, "Two-handed. A Warrior's great sword; nobody has ever been cut by it twice in the same place."),
  },
  {
    id: 'oruyenstaff', wtype: 'staff', name: 'The Pearl of Oruyen', monster: 'oruyen', cls: 'mage', reqLevel: 99, reqSpirit: 99,
    desc: "A staff made by a dragon no thicker than your arm: gold and green, wound up a stem of white jade with its whiskers streaming, and holding just clear of its chin a pearl as big as a fist with weather inside it. If it rains in the pearl, it will rain.",
    it: spell('staff', 116, 0.62, 6, 'riverpearl', 'Weather', "A war staff. A Mage's staff; it only lends it to you."),
  },
  // ------------------------------------------------------------------------------------------ the Bone Choir
  {
    id: 'tollmaul', wtype: 'twohammer', name: "The Sexton's Anchor", monster: 'tollkeeper', cls: 'paladin', reqLevel: 99, reqAttack: 98,
    desc: "What Barnabas Toll went down with and has been carrying ever since: an iron ship's anchor with one fluke broken, rust and weed and barnacles on it, two turns of chain round the shank and a small brass bell that somebody hung there for company. He used to ring for the drowned. There got to be too many.",
    it: melee('twohand', 229, 3.1, 2.55, 0.72, 0.34, 16, 16, "Two-handed. A Paladin's maul; it has only ever gone one way."),
  },
  {
    id: 'lurestaff', wtype: 'staff', name: 'The Kindly Light', monster: 'lanternjaw', cls: 'mage', reqLevel: 99, reqSpirit: 97,
    desc: "Lanternjaw's lure, still lit: a long bending stalk of speckled hide that grows out of a handful of needle teeth and hangs over at the top, and there, swaying, a soft round teal lamp with something small curled up asleep in it. Everybody who followed it said afterwards how kind it looked. They said it from inside.",
    it: spell('staff', 110, 0.62, 6, 'lurelight', 'This Way', "A war staff. A Mage's staff; come a little closer."),
  },
  {
    id: 'veildagger', wtype: 'dagger', name: 'Thin Mercy', monster: 'sisterveil', cls: 'rogue', reqLevel: 99, reqAttack: 97,
    desc: "A needle of clear jelly gone to glass, as long as your hand and hollow all the way down, with a violet thread of something in the hollow. Four short tentacles curl round your knuckles for a guard. They are quite gentle. She never wanted it to hurt, she wanted it to stop.",
    it: melee('swordshield', 114, 2.05, 1.65, 0.3, 0.11, 5, 3, "One-handed. A Rogue's dagger; you will hardly feel it, and then you will not."),
  },
  {
    id: 'cantorhammer', wtype: 'hammer', name: 'The Low Note', monster: 'bonecantor', cls: 'paladin', reqLevel: 99, reqAttack: 97,
    desc: "A mace of seven organ pipes, each one a thigh bone bored and tuned, bound in a bundle with bands of green brass: the longest in the middle, mouths cut all round, a rose window the size of a coin on the boss. Swing it and it sounds. It is the note that you feel in your teeth when a very large door is shut.",
    it: melee('swordshield', 178, 2.55, 2.05, 0.53, 0.24, 12, 11, "One-handed. A Paladin's hammer; all stand."),
  },
  {
    id: 'reefboxerdual', wtype: 'dual', name: 'One, Two', monster: 'reefboxer', cls: 'rogue', reqLevel: 99, reqAttack: 98,
    desc: "Knuckles' own two fists, off him, and no hard feelings: the folded clubs of a mantis shrimp as long as your forearm, orange and green and electric blue, worn along the hand like a boxer's wraps, with a white knuckle of bone at the end of each that goes faster than water can get out of the way.",
    it: melee('dual', 116, 2.35, 1.95, 0.27, 0.11, 6, 5, "Dual blades. A Rogue's pair; the bell has gone."),
  },
  {
    id: 'nautilussword', wtype: 'onesword', name: 'The Next Chamber', monster: 'nautilarch', cls: 'warrior', reqLevel: 99, reqAttack: 98,
    desc: "A broad curved sword cut from the wall of the Old Nautilarch's shell: cream without and mother-of-pearl within, striped in rust, the blade getting wider by the same amount at every rib until it stops, and the guard the small tight curl where he began. Count the ribs. There is one for every thousand years.",
    it: melee('swordshield', 156, 2.8, 2.25, 0.36, 0.15, 9, 7, "Sword and shield. A Warrior's sword; he had just moved out of it."),
  },
  {
    id: 'marrowbow', wtype: 'longbow', name: 'Backbone', monster: 'longmarrow', cls: 'ranger', reqLevel: 99, reqAgility: 98,
    desc: "A bow as tall as its hunter and made of somebody's spine: forty joints of white bone, thick at the grip and as small as knuckles at the tips, every one with its thorn, and a cold teal cord running through the hole in the middle of them all. It bends of its own accord. That is the unsettling thing about it.",
    it: shot('longbow', 126, 0.5, 8, "A longbow. A Ranger's great bow; it straightens up when it is spoken to."),
  },
  {
    id: 'karthoumgreatsword', wtype: 'twosword', name: 'The Fifth Jaw', monster: 'karthoum', cls: 'warrior', reqLevel: 99, reqAttack: 99,
    desc: "The lower jaw of one of Karthoum's five dreams of himself, and the teeth are in it still: a long curved blade of drowned bone with a row of them down the edge, each as big as a spearhead, coral grown into the root and teal light in the sockets. The grip is the hinge. It closes.",
    it: melee('twohand', 214, 3.4, 2.65, 0.62, 0.28, 15, 14, "Two-handed. A Warrior's great sword; four of them were only watching."),
  },
  {
    id: 'karthoumstaff', wtype: 'staff', name: 'High Water', monster: 'karthoum', cls: 'mage', reqLevel: 99, reqSpirit: 99,
    desc: "A bishop's crook made of one long rib, curled over at the top, and where the lamb would stand there is a wave: a hand's breadth of green sea standing up by itself and about to break. It has been about to break for longer than there have been boats.",
    it: spell('staff', 116, 0.62, 6, 'tidebolt', 'High Water', "A war staff. A Mage's staff; everybody out."),
  },
];

/** Whole suits, five pieces each: one from the master of each raid and one from another of its eight. */
export const GIDRA_SUITS = [
  {
    id: 'vaelithset', name: 'Raiment of the First Dream', monster: 'vaelith', tier: 'cloth', role: 'Mage', req: { reqSpirit: 98 },
    stats: { mana: 176, spell: 0.34, hp: 92 }, bonus: 'Full set: +176 max mana, +34% spell damage and +92 max health.',
    blurb: "Robes that the First Head dreamed for whoever was going to come and wake it: silk so white that it has every colour in it, panes of crystal sewn in at the shoulder and the hem, and a slow light going round the whole of it that is never the same when you look back. Dropped piece by piece by Vaelith, the Dream of the First Head.",
    pieces: [
      ['helm', 'vaelithhelm', 'Crown of Seven', 13, 'A circlet of silver with seven tall crystals standing from it, red at one temple and violet at the other, over a hood of white silk. They lean in when you are thinking.'],
      ['chest', 'vaelithchest', 'Robe of Unbroken Light', 18, "A white robe with a stole of lilac crystal scales down the front, a prism at the breast, and out from under it on either side every colour in order, faint, like the edge of a soap bubble."],
      ['arms', 'vaelitharms', 'Facet Sleeves', 12, 'Wide silk sleeves with a fan of three crystal panes at each shoulder, like a small wing just coming, and silver rings on the fingers joined to the wrist by chains.'],
      ['legs', 'vaelithlegs', 'Skirts of the Spectrum', 15, 'Long white skirts cut in seven panels, each lined in its own colour. They only show when you turn round.'],
      ['boots', 'vaelithboots', 'Steps of Clear Glass', 12, 'Slippers of white silk on soles of crystal a finger thick. There is a print of light where you have been, and then there is not.'],
    ],
  },
  {
    id: 'glasswingset', name: "The Moth's Good Coat", monster: 'glasswing', tier: 'leather', role: 'Ranger, Rogue', req: { reqAgility: 97 },
    stats: { stamina: 160, crit: 0.25 }, bonus: 'Full set: +160 max stamina and +25% critical chance.',
    blurb: "Soft grey hide with a white ruff as thick as a pillow, and on the back and the shoulders the small under-wings of Ysolune Glasswing in leaded panes of violet and rose. It makes no noise at all. Lamps follow it about. Dropped piece by piece by Ysolune Glasswing.",
    pieces: [
      ['helm', 'glasswinghelm', 'Feathered Feelers', 14, 'A close hood of silver-grey fur with two long feathered feelers sweeping back from the brow and a pair of round dark lenses that see by any light at all.'],
      ['chest', 'glasswingchest', 'The White Ruff', 20, 'A jerkin of dove-grey leather under a deep white ruff, laced with silver, with four short panes of coloured glass folded flat across the back.'],
      ['arms', 'glasswingarms', 'Underwing Bracers', 14, 'A small leaded wing at each shoulder, fur to the elbow, and grey bracers powdered with something that comes off on everything you touch.'],
      ['legs', 'glasswinglegs', 'Dusted Breeches', 17, 'Grey breeches banded in white fur at the thigh, with a tail of two long silver ribbons at the back. Nobody has found out what they are for. Do not cut them.'],
      ['boots', 'glasswingboots', 'Six-Foot Boots', 14, 'Soft boots, furred to the knee, with three little silver hooks at each toe. You can stand on a wall for as long as you do not think about it.'],
    ],
  },
  {
    id: 'oruyenset', name: 'Riverscale', monster: 'oruyen', tier: 'leather', role: 'Ranger, Rogue', req: { reqAgility: 98 },
    stats: { stamina: 168, crit: 0.24, hp: 40 }, bonus: 'Full set: +168 max stamina, +24% critical chance and +40 max health.',
    blurb: "The cast skin of the Second Head, and it was cast whole: green and gold scale as fine as a snake's and as tough as plate, a mane of pale river-weed down the spine, and the clouds still caught in it here and there. It goes round corners before you do. Dropped piece by piece by Oruyen, the Dream of the Second Head.",
    pieces: [
      ['helm', 'oruyenhelm', "The Dragon's Brow", 15, 'A half mask of jade scale with two gold antlers, long whiskers of gold wire that stir by themselves, and a mane of pale green that falls to the shoulders.'],
      ['chest', 'oruyenchest', 'Coat of the Second Skin', 21, 'A close coat of green scale running to gold down the middle, bound across with a vermilion sash, and a dragon round the collar with its chin on your shoulder.'],
      ['arms', 'oruyenarms', 'Cloud-Claw Bracers', 15, 'Scaled sleeves with a curl of white cloud at each shoulder, and gold bracers that end in four talons over the back of the hand. Four, because five is for emperors.'],
      ['legs', 'oruyenlegs', 'Riverrun Leggings', 18, 'Leggings of green scale under two long tails of vermilion silk worked with waves. The waves come in. You can hear them, in a quiet room.'],
      ['boots', 'oruyenboots', 'Rainwalkers', 15, 'Gold-toed boots of soft scale with a tuft of mane at each heel. They are always a little wet, and you can go across a pond in them if you are on your way somewhere.'],
    ],
  },
  {
    id: 'ninefoldset', name: "The General's Harness", monster: 'ninefold', tier: 'metal', role: 'Warrior, Paladin', req: { reqDefense: 98 },
    stats: { hp: 292, stamina: 54, melee: 0.04 }, bonus: 'Full set: +292 max health, +54 max stamina and +4% melee damage.',
    blurb: "Armour made for a man of fired clay and worn by him for two thousand years without once being taken off: small plates of jade and red lacquer laced with gold cord, hundreds upon hundreds, lion masks at the shoulders, and the order of battle written very small on the inside. Dropped piece by piece by General Ninefold.",
    pieces: [
      ['helm', 'ninefoldhelm', 'Helm of Three Commands', 18, 'A tall helm of laced jade plates with a red horsehair plume, gold wings at the temples and a mask of fired clay with a long moustache. It is a stern face. It fits very well.'],
      ['chest', 'ninefoldchest', 'Cuirass of Two Thousand', 27, 'A cuirass of jade and vermilion scales laced in gold, two round bronze mirrors on the breast to send bad luck home, and a tiger mask at the belt with the belt in its teeth.'],
      ['arms', 'ninefoldarms', 'Lion-Mouth Pauldrons', 18, 'A gilt lion at each shoulder with your arm coming out of its mouth, laced scale to the elbow and bronze vambraces over red sleeves.'],
      ['legs', 'ninefoldlegs', 'Skirts of the Line', 23, 'Two long skirts of laced plate over red silk, parted for a horse, and a jade pendant of office hung between them on a knotted cord.'],
      ['boots', 'ninefoldboots', 'Marching Order', 18, 'Black boots with upturned toes and thick white soles, plated to the knee in jade. They keep step. You may as well let them.'],
    ],
  },
  {
    id: 'sisterveilset', name: 'Habit of the Deep Sisters', monster: 'sisterveil', tier: 'cloth', role: 'Mage', req: { reqSpirit: 97 },
    stats: { mana: 168, spell: 0.35, hp: 78 }, bonus: 'Full set: +168 max mana, +35% spell damage and +78 max health.',
    blurb: "What the sisters wear who sing in the Bone Choir, and have not come up since: layer over layer of thin violet and sea-green, clear enough to see a candle through, hems that float, and a bell of glass over the head with a light in it. Nothing in it is sewn. It grew. Dropped piece by piece by Sister Veil.",
    pieces: [
      ['helm', 'sisterveilhelm', 'The Bell Veil', 13, "A wide clear bell like a jellyfish's, scalloped at the rim and lit violet from within, with a fringe of fine threads hung all the way round and a white wimple under it."],
      ['chest', 'sisterveilchest', 'Habit of Still Water', 18, 'A pale habit under three clear mantles, each a little greener than the one above, with a rosary of pearls and small bones that hangs to the waist and drifts.'],
      ['arms', 'sisterveilarms', 'Drifting Sleeves', 12, 'Long sleeves of clear violet that go on well past the hands and end in frills. They move a little after you do, and not always the same way.'],
      ['legs', 'sisterveillegs', 'Trailing Hems', 15, 'Skirts in many thin layers with lit threads hanging between them. They float. You would do well not to let anyone you are fond of walk close behind.'],
      ['boots', 'sisterveilboots', 'Sandals of the Tideless', 12, 'Sandals of white coral with a ribbon of weed to tie them. They leave wet footprints on dry stone, and there are more of them than there should be.'],
    ],
  },
  {
    id: 'karthoumset', name: 'Plate of the Drowned Choir', monster: 'karthoum', tier: 'metal', role: 'Warrior, Paladin', req: { reqDefense: 99 },
    stats: { hp: 306, mana: 60, stamina: 50 }, bonus: 'Full set: +306 max health, +60 max mana and +50 max stamina.',
    blurb: "Karthoum has five heads, and this is what is left when one of them stops dreaming: ribs and jaws of old drowned bone, as heavy as iron and a good deal older, grown together with red coral and lit from behind with the cold light that lives down there. In a quiet place it hums, in five parts. Dropped piece by piece by Karthoum, the Dream of the Fourth Head.",
    pieces: [
      ['helm', 'karthoumhelm', 'The Open Mouth', 19, "A helm made of a sea dragon's skull, the jaws wide open and your face looking out between the teeth, a crest of red coral along the top and a teal light in each socket."],
      ['chest', 'karthoumchest', 'Ribs of the Fourth Head', 28, 'A cuirass of great ribs shut one over another across the breast, with a heart of teal light that shows between them and coral grown along every edge.'],
      ['arms', 'karthoumarms', 'Little Brothers', 19, 'Two lesser heads at the shoulders, each with its teeth shut on the arm below, bone vambraces ringed in brass and gauntlets with a claw to every finger. They do not get on.'],
      ['legs', 'karthoumlegs', 'Tail-Bone Tassets', 24, 'Tassets of broad flat vertebrae over a skirt of dark weed and mail, and greaves split from two long bones, with the marrow still shining in the crack.'],
      ['boots', 'karthoumboots', 'Sea-Floor Sabatons', 19, 'Sabatons of bone with three blunt claws each, barnacled up to the ankle. They are very heavy. You have never felt so sure of the ground.'],
    ],
  },
];

/** A whole shield from each raid that is nobody's suit. */
export const GIDRA_SHIELDS = [
  { id: 'geodeshield', name: 'The Other Half', monster: 'geodeback', def: 21, req: { reqDefense: 97 }, bonus: { hp: 150, stamina: 24 },
    desc: "A plate off Old Geodeback, rough grey rock a hand thick with a rim of silver, and the front of it broken open on a hollow full of violet crystal. Blows go in and are not heard of again. It is a very good listener." },
  { id: 'thresholdshield', name: 'The Kept Door', monster: 'thresholdlion', def: 21, req: { reqDefense: 97 }, bonus: { hp: 140, stamina: 20, melee: 0.03 },
    desc: "A round red door of the Jade Court, studded in nine rows of gold, with the Gate Lion's own face in jade for a knocker and the ring in his teeth. It opens for nobody. Knock if you like." },
  { id: 'nautilusshield', name: 'The Last Chamber', monster: 'nautilarch', def: 22, req: { reqDefense: 98 }, bonus: { hp: 160, mana: 40 },
    desc: "The whole curl of a great shell, cream and rust without, with a round hood of dark leather at the mouth of it that is shut. Something turns over in there from time to time and goes back to sleep. It is bigger than the shield is." },
];

/** Six trinkets to a raid. */
export const GIDRA_TRINKETS = [
  { id: 'splitneck', slot: 'neck', name: 'The Halved Collar', monster: 'splithound', def: 6, req: { reqAgility: 96 }, bonus: { melee: 0.08, crit: 0.11, stamina: 30 },
    desc: 'A hound\'s collar of silver cut through at the front, with a tag of glass split down the middle. GLI, it says on the one piece, and NT on the other. They click together when you run.' },
  { id: 'lensring', slot: 'ring', name: 'The Seventh Lens', monster: 'lensbearer', def: 4, req: { reqSpirit: 97 }, bonus: { mana: 76, spell: 0.15 },
    desc: 'A little lens of violet glass in a silver claw. Look through it at somebody and they are upside down and perfectly calm.' },
  { id: 'echoring', slot: 'ring', name: 'And Again', monster: 'hollowecho', def: 5, req: { reqAttack: 97 }, bonus: { melee: 0.09, hp: 90 },
    desc: 'A mirror-bright band that you put on once and are wearing twice: there is another just beside it, paler, round nothing. It comes off a moment after the first.' },
  { id: 'veinmawcape', slot: 'cape', name: 'Cloak of the Long Seam', monster: 'veinworm', def: 8, req: { reqDefense: 97 }, bonus: { hp: 230, stamina: 40 },
    desc: 'A heavy cloak of ringed black hide, band under band, with one bright crooked seam of violet and aqua from the collar to the hem. It is a little longer every time that you look.' },
  { id: 'candleneck', slot: 'neck', name: 'One of a Thousand', monster: 'candelabrum', def: 5, req: { reqSpirit: 97 }, bonus: { mana: 74, spell: 0.13, hp: 50 },
    desc: 'A stub of white candle no longer than your thumb in a silver cage, alight. It was not missed for a moment, and then it was. Keep it out of draughts.' },
  { id: 'vaelithcape', slot: 'cape', name: 'Wings of the First Dream', monster: 'vaelith', def: 9, req: { reqDefense: 98 }, bonus: { hp: 220, melee: 0.11, spell: 0.13, stamina: 34 },
    desc: 'Two folded wings of crystal panes, each pane a colour and every colour a little unsure of itself, hung from a yoke of silver horns. They have not been told that they are a cloak.' },
  { id: 'kettlering', slot: 'ring', name: 'Ring of the Full Cup', monster: 'brotherkettle', def: 6, req: { reqDefense: 97 }, bonus: { hp: 130, stamina: 34 },
    desc: 'A fat band of black iron with a jade cup on it the size of an acorn. It fills by itself and it is always just too hot.' },
  { id: 'whitefeathercape', slot: 'cape', name: 'White Sleeves', monster: 'whitefeather', def: 6, req: { reqAgility: 98 }, bonus: { ranged: 0.11, crit: 0.1, stamina: 38 },
    desc: 'A cloak of white crane feathers, black along the lower edge as if it had been dipped in ink, tied at the throat with a red cord. Stand on one leg in it. Go on. It is easier than two.' },
  { id: 'greatbellneck', slot: 'neck', name: 'The Small Hours', monster: 'greatbell', def: 7, req: { reqDefense: 97 }, bonus: { hp: 160, mana: 50, stamina: 30 },
    desc: 'A string of a hundred and eight dark beads with a green bronze bell at the end of it, no bigger than a plum. It rings once, before dawn, for whoever needs to get up.' },
  { id: 'koiring', slot: 'ring', name: "The Empress's Favour", monster: 'koiempress', def: 5, req: { reqAgility: 97 }, bonus: { ranged: 0.08, crit: 0.1 },
    desc: 'A little gold carp bent round until it has its own tail in its mouth, with one scale of vermilion. It swims round your finger at night. Be still and you can feel it.' },
  { id: 'peachneck', slot: 'neck', name: 'The Three-Thousandth Year', monster: 'peachstone', def: 6, req: { reqAttack: 97 }, bonus: { melee: 0.1, crit: 0.08, hp: 60 },
    desc: 'One very small peach on a straw cord, pink and gold, with a leaf. It has been ripe for a long while now. Nobody has had the nerve.' },
  { id: 'oruyenneck', slot: 'neck', name: 'The Lent Pearl', monster: 'oruyen', def: 7, req: { reqSpirit: 98 }, bonus: { mana: 90, spell: 0.17, hp: 80 },
    desc: 'A pearl as big as a plum in a wisp of gold cloud, hung on green silk. There is a river in it, very far down, seen from above. Oruyen knows where it is at all times and has said that it is quite all right.' },
  { id: 'tollring', slot: 'ring', name: 'A Turn of Chain', monster: 'tollkeeper', def: 7, req: { reqDefense: 97 }, bonus: { hp: 150, melee: 0.05 },
    desc: 'One link of rusted anchor chain, worn smooth on the inside by somebody else\'s hand. It is cold, and it is wet, and after a while it is a comfort.' },
  { id: 'lureneck', slot: 'neck', name: 'The Small Kindly Light', monster: 'lanternjaw', def: 5, req: { reqSpirit: 97 }, bonus: { mana: 82, spell: 0.15 },
    desc: 'A drop of teal light on a speckled cord, with a ring of needle teeth shut round it to keep it safe. Small things swim up to you, and look sorry.' },
  { id: 'cantorneck', slot: 'neck', name: "The Cantor's Pitch", monster: 'bonecantor', def: 6, req: { reqAttack: 97 }, bonus: { melee: 0.1, spell: 0.1, stamina: 30 },
    desc: 'A pipe of bone as long as a finger, with a brass mouth, on a chain. Blow it and it gives an A. Every dead thing in earshot will sit up straight and breathe in.' },
  { id: 'boxerring', slot: 'ring', name: "The Winner's Purse", monster: 'reefboxer', def: 4, req: { reqAttack: 98 }, bonus: { melee: 0.08, crit: 0.1 },
    desc: 'A great vulgar ring of brass and blue enamel with a fist on it. REEF CHAMPION, it says, and eleven dates, and the last of them has been scratched out and yours put in.' },
  { id: 'marrowcape', slot: 'cape', name: 'The Long Way Down', monster: 'longmarrow', def: 7, req: { reqAgility: 98 }, bonus: { crit: 0.12, stamina: 46, hp: 80 },
    desc: 'A cloak hung on a spine, each joint with a pair of thin ribs that close round you from behind, and dark water-stained silk between them. Teal light goes down it, one bone at a time, and comes back up.' },
  { id: 'karthoumring', slot: 'ring', name: 'Five in One', monster: 'karthoum', def: 6, req: { reqDefense: 98 }, bonus: { hp: 120, mana: 60, crit: 0.1, melee: 0.05 },
    desc: 'A heavy ring of bone carved as five heads on one neck, each biting the next. The fifth bites nothing. Mind your finger.' },
];

/** What every kill may leave for the pack. */
const guard = (flask) => leaves(['essence_celestial', 0.12, 1, 1], [flask, 0.08, 1, 1]);
const captain = (flask) => leaves(['essence_celestial', 0.3, 1, 1], [flask, 0.16, 1, 1]);
const boss = (flask) => leaves([flask, 1, 1, 2], ['essence_celestial', 1, 2, 3]);
const master = (flask) => leaves([flask, 1, 2, 4], ['essence_celestial', 1, 5, 8]);
const raid = (flask, bosses, guards) => Object.fromEntries([
  ...bosses.map((id, i) => [id, i === bosses.length - 1 ? master(flask) : boss(flask)]),
  ...guards.map((id, i) => [id, i === guards.length - 1 ? captain(flask) : guard(flask)]),
]);
export const GIDRA_DROPS = {
  ...raid('bottledlight', ['splithound', 'geodeback', 'lensbearer', 'glasswing', 'hollowecho', 'veinworm', 'candelabrum', 'vaelith'], ['prismguard', 'lightcaller', 'shardling', 'geodon']),
  ...raid('ninthpouring', ['thresholdlion', 'brotherkettle', 'whitefeather', 'greatbell', 'koiempress', 'ninefold', 'peachstone', 'oruyen'], ['jadehalberd', 'incensenovice', 'liondog', 'doorguardian']),
  ...raid('stilltide', ['tollkeeper', 'lanternjaw', 'sisterveil', 'bonecantor', 'reefboxer', 'nautilarch', 'longmarrow', 'karthoum'], ['coralwarden', 'drownedsinger', 'reefcrawler', 'sharkhulk']),
};
