/**
 * The Colosseum's own champions: fighters World 1 runs itself (server/pvpChampions.js), so there is an opponent, or a
 * partner, at any hour. They are met in practice, in the Gauntlet and the Cup, and in the places nobody else has signed
 * up for (src/data/standIns.js), and are always shown as what they are. Two of every class, each with their own way of fighting.
 *
 *   arms    the kinds of weapon they carry, best liked first
 *   kit     the skills they bring, best liked first: as many as the match's difficulty allows of those a hunter of
 *           their level would have learned
 *   crown   the great skill they bring to a hard match at level 30 and over
 *   stats   how they lean from the level they fight at: 1.1 is a tenth more than their share
 */
export const CHAMPIONS = [
  {
    id: 'ulfgar', name: 'Ulfgar', title: 'the Wall', cls: 'warrior', arms: ['onesword'], shield: true, cape: 'wolfcape',
    look: { skin: 0, hair: 3, style: 1, tunic: 2, beard: true },
    kit: ['leap', 'shieldslam', 'bulwark', 'cleave', 'shieldbash', 'execute', 'whirlwind'], crown: 'worldsplitter',
    stats: { strength: 1.05, defense: 1.15, agility: 0.8 },
  },
  {
    id: 'brida', name: 'Brida', title: 'Twice-Crowned', cls: 'warrior', arms: ['twosword', 'twohammer'], cape: 'tigerfurcape',
    look: { skin: 1, hair: 5, style: 2, tunic: 5, beard: false },
    kit: ['charge', 'bloodstorm', 'hurlaxe', 'cleave', 'execute', 'bulwark', 'whirlwind', 'leap', 'warcry', 'shieldbash'], crown: 'avatarofrage',
    stats: { strength: 1.2, defense: 0.95, agility: 0.85 },
  },
  {
    id: 'hadric', name: 'Hadric', title: 'the Oathkeeper', cls: 'paladin', arms: ['hammer'], shield: true, cape: 'highlandcloak',
    look: { skin: 2, hair: 0, style: 3, tunic: 6, beard: true },
    kit: ['judgment', 'layhands', 'hammerofjustice', 'smite', 'crusader', 'faithshield'], crown: 'lightbringer',
    stats: { strength: 1, defense: 1.1, agility: 0.9 },
  },
  {
    id: 'cassia', name: 'Cassia', title: 'of the Dawn', cls: 'paladin', arms: ['twohammer', 'hammer'], cape: 'meadowcloak',
    look: { skin: 3, hair: 1, style: 2, tunic: 5, beard: false },
    kit: ['avengershield', 'consecration', 'holynova', 'divinestorm', 'layhands', 'crusader', 'smite', 'faithshield'], crown: 'divineascension',
    stats: { strength: 1.1, defense: 1, agility: 0.9 },
  },
  {
    id: 'fenwick', name: 'Fenwick', title: 'Long-Eye', cls: 'ranger', arms: ['longbow'], quiver: true, cape: 'meadowcloak',
    look: { skin: 0, hair: 2, style: 0, tunic: 3, beard: false },
    kit: ['snipe', 'aimedshot', 'disengage', 'callwolf', 'multishot', 'plaguearrow', 'poisonvolley', 'markedprey'], crown: 'heartseeker',
    stats: { agility: 1.2, defense: 0.9, strength: 0.9 },
  },
  {
    id: 'saskia', name: 'Saskia', title: 'the Houndmistress', cls: 'ranger', arms: ['crossbow', 'longbow'], quiver: true, cape: 'wolffurcape',
    look: { skin: 1, hair: 3, style: 2, tunic: 3, beard: false },
    kit: ['callwolf', 'poisonvolley', 'venomburst', 'packtactics', 'toxiccloud', 'aimedshot', 'disengage'], crown: 'blightstorm',
    stats: { agility: 1.15, defense: 0.95, strength: 0.9 },
  },
  {
    id: 'thessaly', name: 'Thessaly', title: 'Emberhand', cls: 'mage', arms: ['staff'], cape: 'volcanumcape',
    look: { skin: 0, hair: 5, style: 2, tunic: 2, beard: false },
    kit: ['fireball', 'chainlightning', 'blink', 'meteor', 'stormcall', 'flamewave', 'thunderclap', 'spark', 'frostbolt'], crown: 'cataclysm',
    stats: { spirit: 1.25, agility: 0.95, defense: 0.85, strength: 0.9 },
  },
  {
    id: 'jorund', name: 'Jorund', title: 'Wintermane', cls: 'mage', arms: ['wand', 'staff'], book: true, cape: 'yeticape',
    look: { skin: 2, hair: 4, style: 2, tunic: 1, beard: true },
    kit: ['frostbolt', 'icenova', 'arcanemissiles', 'glacier', 'blink', 'blizzard', 'spark', 'fireball'], crown: 'absolutezero',
    stats: { spirit: 1.2, agility: 0.95, defense: 0.9, strength: 0.9 },
  },
  {
    id: 'nix', name: 'Nix', title: 'Quickfingers', cls: 'rogue', arms: ['dagger'], cape: 'duskcape',
    look: { skin: 4, hair: 0, style: 1, tunic: 0, beard: false },
    kit: ['ambush', 'shadowstep', 'eviscerate', 'sinisterstrike', 'stealth', 'evasion', 'kidneyshot', 'gouge'], crown: 'deathmark',
    stats: { agility: 1.2, defense: 0.9, strength: 1 },
  },
  {
    id: 'torvald', name: 'Torvald', title: 'the Unpaid', cls: 'rogue', arms: ['onesword', 'dagger'], cape: 'budgecape',
    look: { skin: 3, hair: 2, style: 0, tunic: 4, beard: true },
    kit: ['sprint', 'fanofknives', 'cripplingpoison', 'evasion', 'eviscerate', 'sinisterstrike', 'gouge', 'ambush'], crown: 'thousandcuts',
    stats: { agility: 1.1, defense: 1, strength: 1 },
  },
];
export const championById = (id) => CHAMPIONS.find((c) => c.id === id) || null;

