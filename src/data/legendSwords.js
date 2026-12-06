/**
 * The ten legendary two-handed swords. Each is forged from the parts of several boss monsters (bosses), at the
 * top of Smithing, and each has a proc of its own that no other item carries.
 *
 * This is the one list the rest of the game reads them from: the catalog builds their gear entries from it
 * (src/data/catalog.js), the proc table their chance and text (src/data/rareProcs.js), the forge their group,
 * and the swing trail, slash and icon their colours. The models are in src/entities/greatswordsLegend.js and
 * what each proc does in src/systems/rareProcs.js, both keyed by the same id.
 *
 * recipe lists monster parts only. The metal bars are added with every other monster recipe's (monsterBars in
 * the catalog), from the Smithing level. col / hot colour the swing trail and slash; icon maps the cleaver
 * icon's letters (body, edge, back, glow, guard, grip) to palette letters in src/ui/icons.js.
 */
export const LEGEND_SWORDS = [
  {
    id: 'wintereclipse', name: 'Winter Eclipse', bosses: ['darksycledragon', 'yetiking'],
    desc: 'Dusk scale down the back and an edge of glacier ice grown over it, with the dragon\'s scythe horn swept off the point. A black sun stands near the guard with a ring of ice light round it, and a frost heart is set between shards of ice.',
    blurb: 'Two-handed. The long night, with an edge on it.',
    recipe: { duskscale: 12, scythehorn: 4, gloomcore: 3, frostshard: 10, glacierclaw: 6, rimefur: 8, frostheart: 3 },
    dmg: 112, reach: 3.1, dur: 0.6, hit: 0.27, stam: 14, knock: 11, reqLevel: 56, reqAttack: 50, reqSmith: 90,
    col: 0xb48cff, hot: 0xe6f9ff, tip: [-0.05, 1.89], icon: { B: 'V', E: 'i', S: 'v', C: 'm', U: 'I', W: 'B' },
    proc: { name: 'Eclipse', bonus: 0.8, text: 'a black sun closes over the foe and bursts into ice: bonus damage, a deep chill, and for a few breaths every blow on it lands harder; everything close is frozen where it stands' },
  },
  {
    id: 'reapingjaw', name: 'Reaping Jaw', bosses: ['grimthresh', 'trex'],
    desc: 'Scythe iron hooked forward at the point, with the Tyrant\'s fangs standing in a red gum down the whole of the back and a row of the Harvester\'s coals let into the flat. The guard is a thigh bone lashed across woven wicker, the tyrant\'s eye in the weave.',
    blurb: 'Two-handed. It reaps, and then it feeds.',
    recipe: { grimiron: 4, grimwicker: 8, grimember: 2, rexfang: 12, rexbone: 6, rexclaw: 4, rexhide: 6 },
    dmg: 116, reach: 3.1, dur: 0.62, hit: 0.28, stam: 15, knock: 12, reqLevel: 57, reqAttack: 52, reqSmith: 92,
    col: 0xff8a3a, hot: 0xfff2c0, tip: [0.11, 1.83], icon: { B: 'S', E: 'L', S: 'R', C: 'o', U: 'X', W: 'Q' },
    proc: { name: 'Feeding Frenzy', bonus: 1.0, text: 'a great jaw of bone snaps shut on the foe: heavy bonus damage, a wound that burns, and what it tears away mends you' },
  },
  {
    id: 'rotbriar', name: 'Rotbriar', bosses: ['velthra', 'quagmaw'],
    desc: 'Gator hide on a back of thorned briar, with a row of Quagmaw\'s fangs for an edge and heart sap running down the channel. The Briar Queen\'s crimson bloom lies open for a guard and a wisp lantern hangs at the pommel.',
    blurb: 'Two-handed. Every tooth carries the rot of the mire.',
    recipe: { briarbark: 8, blackthorn: 4, crimsonbloom: 3, heartsap: 2, quaghide: 8, quagfang: 4, quaglantern: 3, quagwisp: 2 },
    dmg: 116, reach: 3.2, dur: 0.58, hit: 0.26, stam: 14, knock: 11, reqLevel: 57, reqAttack: 52, reqSmith: 93,
    col: 0x8ed636, hot: 0xffe28c, tip: [-0.03, 1.86], icon: { B: 'E', E: 'X', S: 'W', C: 'y', U: 'r', W: 'B' },
    proc: { name: 'Rotbloom', bonus: 0.75, text: 'a rose of rot opens under the foe and bursts: bonus damage, a long poison and a slow on everything close, and the bloom feeds you' },
  },
  {
    id: 'stormcinder', name: 'Cinderstorm', bosses: ['volcanum', 'skyrend'],
    desc: 'Obsidian knapped to an edge that still glows from the forge, chipped along the back and cracked through with lava. Three of Skyrend\'s pinions sweep off the root, its talons grip the guard, and the storm eye looks out of the boss.',
    blurb: 'Two-handed. The mountain\'s fire under the storm\'s sky.',
    recipe: { cinderscale: 8, spirehorn: 3, lavavein: 3, hearthcore: 2, tempesthide: 6, skyrtalon: 4, stormquill: 4, stormeye: 2 },
    dmg: 118, reach: 3.2, dur: 0.6, hit: 0.27, stam: 15, knock: 12, reqLevel: 58, reqAttack: 54, reqSmith: 94,
    col: 0xff6a12, hot: 0xbfe4ff, tip: [-0.03, 1.89], icon: { B: 'd', E: 'U', S: 'G', C: 'o', U: 'N', W: 'J' },
    proc: { name: 'Firestorm', bonus: 0.85, text: 'lightning falls on the foe and the ground under it erupts: bonus damage, a stun and a burn, and burning bolts fork to the foes close by' },
  },
  {
    id: 'graveknell', name: 'Graveknell', bosses: ['morrowgaunt', 'bellwarden'],
    desc: 'A blade cast like a bell, green in every hollow and flaring to a lip at the point, with a sound hole through it where a gravelight hangs. Antler tines stand off the back, lit belfry stone makes the guard and a bell is the pommel.',
    blurb: 'Two-handed. It tolls once for each of them.',
    recipe: { gravebone: 8, morrowantler: 4, barrowbronze: 4, gravelight: 2, belfrystone: 6, bellbronze: 4, bellclaw: 2, tidelight: 2 },
    dmg: 120, reach: 3.2, dur: 0.62, hit: 0.28, stam: 15, knock: 13, reqLevel: 58, reqAttack: 54, reqSmith: 95,
    col: 0x3cff8a, hot: 0xc8fff0, tip: [-0.04, 1.86], icon: { B: 'Q', E: 'h', S: 'W', C: 'D', U: 'T', W: 'd' },
    proc: { name: 'Last Toll', bonus: 0.8, text: 'a bell of grave-fire tolls over the foe: bonus damage and a long stun, the dead rise round it to slow and burn everything close, and the toll mends you' },
  },
  {
    id: 'trenchbreaker', name: 'Trenchbreaker', bosses: ['grandiose', 'varkarn'],
    desc: 'The heaviest of the ten: the Colossus\'s ironhide plate lapped down the back half with rubies set in it, tide scale below, and a crown of Grandiose\'s spikes at the point. His tusks make the guard, and the abyssal pearl sits between them.',
    blurb: 'Two-handed. The weight of the sea floor, and of what walks on it.',
    recipe: { tidescale: 8, crownspike: 3, abyssalpearl: 2, ironhideplate: 8, varkarntusk: 4, rubyfacet: 3, veincrystal: 2 },
    dmg: 126, reach: 3.3, dur: 0.68, hit: 0.31, stam: 17, knock: 15, reqLevel: 60, reqAttack: 55, reqSmith: 96,
    col: 0x28e0ff, hot: 0xffe6a0, tip: [-0.01, 1.95], icon: { B: 'C', E: 'u', S: 'N', C: 'c', U: 'X', W: 'K' },
    proc: { name: 'Crushing Depths', bonus: 0.95, text: 'a pillar of the abyss comes down on the foe with the Colossus\'s weight: heavy bonus damage and a long stun, and the wave that follows stuns and slows everything close' },
  },
  {
    id: 'boilingtide', name: 'Boiling Tide', bosses: ['volcanum', 'grandiose'],
    desc: 'Obsidian along the back meeting tide scale at a wave of an edge, steam marking the line between them. The channel runs from lava at the guard to open sea at the point, and Grandiose\'s fin stands off the back on rays of black glass, its rim still red.',
    blurb: 'Two-handed. Where the mountain meets the sea.',
    recipe: { cinderscale: 8, obsidianclaw: 4, lavavein: 3, hearthcore: 2, tidescale: 8, finmembrane: 6, coralclaw: 4, abyssalpearl: 2 },
    dmg: 120, reach: 3.2, dur: 0.6, hit: 0.27, stam: 15, knock: 12, reqLevel: 59, reqAttack: 55, reqSmith: 97,
    col: 0x5ce0e8, hot: 0xff8a24, tip: [-0.03, 1.89], icon: { B: 'j', E: 'i', S: 'd', C: 'o', U: 'r', W: 'J' },
    proc: { name: 'Scalding Geyser', bonus: 0.8, text: 'a geyser of boiling sea bursts up under the foe: bonus damage, a burn and a slow, and the scalding rain does the same to everything close' },
  },
  {
    id: 'titanossuary', name: 'Ossuary', bosses: ['varkarn', 'morrowgaunt', 'trex'],
    desc: 'A cage of ribs over a hollow of dark plate where grave-fire drifts, with vertebrae down the back, a honed edge of bone and a fang for a point. The Colossus\'s tusks close like mandibles round a skull whose eyes are lit.',
    blurb: 'Two-handed. Three titans, one grave.',
    recipe: { ironhideplate: 6, varkarntusk: 4, veincrystal: 1, gravebone: 8, barrowbronze: 3, gravelight: 1, rexbone: 8, rexfang: 6 },
    dmg: 124, reach: 3.2, dur: 0.62, hit: 0.28, stam: 16, knock: 13, reqLevel: 60, reqAttack: 56, reqSmith: 97,
    col: 0xe0d8bc, hot: 0x3cff8a, tip: [-0.02, 1.86], icon: { B: 'M', E: 'X', S: 'a', C: 'D', U: 't', W: 'd' },
    proc: { name: 'Bone Storm', bonus: 0.7, text: 'the blade sheds its ribs and they whirl round the foe: bonus damage and a stun, and every foe the storm reaches is cut twice' },
  },
  {
    id: 'crowthorn', name: 'Crowthorn', bosses: ['skyrend', 'velthra', 'grimthresh'],
    desc: 'One of Skyrend\'s pinions for a blade, its edge stepping out feather by feather, with crow coverts over the back half and a blackthorn cane for the back itself. Lightning runs up the flat between two bands of wicker, and a crow\'s wings are spread for a guard.',
    blurb: 'Two-handed. Light as a wing, and it comes with company.',
    recipe: { stormplume: 8, stormquill: 4, stormeye: 1, blackthorn: 6, crimsonbloom: 2, heartsap: 1, grimwicker: 6, grimplume: 4, grimember: 1 },
    dmg: 118, reach: 3.3, dur: 0.56, hit: 0.25, stam: 14, knock: 11, reqLevel: 60, reqAttack: 56, reqSmith: 98,
    col: 0x6ab0ff, hot: 0xeaf6ff, tip: [-0.03, 1.89], icon: { B: 'J', E: 'u', S: 'n', C: 'c', U: 'z', W: 'Q' },
    proc: { name: 'Murder of Storms', bonus: 0.7, text: 'a murder of crows dives on the foe with lightning in its wings: bonus damage, a poison and a stun, and the flock carries the lightning on to three more' },
  },
  {
    id: 'ninegates', name: 'Gatefall', bosses: ['volcanum', 'varkarn', 'morrowgaunt', 'bellwarden', 'velthra', 'skyrend', 'quagmaw', 'grimthresh', 'grandiose'],
    desc: 'A dark slab trimmed in gold, with the core of every greater boss set down its channel, guard to point: hearth core, vein crystal, gravelight, tidelight, heart sap, storm eye, bog wisp, harvest ember and abyssal pearl, a rune between each pair. The gate itself turns in the boss of the guard.',
    blurb: 'Two-handed. Nine gates closed, and one left to open.',
    recipe: { hearthcore: 1, veincrystal: 1, gravelight: 1, tidelight: 1, heartsap: 1, stormeye: 1, quagwisp: 1, grimember: 1, abyssalpearl: 1 },
    dmg: 132, reach: 3.3, dur: 0.62, hit: 0.28, stam: 16, knock: 14, reqLevel: 62, reqAttack: 58, reqSmith: 99, bars: 12,
    col: 0xc15cff, hot: 0xffe9a0, tip: [-0.04, 1.92], chance: 0.14, icon: { B: 'd', E: 'l', S: 'N', C: 'p', U: 'N', W: 't' },
    proc: { name: 'Gatefall', bonus: 1.1, text: 'a gate tears open over the foe and all nine answer through it: heavy bonus damage, a stun, a burn, a poison and a slow on everything close, and it mends you' },
  },
];

export const LEGEND_SWORD_IDS = LEGEND_SWORDS.map((s) => s.id);
export const LEGEND_BY_ID = Object.fromEntries(LEGEND_SWORDS.map((s) => [s.id, s]));
/** The forge and the catalog file them under this, where a monster's gear is filed under its monster. */
export const LEGEND_GROUP = { id: 'legend', name: 'Legendary' };
