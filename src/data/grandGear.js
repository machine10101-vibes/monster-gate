/**
 * What the twenty bosses of Castle Hollowmere and the Loomdeep leave behind (src/data/grandBosses.js).
 *
 *   The people of Hollowmere, and the three people the Loomdeep has kept, leave what they wore and carried, whole: a
 *   suit of armour, five weapons and a trinket each, all rare.
 *   The monsters leave parts of themselves on every kill, and a smith makes the suit and the weapons out of those. Each
 *   leaves one trinket whole, as rare as the rest.
 *
 * Suits, weapons and trinkets are named by the boss's gear key (`gravewright` + `helm`, `sword`, `neck`): keys, not
 * monster types, because the older sets are told apart by how their ids begin. All of it carries its boss's proc
 * (src/data/rareProcs.js), found or forged. The two lords' gear is the strongest in the game.
 *
 * src/data/catalog.js makes gear of these rows, src/data/knights.js adds GRAND_DROPS to GEAR_DROPS, and
 * server/persistence/rewardGear.js lists the ids World 1 may grant. Models: forgedGrand.js, armorGrand.js,
 * grandTrinkets.js and materialsGrand.js in src/entities.
 */

/** The chance of each single piece on a kill. Five pieces of armour and five weapons to a boss. */
export const GRAND_CHANCE = { armor: 0.05, weapon: 0.03, trinket: 0.03 };

/* ------------------------------ the parts ------------------------------ */

export const GRAND_MATERIALS = {
  kennelpelt: { name: 'Kennelpelt', desc: 'A strip of Grimmaul\'s back, black guard hairs over grey wool, with a line of old collar scars where nothing grows. It is still warm an hour after it has any right to be.' },
  kennelfang: { name: 'Kennel Fang', desc: 'One of Grimmaul\'s eye teeth, long as a hand and yellow at the root, scored all down one side from biting chain.' },
  weepingstone: { name: 'Weepingstone', desc: 'A block of dark grey stone from Vorgrath\'s hide, moss in its joints. Water beads on the face of it and runs, and wiping it dry makes no difference.' },
  gargoylehorn: { name: 'Gargoyle\'s Horn', desc: 'A curled horn of carved slate off a gargoyle\'s brow. There are chisel marks at the root and none at the tip: the mason did the first hand\'s breadth, and it did the rest.' },
  stitchedhide: { name: 'Stitched Hide', desc: 'Three squares of skin that do not match, sewn together with black cord by someone in a hurry. The stitches are better than they need to be.' },
  stormrod: { name: 'Storm Rod', desc: 'A copper rod on two white insulators, pulled out of Old Patchwork\'s back. A spark still walks up it whenever there is weather.' },
  amberchitin: { name: 'Amber Chitin', desc: 'A plate of Khezzik\'s back, brown as polished wood and banded with real amber in the growth lines. Something very small is caught in the third band.' },
  amberbarb: { name: 'Amber Barb', desc: 'A hooked barb from the great scorpion\'s tail, with a bead of venom set hard as resin at the point. Do not warm it.' },
  palechitin: { name: 'Pale Chitin', desc: 'A plate of ivory shell edged in petal pink, light as a dry leaf. Held against white flowers it is very hard to see, which was the point of it.' },
  reapingclaw: { name: 'Reaping Claw', desc: 'The last joint of Siccara\'s folding arm: a sickle of ivory with a row of pink thorns down the inside. It wants to close on whatever is holding it.' },
  hornetplate: { name: 'Hornet Plate', desc: 'A curved plate of black and yellow, thin as horn and hard as a skillet. It hums if you hold it to your teeth.' },
  matriarchsting: { name: 'Matriarch\'s Sting', desc: 'A sting as long as a forearm, barbed all the way up and hollow all the way down. Green venom stands in the hollow and does not dry.' },
  moondust: { name: 'Moondust', desc: 'A jar of the pale scales that come off Lumivane\'s wings. They settle toward the light, whichever way the light is, and glow a little once they get there.' },
  moonfeeler: { name: 'Moth\'s Feeler', desc: 'One of the Gloammoth\'s feelers, white and feathered like a fern. It turns slowly in the hand until it points at the nearest lamp.' },
  birthsilk: { name: 'Birthsilk', desc: 'A folded length of the wrapping Omm was kept in, cream and pink, damp and very strong. Nobody at the smithy will say what it reminds them of.' },
  milktooth: { name: 'Milk Tooth', desc: 'A white tooth the size of a thumb, from something that had not been born. There are a great many of them.' },
  centiplate: { name: 'Hundredfold Plate', desc: 'One ring of Skolath\'s armour, rust red with a violet seam, cut to slide under the ring in front of it. A hundred of them make one of him.' },
  centileg: { name: 'Marching Leg', desc: 'A jointed yellow leg ending in a black claw. Put down on a table it takes two or three steps before it remembers.' },
  starsilk: { name: 'Starsilk', desc: 'A skein of the Loom-Mother\'s own thread, black until it moves and silver when it does. The weavers of the Temple of the Vine were taught on it, and have had nothing as good since.' },
  silverspinneret: { name: 'Silver Spinneret', desc: 'The spout a thread is drawn from, bright as if it had been cast. A finger\'s length of silk still hangs from it, and gets longer if it is not watched.' },
  loommotherleg: { name: 'Leg of the Loom-Mother', desc: 'The last joint of one of Ysmera\'s eight, black chitin banded in silver and sharp enough to pass between two threads without touching either.' },
};
export const GRAND_MATERIAL_ORDER = Object.keys(GRAND_MATERIALS);

const row = (id, chance, qty, rate) => ({ id, chance, qty, rate });
const parts = (a, b) => [row(a, 1, [6, 10], 'Common'), row(b, 1, [3, 5], 'Common')];
/** What every kill is worth: parts from the monsters, and what the people and the guards had about them. */
export const GRAND_PART_DROPS = {
  grimmaul: parts('kennelpelt', 'kennelfang'),
  vorgrath: parts('weepingstone', 'gargoylehorn'),
  patchwork: parts('stitchedhide', 'stormrod'),
  khezzik: parts('amberchitin', 'amberbarb'),
  siccara: parts('palechitin', 'reapingclaw'),
  vesskir: parts('hornetplate', 'matriarchsting'),
  lumivane: parts('moondust', 'moonfeeler'),
  omm: parts('birthsilk', 'milktooth'),
  skolath: parts('centiplate', 'centileg'),
  ysmera: [row('starsilk', 1, [12, 18], 'Common'), row('silverspinneret', 1, [6, 9], 'Common'), row('loommotherleg', 1, [4, 8], 'Common')],

  gravewright: [row('silver_bar', 1, [2, 4], 'Common'), row('gravelinen', 1, [3, 6], 'Common'), row('essence_radiant', 0.4, [1, 2], 'Uncommon')],
  headsman: [row('rune_bar', 1, [2, 4], 'Common'), row('potion_great', 0.6, [1, 2], 'Common'), row('dragonite_bar', 0.3, [1, 2], 'Uncommon')],
  sercorvin: [row('rune_bar', 1, [2, 3], 'Common'), row('feather', 1, [15, 30], 'Common'), row('essence_celestial', 0.25, [1, 1], 'Uncommon')],
  countess: [row('gold_bar', 1, [1, 3], 'Common'), row('moonfleece_cloth', 1, [2, 4], 'Common'), row('bloodthorn_sap', 0.4, [1, 2], 'Uncommon')],
  doctorthorne: [row('potion_great', 1, [2, 5], 'Common'), row('bloodthorn_sap', 0.5, [1, 2], 'Common'), row('essence_radiant', 0.4, [1, 2], 'Uncommon')],
  evaine: [row('silver_bar', 1, [2, 4], 'Common'), row('starfleece_cloth', 1, [2, 3], 'Common'), row('essence_celestial', 0.25, [1, 1], 'Uncommon')],
  sunlessduke: [row('dragonite_bar', 1, [3, 5], 'Common'), row('gold_bar', 1, [3, 6], 'Common'), row('starfleece_cloth', 1, [2, 4], 'Common'), row('essence_celestial', 1, [1, 2], 'Uncommon')],
  brannoch: [row('rune_bar', 1, [2, 4], 'Common'), row('sporecap_logs', 1, [3, 6], 'Common'), row('dragonite_bar', 0.3, [1, 2], 'Uncommon')],
  quillmarrow: [row('potion_great', 1, [2, 4], 'Common'), row('meadow_cloth', 1, [4, 8], 'Common'), row('essence_radiant', 0.4, [1, 2], 'Uncommon')],
  oletha: [row('starfleece_cloth', 1, [2, 4], 'Common'), row('moonfleece_cloth', 1, [2, 4], 'Common'), row('essence_celestial', 0.25, [1, 1], 'Uncommon')],

  courtthrall: [row('coal', 0.5, [1, 3], 'Common'), row('rune_bar', 0.15, [1, 1], 'Rare')],
  bloodacolyte: [row('essence_greater', 0.5, [1, 1], 'Common'), row('moonfleece_cloth', 0.12, [1, 1], 'Rare')],
  gravehusk: [row('gravelinen', 0.5, [1, 2], 'Common'), row('silver_bar', 0.12, [1, 1], 'Rare')],
  silkling: [row('essence_greater', 0.45, [1, 1], 'Common'), row('starsilk', 0.08, [1, 1], 'Rare')],
  hiveguard: [row('coal', 0.45, [1, 3], 'Common'), row('hornetplate', 0.1, [1, 1], 'Rare')],
  mothcaller: [row('essence_greater', 0.5, [1, 1], 'Common'), row('moondust', 0.12, [1, 1], 'Rare')],
};

/* ------------------------------ how strong ------------------------------ */

