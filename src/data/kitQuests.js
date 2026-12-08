/**
 * The Hunter's Kit: a new hunter starts with only the Teleportation Tome. Folk in Oakhollow hand over the first
 * tools for a small favour each: Bram the blacksmith forges a copper pickaxe (mining) and a copper hatchet
 * (woodcutting), Dalla gives a carving knife, Pip a fishing pole and Old Tobin a tinderbox. The small net comes from Mira's first fishing quest
 * ("A Net from Oak Hallow", src/data/skillQuests/fishing.js).
 *
 * A `toolReward` on a step is granted when that step completes (src/systems/journal.js).
 */
export const KIT_SERIES = "The Hunter's Kit";

export const KIT_QUESTS = [
  {
    id: 'kit-pickaxe', name: 'A Pick from the Forge', series: KIT_SERIES, kind: 'quest',
    points: 1, giver: 'Bram', giverNpc: 'smith', requires: [], level: 1, size: 1,
    reward: { gear: 'copperpickaxe' },
    blurb: 'Bram has a copper pickaxe cooling by the anvil. He wants to know the new hunter has seen the pit before he hands it over.',
    opening: 'Bram turned a copper pick head over in his tongs and dunked it in the trough. "Nobody mines with their fingernails. Go and look at the pit first, then this is yours."',
    steps: [
      { id: 'bram-pick-ask', kind: 'talk', npc: 'smith', objective: 'Ask Bram the blacksmith about a pickaxe',
        lines: [
          'A pick? I have one cooling right here. Copper, nothing fancy, but it will open any copper rock in Greyrock.',
          'Walk down into Greyrock Pit behind the forge and see where the orange rocks are. Then come back and it is yours.',
        ],
        journal: 'Bram has a copper pickaxe for me. First he wants me to walk down into Greyrock Pit and see the rocks.' },
      { id: 'bram-pick-pit', kind: 'visit', spot: 'pit', objective: 'Walk down into Greyrock Pit',
        journal: 'Greyrock Pit: grey walls with orange copper showing in the rock. Bram\'s pick will be waiting.' },
      { id: 'bram-pick-give', kind: 'talk', npc: 'smith', objective: 'Tell Bram you have seen the pit',
        lines: [
          'Good. Here, your copper pickaxe. Keep it in your bag and you can mine.',
          'When your Smithing is up, forge a better one. Each metal swings faster than the last.',
        ],
        journal: 'Bram gave me a copper pickaxe. With it in my bag I can mine copper in Greyrock Pit.' },
    ],
  },
  {
    id: 'kit-hatchet', name: "Bram's Copper Hatchet", series: KIT_SERIES, kind: 'quest',
    points: 1, giver: 'Bram', giverNpc: 'smith', requires: [], level: 1, size: 1,
    reward: { gear: 'copperhatchet' },
    blurb: 'Bram will forge a copper hatchet for a hunter who clears the slimes eating his charcoal.',
    opening: 'Bram pointed his hammer at a slime trail running across his charcoal heap. "Get rid of those and I will put an edge on a hatchet for you."',
    steps: [
      { id: 'bram-hatchet-ask', kind: 'talk', npc: 'smith', objective: 'Ask Bram the blacksmith about a hatchet',
        lines: [
          'A hatchet? I can forge one. But slimes keep crawling into my charcoal and there is no fire without charcoal.',
          'Put down two of them around Oakhollow and the hatchet is yours.',
        ],
        journal: 'Bram will forge me a copper hatchet once two slimes around Oakhollow are gone.' },
      { id: 'bram-hatchet-slimes', kind: 'kill', types: ['slime', 'voidslime'], count: 2, objective: 'Slay 2 slimes around Oakhollow',
        lines: ['One slime fewer near the charcoal.', 'Two. Bram will want to hear it.'] },
      { id: 'bram-hatchet-give', kind: 'talk', npc: 'smith', objective: 'Tell Bram the slimes are gone',
        lines: [
          'Clean charcoal. Here, your copper hatchet. Keep it in your bag and you can chop.',
          'The birch grove west of town is a good start. Better metals fell trees faster.',
        ],
        journal: 'Bram gave me a copper hatchet. With it in my bag I can chop trees.' },
    ],
  },
  {
    id: 'kit-knife', name: 'A Knife for the Road', series: KIT_SERIES, kind: 'quest',
    points: 1, giver: 'Dalla', giverNpc: 'dalla', requires: ['kit-hatchet'], level: 1, size: 1,
    blurb: 'Dalla keeps a carving knife under her counter for any new hunter who can bring in timber.',
    opening: 'Dalla tapped a worn carving knife against the edge of her stall. "Every hunter here carves their own arrow shafts. This one is for whoever shows me they can fell a tree."',
    steps: [
      { id: 'dalla-ask', kind: 'talk', npc: 'dalla', objective: 'Ask Dalla at the Oakhollow market about the carving knife',
        lines: [
          'New faces always arrive with a sword and nothing to whittle with.',
          'Chop me three birch logs in the grove west of town. Then the knife is yours.',
        ],
        journal: 'Dalla has a carving knife for me once I bring in three birch logs from the grove west of Oakhollow.' },
      { id: 'dalla-birch', kind: 'gather', good: 'birch_logs', count: 3, objective: 'Chop 3 birch logs in the grove west of Oakhollow',
        journal: 'Three birch logs, pale and still wet with sap. Dalla will want to see them.' },
      { id: 'dalla-knife', kind: 'talk', npc: 'dalla', toolReward: 'knife', objective: 'Bring word of the birch logs to Dalla',
        lines: [
          'Good, clean cuts. Here, the knife is yours. Keep it sharp.',
          'Carve logs into arrow shafts from the Tools tab in your bag. Fifteen shafts to a log.',
        ],
        journal: 'Dalla gave me her carving knife. It sits in the Tools tab of my bag, ready to turn logs into arrow shafts.' },
    ],
  },
  {
    id: 'kit-pole', name: "Pip's Spare Pole", series: KIT_SERIES, kind: 'quest',
    points: 1, giver: 'Pip', giverNpc: 'child', requires: [], level: 1, size: 1,
    blurb: 'Pip has two fishing poles and no float on either. Feathers would fix that.',
    opening: 'Pip held up two fishing poles, one in each hand. "My uncle left me his old one. I only need one. But neither of them has a float."',
    steps: [
      { id: 'pip-ask', kind: 'talk', npc: 'child', objective: 'Talk to Pip in the Oakhollow square about fishing',
        lines: [
          'You can have my uncle\'s pole if you help me make floats! Feathers work best.',
          'The hens around Old Tobin\'s farm are full of them. Bring me five feathers!',
        ],
        journal: 'Pip will trade the spare fishing pole for five feathers. The hens around Old Tobin\'s farm have plenty.' },
      { id: 'pip-feathers', kind: 'hold', goods: [{ id: 'feather', n: 5 }], objective: 'Collect 5 feathers from the hens around Oakhollow',
        journal: 'Five feathers in my bag. The hens did not part with them happily.' },
      { id: 'pip-pole', kind: 'talk', npc: 'child', toolReward: 'fishrod', objective: 'Bring the feathers to Pip',
        lines: [
          'Wow, these are perfect! Here, the pole is yours. It bends a lot but it never breaks.',
          'Take it to a pole spot by the water. Mira says trout like Mirrormere best.',
        ],
        journal: 'Pip gave me the spare fishing pole. I can fish at pole spots now, once my Fishing level allows the catch.' },
    ],
  },
  {
    id: 'kit-tinderbox', name: 'Sparks for Old Tobin', series: KIT_SERIES, kind: 'quest',
    points: 1, giver: 'Old Tobin', giverNpc: 'farmer', requires: [], level: 1, size: 1,
    blurb: 'Old Tobin will part with his spare tinderbox if somebody stops the slimes hopping through his fence.',
    opening: 'Old Tobin leaned on his fence and pointed his pipe at a trail of slime across the wheat. "Clear that lot off and I will give you something to light your fires with."',
    steps: [
      { id: 'tobin-ask', kind: 'talk', npc: 'farmer', objective: 'Ask Old Tobin at his farm what he needs',
        lines: [
          'Slimes, hunter. Through the fence, over the wheat, into the trough. Every morning.',
          'Put three of them down and I will hand you my spare tinderbox. A hunter without a fire eats cold fish.',
        ],
        journal: 'Old Tobin will give me his spare tinderbox if I put down three slimes around Oakhollow.' },
      { id: 'tobin-slimes', kind: 'kill', types: ['slime', 'voidslime'], count: 3, objective: 'Slay 3 slimes around Oakhollow',
        lines: ['One slime fewer in the wheat.', 'Two. The fence looks quieter already.', 'Three. Old Tobin will want to hear it.'] },
      { id: 'tobin-tinder', kind: 'talk', npc: 'farmer', toolReward: 'tinderbox', objective: 'Tell Old Tobin the slimes are gone',
        lines: [
          'Quiet wheat. I could get used to that. Here, the tinderbox. Flint, steel and dry tinder.',
          'Light logs from your bag to make a campfire, and cook your catch on it.',
        ],
        journal: 'Old Tobin gave me his spare tinderbox. Logs from my bag become a campfire now.' },
    ],
  },
].map((q) => ({ ...q, line: 'kit' }));

/** The quests that hand out a starting gathering tool as gear (kept in the bag), by gear id. */
export const KIT_GEAR_QUEST = { copperpickaxe: 'kit-pickaxe', copperhatchet: 'kit-hatchet' };

/** The quests that hand out a starting tool, by tool. The small net is Mira's first fishing quest. */
export const KIT_TOOL_QUEST = { knife: 'kit-knife', fishrod: 'kit-pole', tinderbox: 'kit-tinderbox', fishnet: 'fish-first-net' };
