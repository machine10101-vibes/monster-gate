/**
 * What the Starfall Orrery gives up (src/data/grandBosses.js): brass, midnight enamel and starlight.
 *
 * The five Keepers who are people leave what they wore and fought with, whole: a suit of five pieces and two weapons
 * each, and never anything to make armour from. The four that are engines, and the Wyrm, leave parts: the Bull's and the
 * Lion's make a suit, the Crab's and the Scorpion's a full rack of weapons, and the Wyrm's both. Each of those also leaves
 * one finished piece of its own now and then. Every one of the ten carries a trinket. src/data/grandGear.js says how
 * often, and joins this to the catalogue.
 */
import { leaves, melee, shot, spell } from './grandGearKit.js';

/** Parts for the forge. */
export const ORRERY_PARTS = {
  starbrass: { name: 'Star Brass', desc: "A tooth off one of the Orrery's wheels, bright where it met the next one. The dwarves cast it and the elves sang to it, and it hums a little when it is near another piece." },
  starglass: { name: 'Star Glass', desc: 'A curved pane of midnight-blue glass from a dome that is not there any more. Held up, it shows stars, and not the ones overhead.' },
  bullbrass: { name: 'Bull Brass', desc: "A plate off Korvaus's shoulder: brass as thick as a thumb, riveted along one edge, with the heat-colours of a boiler run through it in blue and straw." },
  boilerheart: { name: 'Boiler Heart', desc: "The little furnace out of the Brass Bull's chest, no bigger than a loaf, its door shut and its coals still in. It snorts." },
  tideshell: { name: 'Tide-Engine Shell', desc: "A scale of Brachyon's shell: brass gone green with old water, barnacles along the rim, a ring of numbers cut round it to say how high the tide stood." },
  tidevalve: { name: 'Tide Valve', desc: 'A bronze valve as big as a fist with the sea behind it. Turn it a quarter and it weeps salt water. It has never been turned further.' },
  nightchitin: { name: 'Midnight Chitin', desc: "A lapped plate from Skathrix's back, black going to blue at the edge and light as a biscuit. Constellations are pricked through it, one star to a hole." },
  stingglass: { name: 'Sting Glass', desc: 'A bead of what the Midnight Sting carries in its tail, set hard: violet glass with something that moves in it. The dwarves have asked, twice, that it not be brought indoors.' },
  manequill: { name: 'Mane Quill', desc: "One of the long brass quills that make up Regulon's mane, sprung like a watch hand and sharp at the end. A sheaf of them sounds like rain." },
  ninthspring: { name: 'Ninth Spring', desc: "A coil of blue steel wound so tight it is almost solid. Eight like it have broken in the Clockwork Lion's chest over the years. He learned to pounce on the eighth." },
  wyrmscale: { name: 'Sunwound Scale', desc: 'A scale of Auronax as big as a dinner plate, gold on the outside and clockwork on the inside. The wheels in it turn when the sun is up.' },
  wyrmcoil: { name: 'Wyrm Coil', desc: "A length of the great spring that ran down the Wyrm's back, flat as a sword and blued with heat. It would like to be straight and has the strength to be." },
  sunshard: { name: 'Shard of the Sun Engine', desc: 'A splinter of the brass sun, white hot down the middle and cool enough round the edge to hold for a little while. It keeps time.' },
};

/** What the five who are people carry on them, and may be drunk. */
export const ORRERY_FLASKS = {
  moonmilk: { id: 'moonmilk', name: 'Moon-Milk Flask', desc: "Ilvane's own: warm milk, honey and something that glows. The Keepers were allowed one a night. Drink to restore 80% of your health (at least 80).", price: 90, heal: 80, kind: 'potion', drink: true },
  starfallwine: { id: 'starfallwine', name: 'Starfall Wine', desc: 'An elven white from a bottle that was under the floor when the floor went. There are small lights in it. Drink to restore 80% of your health (at least 80).', price: 90, heal: 80, kind: 'potion', drink: true },
  twindraught: { id: 'twindraught', name: 'Twin Draught', desc: 'Two little bottles on one cord, one white and one black. They are the same drink. Vaelis would never admit it. Drink to restore 80% of your health (at least 80).', price: 90, heal: 80, kind: 'potion', drink: true },
  measureddram: { id: 'measureddram', name: 'The Measured Dram', desc: "A square flask with a line cut in it and the Weigher's seal on the stopper. It is full exactly to the line. Drink to restore 85% of your health (at least 85).", price: 100, heal: 85, kind: 'potion', drink: true },
  wrightstonic: { id: 'wrightstonic', name: "Wright's Tonic", desc: 'What Orsolen lived on for the last hundred years, brewed in an oil can. It is very bitter and it works. Drink to restore 85% of your health (at least 85).', price: 100, heal: 85, kind: 'potion', drink: true },
};

