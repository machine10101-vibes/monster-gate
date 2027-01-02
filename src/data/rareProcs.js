import { GEAR_DROPS } from './knights.js';
import { LEGEND_SWORDS } from './legendSwords.js';
import { GREAT_OWNER } from './greatGear.js';

/**
 * Rare drops strike back with the monster they fell from. Every rare-drop item a hunter has in
 * hand or on (GEAR_DROPS) adds to the chance that a landed hit calls its monster's proc: a burst of
 * bonus damage, a lingering effect and a visual of its own (src/systems/rareProcs.js).
 *
 * What is forged from the monsters of Castle Hollowmere and the Loomdeep carries their procs as well
 * (src/data/greatGear.js).
 *
 * The legendary greatswords (src/data/legendSwords.js) each carry a proc of their own in the same way, kept
 * under the sword's id where a rare drop's is kept under its monster.
 *
 * Sobekar's four rare drops each carry a proc of their own, too, kept under the item's id: a hunter wearing the
 * shield and the quiver with the bow in hand rolls three different procs on every hit.
 */
export const PROC_CHANCE = { weapon: 0.12, piece: 0.03, cap: 0.3 };

export const RARE_PROCS = {
  demonknight: { name: 'Hellfire', bonus: 0.6, text: 'hellfire erupts from the wound: bonus damage and a burn' },
  holyknight: { name: 'Judgment', bonus: 0.6, text: 'a pillar of holy light falls: bonus damage, a brief stun, and it mends you' },
  orcwarrior: { name: 'Warcry', bonus: 0.4, text: 'the axe bites deep with an orc warcry: bonus damage and a brief stun' },
  orcwarlock: { name: 'Fel Burn', bonus: 0.4, text: 'fel fire bursts from the wound: bonus damage and a burn' },
  keepwarden: { name: 'Ashen Balance', bonus: 0.5, text: 'ember and light strike together: bonus damage, a burn, and it mends you' },
  yetiking: { name: 'Avalanche', bonus: 0.6, text: 'ice crashes down: bonus damage and a deep chill on everything close' },
  volcanum: { name: 'Eruption', bonus: 0.7, text: 'the ground erupts: bonus damage and a burn on everything close' },
  velthra: { name: 'Briar Bloom', bonus: 0.65, text: 'thorns burst up round the foe and a rose blooms: bonus damage, a poison and a slow on everything close' },
  skyrend: { name: 'Thunderstrike', bonus: 0.65, text: 'lightning falls from a clear sky onto the foe: bonus damage and a stun, and it forks to the foes close by' },
  quagmaw: { name: 'Mire Maw', bonus: 0.7, text: 'the ground turns to bog and a gator maw snaps up out of it: bonus damage, a poison and a deep slow on everything close' },
  grimthresh: { name: 'Harvest Pyre', bonus: 0.7, text: 'roots of burning grain tear up round the foe and crows mob it: bonus damage, a burn and a slow on everything close' },
  varkarn: { name: 'Quake', bonus: 0.7, text: 'the ground heaves like Varkarn landing: bonus damage and a stun on everything close' },
  grandiose: { name: 'Maelstrom', bonus: 0.6, text: 'a whirlpool opens under the foe: bonus damage, a slow, and lightning leaps to another' },
  morrowgaunt: { name: 'Grave Toll', bonus: 0.65, text: 'grasping hands of grave-fire tear up round the foe: bonus damage, a slow and a burn, and a ghost stag tramples the next foe' },
  bellwarden: { name: 'Tidetoll', bonus: 0.6, text: 'the drowned bell tolls: bonus damage, a ring of sound that stuns the foe and throws back everything close' },
  // The Sunless Court and the Blackrock Delve: every piece a captain or a ruler drops carries its owner's proc.
  shadowguard: { name: 'Veilcut', bonus: 0.5, text: 'a veil of night-glass shears through the foe: bonus damage and a slow' },
  slagmaster: { name: 'Slagburst', bonus: 0.5, text: 'molten slag bursts from the blow: bonus damage and a burn on everything close' },
  darkprince: { name: 'Black Sun', bonus: 0.65, text: 'a black sun opens over the foe and falls on it: bonus damage, a brief stun, and a slow on everything close' },
  blackrockking: { name: 'Kingsfall', bonus: 0.65, text: 'the King\'s hammer falls with your blow and its runes burn: bonus damage, a stun, and a burn on everything close' },
  // The two throne instances: the Holy Juggernaut and his marshal, the Shadow King and his.
  dawnmarshal: { name: 'Daybreak', bonus: 0.5, text: 'a small sun rises in the foe and bursts: bonus damage, a brief stun, and it mends you' },
  holyjuggernaut: { name: 'Dawnfall', bonus: 0.65, text: 'the Juggernaut\'s maul comes down in a pillar of dawn: bonus damage and a stun, a ring of light that strikes everything close, and it mends you' },
  hellmarshal: { name: 'Horn of Hell', bonus: 0.55, text: 'burning horns gore up out of the ground under the foe: bonus damage, a burn and a slow' },
  shadowking: { name: 'Lightless', bonus: 0.7, text: 'the light goes out round the foe and shadows close on it: bonus damage, a deep slow on everything close, and the dark takes a bite out of the next foe' },
  // Sobekar, the River King: one proc for each of his four rare drops, keyed by the item.
  sobekaraegis: { name: 'Sailguard', bonus: 0.4, chance: 0.08, text: 'the sail flares and a ring of scalding steam bursts round you: bonus damage, a burn on every foe close to you, and it mends you' },
  sobekarfang: { name: 'Death Roll', bonus: 0.9, text: 'the fang bites deep and rolls like the River King with his catch: heavy bonus damage, a bleed that poisons and a brief slow' },
  sobekarbow: { name: 'Spine Volley', bonus: 0.6, text: 'a fan of sail spines flies with the arrow: bonus damage to the foe and to every foe close to it' },
  sobekarquiver: { name: 'Riptide', bonus: 0.5, chance: 0.08, text: 'the arrow carries the river with it: bonus water damage and a slow, and the wave breaks over the foes close by' },
  // The Titan's Fold: the Cyclops King and his two captains.
  cyclopsking: { name: 'Clubfall', bonus: 0.75, text: 'the King\'s tree comes down out of nowhere: bonus damage, a stun, and the ground it breaks throws back and slows everything close' },
  herdmaster: { name: 'Herd Hook', bonus: 0.55, text: 'the hook catches the foe by the neck and hauls: bonus damage, a deep slow, and a brief stun' },
  stoneseer: { name: 'Stone Sight', bonus: 0.55, text: 'the stone opens its eye and a boulder falls where it looks: bonus damage and a stun, and the foes close by are struck by the pieces' },
  // The Emberdeep: the Magma Lord and his two captains.
  magmalord: { name: 'Caldera', bonus: 0.8, text: 'the floor splits and the mountain comes up through it: bonus damage and a long burn on everything close' },
  furnacewarden: { name: 'Furnace Blast', bonus: 0.5, text: 'the door swings open: a blast of furnace heat burns every foe close to you, and it mends you' },
  flamecaller: { name: 'Firebrand', bonus: 0.55, text: 'the brand writes on the foe in fire: bonus damage, a burn, and the fire leaps to another' },
  // The Tomb of Riddles and the Hellmaw: every weapon a boss drops carries its owner's proc.
  greatsphinx: { name: 'Eye of the Sun', bonus: 0.8, text: 'the sun opens its eye over the foe and looks down: bonus damage and a stun, the light burns everything close, and it mends you' },
  pittyrant: { name: 'Hellgate', bonus: 0.85, text: 'the floor opens like a mouth and hellfire comes up through its teeth: bonus damage, a long burn and a slow on everything close' },
  // Noreldin's two instances for younger hunters: the Rimewake and the Dry Cistern (their effects are in src/systems/lowProcs.js).
  brineback: { name: 'Thin Ice', bonus: 0.35, text: 'the floor cracks under the foe and the sea comes up: bonus damage and a slow, and everything close is caught in it' },
  sigrunn: { name: 'Ravenfall', bonus: 0.4, text: 'a pale spear falls out of the air: bonus damage and a brief stun' },
  rimejarl: { name: 'The Wake', bonus: 0.45, text: 'a row of ice breaks out of the floor through the foe: bonus damage and a deep slow on everything close' },
  wellbreaker: { name: 'Cave-In', bonus: 0.45, text: 'a piece of the roof comes down on the foe: bonus damage and a brief stun, and a slow on everything close' },
  urnback: { name: 'Broken Jar', bonus: 0.4, text: 'a jar bursts on the foe: bonus damage and a poison on everything close' },
  viperqueen: { name: 'Two Crescents', bonus: 0.5, text: 'two crescents of venom cross in the foe: bonus damage and a poison, and a snake of it goes on to the next' },
  // Casindora's two of the same kind: the Undercap and the Squibworks.
  puffgut: { name: 'Puffball', bonus: 0.4, text: 'a puffball bursts on the foe: bonus damage and a poison on everything close' },
  amanita: { name: 'Fairy Ring', bonus: 0.4, text: 'red caps come up in a ring round the foe: bonus damage and a slow, and everything in the ring is caught in it' },
  bolete: { name: 'Taking Root', bonus: 0.45, text: 'roots come up through the floor and hold the foe: bonus damage and a brief stun, and a slow on everything close' },
  kegtusk: { name: 'Loose Keg', bonus: 0.45, text: 'a powder keg goes off under the foe: bonus damage, and everything close is caught in the blast' },
  madamsquib: { name: 'Catherine Wheel', bonus: 0.45, text: 'a wheel of sparks spins on the foe and throws them off: bonus damage and a burn' },
  bangbottle: { name: 'Grand Finale', bonus: 0.5, text: 'a rocket comes down on the foe and opens in three colours: bonus damage and a burn, and a star goes on to each of the next two' },
  // The Midnight Carnival and the Unwritten Tale.
  strongman: { name: 'Ring the Bell', bonus: 0.55, text: 'the puck flies up, the bell rings and the foe with it: bonus damage and a stun, and the ring of it strikes everything close' },
  dapplegrin: { name: 'Roundabout', bonus: 0.5, text: 'four painted horses gallop round the foe: bonus damage and a slow, and everything they run over is struck' },
  pennyseer: { name: 'The Third Card', bonus: 0.55, text: 'three cards turn over above the foe, and the third is a bad one: bonus damage, a deep slow, and it gives you back a little mana' },
  farrows: { name: 'Flaming Clubs', bonus: 0.5, text: 'three burning clubs are tossed through the foe: bonus damage and a burn, and one goes on to each of the next two' },
  ringmaster: { name: 'Show Stopper', bonus: 0.65, text: 'six spotlights close on the foe and a hoop of fire drops over it: bonus damage, a brief stun, and a burn on everything close' },
  foldedknight: { name: 'Fold Flat', bonus: 0.55, text: 'the page under the foe folds shut on it: bonus damage and a brief stun' },
  inkblot: { name: 'Spilt Ink', bonus: 0.5, text: 'ink bursts out of the foe on both sides alike: bonus damage, a poison, and a slow on everything close' },
  paperqueen: { name: 'Discovered Check', bonus: 0.55, text: 'a white rook drops out of the air on to the foe: bonus damage and a brief stun, and everything in line with it is struck' },
  cranewyrm: { name: 'Paper Cranes', bonus: 0.55, text: 'a flight of paper cranes goes through the foe: bonus damage, and they fly on to the next two' },
  unfinished: { name: 'Struck Out', bonus: 0.7, text: 'a red line goes through the foe, and then a full stop: heavy bonus damage, and a slow on everything close' },
  // Gidra's three raids (their effects are in src/systems/prismProcs.js, jadeProcs.js and boneProcs.js): the Prism Vault.
  splithound: { name: 'Both Halves', bonus: 0.85, text: 'a hound of rose glass and a hound of blue run in from either side and go through the foe: bonus damage and a bleed, and they run on into the next two' },
  geodeback: { name: 'Broken Open', bonus: 0.9, text: 'a geode as big as a cart drops on the foe and bursts: bonus damage and a stun, and the crystal strikes everything close' },
  lensbearer: { name: 'Focus', bonus: 0.85, text: 'a great lens swings over the foe and finds the sun: bonus damage and a long burn, and everything close is scorched' },
  glasswing: { name: 'Dust of the Wing', bonus: 0.8, text: 'a moth of coloured glass beats its wings once over the foe: bonus damage, and a poison and a slow on everything close' },
  hollowecho: { name: 'Said Again', bonus: 0.95, text: 'the same blow lands again from nowhere, in violet glass: heavy bonus damage, and half of it a third time on the next foe' },
  veinworm: { name: 'Swallowed', bonus: 0.9, text: 'the floor opens in a ring of teeth and shuts on the foe: bonus damage and a stun, and a slow on everything close' },
  candelabrum: { name: 'Lights Up', bonus: 0.85, text: 'twelve candles stand up round the foe and burn down in a breath: bonus damage, and a burn on everything between them' },
  vaelith: { name: 'The Light Comes Apart', bonus: 1.1, text: 'a white ray comes down on the foe and leaves it in seven colours: heavy bonus damage and a brief stun, and every colour finds another foe' },
  // The Jade Court.
  thresholdlion: { name: 'The Pearl Rolls', bonus: 0.85, text: 'a jade pearl as high as a hunter rolls through the foe with a lion after it: bonus damage and a stun, and a slow on everything in its way' },
  brotherkettle: { name: 'Boiling Over', bonus: 0.85, text: 'a black kettle tips over the foe: bonus damage and a long burn, and everything close is scalded' },
  whitefeather: { name: 'The Last Bow', bonus: 0.85, text: 'two great white wings fold shut on the foe: bonus damage and a bleed, and the feathers fly on to the next two' },
  greatbell: { name: 'Under the Bell', bonus: 0.95, text: 'a bronze bell comes down over the foe and is struck: heavy bonus damage and a stun, and the sound strikes everything close' },
  koiempress: { name: 'Over the Falls', bonus: 0.85, text: 'a golden carp leaps through the foe with the whole fall behind it: bonus damage and a deep slow on everything close' },
  ninefold: { name: 'Nine Spears', bonus: 0.9, text: 'nine soldiers of clay stand up round the foe and thrust: heavy bonus damage and a bleed, and everything in the ring is struck' },
  peachstone: { name: 'The Long Staff', bonus: 0.9, text: 'a staff as thick as a tree comes straight down out of a cloud: heavy bonus damage and a brief stun, and the ground it breaks strikes everything close' },
  oruyen: { name: 'The River Turns Over', bonus: 1.1, text: 'a dragon of water goes up round the foe and comes down through the eye of it: heavy bonus damage and a deep slow on everything close, and it mends you' },
  // The Bone Choir.
  tollkeeper: { name: 'Man Overboard', bonus: 0.9, text: 'an anchor comes down on its chain and takes the floor out from under the foe: heavy bonus damage and a brief stun, and a slow on everything close' },
  lanternjaw: { name: 'This Way', bonus: 0.85, text: 'a small kind light comes on, and the jaws behind it close on the foe: bonus damage and a bleed, and it mends you' },
  sisterveil: { name: 'Vespers', bonus: 0.8, text: 'a bell of clear violet settles over the foe and lets down its threads: bonus damage and a stun, and a poison on everything close' },
  bonecantor: { name: 'All Stand', bonus: 0.9, text: 'pipes of bone burst up round the foe in a rising scale and sound: bonus damage, and everything close is struck and slowed' },
  reefboxer: { name: 'Bare Knuckle', bonus: 1, text: 'a fist comes through the foe so fast that the water behind it boils: heavy bonus damage and a brief stun' },
  nautilarch: { name: 'Golden Spiral', bonus: 0.85, text: 'a spiral opens under the foe, each turn wider than the last: bonus damage and a slow, and every turn of it strikes what is close' },
  longmarrow: { name: 'Cage of Ribs', bonus: 0.9, text: 'eight ribs come up out of the floor and shut over the foe: bonus damage and a stun, and a bleed on everything close' },
  karthoum: { name: 'Five Mouths', bonus: 1.15, text: 'five heads rise round the foe and bite, one after another: heavy bonus damage and a deep bleed, and everything close is caught in the teeth' },
  // The Starfall Orrery: the nine Keepers and the Wyrm (their effects are in src/systems/grandProcs.js).
  lanternmaiden: { name: 'Lights Out', bonus: 0.55, text: 'a lamp comes down out of the dark on the foe and goes out: bonus damage and a slow, and its moths carry on to the next foe' },
  brassbull: { name: 'Full Steam', bonus: 0.6, text: 'the boiler lets go: bonus damage, and scalding steam burns the foe and everything close' },
  stararcher: { name: 'Shooting Star', bonus: 0.6, text: 'a star comes down on the foe: bonus damage and a brief stun, and two more fall on the foes close by' },
  twainblade: { name: 'The Other Half', bonus: 0.6, text: 'a second blade strikes from the far side: bonus damage, and half as much again to the next foe' },
  tidecrab: { name: 'Spring Tide', bonus: 0.6, text: 'the sea comes up through the ground: bonus damage and a deep slow on everything close' },
  weigher: { name: 'Found Wanting', bonus: 0.7, text: 'a great brass weight comes down: bonus damage and a stun, and the ground it breaks strikes everything close' },
  midnightsting: { name: 'Midnight', bonus: 0.6, text: 'a tail made of stars comes over and goes in: bonus damage, a strong poison and a slow' },
  clockworklion: { name: 'Ninth Roar', bonus: 0.6, text: 'the lion roars out of the blow: bonus damage and a stun, and everything close is slowed' },
  starwright: { name: 'Falling World', bonus: 0.65, text: 'a little brass world he never got round to hanging falls on the foe: bonus damage and a brief stun, and the pieces strike the foes close by' },
  sunwyrm: { name: 'Stroke of Noon', bonus: 0.9, text: 'the Sun Engine strikes twelve over the foe: bonus damage, a stun, and a long burn on everything close' },
  // Castle Sangrave: the nine of the household and its lord.
  bleedingknight: { name: 'Blood Oath', bonus: 0.6, text: 'the wound will not close: bonus damage and a long bleed, and it mends you' },
  moonbound: { name: 'Moonrise', bonus: 0.65, text: 'the moon comes up behind the foe and claws go down across it: bonus damage, a deep bleed and a brief slow' },
  larderthing: { name: 'On the Hook', bonus: 0.65, text: 'a hook on a chain takes hold of the foe and a cleaver follows it: bonus damage, a stun and a slow' },
  redhuntress: { name: 'Full Bloom', bonus: 0.55, text: 'black briar closes round the foe and a rose opens on it: bonus damage, and a bleed and a slow on everything close' },
  bloodabbess: { name: 'Communion', bonus: 0.6, text: 'nine red beads rise out of the wound and come to you: bonus damage, and it mends you well' },
  headsman: { name: 'The Long Drop', bonus: 0.85, text: 'an axe the size of a door comes straight down: heavy bonus damage and a brief stun' },
  maskedcount: { name: 'Change of Partners', bonus: 0.55, text: 'four masks bow and lunge through the foe: bonus damage, and up to three foes close by are run through as well' },
  chandelierwidow: { name: 'Falling Light', bonus: 0.65, text: 'a chandelier lets go of the ceiling: bonus damage, and a burn and a slow on everything close' },
  belfryfiend: { name: 'Thirteenth Bell', bonus: 0.65, text: 'a cracked bell tolls over the foe: bonus damage and a stun, and the sound strikes everything close' },
  undyinglord: { name: "The Lord's Due", bonus: 0.9, text: 'bats pour up out of the wound and bring back what they drank: bonus damage, a deep bleed and a slow on everything close, and it mends you' },
  // Castle Hollowmere and the Loomdeep: a boss's gear carries its proc whether it was found or forged of its parts.
  gravewright: { name: 'Open Grave', bonus: 0.6, text: 'the ground opens like a grave and cold hands come up out of it: bonus damage and a deep slow' },
  grimmaul: { name: 'Kennels Out', bonus: 0.65, text: 'hounds made of dark run in and pull the foe down: bonus damage and a bleed, and the pack worries everything close' },
  hask: { name: 'The Axe Falls', bonus: 0.8, text: 'a great axe falls out of nowhere: heavy bonus damage and a brief stun' },
  sercorvin: { name: 'Ride Through', bonus: 0.65, text: 'a horseman of soul fire rides through the foe: bonus damage and a brief stun, and everything close is trampled' },
  countess: { name: 'Drawn Bath', bonus: 0.65, text: 'red rises out of the foe and comes to you: bonus damage, a bite out of everything close, and it mends you' },
  vorgrath: { name: 'Stone Rain', bonus: 0.7, text: 'the rain comes in and turns to stone as it lands: bonus damage and a stun, and a slow on everything close' },
  doctorthorne: { name: 'Second Dose', bonus: 0.6, text: 'a green flask breaks at the foe\'s feet: bonus damage and a long poison on everything close' },
  patchwork: { name: 'Stormstruck', bonus: 0.7, text: 'lightning comes down looking for the rod: bonus damage and a stun, and it walks to the foes close by' },
  evaine: { name: 'Undertow', bonus: 0.65, text: 'the lake rises round the foe with a white hand in it: bonus damage and a deep slow on everything close' },
  sunlessduke: { name: 'Nightfall', bonus: 0.95, text: 'a black sun rises over the foe and sets on it: bonus damage and a stun, a burn and a slow on everything close, and it mends you' },
  khezzik: { name: 'Set in Amber', bonus: 0.65, text: 'amber wells up round the foe and sets: bonus damage, a stun and a poison' },
  siccara: { name: 'Fold and Reap', bonus: 0.75, text: 'two pale sickles close through the foe in a fall of petals: heavy bonus damage and a bleed' },
  brannoch: { name: 'Sporebloom', bonus: 0.6, text: 'violet caps burst up round the foe and puff: bonus damage, and a poison and a slow on everything close' },
  quillmarrow: { name: 'Hive Mind', bonus: 0.6, text: 'the hive comes out to see who did that: bonus damage and a poison on everything close' },
  vesskir: { name: 'Royal Sting', bonus: 0.75, text: 'three green stings come down on the foe at once: heavy bonus damage and a long poison' },
  lumivane: { name: 'Moonfall', bonus: 0.65, text: 'a pale moon comes down on the foe and bursts into dust: bonus damage and a brief stun, and a slow on everything close' },
  omm: { name: 'First Cry', bonus: 0.7, text: 'a mouth full of new teeth opens under the foe and screams: bonus damage and a stun, and it throws back everything close' },
  skolath: { name: 'Hundred Steps', bonus: 0.7, text: 'a centipede bursts out of the floor and runs a ring round the foe: bonus damage, and a poison on everything close' },
  oletha: { name: 'Cocoon', bonus: 0.65, text: 'silk whips round the foe and pulls tight: bonus damage and a long stun, and a slow on everything close' },
  ysmera: { name: 'All One Thread', bonus: 0.95, text: 'eight silver legs come down round the foe and join it to everything close: bonus damage and a stun, every foe on the thread feels part of the blow and is slowed, and it mends you' },
  ...Object.fromEntries(LEGEND_SWORDS.map((s) => [s.id, { ...s.proc, ...(s.chance ? { chance: s.chance } : {}), legend: true }])),
};