/** What a hunter's gear is at level 90, and what each level past it adds. The Hellmaw's rare drops are level 95. */
const LADDER = { sword: [155, 1.8], maul: [178, 2], bow: [99, 1.2], staff: [83, 1], dagger: [80, 1.2] };
const LORDLY = 1.08;
/** A weapon's own way of being swung: the same work done in heavier, quicker, longer or wider blows. Every dagger in the game keeps one rhythm. */
const FEEL = {
  even: {}, heavy: { dmg: 1.08, dur: 1.08, knock: 3 }, swift: { dmg: 0.93, dur: 0.93, knock: -2 }, long: { reach: 0.2, arc: -0.3 }, wide: { reach: -0.1, arc: 0.3 },
};
const SWING = {
  sword: { style: 'twohand', reach: 3.2, arc: 2.6, dur: 0.62, hit: 0.28, stam: 15, knock: 12 },
  maul: { style: 'twohand', reach: 3.0, arc: 2.5, dur: 0.72, hit: 0.34, stam: 16, knock: 14 },
  dagger: { style: 'swordshield', reach: 2.0, arc: 1.6, dur: 0.3, hit: 0.11, stam: 5, knock: 2 },
};
const WTYPE = { sword: 'twosword', maul: 'twohammer', bow: 'longbow', staff: 'staff', dagger: 'dagger' };
const CLS = { sword: 'warrior', maul: 'paladin', bow: 'ranger', staff: 'mage', dagger: 'rogue' };
const NEEDS = {
  sword: (l) => ({ reqLevel: l, reqAttack: l - 3 }), maul: (l) => ({ reqLevel: l, reqAttack: l - 3 }), bow: (l) => ({ reqLevel: l - 1, reqAgility: l - 3 }),
  staff: (l) => ({ reqLevel: l - 3, reqSpirit: l - 1 }), dagger: (l) => ({ reqLevel: l - 1, reqAttack: l - 5 }),
};
/** Defense by piece: helm, chest, arms, legs, boots. [below 93, 93 and up, a lord's] */
const GUARD = {
  metal: [[14, 21, 14, 18, 14], [15, 22, 15, 19, 15], [16, 24, 16, 20, 16]],
  leather: [[11, 16, 11, 13, 11], [12, 17, 12, 14, 12], [13, 19, 13, 15, 13]],
  cloth: [[9, 15, 8, 11, 8], [10, 16, 9, 12, 9], [11, 17, 10, 13, 10]],
};
const SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots'];
const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;

function strike(kind, level, lord, feel, blurb, key, shotLabel) {
  const [base, step] = LADDER[kind], f = kind === 'dagger' ? FEEL.even : FEEL[feel];
  const dmg = Math.round((base + (level - 90) * step) * (lord ? LORDLY : 1) * (f.dmg || 1));
  if (kind === 'bow') return { kind: 'ranged', style: 'longbow', dmg, dur: round(0.5 * (f.dur || 1), 2), stam: 8, blurb };
  if (kind === 'staff') return { kind: 'ranged', style: 'staff', dmg, dur: round(0.62 * (f.dur || 1), 2), stam: 6, blurb, spell: true, proj: `${key}bolt`, shotLabel };
  const s = SWING[kind];
  return { kind: 'melee', style: s.style, dmg, reach: round(s.reach + (f.reach || 0), 1), arc: round(s.arc + (f.arc || 0), 1), dur: round(s.dur * (f.dur || 1), 2), hit: round(s.hit * (f.dur || 1), 2), stam: s.stam, knock: Math.max(1, s.knock + (f.knock || 0)), blurb };
}

const percent = (n) => `${Math.round(n * 100)}%`;
const STAT = {
  hp: (n) => `+${n} max health`, mana: (n) => `+${n} max mana`, stamina: (n) => `+${n} max stamina`,
  spell: (n) => `+${percent(n)} spell damage`, ranged: (n) => `+${percent(n)} ranged damage`, melee: (n) => `+${percent(n)} melee damage`, crit: (n) => `+${percent(n)} critical chance`,
};
const says = (stats) => {
  const all = Object.entries(stats).map(([k, n]) => STAT[k](n));
  return `Full set: ${all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0]}.`;
};
const ROLE = { metal: 'Warrior, Paladin', leather: 'Ranger, Rogue', cloth: 'Mage' };

/* ------------------------------ what a smith asks for ------------------------------ */

/** Parts by piece, for a monster with a common part `a` and a scarcer one `b`. */
const cost = (a, b) => ({
  helm: { [a]: 5, [b]: 3 }, chest: { [a]: 10, [b]: 4 }, arms: { [a]: 5, [b]: 3 }, legs: { [a]: 8, [b]: 3 }, boots: { [a]: 5, [b]: 2 },
  sword: { [a]: 4, [b]: 6 }, maul: { [a]: 8, [b]: 4 }, bow: { [a]: 4, [b]: 5 }, staff: { [a]: 4, [b]: 5 }, dagger: { [a]: 2, [b]: 3 },
});
const YSMERA_COST = {
  helm: { starsilk: 6, silverspinneret: 3 }, chest: { starsilk: 12, silverspinneret: 4, loommotherleg: 2 }, arms: { starsilk: 6, silverspinneret: 3 }, legs: { starsilk: 9, silverspinneret: 3 }, boots: { starsilk: 5, silverspinneret: 2 },
  sword: { starsilk: 6, silverspinneret: 4, loommotherleg: 6 }, maul: { starsilk: 8, silverspinneret: 5, loommotherleg: 8 }, bow: { starsilk: 8, silverspinneret: 4, loommotherleg: 5 }, staff: { starsilk: 8, silverspinneret: 6, loommotherleg: 4 }, dagger: { starsilk: 4, silverspinneret: 2, loommotherleg: 3 },
};
const YSMERA_LEATHER = {
  helm: { starsilk: 4, loommotherleg: 4 }, chest: { starsilk: 8, silverspinneret: 2, loommotherleg: 6 }, arms: { starsilk: 4, loommotherleg: 4 }, legs: { starsilk: 6, loommotherleg: 4 }, boots: { starsilk: 3, loommotherleg: 3 },
};

/* ------------------------------ the bosses' own ------------------------------ */

/**
 * One row to a boss. `key` leads every id. `suits`: [id suffix, name, tier, set bonus, about, five [name, about]].
 * `arms`: sword, maul, bow, staff (with what it throws) and dagger as [name, about, in the hand, how it swings].
 * `trinkets`: [slot, name, defense, bonus, about]. `made`: what a smith asks for; without it everything is found.
 */
