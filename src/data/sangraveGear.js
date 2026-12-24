/**
 * What Castle Sangrave gives up (src/data/grandBosses.js): blood red, black cloth, old silver and candlelight.
 *
 * The five of the household who are still people, and their lord, leave what they wore and fought with, whole: a suit of
 * five pieces and two weapons each (the plate with a shield), and never anything to make armour from. The four that are
 * beasts leave parts: the wolf's, the Widow's and the Fiend's make a suit and the Larder's a full rack of weapons. Each
 * of those also leaves one finished piece of its own now and then. Every one of the ten carries a trinket.
 * src/data/grandGear.js says how often, and joins this to the catalogue.
 */
import { leaves, melee, shot, spell } from './grandGearKit.js';

/** Parts for the forge. */
export const SANGRAVE_PARTS = {
  gravesilver: { name: 'Grave Silver', desc: "Buttons, buckles and a bent spoon with the Sangrave thorn on them. It has gone black in the folds. The household is buttoned up with it, and it is the first thing to come off." },
  wintervelvet: { name: 'Long-Winter Velvet', desc: "A fold of the castle's red livery, three hundred years old and as soft as the day it was cut. It is always a little damp, and it is always a little warm." },
  moonpelt: { name: 'Moonbound Pelt', desc: 'A heavy grey pelt off Lupharr, silver at the tips and thicker on one side than the other. It bristles when the moon is up, indoors or out.' },
  silverlink: { name: 'Broken Silver Link', desc: "One link of the chain that held him, as thick as a finger and pulled out straight. The silver burned him where it touched and he pulled anyway." },
  larderhook: { name: 'Larder Hook', desc: "A butcher's hook from Gristle's back, black iron with a bright point. There is a number stamped on it. Do not ask what the number counts." },
  larderhide: { name: 'Stitched Hide', desc: 'A piece of what Gristle was sewn together from: four kinds of hide and a bit of tablecloth, joined in neat herringbone with butcher\'s twine.' },
  larderheart: { name: 'The Spare Heart', desc: "One of the hearts out of the Stitched Larder. It had been given three, to be sure. This one is still in its jar and still at work." },
  candlesilk: { name: 'Candle Silk', desc: "A hank of Veshkara's thread, white and slightly waxed. It takes a flame along the whole of its length and does not burn." },
  widoweye: { name: "Widow's Eye", desc: 'One of eight, round as a bead and red as a coal behind a black lid. It goes on looking at the ceiling, where she would be.' },
  fiendstone: { name: 'Fiend Stone', desc: 'A slab of the belfry that stood up one night and flew: grey stone in the shape of a muscle, lichen on it, and cold right through.' },
  tollbronze: { name: 'Toll Bronze', desc: "A shard of the Belfry's great bell, cracked along one edge. Drop it and every door in the castle opens a finger's width." },
};

/** What the six who are people carry on them, and may be drunk. */
export const SANGRAVE_FLASKS = {
  penitentscordial: { id: 'penitentscordial', name: "Penitent's Cordial", desc: "Ser Aldric's flask, dented on the side that faces out. He took a mouthful before every prayer and there are a lot of dents. Drink to restore 80% of your health (at least 80).", price: 90, heal: 80, kind: 'potion', drink: true },
  rosehipsyrup: { id: 'rosehipsyrup', name: 'Black Rosehip Syrup', desc: 'Thick, dark and very sweet, from the hips of the roses in the Red Garden. The recipe says to feed the roses first. Drink to restore 80% of your health (at least 80).', price: 90, heal: 80, kind: 'potion', drink: true },
  abbeyred: { id: 'abbeyred', name: 'Abbey Red', desc: "A bottle from the Abbess's own press. It is wine. It has been tested, and it is wine. Drink to restore 80% of your health (at least 80).", price: 90, heal: 80, kind: 'potion', drink: true },
  lastmeal: { id: 'lastmeal', name: 'The Last Cup', desc: "The Headsman gave one to everybody who came up the steps, and was offended if they did not finish it. Drink to restore 85% of your health (at least 85).", price: 100, heal: 85, kind: 'potion', drink: true },
  masquefizz: { id: 'masquefizz', name: 'Masque Fizz', desc: 'Pale gold, in a narrow bottle with a ribbon on it. It has not gone flat in three hundred years and it is not going to start now. Drink to restore 85% of your health (at least 85).', price: 100, heal: 85, kind: 'potion', drink: true },
  sangravevintage: { id: 'sangravevintage', name: 'Sangrave, the Long Winter', desc: "The last bottle of the year of the bargain, from the head of the table. Lord Vorkhail was keeping it for a special occasion, and you were it. Drink to restore 100% of your health (at least 100).", price: 160, heal: 100, kind: 'potion', drink: true },
};

