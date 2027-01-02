import { LOW_DENS } from './lowDens.js';
import { LOW_CAS_DENS } from './lowCasDens.js';
import { MID_CAS_DENS } from './midCasDens.js';

// One row per encounter. The five item names follow the class order below.
// Fixed random draw per row: W weapon, H helm, C cape, N necklace, R ring.
// Gear is skill-gated like other trophies, so the finder can trade it.
export const RELIC_CLASSES = ['warrior', 'ranger', 'mage', 'paladin', 'rogue'];
export const RELIC_CHANCE = 0.01;
const sets = [
  ['darksycle', 'darksycledragon', 3, 'CWNRC', 'Violet scales and swept sickle horns', ['Dusk Cleaver', 'Gloamflight', 'Eclipse Shard', 'Violet Vigil', 'Sickle Kiss']],
  ['budge', 'giantbudgedragon', 1, 'RCRWN', 'A scarred green nest mother with ivory fangs', ['Broodbreaker', 'Canopy Hunter', 'Verdant Egg', 'Nestkeeper', 'Thicket Fang']],
  ['sobekar', 'sobekar', 4, 'HCNCW', 'A river predator with a coral sail and long jaws', ['Floodjaw', 'Reed Stalker', 'Delta Prism', 'River Sentinel', 'Sawtooth']],
  ['piratecove', 'pirateking', 2, 'RNNWH', 'A gold-edged tricorn over a one-eyed skull', ['Boarding Iron', 'Crow’s Watch', 'Ghost Compass', 'Admiral’s Oath', 'Cutpurse']],
  ['sunlesscourt', 'darkprince', 5, 'CNCNW', 'The prince’s silver hair and amethyst diadem', ['Prince’s Wrath', 'Starless Hunt', 'Noctyr’s Dream', 'Court Vow', 'Velvet Coup']],
  ['volcano', 'volcanum', 5, 'HWRHW', 'Obsidian dragon horns split by molten seams', ['Caldera', 'Cinderwing', 'Liquid Sun', 'Pyre Guard', 'Ash Talon']],
  ['ice', 'yetiking', 3, 'WHCNC', 'A frost crown above white fur and upturned tusks', ['Tundra Roar', 'Drift Tracker', 'Winter Glass', 'Hoarfrost', 'Snowblind']],
  ['tide', 'grandiose', 5, 'NNWWC', 'A pearl set between the sea dragon’s fins', ['Undertow', 'Reef Glider', 'Abyssal Pearl', 'Tidekeeper', 'Silent Current']],
  ['varkarn', 'varkarn', 5, 'WRHWW', 'Ridged amber chitin and serrated pincers', ['Shellcrusher', 'Amberwing', 'Fossil Light', 'Ironhide Seal', 'Pincer Edge']],
  ['morrow', 'morrowgaunt', 5, 'WWNCN', 'A branching stag skull lit by grave fire', ['Barrow Horn', 'Ghost Trail', 'Wisp Vessel', 'Gravewarden', 'Hollow Step']],
  ['velthra', 'velthra', 5, 'NWWHR', 'A scarlet bloom between hooked mantis claws', ['Briar Rend', 'Roseflight', 'Witch Petal', 'Thorn Vow', 'Briar Sting']],
  ['bellwarden', 'bellwarden', 5, 'WWWHN', 'A sunken bronze bell flanked by crab claws', ['Bell Hammer', 'Sounding Line', 'Echo Chime', 'Vesper Seal', 'Muted Knell']],
  ['skyrend', 'skyrend', 5, 'NHCWW', 'A storm gryphon’s hooked beak and electric crest', ['Thunderclap', 'Gale Feather', 'Stormglass', 'Aerie Watch', 'Bolt Strike']],
  ['quagmaw', 'quagmaw', 5, 'HRWCH', 'Three hydra heads with venom-green eyes', ['Bog Fury', 'Marsh Hawk', 'Fenlight', 'Mireward', 'Venom Bite']],
  ['grimthresh', 'grimthresh', 5, 'WNHWH', 'A stitched harvest lantern under a crooked hat', ['Sheaf Splitter', 'Field Crow', 'Wick Flame', 'Harvest Guard', 'Straw Knife']],
  ['sewers', 'giantrat', 1, 'WWHWR', 'A violet gaze beneath an empty hood', ['Spectral Grip', 'Drain Runner', 'Gate Whisper', 'Spirit Ward', 'Veilwalker'], 'sump'],
  ['mine', 'tuskbeetle', 2, 'WHWRR', 'A copper scarab with a pair of ivory tusks', ['Orebreaker', 'Copperwing', 'Vein Spark', 'Pit Guardian', 'Tunnel Fang'], 'motherlode'],
  ['deeps', 'tuskbeetle', 2, 'RCWRH', 'A scarab studded with cave amethysts', ['Vaultbreaker', 'Echo Scout', 'Grotto Star', 'Deepwatch', 'Crystal Barb'], 'echo'],
  ['blackrock', 'blackrockking', 5, 'CRWNN', 'A black iron crown and braided russet beard', ['King’s Anvil', 'Boltmaster', 'Slag Rune', 'Delvekeeper', 'Forge Shadow']],
  ['titanfold', 'cyclopsking', 5, 'HWRHW', 'A single blazing eye between giant tusks', ['Titan Grip', 'Far Sight', 'Oracle Iris', 'Hearth Watch', 'Blind Spot']],
  ['emberdeep', 'magmalord', 5, 'NHHNW', 'A basalt mask with a heart of exposed magma', ['Rift Hammer', 'Scorch Trail', 'Core Fragment', 'Flamewall', 'Smolder']],
  ['hellmaw', 'pittyrant', 5, 'WHRCN', 'A horned skull with hellfire behind its eyes', ['Pit Reaver', 'Fiend Tracker', 'Brimstone Eye', 'Sealbearer', 'Chainbreaker']],
  ['riddletomb', 'greatsphinx', 5, 'CNWHR', 'A winged sun over a lapis headcloth', ['Dune Lion', 'Falcon Eye', 'Unasked Question', 'Tomb Guardian', 'Scarab']],
  ['orrery', 'sunwyrm', 5, 'HCWRN', 'A gold wyrm coiled round a brass sun with its rays out', ['Ninth Hour', 'Comet Chaser', 'Lost Constellation', 'Wheelkeeper', 'Loose Screw']],
  ['sangrave', 'undyinglord', 5, 'WRCHN', 'A silver bat with its wings spread over a heart of red glass', ['Last Banner', 'Winter Hunt', 'Candlewake', 'Sable Gate', 'Midnight Dance']],
  ['dawnthrone', 'holyjuggernaut', 3, 'WNCHR', 'A white great helm crossed with blue light, a gold sun standing behind it', ['Dawn Oath', 'Rose Window', 'Lantern Hour', 'White Bastion', 'Quiet Blessing']],
  ['hellthrone', 'shadowking', 4, 'HWNRW', 'A faceless helm of black iron, violet eyes in it, a crown of nine spikes above', ['Black Regent', 'Umbral Reach', 'Lightless Star', 'Broken Vow', 'Shadow Step']],
  ['hollowmere', 'sunlessduke', 5, 'WRNCH', 'A crowned helm of black iron before a black sun', ['Long Night', 'Batwing', 'Last Hour', 'Sunset', 'Bloodless']],
  ['loomdeep', 'ysmera', 5, 'HCWNR', 'A pale mask of many eyes with eight silver-ringed legs behind it', ['Eightfold', 'Silkstride', 'First Knot', 'Loomward', 'Spindle']],
  ['rimewake', 'rimejarl', 3, 'HCWRN', 'A dragon prow sheathed in ice with a teal light behind its teeth', ['Long Row', 'Sea Raven', 'Drowned Verse', 'Shield Wall', 'Thin Ice']],
  ['drycistern', 'viperqueen', 4, 'WHNCR', 'A gilded cobra with its hood spread round a drop of water', ['Sandcutter', 'Dune Watcher', 'Last Drop', 'Wellkeeper', 'Slow Venom']],
  ['undercap', 'bolete', 3, 'NWHRC', 'A thatched brown mushroom cap with a lit lantern hung under it', ['Long Supper', 'Hedgerow', 'Blue Rot', 'Roll Call', 'Chalk Egg']],
  ['squibworks', 'bangbottle', 4, 'RHWCN', 'A copper kettle with a lit fuse for a spout', ['Hundredth Keg', 'Star Gazer', 'Green Fire', 'Blast Door', 'Short Fuse']],
  ['carnival', 'ringmaster', 5, 'CRWNH', 'A tall silk hat with a crescent moon for its band and a smile under the brim', ['Centre Ring', 'Long Shot', 'Sleight', 'Good Order', 'Vanishing Act']],
  ['storybook', 'unfinished', 5, 'NHCRW', 'A black quill standing in a drop of ink with a line of writing running off it', ['Last Word', 'Long Sentence', 'Fair Copy', 'Hard Cover', 'Small Print']],
  ['prismvault', 'vaelith', 8, 'NWRCW', 'A dragon’s head cut from clear crystal with seven colours fanned out behind it', ['Broken White', 'Far Spectrum', 'Inner Facet', 'Unlit Hall', 'Hairline']],
  ['jadecourt', 'oruyen', 8, 'WCNRH', 'A gold dragon coiled round a pearl with cloud under its chin', ['Cloud Breaker', 'Hundredth Step', 'Morning Mist', 'Kept Oath', 'Paper Door']],
  ['bonechoir', 'karthoum', 8, 'HNWWR', 'Five drowned skulls in a ring with their mouths open round a teal light', ['Low Tide', 'Long Current', 'Sea Hymn', 'Bass Line', 'Cold Water']],
];