const HOUSES = [
  /* ------------------------------ Castle Hollowmere ------------------------------ */
  {
    key: 'gravewright', monster: 'gravewright', level: 90,
    suits: [['', 'Gravewright\'s Mourning', 'leather', { hp: 90, stamina: 96, crit: 0.16 }, 'What Mortimer Vane wore to other people\'s funerals: a long brown coat gone at the hem, a red scarf up to the eyes, a wide hat with a candle stuck to the brim, and the next customer\'s coffin chained on behind.', [
      ['Sexton\'s Hat', 'A broad felt hat with a red band, a small coffin of cold light on the front of it and a candle on the brim, over a red scarf pulled up to the eyes. The candle is so the dead can see who it is.'],
      ['Mourning Coat', 'A long brown coat with a bandolier of coffin nails and a green lamp at the belt, and somebody\'s coffin chained across the back. It is a light one. He never said whose.'],
      ['Digger\'s Gloves', 'Work gloves bound at the wrist in rope, under shoulder straps pinned with a skull at each side. There is earth in the seams that does not wash out.'],
      ['Graveside Trousers', 'Heavy brown trousers patched at the knee with an iron plate apiece, for kneeling.'],
      ['Sinking Boots', 'High boots with iron toes and a rim of grave dirt. They always leave a deeper print than they should.'],
    ]]],
    arms: [
      ['The Last Spadeful', 'A grave spade with both edges ground to a razor, as wide as a man\'s chest, a coffin and a cross cut through the blade with cold light showing in them. A skull sits where the haft meets the grip.', 'Two-handed. A Warrior\'s great blade; it was a spade, and it has not forgotten the work.', 'heavy'],
      ['The Headstone', 'A whole headstone on an ash haft, plinth and all, moss up one side. The name on it has worn away, and the light behind the letters is trying to spell it.', 'Two-handed. A Paladin\'s maul; whoever it belongs to has not come for it.', 'heavy'],
      ['Six Feet of Ash', 'A bow of coffin boards steamed to a curve and nailed, with a bone knob at either end, a green lamp swinging off the grip on a chain and a string of the same cold light.', 'A longbow. A Ranger\'s bow of coffin boards; it is exactly as long as its name.', 'heavy'],
      ['The Corpse-Candle', 'A crook of black iron like a shepherd\'s, thorned up the back, with a lantern hung in the bend of it and a skull below to hold it steady. The light in the lantern leans toward the newly dead.', 'A war staff. A Mage\'s staff; it throws the light people see before a funeral.', 'even', 'Corpse-Light'],
      ['The Sexton\'s Trowel', 'A pointing trowel ground down both sides, a thread of cold light up the middle of the blade and a small skull for a guard. For the corners.', 'One-handed. A Rogue\'s dagger; for the parts a spade will not reach.', 'even'],
    ],
    trinkets: [['neck', 'The Sexton\'s Key', 3, { hp: 110, stamina: 30, crit: 0.08, ranged: 0.1 }, 'An iron key as long as a finger on a rope of black cord, its bow made like a small coffin with cold light behind the lid. It opens every door in the Lychyard, and all of them from the inside.']],
  },
  {
    key: 'kennel', monster: 'grimmaul', level: 91, made: cost('kennelpelt', 'kennelfang'),
    suits: [['', 'Kennelhide', 'leather', { hp: 60, stamina: 124, crit: 0.18 }, 'Grimmaul\'s own hide, put on the way he wore it: his head for a hood, his claws on the hands, his tail behind, and the collar that did not hold him broken at the throat.', [
      ['Kennelhide Hood', 'The upper half of a great hound\'s head worn over the brow, red ears standing, amber eyes still lit and a row of fangs hanging down in front of your own.'],
      ['Kennelhide Harness', 'Shaggy black hide belted in red over broken lengths of chain, tusks at the shoulders, a red loincloth raked by four claws and a tail that moves when it is not being thought about.'],
      ['Kennelhide Paws', 'Gloves of black fur with a yellow claw over every finger. They are clumsy with buttons and very good with everything else.'],
      ['Kennelhide Leggings', 'Thick black pelt strapped at the thigh in red leather, with a loop of chain round each knee.'],
      ['Kennelhide Treads', 'Fur boots clawed at the toe. Dogs will not walk behind them.'],
    ]]],
    arms: [
      ['Rendmaw', 'The jawbone of something the kennel lost, longer than a man\'s leg: a sweep of yellow bone with fangs standing down the back edge, a red furrow along it and black fur bound round the hilt.', 'Two-handed. A Warrior\'s great blade; every tooth in it was somebody\'s last idea.', 'wide'],
      ['Kennelbreaker', 'Grimmaul\'s head in black iron and fur on one side of the haft, jaws open; his spiked collar on the other. One of them is meant to stop the other.', 'Two-handed. A Paladin\'s maul; there is a bite in it.', 'even'],
      ['The Howling Bough', 'A longbow of old bone with fur grown over the middle of it, fangs along the back of both limbs and an amber eye at the grip. Drawn all the way it makes a low sound that carries.', 'A longbow. A Ranger\'s bow; there is something under the note of it.', 'even'],
      ['The Moon on a Chain', 'A bone staff with an amber moon caught between two tusks at its head. Grimmaul\'s keepers used it to keep him turned the right way at night.', 'A war staff. A Mage\'s staff; it throws the moon, a little at a time.', 'even', 'Moonshard'],
      ['Slipchain', 'Two of Grimmaul\'s claws set root to root, one long and one short, with an amber groove down the long one and three links of what held them still hanging from the grip.', 'One-handed. A Rogue\'s dagger; it has already got loose once.', 'even'],
    ],
    trinkets: [['neck', 'The Kennel Collar', 4, { hp: 130, stamina: 34, melee: 0.1, crit: 0.07 }, 'Grimmaul\'s spiked collar, cut down to a hunter\'s neck, with a snapped link at the back and an amber stone where the name should be. Nobody at the castle would say what he answered to.']],
  },
  {
    key: 'headsman', monster: 'headsman', level: 92,
    suits: [['', 'The Headsman\'s Red', 'metal', { hp: 206, stamina: 34, crit: 0.06 }, 'Hask\'s working clothes: a tall red hood under an iron cage, grey plate with old work on it, a leather apron, and a gorget that has never once been needed.', [
      ['The Red Hood', 'A tall hood of red cloth sewn to a point that falls behind, with straps of iron riveted round the brow and a cage across the mouth. It has seen everybody out.'],
      ['Headsman\'s Cuirass', 'Grey plate crossed by a brown strap with an iron skull for a buckle, and over the tassets a long leather apron. He washed the apron every night. It shows.'],
      ['Headsman\'s Gauntlets', 'Plate gauntlets with an axe blade standing on the back of each forearm, under round pauldrons with a crown of spikes.'],
      ['Headsman\'s Greaves', 'Iron greaves over red cloth, a spike at each knee, for steadying the block.'],
      ['Scaffold Sabatons', 'Broad iron shoes with three spikes across the toe. They were made to stay where they are put on wet boards.'],
    ]]],
    arms: [
      ['The Red Verdict', 'An executioner\'s sword: broad, straight and square across the end, because it was never meant to be thrust. A red channel runs down the middle of the blade and a pair of axes is stamped below it.', 'Two-handed. A Warrior\'s great sword; it has only ever had the last word.', 'heavy'],
      ['The Block', 'The block itself, a round of oak hooped in iron and dark across the end grain, set on a haft. Hask\'s oldest axe is still standing in the top of it.', 'Two-handed. A Paladin\'s maul; everyone who has leaned on it was sorry.', 'heavy'],
      ['The Gallows Arm', 'A gallows beam bent to a longbow, roped at every joint, with a noose hanging off the upper limb and an iron manacle clasped round the grip.', 'A longbow. A Ranger\'s bow; it was already good at holding a weight on a string.', 'heavy'],
      ['The Long Drop', 'A pole with a gibbet at the top, an iron cage as big as a head, occupied. Red light burns where the eyes were, and it turns to look when it is pointed at someone.', 'A war staff. A Mage\'s staff; it throws a sentence.', 'heavy', 'Sentence'],
      ['Small Mercy', 'The blade of a hatchet with no haft to it, a hole in the corner for hanging it up and a stamp of two crossed axes. He used it for the thumbs of thieves and called it kind.', 'One-handed. A Rogue\'s dagger; it is quick, which is what the name means.', 'heavy'],
    ],
    trinkets: [['cape', 'The Headsman\'s Half-Cape', 6, { hp: 180, stamina: 28, melee: 0.1, crit: 0.05 }, 'A short cape of red cloth worn over one shoulder so the right arm is free, weighted along the hem with small iron rings. There is one ring for each. It is heavier than it looks.']],
  },
  {
    key: 'corvin', monster: 'sercorvin', level: 93,
    suits: [['', 'Ravenplate', 'metal', { hp: 190, mana: 50, stamina: 36 }, 'The Duke\'s own rider\'s plate, blue steel feathered at every edge, a raven\'s head on each shoulder. It was buried with everything but the head, and the helm has made its own arrangements.', [
      ['The Empty Visor', 'A blue steel helm with a raven\'s bill for a visor and nothing whatever inside it, and teal fire standing out of the open crown where the rest of him used to be.'],
      ['Ravenplate Cuirass', 'Blue steel lapped like feathers, a white raven spread across the breast, a mantle of black plumes behind the neck and a skirt of flight feathers long at the back.'],
      ['Ravenplate Gauntlets', 'Feathered steel with a strip of teal fire down each forearm, under pauldrons that are ravens\' heads. They look outward, one each way.'],
      ['Ravenplate Greaves', 'Blue steel with teal light down the shin and a beak for each knee.'],
      ['Ravenplate Sabatons', 'Steel shoes made like a bird\'s feet, three claws before and one behind, and it has never been explained how he got them into a stirrup.'],
    ]]],
    arms: [
      ['Nevermourn', 'A knight\'s long sword of blue steel with teal fire laid down the whole of the fuller, two wings of black feather for a guard and a drop of the same fire in the pommel.', 'Two-handed. A Warrior\'s great sword; he was still holding it when they found him.', 'long'],
      ['The Empty Helm', 'Ser Corvin\'s own great helm, winged and riveted to a haft, with soul fire burning in the cross of the visor and out through the top. It is the one he was not wearing.', 'Two-handed. A Paladin\'s maul; it was made to be hit with swords and it has opinions about it.', 'even'],
      ['Ravenspan', 'A longbow of blue steel with black flight feathers standing along both limbs and a raven\'s head looking out over the grip. The string is teal and makes no sound at all.', 'A longbow. A Ranger\'s bow; it opens like something about to leave.', 'swift'],
      ['The Rider\'s Voice', 'A black staff with a collar of raven feathers and a skull above it, crowned in teal fire. He carried it because it would not stay on.', 'A war staff. A Mage\'s staff; it throws what he would have said.', 'even', 'Soulfire'],
      ['The Quill', 'One black feather with steel for a quill, honed along both sides of the vane, a vein of teal fire down the middle and two small wings at the grip.', 'One-handed. A Rogue\'s dagger; it signs for things.', 'swift'],
    ],
    trinkets: [['cape', 'Raven Cloak', 5, { hp: 150, stamina: 30, mana: 40, melee: 0.07, spell: 0.07 }, 'A cloak of black feathers laid like tiles, blue where the light catches it, clasped by two ravens\' heads. In a wind it lifts a moment before it ought to.']],
  },
  {
    key: 'countess', monster: 'countess', level: 94,
    suits: [['', 'The Red Bath', 'cloth', { hp: 90, mana: 150, spell: 0.38 }, 'Court dress as Countess Isaura understood it: crimson brocade and gold, a corset laced to the edge of reason, black lace standing behind the head on gold ribs, and gloves because one never knows.', [
      ['Coronet and Net', 'Hair bound up in a net of gold thread under a coronet with a garnet at every point. The largest garnet is liquid, if you look at it long enough.'],
      ['The Countess\'s Gown', 'Crimson brocade over a corset laced in gold, a rose at the throat, black lace down the front and a collar of the same spread on gold ribs behind the head like a hand of cards.'],
      ['Evening Gloves', 'Puffed sleeves slashed in gold, with lace at the wrist over long black gloves that are red to the second knuckle.'],
      ['The Countess\'s Skirts', 'Three layers of crimson and gold thread over black lace. They do not rustle. They used to.'],
      ['Garnet Slippers', 'Red slippers with a gold heel and a rose on the toe, dry, and it is worth asking how.'],
    ]]],
    arms: [
      ['Crimson Etiquette', 'A long curved sabre of red glass, white along the edge and beaded down the back, with a guard of gold scrolls round a rose. It is drawn with two fingers and a small bow.', 'Two-handed. A Warrior\'s great sabre; it is always introduced first.', 'swift'],
      ['Thorn and Rose', 'Three crimson roses in enamelled steel wound together on a gold haft with their own thorns, the thorns as long as fingers. They are never quite dry.', 'Two-handed. A Paladin\'s maul; it was sent with a card.', 'even'],
      ['Whalebone', 'A bow of white whalebone laced in gold like a corset, with black lace behind the limbs, a rose at the grip and another at each end, and a string the red of a cut finger.', 'A longbow. A Ranger\'s bow; it is drawn in a great deal tighter than is comfortable.', 'swift'],
      ['The Everfull Chalice', 'A black staff wound with gold, and at its head a two-handled cup of gold and garnet with a drop standing over the brim. It has been tipped out many times.', 'A war staff. A Mage\'s staff; it pours.', 'even', 'Toast'],
      ['The Hatpin', 'A steel pin as long as a forearm with a gold thorn wound round it and a crimson rose at the grip. Three of her husbands remarked on it.', 'One-handed. A Rogue\'s dagger; nobody checks a hat.', 'swift'],
    ],
    trinkets: [['ring', 'The Red Bath Signet', 2, { hp: 90, mana: 50, spell: 0.1, crit: 0.06 }, 'A gold band made like the rim of a bath on four small lion\'s feet, brim full of garnet. The level never moves, whichever way the hand is turned.']],
  },
  {
    key: 'gargoyle', monster: 'vorgrath', level: 94, made: cost('weepingstone', 'gargoylehorn'),
    suits: [['', 'Weepingstone Plate', 'metal', { hp: 268, stamina: 24 }, 'Armour cut out of the gargoyle and pointed with moss: coursed grey stone, horns, folded wings of slate, and an eye in the middle of the breast that has not stopped crying.', [
      ['Weepingstone Helm', 'A block of grey stone with two great curled horns and moss on the crown, blue light far back in the eyes and water running from the corners of a carved mouth.'],
      ['Weepingstone Cuirass', 'Courses of dark stone round an open eye that weeps down the front, a moss-green belt, and two wings of slate folded on the back. They do not open. They have been heard to.'],
      ['Weepingstone Fists', 'Stone gauntlets clawed in pale slate, with a channel of blue water down each forearm, under square pauldrons horned at the corners.'],
      ['Weepingstone Greaves', 'Drums of stone stacked like a column, a gutter of blue water down each shin and an eye for each knee.'],
      ['Weepingstone Talons', 'Broad stone feet with four pale claws to each. Wherever they stand is a little wet.'],
    ]]],
    arms: [
      ['Keystone', 'A great sword laid in courses like a wall, dark blocks with moss between them, a crack of blue water running from the point to an open eye above the guard. It holds up more than it should.', 'Two-handed. A Warrior\'s great sword; take it out and something falls down.', 'heavy'],
      ['The Downspout', 'A length of gutter with a gargoyle\'s horned head at the end of it, blue water running from the jaw. The other end is as square as the wall it came out of.', 'Two-handed. A Paladin\'s maul; it has carried three hundred years of rain and would like to give it back.', 'heavy'],
      ['The Flying Buttress', 'A longbow of coursed stone with a pierced arch standing off the back of each limb, moss in the joints and a carved eye at the grip. A mason would tell you it cannot bend.', 'A longbow. A Ranger\'s bow; it takes the weight and passes it on.', 'heavy'],
      ['The Long Weeping', 'A staff with a pointed church window at its head, horned and spined, and inside the window one large drop of blue rain that has been about to fall since it was glazed.', 'A war staff. A Mage\'s staff; it throws the rain that is still in it.', 'even', 'Teardrop'],
      ['The Mason\'s Regret', 'The chisel that cut Vorgrath, square at the end, a crack of blue water down the flat of it and moss round the grip. He finished the face last, and then he left the town.', 'One-handed. A Rogue\'s dagger; it knows where stone gives.', 'heavy'],
    ],
    trinkets: [['ring', 'The Weeping Signet', 4, { hp: 130, mana: 30, melee: 0.07, spell: 0.05 }, 'A band of dark stone carved like a gargoyle biting its own tail, with one blue eye for a stone. The finger under it is always damp.']],
  },
  {
    key: 'plague', monster: 'doctorthorne', level: 93,
    suits: [['', 'The Good Doctor\'s Coat', 'leather', { mana: 50, stamina: 112, crit: 0.2 }, 'Everything Doctor Thorne saw patients in: a beaked mask, a tall hat, a waxed coat buttoned to the chin with capped leather shoulders, and a belt of samples he was very sorry about.', [
      ['The Good Doctor\'s Mask', 'A long bone beak under two round green lenses and a tall black hat with a crow\'s feather in the band. The beak is packed with herbs. They do not work. He knew.'],
      ['The Good Doctor\'s Coat', 'A long coat of waxed black cloth piped in brass, with a bandolier of green and amber vials, a satchel, and a line of full jars round the belt. Each is labelled with a name and an hour.'],
      ['Examining Gloves', 'Black gloves with a steel needle at every fingertip, under caps of tooled brown leather with a green glass boss on each shoulder.'],
      ['Ward Trousers', 'Dark trousers strapped at the thigh and bandaged below the knee, with a pocket for each instrument.'],
      ['House-Call Boots', 'Brown leather boots over wrapped linen. You would know the step anywhere on the stair.'],
    ]]],
    arms: [
      ['The Bonesaw', 'A surgeon\'s saw as long as a man, its teeth in two sizes and red to the gums, with a brass pipe up the back that feeds something green into the cut.', 'Two-handed. A Warrior\'s great blade; it was always both hands and a firm voice.', 'swift'],
      ['The Full Dose', 'A round flask the size of a head, caged in brass and corked, green to the shoulder, with a steel needle out of either end. The mark on the glass is a serpent. The measure is all of it.', 'Two-handed. A Paladin\'s maul; it is to be taken once.', 'even'],
      ['The Second Opinion', 'A longbow set and splinted like a broken limb, bound in bandage at every joint, four loaded syringes clipped along the back of it and a green globe at the grip.', 'A longbow. A Ranger\'s bow; it agrees with the first one.', 'even'],
      ['The Good Doctor', 'A staff with the doctor\'s other face at the top of it, beak, lens, tall hat and feather, and a green vial hung on a chain below. Patients who would not look at him would talk to that.', 'A war staff. A Mage\'s staff; it throws the cure.', 'even', 'Miasma'],
      ['The Lancet', 'A brass syringe as long as a forearm, with rings for two fingers, marked off in black to the last drop of green, and a needle on it like a stiletto.', 'One-handed. A Rogue\'s dagger; you will feel a small scratch.', 'even'],
    ],
    trinkets: [['neck', 'Vial of the Last Patient', 3, { hp: 90, mana: 50, crit: 0.1, ranged: 0.07, spell: 0.07 }, 'A stoppered vial of green glass in a cage of brass wire, hung on a surgeon\'s silk. The label says "nearly".']],
  },
  {
    key: 'patchwork', monster: 'patchwork', level: 95, made: cost('stitchedhide', 'stormrod'),
    suits: [['', 'Patchwork Hide', 'leather', { hp: 150, stamina: 112, crit: 0.13 }, 'As much of Old Patchwork as could be saved: hide in five colours, black stitching, copper bolts and coils, and a glass window over the part that makes it go.', [
      ['Patchwork Skullplate', 'Half a hood of sewn hide and half a cap of riveted iron, a brass lens over one eye and two insulators on top with a spark that walks between them.'],
      ['Patchwork Harness', 'Sewn shut down the middle with cord as thick as a finger, copper pipe in at one side and out at the other, a round window of blue lightning over the heart and a storm battery strapped behind.'],
      ['Patchwork Mitts', 'Big sewn gloves that are not a pair, copper coil round the forearm, a bolt through each shoulder and a lit bulb standing over it.'],
      ['Patchwork Breeches', 'Green and blue hide tacked together at the seam, with a studded electrode for each knee.'],
      ['Patchwork Stompers', 'Two iron-toed boots of slightly different sizes. They were like that when he got them.'],
    ]]],
    arms: [
      ['Seamripper', 'Half of a pair of shears, taken apart at the pivot and as long as a man, one finger-loop left for a guard and two bulbs with a spark between them at the hilt.', 'Two-handed. A Warrior\'s great blade; nobody has found the other half, and he looks for it.', 'even'],
      ['The Spark of Life', 'A copper coil as thick as a waist between two iron wheels, white insulators standing on top and lightning walking from one to the other. It needs a moment between uses.', 'Two-handed. A Paladin\'s maul; it has started one heart and stopped a good many.', 'heavy'],
      ['The Galvanic Bow', 'Three lengths of iron and somebody\'s shin, joined end to end, with rings of white insulator down each limb, a copper coil at the grip and a string of blue lightning that it makes for itself.', 'A longbow. A Ranger\'s bow; stand it in the rain and step back.', 'even'],
      ['The Storm Rod', 'An iron staff with a tower of white insulators at the head, a copper loop on it, and a ball of blue lightning turning in the loop. It hums a fourth above the weather.', 'A war staff. A Mage\'s staff; it has been struck eleven times and kept all of them.', 'heavy', 'Arc'],
      ['The Long Stitch', 'A sewing needle as long as a forearm, with a length of brown cord still through the eye. He was done with it. He was not quite done.', 'One-handed. A Rogue\'s dagger; it goes in, round, and pulls tight.', 'long'],
    ],
    trinkets: [['ring', 'Bolt from the Neck', 3, { hp: 110, stamina: 24, melee: 0.07, crit: 0.06 }, 'One of the two copper bolts from Old Patchwork\'s neck, bent into a ring, thread and all. It prickles before a storm.']],
  },
  {
    key: 'evaine', monster: 'evaine', level: 96,
    suits: [['', 'Something Old', 'cloth', { hp: 40, mana: 200, spell: 0.39 }, 'The gown Lady Evaine was to be married in, as the lake gave it back: water-grey silk and lace, coral grown up through the shoulders, pondweed for ribbon and a hem that is always wet.', [
      ['Coral Crown and Veil', 'A crown of red coral set with pearls and a drop of blue water, over a veil of white lace that falls to the shoulder blades and moves as if there were a current.'],
      ['The Drowned Gown', 'Grey-blue silk under white lace, a sash of pearls, ribbons of green weed from the waist to the hem and branches of coral standing on the shoulders. The hem is wet.'],
      ['The Drowned Gloves', 'Lace mittens under wide sleeves with a band of pearl at each. They are cold, and they hold on.'],
      ['The Drowned Petticoats', 'Layer on layer of silk and lace, heavy with water, and none of it drips.'],
      ['The Drowned Slippers', 'White slippers with a sprig of coral growing on the toe of each. They leave wet prints that come toward you.'],
    ]]],
    arms: [
      ['Something Borrowed', 'Her father\'s sword, a long wavering blade of pale steel with a thread of blue water down the middle of it, coral grown into a guard and weed wound round the hilt. Nobody has asked for it back.', 'Two-handed. A Warrior\'s great sword; it moves like something seen through a lake.', 'even'],
      ['The Anchor', 'The anchor of the wedding barge, green with the lake, with pearls on the arms of it and weed hanging off the flukes. They dropped it when the light went. It did not help.', 'Two-handed. A Paladin\'s maul; it went down once and it is still trying to.', 'heavy'],
      ['The Veil', 'A longbow of bent grey bone with a net of white lace drawn over the back of each limb, pearls round the edge and a hand of coral at the grip.', 'A longbow. A Ranger\'s bow; what is under it is best not lifted.', 'swift'],
      ['The Drowned Candelabrum', 'Five white candles on a branch of verdigris bronze, hung with weed, each burning with a blue flame that points upstream. It was lit for the wedding. It has not gone out.', 'A war staff. A Mage\'s staff; it throws the light from under the water.', 'even', 'Drowned Flame'],
      ['Something Blue', 'A dagger with a heart of blue glass in an edge of white, a small coral guard and a grip of wet silk. It was hidden in the bouquet.', 'One-handed. A Rogue\'s dagger; it was the last thing on the list.', 'even'],
    ],
    trinkets: [['cape', 'The Drowned Veil', 4, { hp: 120, mana: 70, spell: 0.12, crit: 0.05 }, 'The long train of a wedding dress, white lace over water-grey silk, edged in pearls and weed. It floats a little behind the wearer and to one side, where the current would take it.']],
  },
  {
    key: 'duke', monster: 'sunlessduke', level: 98, lord: true,
    suits: [['', 'The Sunless Plate', 'metal', { hp: 262, stamina: 46, crit: 0.08 }, 'The state armour of Duke Valdric Corvane: night-black plate and gold over blood-red brocade, a bat\'s wing at each shoulder, and behind the head the sun that he sold, as it has looked ever since.', [
      ['The Unrisen Crown', 'A barred helm of black steel inside a crown of gold, two horns sweeping back, and standing behind the head a black sun as wide as the shoulders, ringed in fire and rayed in gold.'],
      ['The Sunless Cuirass', 'Black plate with a black sun burning in the middle of the breast, gold at every edge, red brocade falling before and behind with the hem alight.'],
      ['The Sunless Gauntlets', 'Black steel to the elbow with a window of fire in each forearm and gold spines behind it, under pauldrons that carry a black sun apiece and a red bat\'s wing over the shoulder.'],
      ['The Sunless Greaves', 'Black greaves with a seam of fire down the shin and a small eclipse at each knee, under gold tassets.'],
      ['The Sunless Sabatons', 'Gold-toed sabatons clawed like a bat\'s feet. It is always evening where they have just been.'],
    ]]],
    arms: [
      ['Sunless', 'Duke Valdric\'s own great sword: a waved blade like a flame, black at the heart and gold and red to the edge, with one black sun set above the guard and another in it, and two pairs of bat\'s wings.', 'Two-handed. A Warrior\'s great sword; hold it up at dawn and see.', 'wide'],
      ['The Morning, Taken', 'A sun on a stick: a ball of black iron cracked with fire inside a ring of gold rays, with a boss of gold in the middle that was the light. This is the actual one. There was only one.', 'Two-handed. A Paladin\'s maul; it is what the bargain was for, and it lands like it.', 'heavy'],
      ['Night Without End', 'A longbow of black steel with a red bat\'s wing behind each limb, gold claws at the ends and a black sun set in the grip. The string is the last light over a hill.', 'A longbow. A Ranger\'s bow; it does not miss in the dark, and it brings its own.', 'even'],
      ['The Regent of the Eclipse', 'A black staff wound with gold, a bat crouched at the top of it with its wings open, and held up over the bat a sun with a hole in the middle that goes back a long way.', 'A war staff. A Mage\'s staff; it governs until the sun comes of age.', 'even', 'Eclipse'],
      ['The Bargain', 'A waved dagger of black and gold with a red edge and a black sun in the hilt. It was used to sign, and the cut on the Duke\'s palm never closed.', 'One-handed. A Rogue\'s dagger; both sides thought they had the better of it.', 'swift'],
    ],
    trinkets: [
      ['cape', 'Mantle of the Black Sun', 7, { hp: 230, stamina: 38, melee: 0.11, spell: 0.08, crit: 0.05 }, 'The Duke\'s mantle: red brocade on black, edged in gold and torn to flame at the hem, a black sun between the shoulders with the fire still running round it, under a collar like a bat\'s two wings.'],
      ['ring', 'The Unrisen Sun', 4, { hp: 110, melee: 0.09, spell: 0.09, crit: 0.07 }, 'A band of black steel edged in gold with a black sun for a stone, twelve small gold rays round it. It is worn on the hand that signed.'],
      ['neck', 'Morning, Sold', 5, { hp: 150, mana: 70, spell: 0.15, melee: 0.08, crit: 0.08 }, 'A very small sun in a cage of gold and black iron, on a chain. It is the last hour of light Duke Valdric kept back for himself. He never opened it. It is warm, and it is the right colour.'],
    ],
  },

  /* ------------------------------ the Loomdeep ------------------------------ */
  {
    key: 'khezzik', monster: 'khezzik', level: 91, made: cost('amberchitin', 'amberbarb'),
    suits: [['', 'Amberplate', 'metal', { hp: 214, stamina: 44 }, 'Khezzik\'s shell on a smith\'s frame: brown plates seamed in amber, a stone at the breast with something in it, and the whole tail standing up over the helm to look where you look.', [
      ['Amberplate Helm', 'A closed helm of brown shell banded in amber, small claws at the temples, with the scorpion\'s tail rising from the back of it and curling forward over the crown. The sting still drips, on warm days.'],
      ['Amberplate Cuirass', 'Lapped brown plates with amber in every seam and a lump of clear amber over the heart. There is a hand-sized something in it, and it has turned over since yesterday.'],
      ['Amberplate Claws', 'Gauntlets with a claw of amber to each finger and pincers standing on the forearm, under heavy pauldrons hooked at the corner.'],
      ['Amberplate Greaves', 'Brown shell with a line of lit amber down the shin and a barb at each knee.'],
      ['Amberplate Treads', 'Broad shell boots with four short claws to each, banded in amber at the ankle. They do not slip on sand or on ceilings.'],
    ]]],
    arms: [
      ['Ambersting', 'A curved great sword poured in one piece from amber, clear enough to see the insect in the middle of it, held in a hilt of brown chitin with four pairs of claws. The sun goes straight through.', 'Two-handed. A Warrior\'s great sword; it was sap when the world was new, and it was in no hurry.', 'even'],
      ['The Pincer', 'Both of Khezzik\'s claws back to back on one haft, banded brown and amber, open. They shut when they hit something.', 'Two-handed. A Paladin\'s maul; getting it off is the other half of the work.', 'wide'],
      ['Stingtail', 'A longbow made of two tails joined at the root, jointed all the way out, thorns up the back, a sting hooked over each end and a cut amber in the grip.', 'A longbow. A Ranger\'s bow; it was already in the habit of bending and letting go.', 'even'],
      ['The Fly in Amber', 'A staff with an egg of amber held in four claws and a sting curled over it. There is a fly in the amber, wings out, and it is not quite where it was last night.', 'A war staff. A Mage\'s staff; the fly wants out, and so does what it throws.', 'even', 'Amber Bolt'],
      ['Barb', 'The last three joints of a scorpion\'s tail with a sting on the end as long as a hand, a bead of hard venom at the root of it and two small claws for a guard.', 'One-handed. A Rogue\'s dagger; it is still loaded.', 'even'],
    ],
    trinkets: [['neck', 'Heart of Amber', 4, { hp: 130, stamina: 30, melee: 0.09, ranged: 0.09, crit: 0.06 }, 'A drop of clear amber as big as an egg, held in two small pincers on a cord of brown links. In the middle of it is a scorpion no longer than a fingernail, asleep.']],
  },
  {
    key: 'siccara', monster: 'siccara', level: 92, made: cost('palechitin', 'reapingclaw'),
    suits: [['', 'The Petalshroud', 'leather', { stamina: 116, crit: 0.24 }, 'The Pale Reaper\'s shell and petals sewn to a dancer\'s harness: ivory, blush pink and patience. In flower it cannot be seen. It is always in flower.', [
      ['Petalshroud Hood', 'A cap of ivory shell with two great jade eyes above your own, a pink crest and two long feelers. It tilts its head when you do, slightly late.'],
      ['Petalshroud Harness', 'Ivory plates the size of petals over soft pink leather, pads of petal at the shoulder and hip, and a pair of folded wings down the back like a closed bud.'],
      ['Petalshroud Sickles', 'Pale gloves with one of Siccara\'s reaping claws folded along each forearm, thorn side in.'],
      ['Petalshroud Leggings', 'Soft pale leather under petals that overlap like a flower the wrong way up.'],
      ['Petalshroud Slippers', 'Shell-toed slippers ruffled at the ankle. You will not hear them, and neither did anyone else.'],
    ]]],
    arms: [
      ['The Pale Harvest', 'A reaping claw as long as a hunter is tall, ivory with a pink thorned back and a line of jade light inside the curve, set in a guard of open petals.', 'Two-handed. A Warrior\'s great blade; it is brought in every year.', 'wide'],
      ['Prayerfist', 'Two folded mantis arms closed round a jade eye, ivory banded in pink, with the claws hanging down on either side. It looks devout.', 'Two-handed. A Paladin\'s maul; that is not what the hands are folded for.', 'swift'],
      ['Petalfall', 'A longbow of white shell with a row of pink petals standing along the back of each limb and jade beads at the grip. One petal comes loose with every shot and there are always the same number.', 'A longbow. A Ranger\'s bow; it is the prettiest thing in the wood, briefly.', 'swift'],
      ['The Reaper\'s Bloom', 'A staff of ivory holding up a flower as big as a head, white in the cup and pink at the lip, with two feelers curled round it. It opens for warm things.', 'A war staff. A Mage\'s staff; what it throws was waiting inside.', 'swift', 'Petal Storm'],
      ['Quiet Grace', 'A curved dagger of pink-white shell with three thorns on the inside of it and a guard of four petals. The cut is so clean that it is usually found later.', 'One-handed. A Rogue\'s dagger; it says grace, and then it eats.', 'swift'],
    ],
    trinkets: [['cape', 'The Petal Mantle', 4, { hp: 120, stamina: 40, crit: 0.08, melee: 0.07, ranged: 0.07 }, 'A mantle of overlapping petals, white at the shoulder and pink at the hem, veined like a wing. Standing still in it is easier than it should be.']],
  },
  {
    key: 'brannoch', monster: 'brannoch', level: 93,
    suits: [['', 'Hollow Plate', 'metal', { hp: 218, mana: 40, stamina: 34 }, 'The plate of a Falenstine knight who went down the well to look for somebody. Verdigris over old steel, split where it was grown through, and purple caps lit at every seam.', [
      ['Hollow Helm', 'A tall helm gone green, split open along one side with a cluster of purple caps grown out of the break. The visor is shut and there is light in it. It is not his.'],
      ['Hollow Cuirass', 'Green-bronze plate with a hole over the heart and a root coming out of it, mushrooms in a row up the back and a violet sash with the last of his colours.'],
      ['Hollow Gauntlets', 'Corroded gauntlets with a cap growing from each elbow, under pauldrons that have turned into a hillside. The fingers close a little by themselves.'],
      ['Hollow Greaves', 'Green steel with a lit cap at each knee and spores down the shin.'],
      ['Hollow Sabatons', 'Knight\'s shoes with small mushrooms on the toe. They know the way down.'],
    ]]],
    arms: [
      ['Hollow Oath', 'An honest knight\'s great sword with a bright edge and a green blade, a purple thread grown up the whole length of it and small caps out along both sides. The oath is still cut in the cross. Most of it.', 'Two-handed. A Warrior\'s great sword; it was true when he said it.', 'even'],
      ['Sporefall', 'A mushroom as broad as a shield on a haft wound in root, purple with white spots, smaller ones under the cap out of the rain. It puffs when it lands.', 'Two-handed. A Paladin\'s maul; do not breathe in.', 'even'],
      ['Rootbound', 'A longbow of living root that has grown round what was left of a steel one, a purple vein along it and caps at the bends. It gets a little longer every spring.', 'A longbow. A Ranger\'s bow; the bow is the part in the middle.', 'even'],
      ['The Passenger', 'A staff with Ser Brannoch\'s own visor at its head, roots round the chin and one great purple cap where the skull should be. It is the same one that does the talking.', 'A war staff. A Mage\'s staff; it throws spores and would like you to come closer.', 'even', 'Spore'],
      ['Gillknife', 'A knife with one steel edge and one side all gills, violet and lit from within, two small mushrooms at the guard and bark for a grip.', 'One-handed. A Rogue\'s dagger; the cut is nothing, it is what gets planted.', 'even'],
    ],
    trinkets: [['ring', 'The Sporebound Band', 3, { hp: 110, mana: 40, melee: 0.06, spell: 0.08, crit: 0.05 }, 'A knight\'s plain silver band with a root grown through it and a purple cap for a stone, lit. It cannot be got off at night.']],
  },
  {
    key: 'quill', monster: 'quillmarrow', level: 93,
    suits: [['', 'The Beekeeper\'s Canvas', 'leather', { stamina: 122, ranged: 0.1, crit: 0.13 }, 'Quill Marrow\'s old canvas suit, patched and waxed and stung through a thousand times: a straw hat and veil, comb on the shoulders, jars on the belt and a skep on the back with somebody at home.', [
      ['The Beekeeper\'s Veil', 'A wide straw hat with a mesh veil all round it, a few bees sitting on the brim. The veil has never been enough, and they have never minded.'],
      ['The Beekeeper\'s Smock', 'A long smock of pale canvas with a leather strap, a panel of full comb over the heart, jars of honey at the belt and a straw skep carried on the back. Do not lean against walls.'],
      ['The Beekeeper\'s Gauntlets', 'Canvas gauntlets to the elbow under two shoulders of wild comb, still dripping. The bees do that part.'],
      ['The Beekeeper\'s Trousers', 'Canvas trousers strapped twice at the thigh, comb at the knee, no gaps.'],
      ['The Beekeeper\'s Boots', 'Brown boots with the canvas tied down over them. He learned about that early.'],
    ]]],
    arms: [
      ['The Uncapper', 'A honey knife the size of a door bolt, steel round the edge and full comb in the middle, with a bee or two walking on it and honey running from the guard.', 'Two-handed. A Warrior\'s great blade; it takes the lid off.', 'even'],
      ['The Skep', 'A straw beehive on a haft, honey running from under the rim and one round door in the side. It is occupied. Do not shake it.', 'Two-handed. A Paladin\'s maul; you are going to shake it.', 'even'],
      ['The Drowsy Bow', 'A longbow of brown wood with wild comb hanging behind both limbs and a smoker clipped to the grip, its spout forward. The bees on it are asleep for now.', 'A longbow. A Ranger\'s bow; it is easier on everyone if you are calm.', 'even'],
      ['The Honey Dipper', 'A dipper as tall as a hunter, grooved and loaded, with honey standing between the rings and running off the end in ropes that never quite reach the ground.', 'A war staff. A Mage\'s staff; it is slow to pour, and then it is everywhere.', 'heavy', 'Honey'],
      ['The Hive Tool', 'A keeper\'s pry bar, hooked at one end and sharp down the side, with a glaze of honey and a bee on the guard who has seen everything.', 'One-handed. A Rogue\'s dagger; it opens what was stuck shut.', 'even'],
    ],
    trinkets: [['neck', 'The Queen\'s Cell', 3, { hp: 110, stamina: 36, ranged: 0.1, crit: 0.07 }, 'A single cell of wax capped in gold, hung on a waxed cord, with a small sound coming from inside it. Bees leave its wearer alone. All of them. They are waiting.']],
  },
  {
    key: 'vesskir', monster: 'vesskir', level: 94, made: cost('hornetplate', 'matriarchsting'),
    suits: [['', 'The Matriarch\'s Stripes', 'leather', { stamina: 126, ranged: 0.08, crit: 0.18 }, 'Black and yellow, all over, as a kindness to everybody else: hornet plate on black leather, two great green eyes on the hood and a pair of glassy wings that are only mostly for show.', [
      ['Matriarch\'s Hood', 'A striped hood with two faceted green eyes as big as fists, a pair of feelers and jaws at the cheek. It sees behind you and does not mention it.'],
      ['Matriarch\'s Harness', 'Hornet plate in black and yellow bands round a waist drawn in like a wasp\'s, with stings standing on the shoulders and two veined wings folded down the back.'],
      ['Matriarch\'s Stings', 'Striped gloves with a sting on each knuckle and a bead of green venom at each elbow.'],
      ['Matriarch\'s Leggings', 'Black leather with stripes to the knee, belted twice.'],
      ['Matriarch\'s Treads', 'Striped boots with a spur at the heel that is not a spur.'],
    ]]],
    arms: [
      ['The Matriarch', 'A great sword that is most of a hornet: a striped body for a hilt, wings for a guard with a green eye either side, and for a blade the sting, barbed all the way up and green down the middle.', 'Two-handed. A Warrior\'s great sword; it leaves the barb in and keeps the rest.', 'long'],
      ['The Paper Nest', 'A nest the size of a barrel in layers of grey paper on a striped haft, with a horn out of each side, wings at the crown and green light in all the doors. Everyone is in.', 'Two-handed. A Paladin\'s maul; it only has to be hit once.', 'even'],
      ['Dronewing', 'A longbow of black and yellow joints with two pairs of veined wings behind it and a sting hooked over each end. The string is green, and it does not so much twang as buzz.', 'A longbow. A Ranger\'s bow; you hear it after.', 'swift'],
      ['Royal Venom', 'A staff with a hornet as big as a cat sitting up at the head of it, wings out, legs folded and eyes lit green. It is dead. It has not stopped.', 'A war staff. A Mage\'s staff; it spits.', 'swift', 'Venom'],
      ['The Queen\'s Kiss', 'A sting with four barbs in a grip like the end of a hornet, striped, green at the joints. A queen can use hers more than once.', 'One-handed. A Rogue\'s dagger; it is on the cheek, usually.', 'swift'],
    ],
    trinkets: [['ring', 'Signet of the Swarm', 2, { hp: 80, stamina: 28, ranged: 0.08, melee: 0.05, crit: 0.07 }, 'A band of black and yellow enamel with two small wings and a green stone cut in a hundred faces. There is a hornet in every one of them.']],
  },
  {
    key: 'lumivane', monster: 'lumivane', level: 94, made: cost('moondust', 'moonfeeler'),
    suits: [['', 'Gloamdown', 'cloth', { mana: 176, spell: 0.42 }, 'Robes of the Gloammoth\'s down, white to violet, with eyes along the sleeves and the moon in all its shapes down the front. It will follow a lamp if you let it.', [
      ['Gloamdown Hood', 'A deep hood of white down with two dark blue eyes on the brow and a pair of feelers like ferns. The feelers turn toward the nearest light. Follow them at your own risk.'],
      ['Gloamdown Robe', 'Layers of white down going to violet at the hem, a fur collar, and a stole with the moon on it from new to full to new again.'],
      ['Gloamdown Sleeves', 'Wide sleeves with a ring-eye on each side, so that something is always looking at whatever your hands are doing.'],
      ['Gloamdown Skirts', 'Down in rows like feathers, violet at the edge, and quite silent.'],
      ['Gloamdown Slippers', 'White fur slippers with a small moon on the toe. They leave a pale dust that is gone by morning.'],
    ]]],
    arms: [
      ['Moonwing', 'A long pale curve of a blade with one dark eye in the flat of it, set between two pairs of moth\'s wings, every wing with an eye of its own.', 'Two-handed. A Warrior\'s great sword; it goes for the light in people.', 'swift'],
      ['The Lamp', 'The lamp that every moth in the Loomdeep goes to, a cage of violet iron with a cold blue flame in it and a pair of wings to either side. They were not decoration to begin with.', 'Two-handed. A Paladin\'s maul; everything comes to it in the end.', 'even'],
      ['Gloamwings', 'A longbow of white horn furred at the grip, a dark-eyed wing open behind each limb and two feelers feeling ahead. It pulls gently toward the moon.', 'A longbow. A Ranger\'s bow; it is quietest just before.', 'swift'],
      ['The Waning Moon', 'A crescent of blue light on a violet staff, with a grey moth resting in the curve of it. When the moth leaves, the moon is out. It has not left yet.', 'A war staff. A Mage\'s staff; it throws the part of the moon you cannot see.', 'even', 'Moonbeam'],
      ['The Feeler', 'One of Lumivane\'s feelers, stiff as wire and combed down both sides like a fern, in a guard of two small wings. It finds the gap by itself.', 'One-handed. A Rogue\'s dagger; it was feeling for you already.', 'swift'],
    ],
    trinkets: [['cape', 'Gloammoth Wings', 4, { hp: 110, mana: 80, spell: 0.13, crit: 0.04 }, 'Four of the Gloammoth\'s wings, worn folded, white to violet with a dark ringed eye on each. They open a little in the dark, and there is a glow, and things come to look.']],
  },
  {
    key: 'omm', monster: 'omm', level: 95, made: cost('birthsilk', 'milktooth'),
    suits: [['', 'Birthsilk', 'cloth', { hp: 130, mana: 160, spell: 0.35 }, 'Robes wound out of Omm\'s own wrapping, cream and pink, toothed at the hood and belted with cord. They are the softest thing anyone has ever worn, and nobody wears them twice in a week.', [
      ['Birthsilk Hood', 'A hood with teeth all the way round the opening. It is a mouth, and you look out of it.'],
      ['Birthsilk Robe', 'Bands of cream silk wound crosswise and shut with a ring of milk teeth, the yolk of it glowing behind, and pink folds down the front. It breathes, or you do.'],
      ['Birthsilk Mitts', 'Padded mitts of cream silk with green yolk at the cuff. The fingers were never finished.'],
      ['Birthsilk Wraps', 'Silk wound round and round from the hip to the knee with nowhere to undo it.'],
      ['Birthsilk Feet', 'Soft wrapped boots with a row of small white claws. They were growing in.'],
    ]]],
    arms: [
      ['Teething', 'A great blade of pink gum as long as a leg with milk teeth standing out of both sides and a seam of bright yolk up the middle. The big tooth is at the end.', 'Two-handed. A Warrior\'s great blade; it is a difficult age.', 'even'],
      ['The Unhatched', 'An egg the size of a barrel laid on its side on a haft, cracked at one end, with a ring of teeth pushing out of the crack and yolk running from it. Part of it, anyway.', 'Two-handed. A Paladin\'s maul; it does not like being woken up.', 'heavy'],
      ['The Cord', 'A longbow of pale cartilage with a red cord wound the length of it, beaded in yolk, a hook of tooth at each end and a small mouth at the grip.', 'A longbow. A Ranger\'s bow; it has not been cut.', 'even'],
      ['First Breath', 'A staff with a speckled egg at the head of it, held in two fingers of bone, and out of the top of the egg a pink neck with a mouth on the end that has just worked out what it is for.', 'A war staff. A Mage\'s staff; it cries, and then it gets what it wants.', 'even', 'Yolk'],
      ['The Eyetooth', 'One very large milk tooth, curved and faintly green at the grain, still in a cuff of gum, with the next one coming in beside it.', 'One-handed. A Rogue\'s dagger; put it under a pillow and see who comes.', 'even'],
    ],
    trinkets: [['neck', 'String of Milk Teeth', 3, { hp: 170, mana: 60, spell: 0.12, crit: 0.05 }, 'Eleven milk teeth on a red cord with a bead of bright yolk in the middle. There were ten on it last night.']],
  },
  {
    key: 'skolath', monster: 'skolath', level: 95, made: cost('centiplate', 'centileg'),
    suits: [['', 'Hundredfold Mail', 'metal', { hp: 234, stamina: 42 }, 'Rust-red rings lapped like Skolath\'s own back, legs down every edge, feelers on the helm and a smaller one of him worn as a belt. It is quicker to put on than you would like, because it helps.', [
      ['Hundredfold Helm', 'A closed helm of red plate with four green eyes, yellow jaws under the chin and two long feelers. The rings run down the back of the neck, with their legs.'],
      ['Hundredfold Cuirass', 'Red rings lapped round the chest with a violet seam in every joint, a crest of legs down the spine, and a live centipede going round the waist. It has been going round for some time.'],
      ['Hundredfold Gauntlets', 'Red plate with green venom in the forearm and a fringe of legs along the outside, under pauldrons that would like to climb down.'],
      ['Hundredfold Greaves', 'Red rings to the ankle with legs up both sides. Yours do most of the walking.'],
      ['Hundredfold Sabatons', 'Yellow-toed sabatons with six small claws apiece, never all on the ground at once.'],
    ]]],
    arms: [
      ['The Hundredfold', 'A great sword made of fourteen plates, each one sliding on the one below, a pair of yellow legs to every plate and a green line of venom up the middle. It ripples.', 'Two-handed. A Warrior\'s great sword; it arrives a piece at a time, quickly.', 'wide'],
      ['The Coil', 'Skolath\'s last half, coiled twice round a haft and shut, red and violet with the legs all out and the head tucked in at the side. It loosens when it is angry.', 'Two-handed. A Paladin\'s maul; whatever it hits, it has hold of.', 'even'],
      ['Thousand-Step', 'A longbow with a leg at every ring of it, yellow on red, forked at both ends, and a green string. Laid down, it will not be where it was laid.', 'A longbow. A Ranger\'s bow; it is already on its way.', 'swift'],
      ['The Marching Staff', 'A red staff with a centipede climbing it, head raised at the top, jaws open and eyes lit. It has been climbing since it was made, and it is still a hand from the top.', 'A war staff. A Mage\'s staff; it throws, and does not wait.', 'swift', 'March'],
      ['The Forcipule', 'The claw behind the head that does the actual biting: a hook of red horn with a yellow point and a row of venom spots, in two joints of the neck it came off.', 'One-handed. A Rogue\'s dagger; the word for it is in Doctor Thorne\'s notes, underlined.', 'even'],
    ],
    trinkets: [['ring', 'The Hundredfold Band', 3, { hp: 120, stamina: 30, melee: 0.08, crit: 0.05 }, 'A small centipede in red and gold, holding its own tail, with a green eye. At rest it goes round the finger about once an hour.']],
  },
  {
    key: 'oletha', monster: 'oletha', level: 96,
    suits: [['', 'The Abbess\'s Silence', 'cloth', { hp: 40, mana: 190, spell: 0.41 }, 'The habit of the last abbess of the Vine: white silk pleated to the floor, a violet stole with a spindle at every hand\'s breadth, a band across the eyes, and branching horns that were never part of the order.', [
      ['The Abbess\'s Wimple', 'White silk close round the face and falling behind, a violet band across the eyes, and above it a pair of white horns with one thread strung from tip to tip. She sewed by touch.'],
      ['The Abbess\'s Habit', 'Pleated white silk with a violet hem, a stole worked with spindles from the shoulder to the floor, and a girdle of silk cord with a needle through the knot.'],
      ['The Abbess\'s Sleeves', 'Wide white sleeves edged in violet, needles standing in the shoulders with the thread still in them.'],
      ['The Abbess\'s Underskirts', 'Plain white pleats, stitched so finely that there is no seam. There are eleven hundred hours in them.'],
      ['The Abbess\'s Sandals', 'White silk shoes with a small bow of violet thread. Nobody heard her come, and nobody heard her stop singing.'],
    ]]],
    arms: [
      ['Spindle\'s Edge', 'A long narrow sword that starts as a spindle, still wound with silk at the root of the blade, and is drawn out to a point no wider than a thread. A tail of the silk hangs from the guard.', 'Two-handed. A Warrior\'s great sword; it is spun rather than swung.', 'long'],
      ['The Distaff', 'A full bobbin of white and violet thread on a haft, a spike of ivory out of either end and one on top. It was the badge of the order. It was carried in front.', 'Two-handed. A Paladin\'s maul; it holds enough for everybody.', 'even'],
      ['Warp and Weft', 'A longbow like two harps, white bone strung across with silk and a violet thread worked through the strings, bound at the grip in purple cord.', 'A longbow. A Ranger\'s bow; the arrow is the shuttle.', 'swift'],
      ['The Abbess\'s Crook', 'A white staff that branches into horns, a skein of violet light turning in a web between them. The flock is bigger than it was.', 'A war staff. A Mage\'s staff; it throws the thread, and somebody is on the end of it.', 'even', 'Silk Lance'],
      ['The Bodkin', 'A needle as long as a forearm with a length of violet ribbon through the eye. She did the vestments with it, and then the sisters.', 'One-handed. A Rogue\'s dagger; small, even stitches.', 'long'],
    ],
    trinkets: [['neck', 'Rosary of Silk', 3, { hp: 90, mana: 90, spell: 0.14, crit: 0.05 }, 'Beads of wound white silk on a violet cord with a spindle where the cross would be. There is something small wrapped in each bead. She prayed for all of them.']],
  },
  {
    key: 'ysmera', monster: 'ysmera', level: 99, lord: true, made: YSMERA_COST,
    suits: [
      ['', 'The Unfinished Pattern', 'cloth', { hp: 70, mana: 210, spell: 0.45 }, 'Robes for whoever takes up the thread: starsilk, black until it moves, worked in silver from hem to hood, the Loom-Mother\'s mask on the brow, eight legs at the shoulders and a loom standing up behind, strung.', [
        ['The Loom-Mother\'s Mask', 'A hood of black starsilk with her white mask pushed up on the brow and six small eyes beside it, and behind it a frame of ivory strung with silver. The threads are where the next line of the pattern goes.'],
        ['The Unfinished Robe', 'Starsilk worked with one unbroken silver thread, a web across the breast and another between the shoulders, four rows of points at the hem. It stops in the middle of a line, at the left side, just above the heart.'],
        ['The Weaver\'s Sleeves', 'Black sleeves fringed in silver with four of her legs laid over each shoulder, tapping when the wearer is thinking.'],
        ['The Weaver\'s Skirts', 'Starsilk in overlapping points, each a slightly different black.'],
        ['The Weaver\'s Slippers', 'Black slippers tied in silver thread. The floor tells them who else is in the room.'],
      ]],
      ['2', 'Eightlimb Leathers', 'leather', { hp: 60, stamina: 142, crit: 0.25 }, 'Cut from her legs and for the same purposes: black hide and silver, four legs folded round the ribs, more at the shoulder, and a hood with all of her eyes.', [
        ['Eightlimb Hood', 'A black hood with eight silver eyes, a half mask below them and two raised forelegs for horns. All eight blink, in turn.'],
        ['Eightlimb Harness', 'Black hide laced in silver with four legs folded round the ribs from behind, a white hourglass at the breast and a web stretched between the shoulder blades.'],
        ['Eightlimb Grips', 'Gloves with a silver claw at each finger and three legs down from every shoulder. They help with climbing. They help with other things without being asked.'],
        ['Eightlimb Leggings', 'Black leather strapped in silver, a web at each knee.'],
        ['Eightlimb Treads', 'Soft black boots with four small claws. Walls count as floors, up to a point.'],
      ], YSMERA_LEATHER],
    ],
    arms: [
      ['Fate\'s Selvedge', 'A great sword of black glass edged in silver, a silver thread branching up the whole blade like a vein, three pairs of legs above the guard and a black hourglass in the pommel. A selvedge is the edge that does not unravel.', 'Two-handed. A Warrior\'s great sword; everything stops at it.', 'even'],
      ['The Warpweight', 'The Loom-Mother in small: a black body with a white hourglass, a crown of ivory and eight silver-tipped legs, on a black haft. Hung from a thread, one of these keeps the whole cloth straight.', 'Two-handed. A Paladin\'s maul; it hangs at the end of everybody\'s thread.', 'heavy'],
      ['The Eightfold', 'A longbow of black glass veined in silver, four legs arched out behind it with threads strung from foot to foot, and a pearl of white silk at the grip.', 'A longbow. A Ranger\'s bow; it felt you step on the thread some time ago.', 'even'],
      ['The Pattern', 'A black staff with a round loom of ivory at its head, spined, a silver web strung in it and a black spider at the middle, working. It is a map. You are on it.', 'A war staff. A Mage\'s staff; it throws a line, and joins it up.', 'even', 'Silver Thread'],
      ['The Fang', 'One of Ysmera\'s fangs, black and ringed in silver with a white point, a smaller claw beside it and six little legs for a guard.', 'One-handed. A Rogue\'s dagger; she was never one for the web when she was hungry.', 'even'],
    ],
    trinkets: [
      ['cape', 'The Cloth of Every Night', 6, { hp: 210, mana: 60, stamina: 30, spell: 0.1, ranged: 0.1, crit: 0.05 }, 'A cape of starsilk with the night sky on it in silver, every thread joined to every other, a web between the shoulders and legs at the collar. The stars are right. They are tonight\'s.'],
      ['neck', 'The First Thread', 4, { hp: 140, mana: 90, spell: 0.16, ranged: 0.08, crit: 0.08 }, 'A small black spindle with one turn of silver thread on it, on a chain of silver web. It is the first thread she ever spun. The other end of it is in everything you are wearing.'],
      ['ring', 'The Spinner\'s Thimble', 3, { hp: 90, stamina: 30, ranged: 0.09, melee: 0.07, crit: 0.09 }, 'A band of black chitin rimmed in silver, dimpled like a thimble, eight small legs holding a white pearl of silk. It fits whichever finger is about to be pricked.'],
    ],
  },
];