/** Whole weapons. `cls` is who each is made for; nothing stops another from carrying it. */
export const SANGRAVE_WEAPONS = [
  {
    id: 'vanegreatsword', wtype: 'twosword', name: 'Weeping Oath', monster: 'bleedingknight', cls: 'warrior', reqLevel: 95, reqAttack: 92,
    desc: "Ser Aldric's great sword: a long silver blade with a deep channel down it that runs red from guard to point and never empties, thorned silver quillons, and the words of his oath on the flat with one of them scratched out.",
    it: melee('twohand', 165, 3.2, 2.6, 0.62, 0.28, 15, 11, "Two-handed. A Warrior's great sword; wipe it as often as you like."),
  },
  {
    id: 'vanehammer', wtype: 'hammer', name: 'Penitent', monster: 'bleedingknight', cls: 'paladin', reqLevel: 95, reqAttack: 91,
    desc: "A flanged mace in the shape of a rosebud shut tight, seven silver petals with an edge on each and red between them, on a haft wound in thorns. The thorns are on the inside of the grip as well. That was his idea.",
    it: melee('swordshield', 142, 2.5, 2.0, 0.53, 0.24, 12, 11, "One-handed. A Paladin's hammer; it is sorry, and it goes on."),
  },
  {
    id: 'lupharrdagger', wtype: 'dagger', name: "Moon's Claw", monster: 'moonbound', cls: 'rogue', reqLevel: 94, reqAttack: 91,
    desc: "Lupharr's dewclaw, a black hook as long as a hand honed bright along the inside, bound with a cuff of broken silver chain to a grip of grey fur. When the moon is full it is a little longer.",
    it: melee('swordshield', 89, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; it wants you to run."),
  },
  {
    id: 'thornebow', wtype: 'longbow', name: 'Briar Rose', monster: 'redhuntress', cls: 'ranger', reqLevel: 94, reqAgility: 93,
    desc: "A longbow grown, not made: two canes of black briar twisted round each other with thorns as long as a finger, a red rose open at the grip and another at each nock, and a string that is one long tendril and will not be cut.",
    it: shot('longbow', 107, 0.5, 8, "A longbow. A Ranger's bow; it needs watering, and not with water."),
  },
  {
    id: 'thornedagger', wtype: 'dagger', name: 'Pruning Knife', monster: 'redhuntress', cls: 'rogue', reqLevel: 94, reqAttack: 91,
    desc: "A hooked garden knife with a black blade and a red edge, a rose thorn for a thumb rest, the grip wrapped in green leather gone nearly black. Rosaline always cut above the joint.",
    it: melee('swordshield', 88, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; it tidies things up."),
  },
  {
    id: 'marrowstaff', wtype: 'staff', name: 'The Red Censer', monster: 'bloodabbess', cls: 'mage', reqLevel: 91, reqSpirit: 94,
    desc: "A black staff with a crook of silver ribs at the head of it and a censer hung in the crook on three chains: a pierced silver ball with red light in it and red smoke that falls instead of rising.",
    it: spell('staff', 90, 0.62, 6, 'bloodbead', 'Red Bead', "A war staff. A Mage's staff; everything it says is said nine times."),
  },
  {
    id: 'marrowdagger', wtype: 'dagger', name: 'Communion Nail', monster: 'bloodabbess', cls: 'rogue', reqLevel: 93, reqAttack: 90,
    desc: "A square silver spike as long as a forearm, twisted once, drawn to a needle's point, with a flat head like a nail's for a pommel and nine red beads wound round the grip.",
    it: melee('swordshield', 87, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; there were nine of these."),
  },
  {
    id: 'mordrakegreatsword', wtype: 'twosword', name: 'The Last Word', monster: 'headsman', cls: 'warrior', reqLevel: 97, reqAttack: 94,
    desc: "A headsman's sword as broad as two hands, square at the end because it was never meant for a thrust, black iron with a bright edge and a red line along it, three holes through the tip that whistle on the way down.",
    it: melee('twohand', 171, 3.2, 2.5, 0.64, 0.3, 16, 13, "Two-handed. A Warrior's great sword; you hear it, and then you do not."),
  },
  {
    id: 'mordrakemaul', wtype: 'twohammer', name: 'The Block', monster: 'headsman', cls: 'paladin', reqLevel: 97, reqAttack: 93,
    desc: "The block itself, on a haft: a drum of black oak banded in iron, the top of it dished smooth by use and scored across the middle, a chain wound round it and a basket hook on the side.",
    it: melee('twohand', 192, 3.0, 2.5, 0.72, 0.34, 16, 14, "Two-handed. A Paladin's maul; it has always been on the receiving end until now."),
  },
  {
    id: 'veydual', wtype: 'dual', name: 'Compliment and Reply', monster: 'maskedcount', cls: 'rogue', reqLevel: 95, reqAttack: 93,
    desc: "A duellist's pair: a rapier with a swept silver hilt like a ribbon caught in the wind, and a main-gauche with a sail guard engraved with a smiling mask. The Compliment is the long one.",
    it: melee('dual', 89, 2.4, 1.8, 0.26, 0.11, 6, 3, "Dual blades. A Rogue's pair; manners first, then the other one."),
  },
  {
    id: 'veygreatsword', wtype: 'twosword', name: 'The Long Compliment', monster: 'maskedcount', cls: 'warrior', reqLevel: 96, reqAttack: 93,
    desc: "A rapier for somebody twice the size: a slender blade as long as its bearer with a flat of mirror silver you can see the room behind you in, a hilt of silver ribbons, and a white half mask for a guard.",
    it: melee('twohand', 167, 3.5, 2.2, 0.6, 0.27, 14, 10, "Two-handed. A Warrior's great sword; it is very sorry about this."),
  },
  {
    id: 'veshkarastaff', wtype: 'staff', name: "Widow's Candelabrum", monster: 'chandelierwidow', cls: 'mage', reqLevel: 93, reqSpirit: 95,
    desc: "One arm of the ballroom chandelier with a spider's sense of design: a black staff that opens at the top into eight thin jointed arms curving up, a candle burning on each and a thread from every one to a red bead hung in the middle.",
    it: spell('staff', 92, 0.62, 6, 'candleflame', 'Candleflame', "A war staff. A Mage's staff; it lights itself, all but the one."),
  },
  {
    id: 'noctharyxmaul', wtype: 'twohammer', name: 'Cracked Toll', monster: 'belfryfiend', cls: 'paladin', reqLevel: 98, reqAttack: 94,
    desc: "A bell as big as a bucket hung crosswise on a haft of belfry oak, bronze gone green, split from lip to crown by one long crack, a stone claw holding it from above. It rings when it lands and it rings a second time by itself.",
    it: melee('twohand', 194, 3.0, 2.5, 0.72, 0.34, 16, 15, "Two-handed. A Paladin's maul; one for the hour and one for you."),
  },
  {
    id: 'sangravegreatsword', wtype: 'twosword', name: 'Sangrave', monster: 'undyinglord', cls: 'warrior', reqLevel: 99, reqAttack: 96,
    desc: "The sword the house is named for: a black blade as tall as a man with a red heart of glass all the way up it that fills when it cuts, a guard of silver bat wings, a thorn for every lord there has been along the ricasso, and one place left for another.",
    it: melee('twohand', 180, 3.3, 2.6, 0.62, 0.28, 15, 13, "Two-handed. A Warrior's great sword; it has not had to be sharpened, only fed."),
  },
  {
    id: 'sangravestaff', wtype: 'staff', name: 'The Red Chalice', monster: 'undyinglord', cls: 'mage', reqLevel: 96, reqSpirit: 98,
    desc: "The cup the bargain was drunk from, set on a staff of black thorn: a deep silver goblet held in a silver claw, brim full, and what is in it stands up in a slow red flame that has never gone down by a drop.",
    it: spell('staff', 96, 0.62, 6, 'chalicebolt', 'The Chalice', "A war staff. A Mage's staff; it offers. It does not ask twice."),
  },
];

/** The whole suits: five pieces each, and a shield with the plate of the knight and the lord. */
export const SANGRAVE_SUITS = [
  {
    id: 'vaneset', name: 'Bleeding Plate of Ser Aldric', monster: 'bleedingknight', tier: 'metal', role: 'Warrior', req: { reqDefense: 92 },
    stats: { hp: 232, stamina: 44 }, bonus: 'Full set: +232 max health and +44 max stamina.',
    blurb: "Ser Aldric Vane's tournament plate, fluted silver over red cloth, wet at every joint: thorn-vine chased along the edges, a helm with a plume that drips and does not run dry, and a rose on the breast that was enamel once. Dropped piece by piece by the Bleeding Knight, and his shield with it.",
    pieces: [
      ['helm', 'vanehelm', 'Weeping Visor', 15, 'A fluted silver helm drawn to a point at the visor, two long tear lines cut down it that run red, and a tall plume of crimson falling to the shoulders.'],
      ['chest', 'vanechest', 'Rose-Heart Cuirass', 22, 'A fluted silver breastplate over crimson cloth, thorn-vine along every edge and a red rose over the heart with a line running down from it to the belt.'],
      ['arms', 'vanearms', 'Penitent Gauntlets', 15, 'Layered silver pauldrons edged in thorns over red sleeves, and fluted gauntlets wound at the wrist in a prayer cord.'],
      ['legs', 'vanelegs', "Kneeler's Greaves", 20, 'Silver tassets over a torn red surcoat, fluted greaves, and knee plates worn smooth with a dish in them.'],
      ['boots', 'vaneboots', 'Long-Vigil Sabatons', 15, 'Pointed silver sabatons with a spur at the heel, red to the ankle.'],
    ],
    shield: ['vaneshield', 'The Broken Oath', 17, "A tall kite of fluted silver with the arms of Vane on it, a white rose on red, and a crack from the top edge to the point that has been mended with wire and has not stopped weeping.", { reqDefense: 92 }],
  },
  {
    id: 'thorneset', name: 'Leathers of the Red Huntress', monster: 'redhuntress', tier: 'leather', role: 'Ranger, Rogue', req: { reqAgility: 93 },
    stats: { stamina: 122, ranged: 0.08, crit: 0.12 }, bonus: 'Full set: +122 max stamina, +8% ranged damage and +12% critical chance.',
    blurb: "Rosaline Thorne's hunting habit: oxblood leather and black briar, a deep red hood with a rose at the throat of it, canes growing round the arms with the thorns turned out, and a tail coat cut like petals. Dropped piece by piece by the Red Huntress.",
    pieces: [
      ['helm', 'thornehelm', 'Red Hood', 12, 'A deep crimson hood lined in black with a wreath of black briar round the brow, one red rose over the left temple and a veil of dark lace to the cheekbones.'],
      ['chest', 'thornechest', 'Rosebriar Coat', 18, 'A fitted coat of oxblood leather laced in black, briar canes crossing the breast with a rose where they meet, a high collar of petals and tails cut like more of them.'],
      ['arms', 'thornearms', 'Thorned Bracers', 12, 'Shoulders of overlapped red petals edged in black, and long gloves with briar grown round them from wrist to elbow, the thorns turned outward.'],
      ['legs', 'thornelegs', 'Huntress Breeches', 15, 'Black breeches with oxblood panels at the thigh, a belt hung with cuttings and a strap of thorns above the left knee.'],
      ['boots', 'thorneboots', 'Hedge-Walker Boots', 12, 'Tall oxblood riding boots with a black cuff, a briar spur at each heel and garden soil on the soles.'],
    ],
  },
  {
    id: 'marrowset', name: 'Vestments of the Long Night', monster: 'bloodabbess', tier: 'cloth', role: 'Mage', req: { reqSpirit: 92 },
    stats: { mana: 180, spell: 0.4, hp: 40 }, bonus: 'Full set: +180 max mana, +40% spell damage and +40 max health.',
    blurb: "What the Abbess wears to say the hours: a black habit over red, a tall pale wimple in a crown of silver nails, a scapular worked with nine drops, bone beads from throat to knee and wide sleeves that have been dipped in something as far as the elbow. Dropped piece by piece by Abbess Marrowen.",
    pieces: [
      ['helm', 'marrowhelm', 'Crown of Nine Nails', 11, 'A pale linen wimple and a black veil to the shoulders, under a crown of nine silver nails standing on their points with a red bead at the foot of each.'],
      ['chest', 'marrowchest', 'Habit of the Long Night', 17, 'A black habit over crimson with a long red scapular down the front worked with nine white drops, a deep bone-coloured collar and beads looped to the waist.'],
      ['arms', 'marrowarms', 'Red-Dipped Sleeves', 10, 'Wide black bell sleeves lined in crimson, pale linen beneath them stained red to the elbow, and a silver chain from ring to wrist on the right hand.'],
      ['legs', 'marrowlegs', 'Processional Skirts', 13, 'Heavy black skirts split over red ones, hem worked in silver thorn, a cord of nine knots at the girdle and a small book chained to it.'],
      ['boots', 'marrowboots', 'Cloister Shoes', 10, 'Plain black shoes with silver tips that have worn a path in stone. The soles are red. They were not made red.'],
    ],
  },
  {
    id: 'headsmanset', name: "The Headsman's Plate", monster: 'headsman', tier: 'metal', role: 'Warrior', req: { reqDefense: 94 },
    stats: { hp: 246, stamina: 36 }, bonus: 'Full set: +246 max health and +36 max stamina.',
    blurb: "Mordrake's working clothes: a black iron hood with one slit in it, an apron of plate and thick leather to the shin, chains over the bare shoulders of it with a key at every end, and one enormous pauldron on the side the axe swings from. Dropped piece by piece by the Headsman.",
    pieces: [
      ['helm', 'headsmanhelm', 'Hood of One Slit', 16, "A black iron hood in the shape of a headsman's cowl, coming to a dull point at the back, one long slit for both eyes and red behind it, rivets down the seam."],
      ['chest', 'headsmanchest', 'Scaffold Plate', 23, 'A slab of black iron strapped over a leather apron, chains crossed on the breast through an iron ring, and tally marks scratched from one side to the other in fives.'],
      ['arms', 'headsmanarms', 'Long-Drop Gauntlets', 16, 'One huge pauldron of black iron with a dull axe-edge along the top and one of plain leather, iron-studded cuffs and thick gloves gone stiff.'],
      ['legs', 'headsmanlegs', 'Apron and Greaves', 20, 'A split apron of black leather to the shin edged in iron, hung with keys, over plain heavy greaves with a dent in the left one.'],
      ['boots', 'headsmanboots', 'Scaffold Boots', 15, "Heavy black boots capped and heeled in iron. You could hear them on the steps from the cells, which was the point."],
    ],
  },
  {
    id: 'veyset', name: "The Count's Evening Dress", monster: 'maskedcount', tier: 'leather', role: 'Ranger, Rogue', req: { reqAgility: 94 },
    stats: { stamina: 130, crit: 0.21 }, bonus: 'Full set: +130 max stamina and +21% critical chance.',
    blurb: "What Count Lucent Vey was wearing when the castle went down, and has been wearing since: a white half mask with a long silver nose, a black tail coat lined in scarlet with silver frogging, lace at the throat and the wrist, and heeled boots that have never stopped dancing. Dropped piece by piece by the Masked Duellist.",
    pieces: [
      ['helm', 'veyhelm', 'Mask of the Evening', 12, 'A white porcelain half mask with a long curved nose and a silver tear, under a black tricorn edged in silver with three scarlet plumes laid back over the crown.'],
      ['chest', 'veychest', 'Tail Coat of Black and Scarlet', 18, 'A black leather tail coat lined in scarlet, silver frogging across the breast, a fall of white lace at the throat and a red rose in the buttonhole that is not wilting.'],
      ['arms', 'veyarms', 'Lace and Steel', 12, 'Epaulettes of silver fringe over puffed black sleeves slashed in scarlet, deep turned-back cuffs with lace coming out of them, and white gloves.'],
      ['legs', 'veylegs', 'Dancing Breeches', 15, 'Black breeches with a silver stripe under a scarlet sash, a silver buckle at each knee and the coat tails behind.'],
      ['boots', 'veyboots', 'Heels of the Last Waltz', 12, 'Black boots to the knee with scarlet heels and a silver bow on each instep. The soles are worn through and it has made no difference.'],
    ],
  },
  {
    id: 'sangraveset', name: "Sangrave's Own Plate", monster: 'undyinglord', tier: 'metal', role: 'Warrior', req: { reqDefense: 98 },
    stats: { hp: 254, mana: 60, stamina: 46 }, bonus: 'Full set: +254 max health, +60 max mana and +46 max stamina.',
    blurb: "The war dress of the Lords of Sangrave: black plate drawn out into wings and thorns, silver at every edge, a collar that stands behind the head like a bat's ear on either side, a heart of red glass in the breast that beats, and crimson velvet falling from the belt. Dropped piece by piece by Lord Vorkhail, and his shield with it.",
    pieces: [
      ['helm', 'sangravehelm', 'Crown of the Undying', 17, "A black helm swept back into two tall bat's ears edged in silver, a crown of silver thorns round the brow, red light behind a narrow visor and two long fangs at the cheeks."],
      ['chest', 'sangravechest', 'Heart of the House', 25, 'Black plate shaped like folded wings meeting over a heart of red glass, silver ribs along every fold, a high winged collar and a fall of crimson velvet behind.'],
      ['arms', 'sangravearms', 'Winged Gauntlets', 17, 'Pauldrons like half-open bat wings with a silver claw at the tip of each finger-bone, over black vambraces and gauntlets with talons.'],
      ['legs', 'sangravelegs', 'Tassets of the Long Table', 22, 'Pointed black tassets edged in silver over a split skirt of crimson velvet, thorned greaves and a bat for each knee.'],
      ['boots', 'sangraveboots', "Lord's Sabatons", 17, 'Black sabatons with a long silver talon for a toe and a wing at the ankle. They make no sound on any floor in his house.'],
    ],
    shield: ['sangraveshield', 'The Closed Door', 19, "The arms of Sangrave on a black shield shaped like the castle's own gate: two leaves barred in silver, a bat across the pair of them with its wings spread and a red glass eye in each half, and a keyhole. It has not been opened from the inside.", { reqDefense: 98 }],
  },
];

/** A whole shield that is nobody's suit: the cold-room door. */
export const SANGRAVE_SHIELDS = [
  {
    id: 'gristleshield', name: 'The Larder Door', monster: 'larderthing', def: 17, req: { reqDefense: 93 }, bonus: { hp: 110, stamina: 16 },
    desc: "The top half of the larder door, which Gristle went through and wore from then on: oak planks bolted in black iron, a grating to look through with something looking back, a row of hooks along the top and a cleaver still in it.",
  },
];

/** One trinket each, and two from the lord of the house. */
export const SANGRAVE_TRINKETS = [
  { id: 'vanecape', slot: 'cape', name: "Vane's Torn Colours", monster: 'bleedingknight', def: 6, req: { reqDefense: 90 }, bonus: { hp: 170, melee: 0.08 },
    desc: "Ser Aldric's war banner, worn as a cloak since he lost the pole: crimson with a white rose on it, slashed to ribbons below the knee, held at the shoulders by two silver thorns." },
  { id: 'lupharrneck', slot: 'neck', name: 'The Broken Collar', monster: 'moonbound', def: 4, req: { reqAgility: 90 }, bonus: { crit: 0.1, stamina: 35 },
    desc: 'A heavy collar of silver with the lock torn out of it, a length of broken chain hanging from the ring and a moonstone set where the key went.' },
  { id: 'gristlering', slot: 'ring', name: "The Cook's Ring", monster: 'larderthing', def: 4, req: { reqDefense: 91 }, bonus: { hp: 88, stamina: 24 },
    desc: "A plain thick band of pewter with a crossed knife and spoon on it. It was found inside him, and it was not the only one." },
  { id: 'thorneneck', slot: 'neck', name: 'Rose Under Glass', monster: 'redhuntress', def: 3, req: { reqAgility: 92 }, bonus: { ranged: 0.08, crit: 0.08 },
    desc: 'A red rose no bigger than a coin under a dome of glass on a choker of black ribbon. It has one petal left to drop and has not dropped it.' },
  { id: 'marrowneck', slot: 'neck', name: 'The Ninth Bead', monster: 'bloodabbess', def: 3, req: { reqSpirit: 91 }, bonus: { mana: 64, spell: 0.13 },
    desc: 'A string of bone beads with a silver nail hanging from it and one bead, the ninth, of dark red glass. It is warm. The others are not.' },
  { id: 'mordrakering', slot: 'ring', name: "Headsman's Due", monster: 'headsman', def: 4, req: { reqAttack: 93 }, bonus: { melee: 0.07, hp: 70 },
    desc: "A band of black iron with a small bright axe for a stone. He was owed one coin a head and never collected. He had this made instead." },
  { id: 'veyring', slot: 'ring', name: "Masker's Signet", monster: 'maskedcount', def: 2, req: { reqAgility: 93 }, bonus: { crit: 0.1, stamina: 26 },
    desc: 'A silver signet with a little white mask on it. The mask is smiling when it is put on and is not smiling when it is taken off.' },
  { id: 'widowcape', slot: 'cape', name: "Widow's Veil", monster: 'chandelierwidow', def: 4, req: { reqSpirit: 93 }, bonus: { mana: 56, spell: 0.1, crit: 0.05 },
    desc: 'A long veil of white web over black, beaded with wax, a small black spider in jet at each shoulder to hold it and eight candles\' worth of light caught in the hem.' },
  { id: 'noctharyxneck', slot: 'neck', name: 'The Quiet Clapper', monster: 'belfryfiend', def: 6, req: { reqDefense: 93 }, bonus: { hp: 116, stamina: 32 },
    desc: "The clapper out of the cracked bell, cut down to the size of a thumb and hung on a chain of green bronze between two little stone wings. Without it the bell rings anyway." },
  { id: 'sangravecape', slot: 'cape', name: 'Mantle of the Long Winter', monster: 'undyinglord', def: 8, req: { reqDefense: 97 }, bonus: { hp: 200, melee: 0.09, spell: 0.1, stamina: 30 },
    desc: "Lord Vorkhail's own cloak: black outside and blood red within, a collar that stands up behind the head in two points, held by a silver bat with its wings shut. The hem is always a little behind, and it is never still." },
  { id: 'sangravering', slot: 'ring', name: 'The Bargain', monster: 'undyinglord', def: 4, req: { reqDefense: 97 }, bonus: { hp: 84, mana: 50, crit: 0.09 },
    desc: 'A silver ring of thorns that grow inward as well as out, round one drop of red that has not dried. It was signed for. There is a name engraved inside, and lately it is not his.' },
];

/** The suits the forge makes of what the beasts leave. */
export const SANGRAVE_FORGED_SUITS = [
  {
    id: 'moonboundset', name: 'Moonbound Pelts', monster: 'moonbound', tier: 'leather', role: 'Ranger, Rogue', reqLevel: 96,
    stats: { stamina: 138, crit: 0.21 }, bonus: 'Full set: +138 max stamina and +21% critical chance.',
    blurb: "Lupharr's grey pelt with the head still on it: a wolf's mask for a cowl, a mantle of silver-tipped fur, claws bound over the knuckles, and the chain he broke worn crossed over the breast because it did not hold him.",
    pieces: [
      ['helm', 'moonhelm', 'Moonbound Cowl', 13, "The wolf's own head for a hood, ears up, upper jaw for a brow with the fangs coming down past the eyes, and a crescent of silver between the ears.", { moonpelt: 5, gravesilver: 2, silverlink: 1 }],
      ['chest', 'moonchest', 'Chainbreaker Pelt', 19, 'A jerkin of black leather under a mantle of thick grey fur, a broken silver chain crossed over the breast and hanging loose, and a moonstone where it should have locked.', { moonpelt: 10, gravesilver: 3, silverlink: 1 }],
      ['arms', 'moonarms', 'Dewclaw Grips', 13, 'Fur to the elbow, shackles at the wrists with a link or two still on them, and four black claws bound over the knuckles.', { moonpelt: 5, silverlink: 1 }],
      ['legs', 'moonlegs', 'Loping Leggings', 16, 'Black leather breeches with grey fur over the thighs, silver buckles down the side and a tail.', { moonpelt: 7, gravesilver: 3 }],
      ['boots', 'moonboots', 'Moonrunner Boots', 13, 'Boots of grey fur with black claws at the toe, tied round the calf with silver chain.', { moonpelt: 5, gravesilver: 2 }],
    ],
  },
  {
    id: 'widowset', name: 'Candlesilk Robes', monster: 'chandelierwidow', tier: 'cloth', role: 'Mage', reqLevel: 95,
    stats: { mana: 192, spell: 0.4 }, bonus: 'Full set: +192 max mana and +40% spell damage.',
    blurb: "Robes woven of the Widow's own thread: white web over black silk, wax run down it and set, a tall collar like the arms of a chandelier with a candle lit on each, and eight long legs folded round the shoulders where a mantle would be.",
    pieces: [
      ['helm', 'widowhelm', 'Eight-Eyed Veil', 11, 'A close black cap with eight red eyes set across the brow in two rows, a veil of white web behind, and four thin silver arms curving up with a candle lit on each.', { candlesilk: 5, wintervelvet: 2, widoweye: 1 }],
      ['chest', 'widowchest', 'Robe of the Web', 17, 'Black silk under a web of white thread drawn in to a red hourglass at the breast, wax drips along the hem of the bodice, and four pairs of long black legs folded round the shoulders.', { candlesilk: 10, wintervelvet: 4, widoweye: 1 }],
      ['arms', 'widowarms', "Spinner's Sleeves", 10, 'Trailing sleeves of white web over black, a drop of wax at every joint of the thread, and black gloves with a long silver nail on each finger.', { candlesilk: 5, wintervelvet: 2 }],
      ['legs', 'widowlegs', 'Skirts of the Long Drop', 13, 'Layered black skirts under a fall of white web, small candles hung among the threads and a girdle like a ring of folded legs.', { candlesilk: 7, wintervelvet: 3 }],
      ['boots', 'widowboots', 'Ceiling Shoes', 11, 'Narrow black shoes with eight silver hooks round the sole. They have been worn on every surface in the ballroom but the floor.', { candlesilk: 4, wintervelvet: 2 }],
    ],
  },
  {
    id: 'belfryset', name: 'Belfry Stone-Plate', monster: 'belfryfiend', tier: 'metal', role: 'Paladin, Warrior', reqLevel: 97,
    stats: { hp: 246, stamina: 42 }, bonus: 'Full set: +246 max health and +42 max stamina.',
    blurb: "Noctharyx in pieces and put back round somebody else: grey stone carved like muscle, lichen in the creases, a horned mask with its tongue out, folded stone wings for pauldrons, and green bronze from the great bell to hold it all together.",
    pieces: [
      ['helm', 'belfryhelm', 'Waterspout Helm', 16, "A gargoyle's head in grey stone, horns curled, ears back, the mouth wide open for a visor with the lower jaw jutting under the chin, and a band of green bronze round the brow.", { fiendstone: 5, gravesilver: 3, tollbronze: 1 }],
      ['chest', 'belfrychest', 'Buttress Cuirass', 24, 'A breastplate of grey stone carved like a chest with its ribs showing, a cracked bronze bell hung at the middle of it, lichen in the folds and moss along the shoulders.', { fiendstone: 10, gravesilver: 4, tollbronze: 1 }],
      ['arms', 'belfryarms', 'Stonewing Gauntlets', 16, 'Pauldrons made of small stone wings folded down over the arm, and gauntlets of stone with a gargoyle\'s talons on them.', { fiendstone: 6, gravesilver: 3 }],
      ['legs', 'belfrylegs', 'Corbel Greaves', 20, 'Stone thigh plates banded in green bronze, greaves cut like the foot of a column and a small grinning face on each knee.', { fiendstone: 8, gravesilver: 3 }],
      ['boots', 'belfryboots', 'Perching Boots', 16, 'Stone boots with three talons at the front of each and one behind, curled as if there were a ledge under them.', { fiendstone: 5, gravesilver: 2 }],
    ],
  },
];

/** The rack the forge makes of what the Larder leaves: a sword, a hammer (and its two-handed twin), a staff, a bow and a dagger. */
export const SANGRAVE_FORGED_WEAPONS = [
  { id: 'lardersword', wtype: 'onesword', name: 'The Cleaver', monster: 'larderthing', reqLevel: 97, recipe: { larderhook: 5, gravesilver: 3, larderheart: 1 },
    desc: "A butcher's cleaver as long as an arm: a slab of black iron with a bright belly to the edge, a hole through the corner to hang it by, notches along the back, and a grip bound in twine.",
    it: melee('swordshield', 105, 2.7, 2.1, 0.36, 0.15, 9, 10, 'Sword and shield. It finds the joint.') },
  { id: 'larderhammer', wtype: 'hammer', name: 'Tenderizer', monster: 'larderthing', reqLevel: 98, recipe: { larderhook: 6, larderhide: 5, larderheart: 1 },
    desc: "A kitchen mallet for something very large: a square iron head with rows of blunt teeth on one face and a flat on the other, on a haft of bone wrapped in stitched hide.",
    it: melee('swordshield', 142, 2.5, 2.0, 0.54, 0.24, 12, 13, 'One-handed. Everything is better for it.') },
  { id: 'larderstaff', wtype: 'staff', name: 'The Meat Hook', monster: 'larderthing', reqLevel: 96, recipe: { larderhook: 5, larderhide: 3, larderheart: 1 },
    desc: "The pole the high hooks were reached with, and the jar with the spare heart in it hung from the hook: black iron at both ends, glass and red light at the top, and it beats faster when there is somebody to point it at.",
    it: spell('staff', 77, 0.62, 6, 'gristlebolt', 'Gristle', "A war staff. Throws what is in the jar. The jar does not get any emptier.") },
  { id: 'larderbow', wtype: 'longbow', name: 'Ribs and Twine', monster: 'larderthing', reqLevel: 97, recipe: { larderhook: 4, larderhide: 5, larderheart: 1 },
    desc: "A longbow made of two long curved ribs lashed to a grip of black iron, a hook at each nock, and strung with nine turns of butcher's twine plaited into one.",
    it: shot('longbow', 94, 0.5, 8, 'A longbow. Nothing is wasted.') },
  { id: 'larderdagger', wtype: 'dagger', name: 'Boning Knife', monster: 'larderthing', reqLevel: 98, recipe: { larderhook: 4, larderhide: 2, larderheart: 1 },
    desc: "A thin knife worn thinner with sharpening until the blade is half the width it was, black at the back and silver at the edge, with a grip of bone that has a face starting in it.",
    it: melee('swordshield', 76, 2.0, 1.6, 0.3, 0.11, 5, 2, 'One-handed. It goes round, not through.') },
];

/** What every kill may leave for the pack: the beasts their parts, the household what they had on them and no parts at all. */
export const SANGRAVE_DROPS = {
  palefootman: leaves(['gravesilver', 0.75, 1, 3], ['wintervelvet', 0.12, 1, 1]),
  redhandmaid: leaves(['wintervelvet', 0.75, 1, 3], ['gravesilver', 0.15, 1, 1]),
  castlehalberd: leaves(['gravesilver', 1, 2, 4], ['wintervelvet', 0.3, 1, 2]),
  kennelhound: leaves(['moonpelt', 0.18, 1, 1], ['gravesilver', 0.3, 1, 1]),
  candlecrawler: leaves(['candlesilk', 0.18, 1, 1], ['wintervelvet', 0.3, 1, 1]),
  bleedingknight: leaves(['penitentscordial', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  moonbound: leaves(['moonpelt', 1, 7, 11], ['silverlink', 1, 1, 2], ['gravesilver', 1, 4, 7]),
  larderthing: leaves(['larderhook', 1, 6, 9], ['larderhide', 1, 5, 8], ['larderheart', 1, 1, 2]),
  redhuntress: leaves(['rosehipsyrup', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  bloodabbess: leaves(['abbeyred', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  headsman: leaves(['lastmeal', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  maskedcount: leaves(['masquefizz', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  chandelierwidow: leaves(['candlesilk', 1, 7, 11], ['widoweye', 1, 1, 2], ['wintervelvet', 1, 4, 7]),
  belfryfiend: leaves(['fiendstone', 1, 7, 11], ['tollbronze', 1, 1, 2], ['gravesilver', 1, 4, 7]),
  undyinglord: leaves(['sangravevintage', 1, 2, 3], ['essence_celestial', 1, 3, 5]),
};