function attributes(cls, t, instance) {
  // Low den trophies keep their stat tier, but are wearable on the first clear.
  const level = Math.min(t * 8, [...LOW_DENS, ...LOW_CAS_DENS, ...MID_CAS_DENS].find(d => d.kind === instance)?.level ?? Infinity);
  // What is a share of a hunter's own (damage, criticals) stops growing at the fifth tier: World 1's limit on a hit is measured with it.
  const share = Math.min(t, 5);
  const power = (3 + share) / 100;
  switch (cls) {
    case 'warrior': return { reqLevel: level, bonus: { melee: power, stamina: 10 + 5 * t, hp: 10 * t } };
    case 'ranger': return { reqAgility: level, bonus: { ranged: power, stamina: 10 + 5 * t, crit: 0.01 * share } };
    case 'mage': return { reqSpirit: level, bonus: { spell: power + 0.02, mana: 10 * t, hp: 10 * t } };
    case 'paladin': return { reqDefense: level, def: 2 + t, bonus: { hp: 20 * t, melee: power / 2 } };
    case 'rogue': return { reqAttack: level, reqAgility: level, bonus: { crit: 0.02 * share, melee: power / 2, stamina: 5 * t } };
  }
}

// Like the relic longbow, each weapon saves a point of stamina over the standard pattern.
const weapons = {
  warrior: ['onesword', 'Sabre', 13, { kind: 'melee', style: 'swordshield', reach: 2.7, arc: 2.1, dur: 0.36, hit: 0.15, stam: 8, knock: 6 }],
  ranger: ['longbow', 'Longbow', 10, { kind: 'ranged', style: 'longbow', dur: 0.5, stam: 7 }],
  mage: ['staff', 'Staff', 8, { kind: 'ranged', style: 'staff', dur: 0.6, stam: 5, spell: true, proj: 'gloom', shotLabel: 'Gloom Bolt' }],
  paladin: ['hammer', 'Hammer', 16, { kind: 'melee', style: 'swordshield', reach: 2.5, arc: 2, dur: 0.53, hit: 0.24, stam: 11, knock: 8 }],
  rogue: ['dagger', 'Dagger', 9, { kind: 'melee', style: 'swordshield', reach: 2, arc: 1.6, dur: 0.3, hit: 0.11, stam: 4, knock: 2 }],
};
const slots = { C: ['cape', 'Mantle'], N: ['neck', 'Pendant'], R: ['ring', 'Ring'], H: ['helm', 'Helm'] };

