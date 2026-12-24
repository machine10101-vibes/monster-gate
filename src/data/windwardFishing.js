/**
 * Fishing off Windward Haven's three piers (src/world/fishingVillage.js): twenty holes, small fry in the shallows by
 * the shore, heavier fish further out, and the biggest off each pier's head.
 *
 * Each hole holds one kind of fish, so a hunter of any level can choose what to fish for: a high level opens more
 * holes and closes none. The sea turtle and the giant squid stay with Captain Mera's charter (fishingCharter.js).
 *
 * Pure data, read by the client (src/world/gatherSite.js) and World 1 (server/content.js), so both agree on every
 * hole's id and place. World coordinates.
 */
const DECK_Y = 1.4;
const WATER = 0.35;
/** Where the piers end over the water, and half their width (PIERS in fishingVillage.js). */
const HEAD_X = 715;
const HALF = 2;

const TITLE = {
  shrimp: 'Shrimp shallows', baitfish: 'Bait fish shoal', salmon: 'Salmon run', tuna: 'Tuna water', grouper: 'Grouper rocks',
  stingray: 'Stingray flats', lobster: 'Lobster ground', tigershark: 'Shark water', king_crab: 'Crab ground',
  giant_eel: 'Eel rocks', jellyfish: 'Jellyfish drift',
};
const NET = new Set(['shrimp', 'baitfish', 'lobster', 'king_crab', 'jellyfish']);

/** Each pier's middle line, and its holes: [fish, x, side], side -1 north, 1 south, 0 off the head. */
const PIERS = [
  [-493.5, [['shrimp', 680.5, -1], ['baitfish', 686, -1], ['salmon', 691.5, -1], ['stingray', 686.4, 1], ['lobster', 698, 1], ['king_crab', 704.5, 1], ['jellyfish', HEAD_X + 3, 0]]],
  [-477.5, [['shrimp', 682.5, 1], ['baitfish', 686.5, -1], ['salmon', 693, 1], ['grouper', 700, 1], ['tuna', 708.5, -1], ['tigershark', HEAD_X + 3, 0]]],
  [-461.5, [['shrimp', 681.5, 1], ['baitfish', 685, -1], ['grouper', 688, 1], ['salmon', 692.5, -1], ['tuna', 703.5, 1], ['stingray', 709.5, 1], ['giant_eel', HEAD_X + 3, 0]]],
];

export const WINDWARD_FISH_SPOTS = PIERS.flatMap(([z, holes]) => holes.map(([fish, x, side]) => ({
  kind: NET.has(fish) ? 'net' : 'rod',
  title: `${TITLE[fish]} · Windward Haven`,
  catches: [fish],
  x, z: z + side * (HALF + 2), y: WATER,
  standX: side ? x : HEAD_X - 1.3, standZ: z + side * 1.1, standY: DECK_Y,
}))).map((s, i) => ({ ...s, id: `fish_windward_${i}` }));