/* ------------------------------ the rows ------------------------------ */

const needsDefense = (tier, level) => (tier === 'metal' ? level : level - 2);
const KINDS = ['sword', 'maul', 'bow', 'staff', 'dagger'];

/** Weapons, as the other dens' rare weapons are written (src/data/pitSphinxGear.js), with `recipe` where a smith makes them. */
export const GRAND_WEAPONS = HOUSES.flatMap(({ key, monster, level, lord, made, arms }) => arms.map(([name, desc, blurb, feel, shotLabel], i) => {
  const kind = KINDS[i];
  return { id: key + kind, wtype: WTYPE[kind], name, monster, cls: CLS[kind], ...NEEDS[kind](level), desc, ...(made ? { recipe: made[kind] } : {}), it: strike(kind, level, lord, feel, blurb, key, shotLabel) };
}));

/** Their two-handed swords, whose names do not say so: another hunter's figure knows a weapon by its id alone. */
export const GRAND_GREATSWORDS = GRAND_WEAPONS.filter((w) => w.wtype === 'twosword').map((w) => w.id);

/** Suits: { id, name, monster, tier, role, stats, bonus, blurb, reqDefense, pieces: [slot, id, name, defense, about, recipe] }. */
export const GRAND_SETS = HOUSES.flatMap(({ key, monster, level, lord, made, suits }) => suits.map(([nth, name, tier, stats, blurb, pieces, recipe = made]) => ({
  id: `${key}set${nth}`, name, monster, tier, role: ROLE[tier], stats, bonus: says(stats), blurb, reqDefense: needsDefense(tier, level),
  pieces: pieces.map(([title, about], i) => [SLOTS[i], `${key}${SLOTS[i]}${nth}`, title, GUARD[tier][lord ? 2 : level < 93 ? 0 : 1][i], about, recipe ? recipe[SLOTS[i]] : null]),
})));