/**
 * How well they fight. Their level and the weight of their gear are always the hunters' own: a harder champion is a
 * better fighter, not a bigger one.
 *
 *   beat     how long they take between two blows, against the least the weapon allows
 *   rest     ms between two skills, from and to;  skills  how many they bring
 *   evade    how often they roll out from under what they see coming, and `react` how long they take to see it, ms
 *   foot     how fast they run against a hunter of their level
 *   shrine   how often they go for a waking shrine;  health  their share of a hunter's health
 *   poise    how little chance has to do with which skill they pick (0 to 1)
 *   guard    how often they raise their guard to a blow they see coming, and `parry` how often at the very last moment
 */
export const CHAMPION_SKILLS = [
  { id: 'easy', name: 'Easy', line: 'Slow to strike and easy to catch.', beat: 2.1, rest: [3200, 5600], skills: 3, evade: 0.08, react: 750, foot: 0.86, shrine: 0.3, health: 0.8, poise: 0.3, guard: 0.12, parry: 0 },
  { id: 'even', name: 'Even', line: 'A fair fight. They know their class.', beat: 1.35, rest: [1700, 3100], skills: 5, evade: 0.35, react: 430, foot: 0.97, shrine: 0.7, health: 1, poise: 0.7, guard: 0.4, parry: 0.12 },
  { id: 'hard', name: 'Hard', line: 'They evade, they chase shrines, and they waste nothing.', beat: 1.06, rest: [800, 1500], skills: 6, evade: 0.7, react: 270, foot: 1, shrine: 1, health: 1, poise: 0.95, guard: 0.6, parry: 0.3 },
];
export const championSkill = (id) => CHAMPION_SKILLS.find((s) => s.id === id) || CHAMPION_SKILLS[1];