export const RELIC_GEAR = sets.flatMap(([instance, monster, tier, draw, motif, names, room]) =>
  RELIC_CLASSES.map((cls, i) => {
    const kind = draw[i];
    const id = 'relic' + instance + (kind === 'W' ? weapons[cls][0] : cls);
    const { bonus, def, ...req } = attributes(cls, tier, instance);
    const base = { id, cls, monster, instance, room, found: true, recipe: {}, reqDefense: tier * 5, ...req };
    const desc = motif + '. Made for the ' + cls + '.';
    if (kind !== 'W') {
      const [slot, suffix] = slots[kind];
      const armor = slot === 'helm' ? 4 + tier * 3 : Math.ceil(tier / 2);
      return { ...base, name: names[i] + ' ' + suffix, type: 'armor', slot, ...(slot === 'helm' ? { set: id } : {}),
        desc, def: armor + (def ? tier : 0), bonus };
    }
    const [wtype, suffix, step, spec] = weapons[cls];
    const name = names[i] + ' ' + suffix;
    const dmg = Math.round(step * (tier * 0.82 + 1));
    const item = { ...spec, id, icon: id, name, dmg, held: id, desc };
    const stats = [['Damage', dmg], spec.kind === 'ranged' ? ['Shot', spec.shotLabel || 'Arrow'] : ['Reach', spec.reach.toFixed(1)], ['Style', suffix]];
    return { id, cls, monster, instance, room, found: true, recipe: {}, ...req, name, type: 'weapon', wtype, held: id, desc, item, stats };
  }));

const byId = new Map(RELIC_GEAR.map(g => [g.id, g]));
export const relicById = id => byId.get(id);
export const RELIC_DROPS = {};
for (const g of RELIC_GEAR) {
  (RELIC_DROPS[g.monster] ??= []).push({ id: g.id, chance: RELIC_CHANCE, instance: g.instance, room: g.room });
}