/** Whole weapons. `cls` is who each is made for; nothing stops another from carrying it. */
export const ORRERY_WEAPONS = [
  {
    id: 'ilvanestaff', wtype: 'staff', name: "Ilvane's Lantern", monster: 'lanternmaiden', cls: 'mage', reqLevel: 88, reqSpirit: 92,
    desc: "The staff the first Keeper walked her rounds with: a long crook of silvered ash wound in brass wire, and hanging in the curl of it a lantern of blue glass, eight-sided, with a cap like a little temple. The light inside is a moth, folded up.",
    it: spell('staff', 89, 0.62, 6, 'mothlight', 'Moth-Light', "A war staff. A Mage's staff; what it throws comes back to look at the lamp."),
  },
  {
    id: 'ilvanedagger', wtype: 'dagger', name: 'Wicktrimmer', monster: 'lanternmaiden', cls: 'rogue', reqLevel: 91, reqAttack: 88,
    desc: "One half of a pair of lamp shears, ground down to a point: a slim curved blade of blue steel with a brass ring at the heel for the thumb, soot in the fuller and a line of light down the edge that is only the last flame it put out.",
    it: melee('swordshield', 86, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; it is for putting out lights."),
  },
  {
    id: 'korvausmaul', wtype: 'twohammer', name: "Korvaus's Hoof", monster: 'brassbull', cls: 'paladin', reqLevel: 95, reqAttack: 92,
    desc: "The Brass Bull's near fore hoof, cloven and shod in iron, bolted by its own ankle joint to a haft of riveted pipe. There is a pressure gauge let into the side of it with the needle well over in the red, and steam at the fetlock.",
    it: melee('twohand', 189, 3.0, 2.5, 0.72, 0.34, 16, 14, "Two-handed. A Paladin's maul; it stamps."),
  },
  {
    id: 'serethabow', wtype: 'longbow', name: 'Farshot', monster: 'stararcher', cls: 'ranger', reqLevel: 94, reqAgility: 92,
    desc: "A great bow of midnight-blue yew backed in silver, seven stars set along each limb where a string of them would hang in the sky, brass crescents for nocks, and a sighting ring of blue glass above the grip that was ground to look further than eyes do.",
    it: shot('longbow', 106, 0.5, 8, "A longbow. A Ranger's great bow; it was made for shooting at stars, and hit some."),
  },
  {
    id: 'serethadagger', wtype: 'dagger', name: 'Fletching Knife', monster: 'stararcher', cls: 'rogue', reqLevel: 93, reqAttack: 90,
    desc: "A short straight blade of star iron, its flat full of small bright pits, set in a grip of blue leather with a feather of silver for a guard and another for a pommel. She cut every arrow with it and one or two arguments.",
    it: melee('swordshield', 87, 2.0, 1.6, 0.3, 0.11, 5, 2, "One-handed. A Rogue's dagger; it takes very thin slices."),
  },
  {
    id: 'vaelisdual', wtype: 'dual', name: 'Dusk and Dawn', monster: 'twainblade', cls: 'rogue', reqLevel: 94, reqAttack: 92,
    desc: "Two curved short swords cut from one casting: Dawn of white steel with a half sun of gold at the guard, Dusk of blue-black with a half moon of silver, and the two halves fit. There is a star between them when they are held together, and nowhere else.",
    it: melee('dual', 88, 2.3, 1.9, 0.27, 0.11, 6, 4, "Dual blades. A Rogue's pair; one of them is always early."),
  },
  {
    id: 'vaelisgreatsword', wtype: 'twosword', name: 'Both Halves', monster: 'twainblade', cls: 'warrior', reqLevel: 95, reqAttack: 92,
    desc: "The sword he had been before he was two of him: a long blade split down the middle from guard to point, one side bright steel and the other midnight blue, a gap of light between them no wider than a coin, and a guard that is a sun one way and a moon the other.",
    it: melee('twohand', 166, 3.2, 2.6, 0.62, 0.28, 15, 11, "Two-handed. A Warrior's great sword; the light goes in first."),
  },
  {
    id: 'oramundhammer', wtype: 'hammer', name: 'The Verdict', monster: 'weigher', cls: 'paladin', reqLevel: 96, reqAttack: 92,
    desc: "A gavel for a giant: a drum of brass banded in blue enamel with a scale-pan set in either face, polished by use, on a short haft of dark wood ringed in silver. The beam of a balance runs through it and always settles level.",
    it: melee('swordshield', 143, 2.5, 2.0, 0.53, 0.24, 12, 11, "One-handed. A Paladin's hammer; it is only used once per case."),
  },
  {
    id: 'oramundgreatsword', wtype: 'twosword', name: 'Plumb Line', monster: 'weigher', cls: 'warrior', reqLevel: 96, reqAttack: 93,
    desc: "A blade as straight as anything has ever been made: square-ended, brass down the middle and steel at both edges, measured off all the way up in fine lines and little numbers, with a guard like the beam of a scale and a pan hanging on three chains from each end of it.",
    it: melee('twohand', 167, 3.3, 2.5, 0.62, 0.28, 15, 11, "Two-handed. A Warrior's great sword; nothing it cuts is crooked after."),
  },
  {
    id: 'regulongreatsword', wtype: 'twosword', name: "Regulon's Fang", monster: 'clockworklion', cls: 'warrior', reqLevel: 96, reqAttack: 93,
    desc: "The Clockwork Lion's great eye tooth, a curved blade of ivory-white enamel as long as a leg over a core of brass, hinged at the root in a jaw of gold with four smaller teeth for a guard. A train of little wheels runs up the back of it and ticks.",
    it: melee('twohand', 168, 3.2, 2.7, 0.62, 0.28, 15, 12, "Two-handed. A Warrior's great sword; it bites down at the end of the swing."),
  },
  {
    id: 'orsolenstaff', wtype: 'staff', name: 'The Armillary', monster: 'starwright', cls: 'mage', reqLevel: 92, reqSpirit: 95,
    desc: "A working model of the working model: three brass rings turning one inside another round a sun the size of an egg, with seven worlds on wires, on a staff of midnight-blue lacquer. It is right about everything except the date.",
    it: spell('staff', 91, 0.62, 6, 'starspark', 'Starlight', "A war staff. A Mage's staff; it knows where everything is about to be."),
  },
  {
    id: 'orsolenhammer', wtype: 'hammer', name: 'Master Spanner', monster: 'starwright', cls: 'paladin', reqLevel: 95, reqAttack: 91,
    desc: "The spanner that fits every nut in the Orrery: an open jaw of dark steel at one end of a bar as thick as a wrist and a ring at the other, brass where the hands go, with a hundred years of names of wheels scratched into it and crossed out.",
    it: melee('swordshield', 142, 2.5, 2.0, 0.53, 0.24, 12, 11, "One-handed. A Paladin's hammer, if he is not told what it is."),
  },
  {
    id: 'auronaxgreatsword', wtype: 'twosword', name: 'The Long Second', monster: 'sunwyrm', cls: 'warrior', reqLevel: 99, reqAttack: 96,
    desc: "The second hand of the Sun Engine: a blade of gold taller than its bearer, drawn out from a counterweight like a crescent moon to a point you cannot quite see the end of, sunlight running up it in steps, one every second, and the Wyrm's own claw closed round the arbor for a guard.",
    it: melee('twohand', 178, 3.4, 2.7, 0.62, 0.28, 15, 13, "Two-handed. A Warrior's great sword; it arrives exactly when it means to."),
  },
];

/** The whole suits: five pieces each, and the Weigher's shield. */
export const ORRERY_SUITS = [
  {
    id: 'lanternset', name: 'Vestments of the Lantern House', monster: 'lanternmaiden', tier: 'cloth', role: 'Mage', req: { reqSpirit: 90 },
    stats: { mana: 186, spell: 0.4 }, bonus: 'Full set: +186 max mana and +40% spell damage.',
    blurb: "What Ilvane wore on her rounds: robes the blue of an hour after sunset over white, sleeves like folded moth wings with an eye on each, brass lamp-cages at the shoulder and the hip with a light in every one, and a circlet with a lantern hung over the brow. Dropped piece by piece by the Lantern Maiden.",
    pieces: [
      ['helm', 'lanternhelm', "Lamplighter's Circlet", 11, 'A deep blue hood edged in white under a circlet of brass, two feathered moth antennae sweeping back from the temples and a small blue lantern hung on a hook above the brow.'],
      ['chest', 'lanternchest', 'Robe of the First House', 17, 'A robe that goes from white at the throat to midnight at the hem, a collar of pale moth fur, a brass lamp-cage at the breastbone with a light in it, and two folded moth wings for a mantle.'],
      ['arms', 'lanternarms', 'Mothwing Sleeves', 10, 'Wide sleeves cut like moth wings, blue barred in cream with a ringed eye on each, over bracers of brass wire. A lamp-cage sits on each shoulder.'],
      ['legs', 'lanternlegs', 'Wickweave Skirts', 13, 'Long panels of midnight cloth over white, sewn with small brass stars, a chain girdle round the hips and a lamp hanging from it at either side.'],
      ['boots', 'lanternboots', 'Quiet Slippers', 10, 'Soft blue slippers with brass toes and a feather of pale down at each ankle. They were made for walking past sleeping people.'],
    ],
  },
  {
    id: 'farshotset', name: 'Leathers of the Star Archer', monster: 'stararcher', tier: 'leather', role: 'Ranger, Rogue', req: { reqAgility: 92 },
    stats: { stamina: 120, ranged: 0.08, crit: 0.12 }, bonus: 'Full set: +120 max stamina, +8% ranged damage and +12% critical chance.',
    blurb: "Seretha Farshot's own hunting dress: midnight-blue leather cut close, silver piping, a half cape of feathers with a star at every tip, one great silver pauldron on the bow side drawn like a comet, and a hood with a silver star standing over it. Dropped piece by piece by the Star Archer.",
    pieces: [
      ['helm', 'farshothelm', 'Hood of the Long Look', 12, 'A pointed hood of blue leather lined in silver, a half mask of silver over the cheeks, and a four-pointed star standing on the brow with a ring of blue glass swung down over the right eye.'],
      ['chest', 'farshotchest', 'Comet Jerkin', 18, 'A fitted jerkin of midnight leather laced in silver, a comet worked across the breast with its tail going over the shoulder, a high collar and a half cape of blue feathers tipped in stars.'],
      ['arms', 'farshotarms', 'Farshot Bracers', 12, 'A silver pauldron drawn out like a comet on each shoulder and long bracers of blue leather with a guard of silver feathers for the string.'],
      ['legs', 'farshotlegs', 'Skywatch Leggings', 14, 'Close blue leggings with a silver stripe, tassets cut like flight feathers at the hips and a star riveted over each knee.'],
      ['boots', 'farshotboots', 'Starfall Boots', 12, 'Tall soft boots folded at the calf, a silver wing at each heel and a pointed toe that has been stood on for a very long time.'],
    ],
  },
  {
    id: 'twainset', name: 'Twainblade Harness', monster: 'twainblade', tier: 'leather', role: 'Ranger, Rogue', req: { reqAgility: 92 },
    stats: { stamina: 124, crit: 0.21 }, bonus: 'Full set: +124 max stamina and +21% critical chance.',
    blurb: "The harness Vaelis was split in: everything on the right side ivory leather and gold with the rays of a sun, everything on the left midnight leather and silver with the horns of a moon, and a bright seam up the middle where the two do not quite meet. Dropped piece by piece by Vaelis Twainblade.",
    pieces: [
      ['helm', 'twainhelm', 'Two-Faced Mask', 12, 'A mask of two halves, one ivory with a gold sun-ray crest and one blue-black with a silver horn, smiling on one side only, under a tight hood that changes colour down the middle.'],
      ['chest', 'twainchest', 'Harness of Both Halves', 18, 'A fitted cuirass of lapped leather scales, ivory and gold to the right and midnight and silver to the left, with a sun and a moon buckled together over the heart and a line of light between them.'],
      ['arms', 'twainarms', 'Sunhand and Moonhand', 12, 'A pauldron of gold rays and one of silver crescents, and long gloves with a blade-catcher along each forearm, one set of them warm and one set cold.'],
      ['legs', 'twainlegs', 'Parted Leggings', 15, 'Leggings of overlapped straps under a split sash, ivory one side and midnight the other, a half disc on each knee that makes a whole one when he stands with his feet together.'],
      ['boots', 'twainboots', 'Unmatched Boots', 12, 'A gold-toed boot and a silver-toed boot, each with a curved spur at the heel. They leave the prints of two people.'],
    ],
  },
  {
    id: 'weigherset', name: "The Weigher's Plate", monster: 'weigher', tier: 'metal', role: 'Paladin, Warrior', req: { reqDefense: 94 },
    stats: { hp: 236, stamina: 40 }, bonus: 'Full set: +236 max health and +40 max stamina.',
    blurb: "Justicar Oramund's plate: heavy square brass over blue enamel, a blindfold of steel with a balance beam across the crown of the helm and a pan hanging at each side of it, weights for tassets and a feather cut into the breast. Dropped piece by piece by the Weigher, and his shield with it.",
    pieces: [
      ['helm', 'weigherhelm', 'Helm of the Level Beam', 15, 'A great helm of brass with no eye slits, a band of blue steel where the eyes should be, and the beam of a balance across its crown with a small pan hanging on chains at either temple.'],
      ['chest', 'weigherchest', 'Cuirass of Judgment', 23, 'A square brass cuirass over blue enamel with a feather engraved on one side of the breast and a heart on the other, a gorget like the lip of a bowl and a line of weights hung along the belt.'],
      ['arms', 'weigherarms', 'Counterpoise Gauntlets', 15, 'Pauldrons like great shallow scale-pans, brass outside and blue within, over square vambraces and gauntlets with a weight set on every knuckle.'],
      ['legs', 'weigherlegs', 'Plumbed Greaves', 20, 'Straight brass greaves marked off in lines and numbers, tassets made of stacked weights and a knee like the head of a bolt.'],
      ['boots', 'weigherboots', 'Standard Feet', 15, 'Square-toed sabatons of brass on blue steel. Everything in the Orrery is measured from them.'],
    ],
    shield: ['weighershield', 'The Weighing Pan', 17, "One pan of the great scales in the House of the Scales: a shallow round of brass as wide as a cart wheel, three chain-rings at its rim, circles of small blue letters running in to a boss like an eye that is shut.", { reqDefense: 94 }],
  },
  {
    id: 'starwrightset', name: "The Starwright's Vestments", monster: 'starwright', tier: 'cloth', role: 'Mage', req: { reqSpirit: 94 },
    stats: { mana: 196, spell: 0.4 }, bonus: 'Full set: +196 max mana and +40% spell damage.',
    blurb: "Orsolen's working robes and everything he forgot to take off them: midnight velvet with the constellations sewn in brass, a collar that is a toothed wheel, brass rings turning round the shoulders, spectacles of five lenses, a belt of tools and pockets full of small worlds. Dropped piece by piece by the Mad Starwright.",
    pieces: [
      ['helm', 'starwrighthelm', 'Five-Lens Cap', 11, 'A blue velvet skull cap in a band of brass teeth, spectacles with five lenses on swinging arms, and a little brass world going round the whole of it on a wire.'],
      ['chest', 'starwrightchest', 'Robe of Unfinished Heavens', 17, 'Midnight velvet sewn with brass constellations, some of them only chalked, a stiff collar like a toothed wheel standing round the neck and an open dial at the breast with its hands going the wrong way.'],
      ['arms', 'starwrightarms', "Wright's Sleeves", 10, 'Full blue sleeves gathered into brass cuffs hung with keys, a ring of an armillary round each shoulder and a glove with a thimble on every finger.'],
      ['legs', 'starwrightlegs', 'Many-Pocketed Skirts', 13, 'Layered velvet skirts under a belt of tools, with a chart unrolling down the front of them and a gear for a knee-piece on either side.'],
      ['boots', 'starwrightboots', 'Ladder Shoes', 10, 'Buckled shoes with brass soles cut in ridges, for ladders, and a smear of oil on each that will not come off.'],
    ],
  },
];

/** Whole shields that are nobody's suit: the Crab's and the Scorpion's armour. */
export const ORRERY_SHIELDS = [
  {
    id: 'brachyonshield', name: 'The Tide Gate', monster: 'tidecrab', def: 17, req: { reqDefense: 92 }, bonus: { hp: 100, stamina: 20 },
    desc: "The door of the lock that fed the Tide Engine, off its hinges: a broad arched slab of green brass and wet black oak, a wheel in the middle to open it, barnacles up to the high-water line, and Brachyon's own great claw closed over the top edge.",
  },
  {
    id: 'skathrixshield', name: 'Shell of the Midnight Sting', monster: 'midnightsting', def: 17, req: { reqDefense: 93 }, bonus: { hp: 70, stamina: 30 },
    desc: "The breastplate of the Midnight Sting: seven lapped plates of blue-black chitin narrowing to a point, a constellation pricked through each with light behind it, two pincers folded in at the sides and a violet bead at the heart of it.",
  },
];

/** One trinket each, and two from the Wyrm. */
export const ORRERY_TRINKETS = [
  { id: 'ilvaneneck', slot: 'neck', name: 'The Littlest Lantern', monster: 'lanternmaiden', def: 4, req: { reqSpirit: 88 }, bonus: { mana: 62, spell: 0.13 },
    desc: 'A lantern the size of a thumbnail on a chain of brass links, blue glass on eight sides, with a moth asleep in it. It wakes when somebody is lost.' },
  { id: 'korvausring', slot: 'ring', name: "Korvaus's Nose Ring", monster: 'brassbull', def: 3, req: { reqDefense: 90 }, bonus: { hp: 80, melee: 0.07 },
    desc: "A heavy open band of brass with a ball at each end of it, hot on the inside. It was never clear who had the nerve to put it in." },
  { id: 'serethacloak', slot: 'cape', name: 'Cloak of Falling Stars', monster: 'stararcher', def: 5, req: { reqAgility: 90 }, bonus: { ranged: 0.07, crit: 0.08, stamina: 24 },
    desc: 'A long cloak of midnight feathers that turns to night sky below the knee: small lights come loose at the shoulders, fall the length of it and go out at the hem.' },
  { id: 'vaelisring', slot: 'ring', name: 'The Other Half', monster: 'twainblade', def: 2, req: { reqAttack: 90 }, bonus: { crit: 0.1, melee: 0.05 },
    desc: 'Half of it gold and half of it silver, with a break in the band where the two do not meet. There was another one. He was wearing that too.' },
  { id: 'brachyonneck', slot: 'neck', name: 'Tide Gauge', monster: 'tidecrab', def: 5, req: { reqDefense: 90 }, bonus: { hp: 110, stamina: 30 },
    desc: 'A brass tube of green water with a float in it, hung upright on a cord of tarred rope. It rises when the sea does, wherever the sea is.' },
  { id: 'oramundneck', slot: 'neck', name: 'Feather and Weight', monster: 'weigher', def: 5, req: { reqDefense: 92 }, bonus: { hp: 100, melee: 0.08 },
    desc: 'A little pair of scales on a blue ribbon, a gold feather in one pan and a lead weight in the other. They balance. He would not say which of them had been altered.' },
  { id: 'skathrixring', slot: 'ring', name: 'Midnight Band', monster: 'midnightsting', def: 2, req: { reqAgility: 91 }, bonus: { crit: 0.1, ranged: 0.07 },
    desc: 'A band of blue-black chitin that closes on the finger by itself, a violet bead held up over it on a curved sting. Point it away from friends.' },
  { id: 'reguloncape', slot: 'cape', name: 'Mane of Regulon', monster: 'clockworklion', def: 6, req: { reqAttack: 92 }, bonus: { melee: 0.09, stamina: 34, hp: 90 },
    desc: "The Clockwork Lion's mane: a great ruff of brass quills round the shoulders that lift when there is a fight, and a fall of tawny plush behind it with a tuft at the end." },
  { id: 'orsolenring', slot: 'ring', name: 'The Smallest Orrery', monster: 'starwright', def: 2, req: { reqSpirit: 92 }, bonus: { mana: 52, spell: 0.12 },
    desc: 'A brass ring with a sun for a stone and three worlds going round it on rings of their own. Nobody has found out how it is wound.' },
  { id: 'auronaxneck', slot: 'neck', name: 'Heart of the Sun Engine', monster: 'sunwyrm', def: 7, req: { reqDefense: 96 }, bonus: { hp: 130, mana: 70, spell: 0.14, melee: 0.08 },
    desc: 'A brass sun with sixteen rays on a collar of wyrm scales, a white-hot spring coiled up in the middle of it that has been counting down for nine hundred years and has a little way to go.' },
  { id: 'auronaxring', slot: 'ring', name: 'Coil of Auronax', monster: 'sunwyrm', def: 4, req: { reqDefense: 96 }, bonus: { hp: 90, stamina: 36, crit: 0.09 },
    desc: 'A small gold wyrm wound three times round the finger with its tail in its teeth. It lets go at noon, and yawns.' },
];

/** The suits the forge makes of what the engines leave. */
export const ORRERY_FORGED_SUITS = [
  {
    id: 'brassbullset', name: 'Bullbrass Plate', monster: 'brassbull', tier: 'metal', role: 'Warrior', reqLevel: 96,
    stats: { hp: 238, stamina: 42 }, bonus: 'Full set: +238 max health and +42 max stamina.',
    blurb: "Boiler plate off the Brass Bull, cut down for a hunter: riveted brass with the heat-colours in it, a helm with his horns and a ring through the nose of it, pressure pipes over the shoulders and a furnace door at the belly with the coals still in.",
    pieces: [
      ['helm', 'bullhelm', 'Bullbrass Helm', 16, 'A riveted brass helm drawn down into a muzzle with a ring through it, two long horns sweeping out and up from the temples and steam at the nostrils.', { bullbrass: 5, starbrass: 3, boilerheart: 1 }],
      ['chest', 'bullchest', 'Boilerplate Cuirass', 23, 'A round-bellied cuirass of riveted brass with a little barred furnace door at the middle of it, coals behind the bars, and two pipes bent back over the shoulders.', { bullbrass: 10, starbrass: 5, boilerheart: 1 }],
      ['arms', 'bullarms', 'Piston Gauntlets', 15, 'Humped brass pauldrons with a gauge let into each, a piston along the forearm that takes up the swing, and knuckles like bolt heads.', { bullbrass: 5, starbrass: 4 }],
      ['legs', 'bulllegs', 'Bullbrass Greaves', 20, 'Heavy brass thigh plates over blue leather, a rivet at every corner and a kneecap that is a wheel with a spoke out.', { bullbrass: 8, starbrass: 3 }],
      ['boots', 'bullboots', 'Cloven Sabatons', 16, 'Sabatons cloven at the toe like a bull\'s hoof and shod in black iron. Good floors do not survive them.', { bullbrass: 5, starbrass: 2 }],
    ],
  },
  {
    id: 'ninthlionset', name: 'Ninth Lion Leathers', monster: 'clockworklion', tier: 'leather', role: 'Ranger, Rogue', reqLevel: 95,
    stats: { stamina: 134, crit: 0.21 }, bonus: 'Full set: +134 max stamina and +21% critical chance.',
    blurb: "Tawny hide and brass off the Clockwork Lion: a cowl with his brow and his ears on it and a mane of brass quills standing out all round, claws along the gauntlets, and a coil of the Ninth Spring at each heel that wants to jump.",
    pieces: [
      ['helm', 'ninthhelm', 'Ninth Lion Cowl', 13, "A cowl of tawny hide under a lion's brow of brass, round ears, an open muzzle for a peak, and a ruff of brass quills standing out from cheek to cheek.", { manequill: 5, starbrass: 2, ninthspring: 1 }],
      ['chest', 'ninthchest', 'Quillmane Jerkin', 19, 'A jerkin of tawny hide laced in brass wire, a great collar of quills laid back over the shoulders, and a round window at the breastbone with wheels going behind it.', { manequill: 9, starbrass: 4, ninthspring: 1 }],
      ['arms', 'nintharms', 'Pouncing Grips', 13, 'Hide gloves with four brass claws hinged over the knuckles, bracers of overlapped quills, and a small lion mask on each shoulder.', { manequill: 4, starbrass: 3 }],
      ['legs', 'ninthlegs', 'Prowler Leggings', 15, 'Close tawny leggings with brass greaves strapped to the front of the thigh and a tail, tufted, that hangs from the belt and keeps time.', { manequill: 6, starbrass: 3 }],
      ['boots', 'ninthboots', 'Springheel Boots', 13, 'Soft boots shaped like paws, with brass claws at the toe and a blue steel coil behind each heel.', { manequill: 4, starbrass: 2, ninthspring: 1 }],
    ],
  },
  {
    id: 'sunwyrmset', name: 'Sunwound Plate', monster: 'sunwyrm', tier: 'metal', role: 'Warrior', reqLevel: 99,
    stats: { hp: 262, stamina: 48 }, bonus: 'Full set: +262 max health and +48 max stamina.',
    blurb: "The hide of Auronax over the works of him: lapped gold scales with clockwork turning in the gaps between them, a helm with his jaws open round the face and a crown of rays, wing-blades folded over the shoulders, and the light of the Sun Engine coming out through every joint.",
    pieces: [
      ['helm', 'wyrmhelm', 'Sunwyrm Helm', 17, "A gold wyrm's head with its jaws open round the face, long horns swept back, and a half ring of sun's rays standing behind it like a sunrise.", { wyrmscale: 6, wyrmcoil: 2, sunshard: 1 }],
      ['chest', 'wyrmchest', 'Sun Engine Cuirass', 25, 'Lapped gold scales over blued steel with a brass sun let into the breast, its wheels turning, white light behind them, and a ridge of coil-spines down the back.', { wyrmscale: 12, wyrmcoil: 4, sunshard: 2 }],
      ['arms', 'wyrmarms', 'Wingbeat Gauntlets', 17, 'Pauldrons made of folded wing-blades, five to a side, over scaled vambraces and gauntlets with a gold claw for every finger.', { wyrmscale: 6, wyrmcoil: 3, sunshard: 1 }],
      ['legs', 'wyrmlegs', 'Sunwound Greaves', 22, 'Scaled thigh plates and long greaves with a spring down each shin, wound tight and lit from inside.', { wyrmscale: 9, wyrmcoil: 3, sunshard: 1 }],
      ['boots', 'wyrmboots', 'Talons of Auronax', 17, 'Sabatons of gold scale with three talons at the toe and one behind. They leave a warm print.', { wyrmscale: 6, wyrmcoil: 2 }],
    ],
    shield: ['wyrmshield', 'Noon', 19, "A round shield of beaten gold with the Sun Engine's face on it: sixteen rays standing out past the rim, a ring of numbers, two hands that meet at the top, and Auronax curled asleep round the boss with one eye open.", { wyrmscale: 8, wyrmcoil: 3, sunshard: 2 }],
  },
];

/** The racks the forge makes of what the engines leave: a sword, a hammer (and its two-handed twin), a staff, a bow and a dagger each. */
export const ORRERY_FORGED_WEAPONS = [
  { id: 'tidesword', wtype: 'onesword', name: 'Low Water', monster: 'tidecrab', reqLevel: 96, recipe: { tideshell: 5, starbrass: 3, tidevalve: 1 },
    desc: "A broad saw-backed sword cut from the edge of Brachyon's shell, green brass with a bright edge, barnacles along the spine and a small tap at the guard that drips.",
    it: melee('swordshield', 103, 2.7, 2.1, 0.36, 0.15, 9, 9, 'Sword and shield. It comes in like the tide, and goes out like it.') },
  { id: 'tidehammer', wtype: 'hammer', name: 'Pump Head', monster: 'tidecrab', reqLevel: 97, recipe: { tideshell: 7, starbrass: 4, tidevalve: 1 },
    desc: "The head of one of the Tide Engine's pumps on a haft of tarred oak: a fluted drum of green bronze with a valve wheel on one cheek and a flat striking face on the other, still full of sea.",
    it: melee('swordshield', 139, 2.5, 2.0, 0.54, 0.24, 12, 12, 'One-handed. There is a great deal of water behind it.') },
  { id: 'tidestaff', wtype: 'staff', name: 'High-Water Mark', monster: 'tidecrab', reqLevel: 95, recipe: { tideshell: 5, starglass: 4, tidevalve: 1 },
    desc: 'A tide staff, marked in feet and hands from the bottom to the top, with a globe of green water held up at its head in a claw of brass. Something small swims in it.',
    it: spell('staff', 77, 0.62, 6, 'tidejet', 'Tide', 'A war staff. Throws a ball of the sea, which is heavier than it looks.') },
  { id: 'tidebow', wtype: 'longbow', name: 'Mooring', monster: 'tidecrab', reqLevel: 96, recipe: { tideshell: 5, starbrass: 4, tidevalve: 1 },
    desc: "A bow made of two of the crab's walking legs, jointed and green, bolted to a brass cleat for a grip, with a string of tarred line and a lead sinker at each nock.",
    it: shot('longbow', 93, 0.5, 8, 'A longbow. It creaks at anchor.') },
  { id: 'tidedagger', wtype: 'dagger', name: 'Oyster Knife', monster: 'tidecrab', reqLevel: 97, recipe: { tideshell: 4, starbrass: 2, tidevalve: 1 },
    desc: 'A short stout blade of green brass with a turned-up point, made for getting into things that are shut, in a grip of wound rope with a shell for a guard.',
    it: melee('swordshield', 74, 2.0, 1.6, 0.3, 0.11, 5, 2, 'One-handed. In at the hinge, and twist.') },

  { id: 'stingsword', wtype: 'onesword', name: 'Nightlap', monster: 'midnightsting', reqLevel: 97, recipe: { nightchitin: 5, starbrass: 3, stingglass: 1 },
    desc: 'A narrow sword of lapped blue-black plates that bend a little and spring straight, a constellation pricked through the length of it with violet light behind, and a pincer closed round the hilt.',
    it: melee('swordshield', 104, 2.7, 2.1, 0.36, 0.15, 9, 8, 'Sword and shield. The stars in it are the ones over the place where it was made.') },
  { id: 'stinghammer', wtype: 'hammer', name: 'Knuckle of Night', monster: 'midnightsting', reqLevel: 98, recipe: { nightchitin: 7, starbrass: 4, stingglass: 1 },
    desc: "Skathrix's closed claw on a haft of ridged black chitin: a blunt blue-black fist as big as a head with two violet eyes of glass on the back of it and a hooked thumb.",
    it: melee('swordshield', 140, 2.5, 2.0, 0.54, 0.24, 12, 12, 'One-handed. It has made up its mind.') },
  { id: 'stingstaff', wtype: 'staff', name: 'The Tail', monster: 'midnightsting', reqLevel: 96, recipe: { nightchitin: 6, starglass: 3, stingglass: 1 },
    desc: 'A staff of seven black segments that curls over at the top like a tail about to come down, a great violet bead at the end of it and a drop hanging from the bead.',
    it: spell('staff', 78, 0.62, 6, 'venomstar', 'Venom', 'A war staff. The drop comes off. There is always another one.') },
  { id: 'stingbow', wtype: 'longbow', name: 'Pincer Bow', monster: 'midnightsting', reqLevel: 97, recipe: { nightchitin: 6, starglass: 3, stingglass: 1 },
    desc: 'A longbow of two hooked pincers set back to back, blue-black and ridged, saw teeth on the belly of each and stars pricked through them, with a string that shines violet when it is drawn.',
    it: shot('longbow', 95, 0.5, 8, 'A longbow. It closes on the arrow and lets go of it at the same time.') },
  { id: 'stingdagger', wtype: 'dagger', name: 'Underfloor', monster: 'midnightsting', reqLevel: 98, recipe: { nightchitin: 4, starbrass: 2, stingglass: 1 },
    desc: "A curved sting as long as a forearm, black at the root and violet glass at the point with a groove down it, in a grip of small lapped plates.",
    it: melee('swordshield', 77, 2.0, 1.6, 0.3, 0.11, 5, 2, 'One-handed. It comes up where you were not looking.') },

  { id: 'wyrmsword', wtype: 'onesword', name: 'Minute Hand', monster: 'sunwyrm', reqLevel: 98, recipe: { wyrmscale: 5, wyrmcoil: 3, sunshard: 1 },
    desc: "A straight gold blade pierced down its length like the hand of a great clock, sunlight in the cut-outs, a wyrm's jaw for a guard and a small wheel turning in the pommel.",
    it: melee('swordshield', 112, 2.7, 2.1, 0.36, 0.15, 9, 9, 'Sword and shield. It comes round again.') },
  { id: 'wyrmhammer', wtype: 'hammer', name: 'The Noon Bell', monster: 'sunwyrm', reqLevel: 99, recipe: { wyrmscale: 7, wyrmcoil: 4, sunshard: 1 },
    desc: 'A brass sun with short square rays on a haft of blued spring steel, a face on one side of it with its eyes shut and a striking plate on the other, bright from twelve blows a day.',
    it: melee('swordshield', 150, 2.5, 2.0, 0.54, 0.24, 12, 12, 'One-handed. Everybody within a mile knows what time it is.') },
  { id: 'wyrmstaff', wtype: 'staff', name: 'Sunwinder', monster: 'sunwyrm', reqLevel: 97, recipe: { wyrmscale: 4, wyrmcoil: 4, sunshard: 2 },
    desc: 'The key the Sun Engine is wound with: a shaft of gold wrapped in one long coil of blue steel, two great loops for a head like the key of a toy, and a piece of the sun burning in the space between them.',
    it: spell('staff', 85, 0.62, 6, 'sunshot', 'Sunfire', 'A war staff. A quarter turn, and stand back.') },
  { id: 'wyrmbow', wtype: 'longbow', name: 'Wingspan', monster: 'sunwyrm', reqLevel: 98, recipe: { wyrmscale: 5, wyrmcoil: 4, sunshard: 1 },
    desc: "A longbow made of the leading edges of the Wyrm's wings: two long gold blades jointed at the elbow, three feather-vanes folding off each, a brass sun at the grip and a string of light.",
    it: shot('longbow', 102, 0.5, 8, 'A longbow. It is only folded.') },
  { id: 'wyrmdagger', wtype: 'dagger', name: 'A Quarter Past', monster: 'sunwyrm', reqLevel: 99, recipe: { wyrmscale: 3, wyrmcoil: 2, sunshard: 1 },
    desc: "One of Auronax's milk teeth, gold over white enamel, curved, with a little escapement ticking at the root of it and a grip of scales that lie flat one way and not the other.",
    it: melee('swordshield', 82, 2.0, 1.6, 0.3, 0.11, 5, 2, 'One-handed. By the time you hear it tick it has been.') },
];

/** What every kill may leave for the pack: the engines their parts, the people what they had on them and no parts at all. */
export const ORRERY_DROPS = {
  brasssentinel: leaves(['starbrass', 0.75, 1, 3], ['starglass', 0.12, 1, 1]),
  starreader: leaves(['starglass', 0.75, 1, 3], ['starbrass', 0.15, 1, 1]),
  springwinder: leaves(['starbrass', 1, 2, 4], ['starglass', 0.3, 1, 2]),
  clockhound: leaves(['starbrass', 0.6, 1, 2]),
  cogmite: leaves(['starbrass', 0.5, 1, 1], ['starglass', 0.1, 1, 1]),
  lanternmaiden: leaves(['moonmilk', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  brassbull: leaves(['bullbrass', 1, 7, 11], ['boilerheart', 1, 1, 2], ['starbrass', 1, 4, 7]),
  stararcher: leaves(['starfallwine', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  twainblade: leaves(['twindraught', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  tidecrab: leaves(['tideshell', 1, 7, 11], ['tidevalve', 1, 1, 2], ['starbrass', 1, 4, 7]),
  weigher: leaves(['measureddram', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  midnightsting: leaves(['nightchitin', 1, 7, 11], ['stingglass', 1, 1, 2], ['starglass', 1, 4, 7]),
  clockworklion: leaves(['manequill', 1, 7, 11], ['ninthspring', 1, 1, 2], ['starbrass', 1, 4, 7]),
  starwright: leaves(['wrightstonic', 1, 1, 2], ['essence_celestial', 0.5, 1, 2]),
  sunwyrm: leaves(['wyrmscale', 1, 12, 18], ['wyrmcoil', 1, 6, 9], ['sunshard', 1, 2, 3]),
};
