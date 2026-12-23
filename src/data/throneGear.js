/**
 * The rare drops of the two throne instances (src/data/throneHalls.js). Knights are people, not monsters: nothing is
 * forged from their parts, so the lords and their marshals drop finished arms, a cape and trinkets instead. What falls
 * is what was carried: the weapons are the models they fight with (src/entities/weaponsThrone.js).
 *
 *   The Holy Juggernaut (holyjuggernaut)   his maul, his mantle, the star at his throat and his signet
 *   Ser Aurelion (dawnmarshal)             the Daystar, his staff
 *   The Shadow King (shadowking)           his greatsword, his shroud, the heart of the eclipse and his ring
 *   Malgrath (hellmarshal)                 the Fang, his dagger
 *
 * Each weapon is about a quarter stronger than forged gear of its level and every piece carries its owner's proc
 * (src/data/rareProcs.js). src/data/catalog.js adds THRONE_GEAR to the gear, src/data/knights.js adds THRONE_DROPS to
 * GEAR_DROPS, and server/persistence/rewardGear.js lists the ids World 1 may grant.
 */

/** The chance of each single piece on a kill: one in a hundred. */
export const THRONE_DROP_CHANCE = 0.01;

const weapon = (id, wtype, name, monster, req, desc, item, style, extra) => ({
  id, type: 'weapon', wtype, name, monster, held: id, found: true, recipe: {}, ...req, desc,
  item: { id, icon: id, name, held: id, ...item },
  stats: [['Damage', item.dmg], ...extra, ['Style', style], ['Requires', [['reqAttack', 'Attack'], ['reqSpirit', 'Spirit'], ['reqLevel', 'Strength']].filter(([k]) => req[k]).map(([k, label]) => `${label} ${req[k]}`).join(', ')]],
});
const trinket = (id, slot, name, monster, def, req, bonus, desc) => ({ id, type: 'armor', slot, name, monster, found: true, recipe: {}, def, ...req, bonus, desc });