/** Rings, necklaces and capes: always found. */
export const GRAND_TRINKETS = HOUSES.flatMap(({ key, monster, level, trinkets }) => trinkets.map(([slot, name, def, bonus, desc]) => ({
  id: key + slot, type: 'armor', slot, name, monster, found: true, recipe: {}, def, reqDefense: level - 4, bonus, desc,
})));

/** Which of the twenty each piece came from: every one carries its boss's proc. */
export const GRAND_OWNER = Object.fromEntries([
  ...GRAND_WEAPONS.map((w) => [w.id, w.monster]), ...GRAND_SETS.flatMap((s) => s.pieces.map((p) => [p[1], s.monster])), ...GRAND_TRINKETS.map((t) => [t.id, t.monster]),
]);

/** What each boss may leave whole, for GEAR_DROPS (src/data/knights.js). */
export const GRAND_DROPS = Object.fromEntries(HOUSES.map(({ monster, made }) => [monster, [
  ...(made ? [] : GRAND_SETS.filter((s) => s.monster === monster).flatMap((s) => s.pieces.map((p) => ({ id: p[1], chance: GRAND_CHANCE.armor })))),
  ...(made ? [] : GRAND_WEAPONS.filter((w) => w.monster === monster).map((w) => ({ id: w.id, chance: GRAND_CHANCE.weapon }))),
  ...GRAND_TRINKETS.filter((t) => t.monster === monster).map((t) => ({ id: t.id, chance: GRAND_CHANCE.trinket })),
]]));

/** Every id above that is found and never forged, for the server's list and the database's. */
export const GRAND_FOUND_IDS = Object.values(GRAND_DROPS).flatMap((drops) => drops.map((d) => d.id));