/**
 * Item id -> the proc it carries: the monster that drops a rare drop, a legendary sword's own id, or the item's
 * own id where a rare drop has a proc to itself.
 */
export const PROC_MONSTER = Object.fromEntries([
  ...Object.entries(GEAR_DROPS).flatMap(([monster, drops]) => drops.filter((d) => RARE_PROCS[d.id] || RARE_PROCS[monster]).map((d) => [d.id, RARE_PROCS[d.id] ? d.id : monster])),
  ...Object.entries(GREAT_OWNER),
  ...LEGEND_SWORDS.map((s) => [s.id, s.id]),
]);

/** The chance a weapon's own proc fires on a hit: its proc's own, or the usual one. */
const weaponChance = (key) => RARE_PROCS[key]?.chance || PROC_CHANCE.weapon;
/** The chance a worn piece adds: its proc's own where the proc belongs to that one item, or the usual one. */
const pieceChance = (id) => (PROC_MONSTER[id] === id && RARE_PROCS[id]?.chance) || PROC_CHANCE.piece;

/** Chance per monster for a weapon id in hand and the armor/accessory ids worn. */
export function procChances(weaponId, wornIds = []) {
  const out = {};
  const add = (id, n) => {
    const mon = PROC_MONSTER[id];
    if (mon) out[mon] = Math.min(PROC_CHANCE.cap, (out[mon] || 0) + n);
  };
  add(weaponId, weaponChance(PROC_MONSTER[weaponId]));
  for (const id of wornIds) add(id, pieceChance(id));
  return out;
}

/** The line shown on a rare drop's catalog entry. */
export function procLine(id, isWeapon) {
  const p = RARE_PROCS[PROC_MONSTER[id]];
  if (!p) return '';
  const pct = Math.round((isWeapon ? weaponChance(PROC_MONSTER[id]) : pieceChance(id)) * 100);
  return ` On hit, ${pct}% chance of ${p.name}: ${p.text}.`;
}