export const THRONE_GEAR = [
  /* ------------------------------ the Throne of Dawnspire ------------------------------ */
  weapon('juggernautmaul', 'twohammer', 'Dawnbreaker, Maul of the Juggernaut', 'holyjuggernaut', { reqLevel: 28, reqAttack: 28 },
    'The Holy Juggernaut\'s own maul, cut down to a hunter\'s reach: a block of white marble carved like a cathedral, a rose window of blue glass burning in either side, a gold sun on each striking face and battlements along the top. The haft is bound in white leather and blue silk between rings of gold.',
    { kind: 'melee', style: 'twohand', dmg: 68, reach: 2.9, arc: 2.4, dur: 0.72, hit: 0.34, stam: 15, knock: 11, desc: 'Two-handed. The light behind the glass has never gone out.' },
    'Two-Handed', [['Reach', '2.9']]),
  trinket('dawnspiremantle', 'cape', 'Mantle of the White Castle', 'holyjuggernaut', 4, { reqDefense: 28 }, { hp: 110, stamina: 16, melee: 0.05 },
    'The mantle the Juggernaut wore on the steps of the Dawn Throne: heavy blue cloth bordered in gold thread, a white cross with a burning heart between the shoulders and a gold sun rising from the hem, under a collar of white fur pinned with two gold suns.'),
  trinket('oathstar', 'neck', 'Star of the Oath', 'holyjuggernaut', 3, { reqDefense: 30 }, { hp: 70, mana: 30, melee: 0.05, spell: 0.05 },
    'An eight-pointed star of white marble and gold with blue glass burning at its heart, on a chain of gold links and small marble beads. Every knight of Dawnspire swears with a hand on it. It grows warm when the wearer keeps a promise.'),
  trinket('juggernautring', 'ring', 'Signet of Dawnspire', 'holyjuggernaut', 2, { reqDefense: 30 }, { hp: 60, stamina: 12, melee: 0.05 },
    'A broad band of white marble rimmed in gold, a line of blue light running round it. For a stone it carries the white castle itself, four small gold-capped towers round a keep with a lamp still lit in it. It sealed every order the Juggernaut ever gave.'),
  weapon('aurelionstaff', 'staff', 'Aurelion\'s Daystar', 'dawnmarshal', { reqLevel: 26, reqSpirit: 28 },
    'The staff the Dawn Marshal held the Chapel of Oaths with: a white shaft ringed in gold, and at its head a sun of gold rays standing round a star that burns white and does not flicker. Two ribbons of blue silk are tied below it.',
    { kind: 'ranged', style: 'staff', dmg: 31, dur: 0.6, stam: 6, spell: true, proj: 'lightbolt', shotLabel: 'Daystar', desc: 'A war staff. It throws bolts of the morning.' },
    'War Staff', [['Shot', 'Daystar']]),

  /* ------------------------------ the Throne of Hellspire ------------------------------ */
  weapon('shadowkinggreatsword', 'twosword', 'Duskreaver, Greatsword of the Shadow King', 'shadowking', { reqLevel: 31, reqAttack: 30 },
    'The Shadow King\'s own sword, cut down to a hunter\'s reach: a broad blade of black glass split down its whole length by a rift of violet light, the two halves held together by nothing but the dark between them. Its guard is a crown of black spines laid on its side round one violet eye, and the shadows lean toward it.',
    { kind: 'melee', style: 'twohand', dmg: 66, reach: 3.1, arc: 2.6, dur: 0.62, hit: 0.28, stam: 14, knock: 9, desc: 'Two-handed. Whatever is in the rift is looking back.' },
    'Two-Handed', [['Reach', '3.1']]),
  trinket('shadowkingshroud', 'cape', 'Shroud of the Shadow King', 'shadowking', 3, { reqDefense: 30 }, { hp: 70, crit: 0.04, melee: 0.04, spell: 0.04 },
    'What the Shadow King wore for a cape: black cloth that comes apart into smoke at the hem, split by rifts with violet light behind them, a black sun ringed in cold fire between the shoulders. Its collar is a row of black iron spines. It has no shadow of its own.'),
  trinket('eclipseheart', 'neck', 'Heart of the Eclipse', 'shadowking', 2, { reqDefense: 30, reqSpirit: 26 }, { hp: 40, mana: 40, spell: 0.09, crit: 0.05 },
    'A black sphere with no shine in it at all, caged in five claws of black iron, a ring of violet fire turning round its edge. It hangs from a chain of spiked links. The Shadow King had it where a heart would be, and it still beats, once a night.'),
  trinket('shadowkingring', 'ring', 'The King\'s Black Band', 'shadowking', 2, { reqDefense: 32 }, { hp: 40, melee: 0.05, spell: 0.05, crit: 0.05 },
    'A band of black iron cracked through with violet light, crowned with seven spines like the King\'s own crown. Between them sits a black stone with an eclipse in it. It is cold, and it gets no warmer for being worn.'),
  weapon('malgrathdagger', 'dagger', 'Malgrath\'s Fang', 'hellmarshal', { reqLevel: 28, reqAttack: 28 },
    'The Hell Marshal\'s dagger, cut from a demon\'s horn: a hooked blade banded black and bone, a seam of hellfire burning along its inner edge, in a guard of black iron spikes. Malgrath took the horn himself, and the demon was using it at the time.',
    { kind: 'melee', style: 'swordshield', dmg: 33, reach: 2.0, arc: 1.6, dur: 0.3, hit: 0.11, stam: 5, knock: 2, desc: 'One-handed. It still thinks it belongs to a demon.' },
    'One-Handed', [['Reach', '2.0']]),
];

/** What each lord and marshal drops whole: merged into GEAR_DROPS (src/data/knights.js). */
export const THRONE_DROPS = Object.fromEntries(['holyjuggernaut', 'dawnmarshal', 'shadowking', 'hellmarshal'].map((monster) => [
  monster, THRONE_GEAR.filter((g) => g.monster === monster).map((g) => ({ id: g.id, chance: THRONE_DROP_CHANCE })),
]));

/** Every gear id here, in drop order. */
export const THRONE_GEAR_IDS = THRONE_GEAR.map((g) => g.id);
