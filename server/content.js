import { RAT } from '../src/data/giantRat.js';
/**
 * Server-owned World 1 content: shared field/boss/Rift monster spawns,
 * stats, tile names, and gathering nodes. Coordinates follow the live client
 * (src/world/tiles.js, volcanic.js, keeps.js, cave.js, gatherSite.js,
 * entities/monsters.js). Tree offsets are a simplified grove layout;
 * mine, fish, and boss posts match the client.
 */

import { OVERWORLD_POSTS } from './overworld-posts.js';
import { ROAM_SPOTS } from './roam-spots.js';
import { roamSpotsFor } from '../src/world/roamSpots.js';
import { cleanZone, cleanLook } from './protocol.js';
import { gearById } from '../src/data/catalog.js';
import { normalizePvpLog } from '../src/data/pvpLog.js';
import { FISH, ROCKS, TREES } from '../src/data/gathering.js';
import { SHEEP, fleeceId } from '../src/data/weaving.js';
import { SHEEP_SPOTS } from '../src/data/sheep.js';
import { FISHING_CHARTER, CHARTER_FISH_SPOTS, inFishingCharter } from '../src/data/fishingCharter.js';
import { TOWN_RETURN } from '../src/data/portals.js';
import { SPECIAL_ORE_SITES } from '../src/data/specialOres.js';
import { DEEPWELL_CENTER, DEEPWELL_ORE_BASE, DEEPWELL_SPOTS } from '../src/data/deepwellOres.js';
import { monsterHp } from '../src/data/combatStats.js';
import { VOLCANO_DEN, inVolcanoDen } from '../src/data/volcanoDen.js';
import { ICE_DEN, inIceDen } from '../src/data/iceDen.js';
import { BUDGE_NEST, inBudgeNest, budgeNestFloor } from '../src/data/budgeNest.js';
import { VARKARN_DEN, inVarkarnDen } from '../src/data/varkarnDen.js';
import { MORROW_DEN, inMorrowDen } from '../src/data/morrowgauntDen.js';
import { BELLWARDEN_DEN, inBellwardenDen } from '../src/data/bellwardenDen.js';
import { VELTHRA_DEN, inVelthraDen } from '../src/data/velthraDen.js';
import { SKYREND_DEN, inSkyrendDen } from '../src/data/skyrendDen.js';
import { QUAGMAW_DEN, inQuagmawDen } from '../src/data/quagmawDen.js';
import { GRIMTHRESH_DEN, inGrimthreshDen } from '../src/data/grimthreshDen.js';
import { SOBEKAR_DEN, inSobekarDen } from '../src/data/sobekarDen.js';
import { PIRATE_COVE, coveGuardId, inPirateCove, pirateCoveFloorAt } from '../src/data/pirateCove.js';
import { SUNLESS_COURT, courtGuardId, inSunlessCourt, sunlessCourtFloorAt } from '../src/data/sunlessCourt.js';
import { DELVE_CREW_RESPAWN } from '../src/data/blackRock.js';
import { FOLD_CREW_RESPAWN } from '../src/data/cyclopsKing.js';
import { EMBER_CREW_RESPAWN } from '../src/data/magmaLord.js';
import { HELL_CREW_RESPAWN } from '../src/data/pitTyrant.js';
import { TOMB_CREW_RESPAWN } from '../src/data/greatSphinx.js';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { GREAT_MOB_RESPAWN, GREAT_MOBS } from '../src/data/greatMobs.js';
import { GREAT_CREW_RESPAWN, GREAT_LORD_RESPAWN } from '../src/data/greatDens.js';
import { GRAND_STATS } from '../src/data/grandBosses.js';
import { THRONE_CREW_RESPAWN, THRONE_HALLS, inDawnThrone, inHellThrone } from '../src/data/throneHalls.js';
import { TIDE_DEN, inTideDen, tideGuardPosts } from '../src/data/tideDen.js';
import { DARKSYCLE_DEN, DARKSYCLE_NEST, DARKSYCLE_SPAWN, darksycleFloorAt, darksycleGuardPosts, inDarksycleDen } from '../src/data/darksycleDen.js';
import { instanceAt, instanceTuning } from '../src/data/instances.js';
import { CAS_DENS, inCasDen, casDenFloor, denPosts, deepMineOres } from '../src/data/casindoraDens.js';
import { CAS_FISH_SPOTS } from '../src/data/casindoraFishing.js';
import { WINDWARD_FISH_SPOTS } from '../src/data/windwardFishing.js';
import { inKeep } from '../src/data/falenstine.js';
import { inRegion } from '../src/data/falenstineCountry.js';
import { COW_LEVEL, COW_RESPAWN, COW_RUN, cowPosts } from '../src/data/cows.js';
import { chickenPosts, CHICKEN_RESPAWN, CHICKEN_RUN } from '../src/data/chickens.js';

export const TILE_SIZE = 144;
export const STARTER_TX = 4;
export const STARTER_TZ = 5;

/** Copied from src/world/tiles.js NAMES so zone strings match the map. */
export const TILE_NAMES = [
  ['Frostwall', 'High Ice', 'Snowgate', 'White Pass', 'North Peak', 'Stormhorn', 'Gull Deep', 'Grey Narrows', 'Boreal Sea', 'Far North'],
  ['Greymarch', 'Pinehollow', 'Cinderfall', 'Hellspire', 'Northwood', 'Hartwood', 'Pinestrand', 'Elmshade', 'Windward Haven', 'Windward Sea'],
  ['Fellwatch', 'Bramblewood', 'Dawnspire', 'The Endless Field', 'Vinecrest', 'Sunfeather', 'Darkbough', 'Mossmere', 'Rimewood', 'Floe Water'],
  ['Riverwatch', 'Silverleaf', 'Fernwood', 'Ashen Road', 'Fernreach', 'Mistvale', 'Rimefang Mesa', 'Glimmerfrost', 'Glacier Bay', 'Northern Sea'],
  ['Westwater', 'Mistwood Neck', 'Buttermead', 'Harefield', 'Northleas', 'Goldmead', 'Snowfall', 'Icewind Reach', 'Frostshore', 'Grey Swell'],
  ['Westmead', 'Silverrun', 'Mirrormere', 'Brookside', 'Oakhollow', 'Eastleas', 'Gilantre', 'Gilantre', 'Seawind Leas', 'Eastern Sea'],
  ['Sandcliff', 'Runmouth', 'Southmead', 'Longacre', 'Southford', 'Hayfield', 'Gilantre', 'Gilantre', 'Broken Arch', 'Old Stones'],
  ['Seagate', 'Shellbeach', 'Pirate Shore', 'Sunspill', 'Glassroad', 'Reedford', 'Silverrun Reach', 'Elderwood', 'Sunken Yard', 'Grey Sea'],
  ['Open Water', 'West Deep', 'Pale Shore', 'Deepwell', 'Oasis', 'Sedge', 'Silverrun Crossing', 'Greystone Summit', 'South Deep', 'East Deep'],
  ['Far West', 'Whale Road', 'Glass Sea', 'South Strand', 'Midsea', 'East Strand', 'Kelp', 'Quiet Deep', 'Last Water', 'Far East'],
];

export const STATS = {
  // The hens round Oakhollow and in Mara's pen (src/data/chickens.js). They never fight back; they run.
  chicken: { name: 'Chicken', level: 1, hp: 8, dmg: 0, speed: CHICKEN_RUN, aggro: 0, respawn: CHICKEN_RESPAWN, passive: true },
  // The herds of the farm country (src/data/cows.js). A struck cow bolts, and never strikes back.
  cow: { name: 'Cow', level: COW_LEVEL, hp: 60, dmg: 0, speed: COW_RUN, aggro: 0, respawn: COW_RESPAWN, passive: true },
  slime: { name: 'Gate Slime', level: 1, hp: 18, dmg: 2, speed: 2.6, aggro: 9, respawn: 12 },
  voidslime: { name: 'Void Slime', level: 2, hp: 26, dmg: 3, speed: 3, aggro: 11, respawn: 14 },
  boar: { name: 'Thorn Boar', level: 3, hp: 38, dmg: 3, speed: 2.5, aggro: 10, respawn: 18 },
  giantrat: RAT,
  wraith: { name: 'Gate Wraith', level: 3, hp: 24, dmg: 2, speed: 2.2, aggro: 13, respawn: 18 },
  budgedragon: { name: 'Green Budge Dragon', level: 4, hp: 64, dmg: 4, speed: 3.1, aggro: 12, respawn: 25 },
  darksycledragon: { name: 'Darksycle Dragon', level: 7, hp: 155, dmg: 5, respawn: 45 },
  demonknight: { name: 'Demon Knight', level: 11, hp: 320, dmg: 5, respawn: 30 },
  holyknight: { name: 'Holy Knight', level: 11, hp: 300, dmg: 5, respawn: 30 },
  keepwarden: { name: 'Keep Warden', level: 12, hp: 420, dmg: 7, respawn: 40 },
  // The Volcano Den. Levels match the catalog.
  lavabudgedragon: { name: 'Lava Budge Dragon', level: 150, hp: 520, dmg: 7, speed: 3.7, aggro: 16, respawn: 45 },
  volcanum: { name: 'Volcanum', level: 300, hp: 2400, dmg: 12, speed: 3.15, aggro: 30, respawn: 120 },
  grandiose: { name: 'Grandiose', level: 320, hp: 4200, dmg: 17, speed: 5.6, aggro: 40, respawn: 120 },
  // The Frozen Throne, atop Rimefang Mesa.
  giantsnowwolf: { name: 'Giant Snow Wolf', level: 150, hp: 480, dmg: 7, speed: 4.6, aggro: 16, respawn: 45 },
  yetiking: { name: 'Ravenous Snow Yeti King', level: 300, hp: 2600, dmg: 12, speed: 3.0, aggro: 30, respawn: 120 },
  // The Budge Nest, through Oakhollow's Monster Gate.
  giantbudgedragon: { name: 'Giant Budge Dragon', level: 15, hp: 640, dmg: 6, speed: 2.9, aggro: 20, respawn: 90 },
  // The Ironhide Hollow, through the Monster Gate west of the Oasis.
  tuskbeetle: { name: 'Tusk Beetle', level: 160, hp: 560, dmg: 8, speed: 4.0, aggro: 16, respawn: 45 },
  varkarn: { name: 'Varkarn the Unbreakable', level: 340, hp: 4800, dmg: 16, speed: 2.6, aggro: 32, respawn: 120 },
  // Overworld packs on both continents (posts in server/overworld-posts.js). Stats match the client's models (src/entities/monsters.js).
  darkelfscout: { name: 'Dark Elf Scout', level: 6, hp: 58, dmg: 5, speed: 3.8, aggro: 13, respawn: 25 },
  darkelfmage: { name: 'Dark Elf Mage', level: 8, hp: 62, dmg: 8, speed: 2.6, aggro: 14, respawn: 30 },
  darkdwarfwarrior: { name: 'Dark Dwarf Warrior', level: 8, hp: 98, dmg: 8, speed: 2.45, aggro: 12, respawn: 30 },
  darkelfrogue: { name: 'Dark Elf Rogue', level: 7, hp: 54, dmg: 6, speed: 4.1, aggro: 13, respawn: 25 },
  darkdwarfcannoneer: { name: 'Dark Dwarf Cannoneer', level: 7, hp: 86, dmg: 7, speed: 2.1, aggro: 14, respawn: 30 },
  darkdwarfhunter: { name: 'Dark Dwarf Hunter', level: 8, hp: 76, dmg: 7, speed: 2.7, aggro: 14, respawn: 30 },
  orcscout: { name: 'Orc Scout', level: 4, hp: 36, dmg: 4, speed: 2.7, aggro: 11, respawn: 20 },
  orcwarrior: { name: 'Orc Warrior', level: 6, hp: 70, dmg: 6, speed: 2.5, aggro: 11, respawn: 25 },
  orcwarlock: { name: 'Orc Warlock', level: 6, hp: 46, dmg: 5, speed: 2.4, aggro: 13, respawn: 25 },
  pirate: { name: 'Pirate', level: 5, hp: 70, dmg: 4, speed: 3, aggro: 12, respawn: 25 },
  tiger: { name: 'Bengal Tiger', level: 6, hp: 120, dmg: 5, speed: 4.4, aggro: 13, respawn: 30 },
  raptor: { name: 'Battle Raptor', level: 6, hp: 90, dmg: 4, speed: 4.8, aggro: 13, respawn: 30 },
  scorpion: { name: 'Desert Scorpion', level: 6, hp: 90, dmg: 5, speed: 4.2, aggro: 12, respawn: 30 },
  cursedpirate: { name: 'Cursed Pirate', level: 7, hp: 110, dmg: 6, speed: 3.1, aggro: 13, respawn: 30 },
  timberwolf: { name: 'Timberfang Wolf', level: 8, hp: 80, dmg: 4, speed: 5, aggro: 14, respawn: 30 },
  snowyeti: { name: 'Ravenous Snow Yeti', level: 9, hp: 210, dmg: 5, speed: 3, aggro: 13, respawn: 40 },
  grizzly: { name: 'Grizzly Bear', level: 10, hp: 260, dmg: 6, speed: 4.2, aggro: 15, respawn: 60 },
  // The demons of the volcanic wastes: Cinderfall, and Cinderdeep and the Ashen Caldera in Casindora.
  lesserdemon: { name: 'Lesser Demon', level: 12, hp: 340, dmg: 6, speed: 3.6, aggro: 14, respawn: 45 },
  greaterdemon: { name: 'Greater Demon', level: 160, hp: 900, dmg: 9, speed: 3.4, aggro: 16, respawn: 90 },
  oasiscroc: { name: 'Oasis Crocodile', level: 80, hp: 900, dmg: 8, speed: 4.6, aggro: 14, respawn: 60 },
  sandworm: { name: 'Sand Spine Worm', level: 125, hp: 1500, dmg: 9, speed: 4.6, aggro: 16, respawn: 90 },
  trex: { name: 'Tyrant Rex', level: 200, hp: 1800, dmg: 11, speed: 3.6, aggro: 18, respawn: 120 },
  // The Antlered Barrow, through the Monster Gate on Wyndmere Moor.
  gloamhound: { name: 'Gloamhound', level: 170, hp: 600, dmg: 9, speed: 5.0, aggro: 16, respawn: 45 },
  morrowgaunt: { name: 'Morrowgaunt, the Barrow Stag', level: 360, hp: 5200, dmg: 17, speed: 2.8, aggro: 32, respawn: 120 },
  // The Sunken Belfry, through the Monster Gate on Greywatch Strand.
  shellscuttler: { name: 'Shellscuttler', level: 180, hp: 600, dmg: 9, speed: 4.2, aggro: 15, respawn: 45 },
  bellwarden: { name: 'Bellwarden, the Drowned Belfry', level: 380, hp: 5400, dmg: 17, speed: 2.4, aggro: 32, respawn: 120 },
  // The Briarheart Hollow, through the Monster Gate in Elmstead Wood.
  thornling: { name: 'Thornling', level: 180, hp: 600, dmg: 8, speed: 4.2, aggro: 16, respawn: 45 },
  velthra: { name: 'Velthra, the Briar Queen', level: 380, hp: 5400, dmg: 17, speed: 2.8, aggro: 32, respawn: 120 },
  stormfledgling: { name: 'Stormfledgling', level: 190, hp: 640, dmg: 9, speed: 4.4, aggro: 16, respawn: 45 },
  skyrend: { name: 'Skyrend, the Tempest Gryphon', level: 400, hp: 5600, dmg: 18, speed: 3.0, aggro: 32, respawn: 120 },
  // The Drowned Fen, through the Monster Gate in Saltmarch Hollow.
  bogling: { name: 'Bogling', level: 200, hp: 680, dmg: 9, speed: 3.8, aggro: 16, respawn: 45 },
  quagmaw: { name: 'Quagmaw, the Mire Hydra', level: 420, hp: 5800, dmg: 18, speed: 2.6, aggro: 32, respawn: 120 },
  // The Last Sheaf, through the Monster Gate in the burned tithe barn in Hollin Fields.
  strawling: { name: 'Strawling', level: 210, hp: 720, dmg: 9, speed: 4.4, aggro: 16, respawn: 45 },
  grimthresh: { name: 'Grimthresh, the Wicker Harvester', level: 440, hp: 6000, dmg: 19, speed: 2.5, aggro: 32, respawn: 120 },
  // The Primeval Basin, through the Monster Gate by the Tyrant Rex's ground in the Southmead jungle.
  sickleraptor: { name: 'Sickleclaw Raptor', level: 55, hp: 420, dmg: 6, speed: 5.0, aggro: 15, respawn: 45 },
  sobekar: { name: 'Sobekar, the River King', level: 120, hp: 2800, dmg: 12, speed: 3.0, aggro: 32, respawn: 120 },
  // Blacktide Cove, through the Monster Gate in the cave mouth of Blacktide Rock on the Shellbeach coast.
  corsair: { name: 'Blacktide Corsair', level: 60, hp: 440, dmg: 6, speed: 3.6, aggro: 15, respawn: PIRATE_COVE.crewRespawn },
  gunner: { name: 'Blacktide Gunner', level: 62, hp: 360, dmg: 7, speed: 3.3, aggro: 16, respawn: PIRATE_COVE.crewRespawn },
  drownedpirate: { name: 'Drowned Deckhand', level: 70, hp: 520, dmg: 7, speed: 3.3, aggro: 15, respawn: PIRATE_COVE.crewRespawn },
  firstmate: { name: 'First Mate Ironjaw', level: 95, hp: 1500, dmg: 10, speed: 3.4, aggro: 17, respawn: PIRATE_COVE.crewRespawn },
  pirateking: { name: 'Captain Blacktide, the Pirate King', level: 140, hp: 3200, dmg: 13, speed: 3.2, aggro: 30, respawn: 120 },
  darkelfblade: { name: 'Sunless Blade', level: 68, hp: 480, dmg: 7, speed: 3.7, aggro: 15, respawn: SUNLESS_COURT.crewRespawn },
  darkelfhexer: { name: 'Sunless Hexer', level: 70, hp: 390, dmg: 8, speed: 3.3, aggro: 16, respawn: SUNLESS_COURT.crewRespawn },
  shadowguard: { name: 'Vael, the Shadowguard', level: 105, hp: 1700, dmg: 11, speed: 3.5, aggro: 17, respawn: SUNLESS_COURT.crewRespawn },
  darkprince: { name: 'Prince Noctyr, the Dark Prince', level: 160, hp: 3600, dmg: 14, speed: 3.4, aggro: 30, respawn: 120 },
  // The Blackrock Delve, through the Sundered Door in the cliff beside the King's Road below Durnhal Hold.
  darkdwarfaxe: { name: 'Blackrock Ironbreaker', level: 72, hp: 560, dmg: 8, speed: 3.2, aggro: 15, respawn: DELVE_CREW_RESPAWN },
  darkdwarfbolt: { name: 'Blackrock Arbalest', level: 74, hp: 420, dmg: 9, speed: 3.0, aggro: 16, respawn: DELVE_CREW_RESPAWN },
  slagmaster: { name: 'Gorrim, the Slagmaster', level: 115, hp: 1900, dmg: 12, speed: 3.1, aggro: 17, respawn: DELVE_CREW_RESPAWN },
  blackrockking: { name: 'Black Rock, the Dark Dwarf King', level: 180, hp: 4000, dmg: 15, speed: 3.0, aggro: 30, respawn: 120 },
  // The Titan's Fold, through the gate on the west side of the cyclops camp at Oneye Mesa.
  cyclopsbrute: { name: 'One-Eyed Brute', level: 82, hp: 680, dmg: 9, speed: 3.3, aggro: 16, respawn: FOLD_CREW_RESPAWN },
  cyclopshurler: { name: 'One-Eyed Hurler', level: 84, hp: 520, dmg: 10, speed: 3.0, aggro: 17, respawn: FOLD_CREW_RESPAWN },
  herdmaster: { name: 'Brakk, the Herdmaster', level: 125, hp: 2200, dmg: 13, speed: 3.4, aggro: 18, respawn: FOLD_CREW_RESPAWN },
  stoneseer: { name: 'Mogra, the Stone-Seer', level: 130, hp: 2400, dmg: 13, speed: 3.0, aggro: 19, respawn: FOLD_CREW_RESPAWN },
  cyclopsking: { name: 'Urgoth, the Cyclops King', level: 200, hp: 4600, dmg: 16, speed: 3.1, aggro: 30, respawn: 120 },
  // The Emberdeep, through the gate on the west side of Cindereye Camp on the caldera rim.
  cinderthrall: { name: 'Cinder Thrall', level: 92, hp: 780, dmg: 10, speed: 3.4, aggro: 16, respawn: EMBER_CREW_RESPAWN },
  embercaster: { name: 'Ember Caster', level: 94, hp: 600, dmg: 11, speed: 3.0, aggro: 17, respawn: EMBER_CREW_RESPAWN },
  furnacewarden: { name: 'Skorr, the Furnace Warden', level: 135, hp: 2600, dmg: 14, speed: 3.3, aggro: 18, respawn: EMBER_CREW_RESPAWN },
  flamecaller: { name: 'Ashara, the Flamecaller', level: 140, hp: 2800, dmg: 14, speed: 3.0, aggro: 19, respawn: EMBER_CREW_RESPAWN },
  magmalord: { name: 'Kharzul, the Magma Lord', level: 220, hp: 5200, dmg: 17, speed: 3.1, aggro: 30, respawn: 120 },
  // The dead guard of the Tomb of Riddles under Casindora's southern dunes (src/data/greatSphinx.js).
  tombjackal: { name: 'Tomb Jackal', level: 97, hp: 840, dmg: 11, speed: 3.9, aggro: 16, respawn: TOMB_CREW_RESPAWN },
  embalmer: { name: 'Embalmer', level: 99, hp: 650, dmg: 12, speed: 3.0, aggro: 17, respawn: TOMB_CREW_RESPAWN },
  sunvizier: { name: 'Horemkhu, the Sun-Vizier', level: 145, hp: 3000, dmg: 15, speed: 3.1, aggro: 19, respawn: TOMB_CREW_RESPAWN },
  greatsphinx: { name: 'Ankharet, the Great Sphinx', level: 230, hp: 5500, dmg: 17, speed: 3.4, aggro: 30, respawn: 120 },
  // The demons of the Hellmaw under Casindora's ash country (src/data/pitTyrant.js).
  hellbrute: { name: 'Hellmaw Ravager', level: 102, hp: 900, dmg: 11, speed: 3.5, aggro: 16, respawn: HELL_CREW_RESPAWN },
  hellcaller: { name: 'Hellcaller', level: 104, hp: 700, dmg: 12, speed: 3.0, aggro: 17, respawn: HELL_CREW_RESPAWN },
  chainwarden: { name: 'Krazhul, the Chain-Warden', level: 150, hp: 3200, dmg: 15, speed: 3.4, aggro: 18, respawn: HELL_CREW_RESPAWN },
  pittyrant: { name: 'Malzagoth, the Pit Tyrant', level: 245, hp: 5900, dmg: 18, speed: 3.2, aggro: 30, respawn: 120 },
  // Castle Hollowmere under the lake and the Loomdeep under the Temple of the Vine: ten bosses and three kinds of guard
  // in each (src/data/greatBosses.js, src/data/greatMobs.js).
  ...Object.fromEntries(Object.entries(GREAT_MOBS).map(([type, m]) => [type, { name: m.name, level: m.level, hp: m.hp, dmg: m.dmg, speed: m.speed, aggro: m.aggro, respawn: GREAT_MOB_RESPAWN }])),
  ...Object.fromEntries(Object.entries(GREAT_BOSSES).map(([type, b]) => [type, { name: b.name, level: b.level, hp: b.hp, dmg: b.dmg, speed: b.speed, aggro: b.lord ? 31 : 21, respawn: b.lord ? GREAT_LORD_RESPAWN : GREAT_CREW_RESPAWN }])),
  // The Starfall Orrery and Castle Sangrave, nine lesser bosses and a master in each (src/data/grandBosses.js).
  ...GRAND_STATS,
  // The Throne of Dawnspire, through the monster gate in Dawnspire's courtyard.
  holythroneguard: { name: 'Holy Knight Throneguard', level: 34, hp: 400, dmg: 5, speed: 3.3, aggro: 15, respawn: THRONE_CREW_RESPAWN },
  holylightbearer: { name: 'Holy Knight Lightbearer', level: 36, hp: 320, dmg: 6, speed: 3.0, aggro: 16, respawn: THRONE_CREW_RESPAWN },
  dawnmarshal: { name: 'Ser Aurelion, the Dawn Marshal', level: 55, hp: 1050, dmg: 8, speed: 3.3, aggro: 17, respawn: THRONE_CREW_RESPAWN },
  holyjuggernaut: { name: 'The Holy Juggernaut', level: 80, hp: 2000, dmg: 9, speed: 3.1, aggro: 30, respawn: 120 },
  // The Throne of Hellspire, through the monster gate in Hellspire's courtyard.
  demonthroneguard: { name: 'Demon Knight Throneguard', level: 40, hp: 440, dmg: 6, speed: 3.4, aggro: 15, respawn: THRONE_CREW_RESPAWN },
  demonhellcaster: { name: 'Demon Knight Hellcaster', level: 42, hp: 350, dmg: 6, speed: 3.0, aggro: 16, respawn: THRONE_CREW_RESPAWN },
  hellmarshal: { name: 'Malgrath, the Hell Marshal', level: 62, hp: 1150, dmg: 8, speed: 3.4, aggro: 17, respawn: THRONE_CREW_RESPAWN },
  shadowking: { name: 'The Shadow King', level: 95, hp: 2300, dmg: 10, speed: 3.4, aggro: 30, respawn: 120 },
};

/** Rocks whose wait is a range: World 1 picks from `respawn` to this many seconds each time one is mined (dragonite 3-5 min). */
export const NODE_RESPAWN_MAX = Object.fromEntries(Object.values(ROCKS).filter((r) => r.respawnMax > r.respawn).map((r) => [r.id, r.respawnMax]));

export const NODE_RESPAWN = {
  // Every ore waits as long as its rock says (src/data/metals.js): the higher the ore, the longer, the same on
  // every screen. Copper 11 s up to dragonite 3-5 min (NODE_RESPAWN_MAX).
  tin: 11,
  ...Object.fromEntries(Object.values(ROCKS).filter((r) => r.respawn).map((r) => [r.id, r.respawn])),
  birch: 9, oak: 15, maple: 24,
  // Every other tree type respawns on its own timer (TREES[type].respawn); see treeRespawn below.
  shrimp: 8, trout: 8, pikeminnow: 10, salmon: 10, pike: 12, tuna: 15,
};

const KEEP_HALF = 34;

function keepFrame(cx, cz, theta) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

function tileOrigin(tx, tz) {
  return { x: (tx - STARTER_TX) * TILE_SIZE, z: (tz - STARTER_TZ) * TILE_SIZE };
}

function keepPosts(tx, tz, localCx, localCz, theta) {
  const land = tileOrigin(tx, tz);
  const cx = land.x + localCx + 0.5;
  const cz = land.z + localCz + 0.5;
  const at = keepFrame(cx, cz, theta);
  const H = KEEP_HALF;
  const locals = [[-9, 10], [9, 10], [0, 22], [-16, H + 8], [16, H + 8], [0, H + 16]];
  return { cx, cz, posts: locals.map(([lx, lz]) => at(lx, lz)) };
}

export function zoneAt(x, z, realm) {
  if (inFishingCharter(x, z)) return 'cave';
  if (realm === 'rift' || (x >= 1600 && x < 1636 && z >= 800 && z < 836)) return 'rift';
  if (realm === 'cave' || inDarksycleDen(x, z) || inVolcanoDen(x, z) || inIceDen(x, z) || inBudgeNest(x, z) || inVarkarnDen(x, z) || inMorrowDen(x, z) || inBellwardenDen(x, z) || inVelthraDen(x, z) || inSkyrendDen(x, z) || inQuagmawDen(x, z) || inGrimthreshDen(x, z) || inSobekarDen(x, z) || inPirateCove(x, z) || inSunlessCourt(x, z) || inDawnThrone(x, z) || inHellThrone(x, z) || inTideDen(x, z) || inKeep(x, z) || Object.values(CAS_DENS).some((d) => inCasDen(d, x, z))) return 'cave';
  // Falenstine is open world: its streets are one zone, not a den.
  if (inRegion(x, z)) return 'Falenstine';
  const tx = STARTER_TX + Math.floor(Number(x) / TILE_SIZE);
  const tz = STARTER_TZ + Math.floor(Number(z) / TILE_SIZE);
  return TILE_NAMES[tz]?.[tx] || 'Oakhollow';
}

export function realmOf(zone) {
  return zone === 'cave' ? 'cave' : 'over';
}

/** Armor, weapon, and look come from the saved character, never the client. */
export function appearanceFromState(state = {}) {
  const armor = state.armor && typeof state.armor === 'object' ? { ...state.armor } : {};
  const weapon = typeof state.weapon === 'string' && state.weapon ? state.weapon : null;
  const look = state.look || null;
  return {
    look,
    armor,
    weapon,
    held: weapon || 'blade',
  };
}

// The account roster is the source of truth for the selected hunter's visuals.
/** How a set of worn gear ids ({ weapon, armor }) looks to other hunters: set looks per slot and the held model. */
export function gearAppearance(gearIds) {
  const armor = {};
  for (const slot of ['helm','chest','arms','legs','boots','shield','book','neck','cape','quiver']) {
    const gear = gearById(gearIds?.armor?.[slot]);
    if (gear?.type !== 'armor' || gear.slot !== slot) continue;
    // A necklace, a cape or a quiver shows as itself; other pieces show their set's look.
    if (slot === 'neck' || slot === 'cape' || slot === 'quiver') armor[slot] = gear.id;
    else if (gear.set) armor[slot] = gear.set;
  }
  const weapon = gearById(gearIds?.weapon);
  return { armor, held: weapon?.type === 'weapon' ? weapon.held : 'blade' };
}

export function rosterAppearance(roster, name) {
  const char = roster?.chars?.find(c => String(c.name).toLowerCase() === String(name).toLowerCase());
  if (!char?.hunt) return null;
  const { armor, held } = gearAppearance(char.hunt);
  // The class rides along with the look so other players draw the right class kit.
  const look = cleanLook({ ...(char.look || {}), cls: char.hunt.skills?.classId });
  return { look, armor, held };
}

/**
 * Where a hunter goes whose saved place is in an instance but on no instance's map, or null when it is on one. Until
 * the saved range reached them, a place inside a Casindora instance was cut off at z 900: the instance in line with it
 * is the one they were in, and they come back at its entrance. Any other comes back in Oakhollow.
 */
function lostInstance(x, z) {
  if (zoneAt(x, z) === 'cave') return null;
  const den = Object.values(CAS_DENS).find((d) => x >= d.ox && x < d.ox + d.w);
  if (!den) return { x: 72, y: 3.2, z: 72.5 };
  const at = { x: den.ox + den.spawn.x, z: den.oz + den.spawn.z };
  return { ...at, y: casDenFloor(den, at.x, at.z) };
}

export function spawnPoseFromRow(row, hello = {}) {
  const state = row?.state && typeof row.state === 'object' ? row.state : {};
  const hunter = state.hunter && typeof state.hunter === 'object' ? state.hunter : {};
  const appear = appearanceFromState(state);
  const x = Number.isFinite(hunter.x) ? hunter.x : Number.isFinite(row?.x) ? row.x : 72;
  const y = Number.isFinite(hunter.y) ? hunter.y : Number.isFinite(row?.y) ? row.y : 3.2;
  const z = Number.isFinite(hunter.z) ? hunter.z : Number.isFinite(row?.z) ? row.z : 72.5;
  const yaw = Number.isFinite(hunter.yaw) ? hunter.yaw : 0;
  const realm = hunter.realm === 'cave' ? 'cave' : 'over';
  // A hunter saved where the Darksycle Den's rock now stands (its cave was dug anew) comes back at its gate.
  const walled = inDarksycleDen(x, z) && darksycleFloorAt(x, z) === null;
  const back = realm === 'cave' ? lostInstance(x, z) : null;
  const at = walled ? { x: DARKSYCLE_SPAWN.x, y: DARKSYCLE_DEN.floor, z: DARKSYCLE_SPAWN.z } : back || { x, y, z };
  return {
    name: row?.name || state.name || hello.name || 'Hunter',
    ...at,
    yaw,
    move: 0,
    anim: 0,
    held: appear.held,
    weapon: appear.weapon,
    sheath: null,
    look: appear.look,
    armor: appear.armor,
    zone: back ? zoneAt(at.x, at.z) : hello.zone && hello.zone !== 'Oakhollow' ? cleanZone(hello.zone) : zoneAt(x, z, realm),
    hp: Number.isFinite(hunter.hp) ? hunter.hp : 20,
    movedAt: 0,
  };
}

/** A fainted hunter is written standing, with health, at Oakhollow or the charter dock. */
function standingHunter(session, realm) {
  if ((session.hp ?? 1) > 0) {
    return {
      x: session.x,
      y: session.y,
      z: session.z,
      yaw: session.yaw,
      hp: session.hp,
      realm,
      charter: session.charterActive === true,
    };
  }
  const dock = session.charterActive === true;
  return {
    x: dock ? FISHING_CHARTER.return.x : TOWN_RETURN.x,
    y: dock ? FISHING_CHARTER.shoreY : (session.y ?? 3.2),
    z: dock ? FISHING_CHARTER.return.z : TOWN_RETURN.z,
    yaw: session.yaw,
    hp: session.maxHp || 20,
    realm: 'over',
    charter: false,
  };
}

/** The place a hunter, a fire, or a stack is standing in. Dens and Rift runs do not share one name. */
export function activityPlace(entity) {
  const zone = String(entity?.zone || '');
  if (zone === 'rift') return `rift:${entity.riftRunId || ''}`;
  if (zone.startsWith('colosseum')) return zone;
  if (zone === 'cave') {
    // Each party's own copy of an instance is a place of its own.
    if (entity.denCopy) return `copy:${entity.denCopy}`;
    const x = entity.x;
    const z = entity.z;
    if (inFishingCharter(x, z)) return 'charter';
    const inst = instanceAt(x, z);
    if (!inst || inst.id === 'darksycle') return 'cave';
    return CAS_DENS[inst.id] ? `cas:${inst.id}` : inst.id;
  }
  return zone;
}

function savedLook(look) {
  if (!look || typeof look !== 'object') return look;
  const { cls, ...rest } = look;
  void cls;
  return rest;
}

export function persistStateFromSession(session) {
  const realm = realmOf(session.zone);
  return {
    // Name is immutable after create: adapters keep the stored column and ignore session.name.
    // The class kit is display only and comes from the roster: it is never written into the saved look.
    look: savedLook(session.look),
    armor: session.armor && typeof session.armor === 'object' ? session.armor : {},
    weapon: session.weapon ?? null,
    pvp: {
      rating: session.pvpRating || 1000,
      wins: session.pvpWins || 0,
      losses: session.pvpLosses || 0,
      log: normalizePvpLog(session.pvpLog),
    },
    hunter: standingHunter(session, realm),
  };
}

/**
 * A monster's numbers where its home is: its type's, moved by the overall level the guild master gave the instance
 * around it (src/data/instances.js). `blowMul` multiplies every blow it lands (server/world.js hurtByMonster).
 */
// Specials have authored damage of their own. Scale them from the original ordinary
// attack, even when an overworld default has subsequently changed STATS.
const attackBase = Object.fromEntries(Object.entries(STATS).map(([id, s]) => [id, s.dmg]));
function tunedStats(type, zone, x, z) {
  const stats = STATS[type];
  const t = zone === 'cave' ? instanceTuning(type, x, z) : null;
  const dmg = t ? attackBase[type] : stats.dmg;
  return { maxHp: monsterHp(t?.hp ?? stats.hp), level: t?.level ?? stats.level, dmg, blowMul: t && dmg ? t.dmg / dmg : 1 };
}

function monster(id, type, x, z, y, zone, extras = {}) {
  const stats = STATS[type];
  const { maxHp, level, blowMul, dmg } = tunedStats(type, zone, x, z);
  return {
    id,
    type,
    name: stats.name,
    x,
    y: y ?? 3.2,
    z,
    yaw: extras.yaw || 0,
    // Monsters carry more health than their base stats (src/data/combatStats.js), as in solo play.
    hp: maxHp,
    maxHp,
    level,
    blowMul,
    dmg,
    speed: stats.speed || 2.8,
    aggro: stats.aggro || 12,
    ...(stats.passive ? { passive: true } : {}),
    zone,
    respawn: stats.respawn,
    respawnAt: 0,
    homeX: x,
    homeZ: z,
    homeY: y ?? 3.2,
    ...(extras.pen ? { pen: extras.pen } : {}),
  };
}

/** A guild-master spawn (the balance document's `spawns.add`). Unknown types are skipped. */
export function spawnCustom(add) {
  const stats = STATS[add?.type];
  if (!stats || typeof add.id !== 'string') return null;
  const made = monster(add.id, add.type, add.x, add.z, add.y, zoneAt(add.x, add.z));
  made.customSpawn = true;
  return made;
}

/**
 * A list of posts minus `edits.remove`, plus `edits.add`.
 * The live world splices its own array instead (server/world.js) so combat keeps the same list, and it leaves rift monsters alone.
 */
export function applySpawnEdits(list, edits) {
  const drop = new Set(edits?.remove || []);
  const next = (list || []).filter((m) => !drop.has(m.id));
  for (const add of edits?.add || []) {
    if (next.some((m) => m.id === add.id)) continue;
    const made = spawnCustom(add);
    if (made) next.push(made);
  }
  return next;
}

/**
 * Bring a live monster in line with the stats table after the guild master changed it (src/data/statOverrides.js).
 * Its health keeps the same share it had; a monster already dead stays dead and comes back with the new stats.
 */
export function retuneMonster(entry) {
  const stats = STATS[entry?.type];
  if (!stats) return;
  const { maxHp: rowHp, level, blowMul, dmg } = tunedStats(entry.type, entry.zone, entry.homeX, entry.homeZ);
  // A raid's monsters stand against more than ten as they did before (server/denCopies.js).
  const maxHp = Math.round(rowHp * (entry.many || 1));
  if (entry.rowHp) entry.rowHp = rowHp;
  if (entry.maxHp > 0 && entry.hp > 0) entry.hp = Math.max(1, Math.min(maxHp, Math.round(entry.hp * (maxHp / entry.maxHp))));
  entry.maxHp = maxHp;
  if (entry.hp > maxHp) entry.hp = maxHp;
  entry.level = level;
  entry.blowMul = blowMul;
  entry.dmg = dmg;
  entry.speed = stats.speed || 2.8;
  entry.aggro = stats.aggro || 12;
  entry.respawn = stats.respawn;
}

export function createRiftMonster(id, type, x, z, hpMultiplier = 1) {
  const entry = monster(id, type, x, z, 2, 'rift');
  entry.hp = Math.max(1, Math.round(entry.maxHp * hpMultiplier));
  entry.maxHp = entry.hp;
  entry.respawn = 0;
  entry.rift = true;
  return entry;
}

export function createMonsters() {
  const list = [];
  const commonSpawns = [
    ['slime', 60, 40], ['slime', 84, 44], ['voidslime', 68, 28], ['wraith', 78, 29],
    ['boar', 52, 44], ['boar', 94, 48], ['slime', 118, 60], ['slime', 44, 70],
    ['slime', 76, 102], ['budgedragon', 120, 74],
  ];
  commonSpawns.forEach(([type, x, z], i) => {
    list.push(monster(`field_${type}_${i}`, type, x, z, 3.2, zoneAt(x, z)));
  });
  // Every hen on World 1, so all hunters see the same flock and the same hen run from the same boot.
  chickenPosts().forEach((post, i) => {
    list.push(monster(`chicken_${i}`, 'chicken', post.x, post.z, 3.2, zoneAt(post.x, post.z), post.pen ? { pen: post.pen } : {}));
  });
  // The cows: every herd on both continents, each beast kept to its own pasture.
  cowPosts().forEach((c) => list.push(monster(c.id, 'cow', c.x, c.z, 3.2, zoneAt(c.x, c.z), { pen: c.pen })));
  const demon = keepPosts(3, 1, 72, 66, 0); // Hellspire
  demon.posts.forEach((p, i) => {
    list.push(monster(`demonknight_${i}`, 'demonknight', p[0], p[1], 3.6, 'Hellspire'));
  });
  const holy = keepPosts(2, 2, 72, 72, Math.PI / 2); // Dawnspire
  holy.posts.forEach((p, i) => {
    list.push(monster(`holyknight_${i}`, 'holyknight', p[0], p[1], 3.6, 'Dawnspire'));
  });
  const war = tileOrigin(3, 2);
  list.push(monster('keepwarden_0', 'keepwarden', war.x + 72.5, war.z + 72.5, 3.6, 'The Endless Field'));
  list.push(monster('darksycle_0', 'darksycledragon', DARKSYCLE_NEST.x, DARKSYCLE_NEST.z, DARKSYCLE_DEN.nest.h, 'cave'));
  // The dragon's brood: Gate Wraiths and Void Slimes in the hollows of the cave that leads to it.
  darksycleGuardPosts().forEach(([type, x, z], i) => list.push(monster(`darkbrood_${type}_${i}`, type, x, z, darksycleFloorAt(x, z), 'cave')));
  // Volcanum waits on the far shore of the lava lake; Lava Budge Dragons guard the long cave to him.
  VOLCANO_DEN.dragons.forEach(([x, z], i) => list.push(monster(`lavabudge_${i}`, 'lavabudgedragon', x, z, VOLCANO_DEN.floor, 'cave')));
  list.push(monster('volcanum_0', 'volcanum', VOLCANO_DEN.nest.x, VOLCANO_DEN.nest.z, VOLCANO_DEN.floor, 'cave'));
  // The Yeti King sits before his frozen throne; Giant Snow Wolves guard the ice cave to him.
  ICE_DEN.wolves.forEach(([x, z], i) => list.push(monster(`snowwolf_${i}`, 'giantsnowwolf', x, z, ICE_DEN.floor, 'cave')));
  list.push(monster('yetiking_0', 'yetiking', ICE_DEN.nest.x, ICE_DEN.nest.z, ICE_DEN.floor, 'cave'));
  // The Giant Budge Dragon sits in its nest on the summit; Green Budge Dragons guard the mountain path up.
  BUDGE_NEST.guards.forEach(([x, z], i) => list.push(monster(`nestbudge_${i}`, 'budgedragon', x, z, budgeNestFloor(x, z), 'cave')));
  list.push(monster('giantbudge_0', 'giantbudgedragon', BUDGE_NEST.nest.x, BUDGE_NEST.nest.z, budgeNestFloor(BUDGE_NEST.nest.x, BUDGE_NEST.nest.z), 'cave'));
  // Varkarn the Unbreakable stands in the vault of the Ironhide Hollow; Tusk Beetles nest along the burrow to it.
  VARKARN_DEN.guards.forEach(([x, z], i) => list.push(monster(`tuskbeetle_${i}`, 'tuskbeetle', x, z, VARKARN_DEN.floor, 'cave')));
  list.push(monster('varkarn_0', 'varkarn', VARKARN_DEN.nest.x, VARKARN_DEN.nest.z, VARKARN_DEN.floor, 'cave'));
  // Morrowgaunt stands in the burial chamber of the Antlered Barrow; Gloamhounds run the passage grave to it.
  MORROW_DEN.guards.forEach(([x, z], i) => list.push(monster(`gloamhound_${i}`, 'gloamhound', x, z, MORROW_DEN.floor, 'cave')));
  list.push(monster('morrowgaunt_0', 'morrowgaunt', MORROW_DEN.nest.x, MORROW_DEN.nest.z, MORROW_DEN.floor, 'cave'));
  // Bellwarden waits in the nave of the Sunken Belfry; packs of Shellscuttlers line the tide tunnel to it.
  BELLWARDEN_DEN.guards.forEach(([x, z], i) => list.push(monster(`shellscuttler_${i}`, 'shellscuttler', x, z, BELLWARDEN_DEN.floor, 'cave')));
  list.push(monster('bellwarden_0', 'bellwarden', BELLWARDEN_DEN.nest.x, BELLWARDEN_DEN.nest.z, BELLWARDEN_DEN.floor, 'cave'));
  // Velthra, the Briar Queen, waits in the Briarheart Hollow; Thornlings nest along the root tunnel to her.
  VELTHRA_DEN.guards.forEach(([x, z], i) => list.push(monster(`thornling_${i}`, 'thornling', x, z, VELTHRA_DEN.floor, 'cave')));
  list.push(monster('velthra_0', 'velthra', VELTHRA_DEN.nest.x, VELTHRA_DEN.nest.z, VELTHRA_DEN.floor, 'cave'));
  // The Thunderhold Aerie: Stormfledglings roosting along the chalk galleries, Skyrend on the cliff top.
  SKYREND_DEN.guards.forEach(([x, z], i) => list.push(monster(`stormfledgling_${i}`, 'stormfledgling', x, z, SKYREND_DEN.floor, 'cave')));
  list.push(monster('skyrend_0', 'skyrend', SKYREND_DEN.nest.x, SKYREND_DEN.nest.z, SKYREND_DEN.floor, 'cave'));
  // Quagmaw, the Mire Hydra, lies in the mire of the Drowned Fen; Boglings lie in the reeds along the boardwalk to her.
  QUAGMAW_DEN.guards.forEach(([x, z], i) => list.push(monster(`bogling_${i}`, 'bogling', x, z, QUAGMAW_DEN.floor, 'cave')));
  list.push(monster('quagmaw_0', 'quagmaw', QUAGMAW_DEN.nest.x, QUAGMAW_DEN.nest.z, QUAGMAW_DEN.floor, 'cave'));
  // Grimthresh, the Wicker Harvester, stands in the harvest hall of the Last Sheaf; Strawlings guard the way down.
  GRIMTHRESH_DEN.guards.forEach(([x, z], i) => list.push(monster(`strawling_${i}`, 'strawling', x, z, GRIMTHRESH_DEN.floor, 'cave')));
  list.push(monster('grimthresh_0', 'grimthresh', GRIMTHRESH_DEN.nest.x, GRIMTHRESH_DEN.nest.z, GRIMTHRESH_DEN.floor, 'cave'));
  // Sobekar, the River King, lies in the flooded floor of the Primeval Basin; Sickleclaw Raptors nest along the gorge to him.
  SOBEKAR_DEN.guards.forEach(([x, z], i) => list.push(monster(`sickleraptor_${i}`, 'sickleraptor', x, z, SOBEKAR_DEN.floor, 'cave')));
  list.push(monster('sobekar_0', 'sobekar', SOBEKAR_DEN.nest.x, SOBEKAR_DEN.nest.z, SOBEKAR_DEN.floor, 'cave'));
  // Captain Blacktide, the Pirate King, holds the deck of his wrecked flagship at the end of Blacktide Cove. Three
  // caves of corsairs and gunners lie before him, the drowned walk the shallows round the wreck, and the First Mate
  // holds the gangway. A crew (the guards of one cave, or of the gangway) falls and returns together.
  PIRATE_COVE.guards.forEach(([type, x, z, crew], i) => {
    const m = monster(coveGuardId(i), type, x, z, pirateCoveFloorAt(x, z) ?? PIRATE_COVE.floor, 'cave');
    if (crew) m.crew = `cove${crew}`;
    list.push(m);
  });
  list.push(monster('pirateking_0', 'pirateking', PIRATE_COVE.nest.x, PIRATE_COVE.nest.z, PIRATE_COVE.deck.y, 'cave'));
  // Prince Noctyr, the Dark Prince, holds the Sunless Throne at the end of the Sunless Court, under the sea off
  // Vinecrest. Three halls of dark elves lie before him, and Vael the Shadowguard holds the last. A crew (the guards
  // of one hall) falls and returns together.
  SUNLESS_COURT.guards.forEach(([type, x, z, crew], i) => {
    const m = monster(courtGuardId(i), type, x, z, sunlessCourtFloorAt(x, z) ?? SUNLESS_COURT.floor, 'cave');
    if (crew) m.crew = `court${crew}`;
    list.push(m);
  });
  list.push(monster('darkprince_0', 'darkprince', SUNLESS_COURT.nest.x, SUNLESS_COURT.nest.z, SUNLESS_COURT.floor, 'cave'));
  // The two throne instances of the eternal war: the Holy Juggernaut before the Dawn Throne in Dawnspire, the Shadow
  // King before the Shadow Throne in Hellspire. Three halls of their own knights lie before each, and a marshal holds
  // the last. A company (the knights of one hall) falls and returns together.
  for (const hall of THRONE_HALLS) {
    hall.guards.forEach(([type, x, z, crew], i) => {
      const m = monster(hall.guardId(i), type, x, z, hall.floor, 'cave');
      m.crew = `${hall.kind}${crew}`;
      list.push(m);
    });
    list.push(monster(hall.bossId, hall.boss, hall.nest.x, hall.nest.z, hall.floor, 'cave'));
  }
  // Grandiose swims the pool at the end of the Drowned Grotto.
  // Shellscuttlers hold the trail to him.
  tideGuardPosts().forEach(([x, z], i) => list.push(monster(`tidescuttler_${i}`, 'shellscuttler', x, z, TIDE_DEN.floor, 'cave')));
  list.push(monster('grandiose_0', 'grandiose', TIDE_DEN.lair.x, TIDE_DEN.lair.z, TIDE_DEN.water, 'cave'));
  // The overworld packs of both continents: meadow, jungle, coast, desert, forest and ice (server/overworld-posts.js).
  for (const [region, posts] of Object.entries(OVERWORLD_POSTS)) {
    posts.forEach(([type, x, z, y], i) => list.push(monster(`wild_${region}_${type}_${i}`, type, x, z, y, zoneAt(x, z))));
  }
  // Casindora's instances: the Durnhal Deeps, the Falenstine Sewers, the Copperhold Deep Mine and the Blackrock
  // Delve (src/data/casindoraDens.js). Where a den groups its posts, a group falls and returns together.
  for (const den of Object.values(CAS_DENS)) {
    denPosts(den).forEach((p, i) => {
      const m = monster(`${den.kind}_${p.type}_${i}`, p.type, p.x, p.z, casDenFloor(den, p.x, p.z), 'cave');
      if (p.crew) m.crew = `${den.kind}${p.crew}`;
      list.push(m);
    });
  }
  for (const m of list) withRoam(m);
  return list;
}

/**
 * The spots round its post a monster may amble to when no hunter is near (server/roam-spots.js, sampled clear from
 * the built world). A post without any only looks about where it stands.
 */
export function withRoam(m) {
  const spots = roamSpotsFor(ROAM_SPOTS, m.id, m.homeX ?? m.x, m.homeZ ?? m.z);
  if (!spots) return m;
  m.roam = spots;
  m.roamR = Math.max(...spots.map(([x, z]) => Math.hypot(x - (m.homeX ?? m.x), z - (m.homeZ ?? m.z))));
  return m;
}

function node(id, kind, type, x, z, y, zone, respawn) {
  return {
    id, kind, type, x, z, y: y ?? 2, zone,
    ready: true, respawn: respawn ?? NODE_RESPAWN[type] ?? 12, respawnAt: 0,
    ...(NODE_RESPAWN_MAX[type] ? { respawnMax: NODE_RESPAWN_MAX[type] } : {}),
    // A rock's own ore. Its `type` can turn to silver or gold when it grows back (server/world.js tick).
    ...(kind === 'mine' ? { home: type } : {}),
  };
}

function mineRocks() {
  const mine = { x: 98, z: 66 };
  const spots = [
    { type: 'copper', dx: -4.4, dz: -2.6 }, { type: 'copper', dx: -2.2, dz: -3.5 },
    { type: 'copper', dx: -3.2, dz: -0.6 }, { type: 'copper', dx: 3.1, dz: -3.8 },
    { type: 'copper', dx: 4.5, dz: -1.7 }, { type: 'iron', dx: -0.8, dz: 4.4 },
    { type: 'iron', dx: 2.5, dz: 4.1 },
  ];
  const main = spots.map((spot, i) => node(
    `ore_${spot.type}_${i}`, 'mine', spot.type, mine.x + spot.dx, mine.z + spot.dz,
    1, 'Oakhollow', NODE_RESPAWN[spot.type],
  ));
  // Keep every visible mine server-authoritative. IDs use the same stable
  // global indices as addRock() in src/world/gatherSite.js.
  const deepwell = DEEPWELL_SPOTS.map((spot, i) => node(
    `ore_${spot.type}_${DEEPWELL_ORE_BASE + i}`, 'mine', spot.type, DEEPWELL_CENTER.x + spot.dx, DEEPWELL_CENTER.z + spot.dz,
    1.2, 'Deepwell', NODE_RESPAWN[spot.type],
  ));
  const specialOrigins = {
    silverleaf: { x: -432, z: -288, zone: 'Silverleaf' },
    cinderfall: { x: -288, z: -576, zone: 'Cinderfall' },
  };
  const special = SPECIAL_ORE_SITES.flatMap((site) => {
    const o = specialOrigins[site.kind];
    if (!o) return [];
    return site.spots.map(([lx, lz]) => ({ type: site.type, x: o.x + lx, z: o.z + lz, zone: o.zone }));
  });
  const zoned = [
    ...[[106, 96], [109, 99], [112, 95]].map(([dx, dz]) => ({ type: 'titanium', x: -288 + dx, z: -576 + dz, zone: 'Cinderfall' })),
    ...[[112, 36], [115, 39], [110, 41]].map(([dx, dz]) => ({ type: 'platinum', x: 432 + dx, z: -288 + dz, zone: 'Glimmerfrost' })),
    ...special,
  ].map((spot, i) => node(
    `ore_${spot.type}_${80 + i}`, 'mine', spot.type, spot.x, spot.z,
    1, spot.zone, NODE_RESPAWN[spot.type],
  ));
  // The Copperhold Deep Mine: four of every ore, gallery by gallery, the same ids as the client's rocks.
  const deepMine = deepMineOres().map((o) => node(
    `ore_${o.type}_${o.i}`, 'mine', o.type, o.x, o.z,
    casDenFloor(CAS_DENS.mine, o.x, o.z), 'cave', NODE_RESPAWN[o.type],
  ));
  return [...main, ...deepwell, ...zoned, ...deepMine];
}

function groveTrees() {
  const groves = [
    { type: 'birch', x: 50, z: 74, count: 5 },
    { type: 'oak', x: 48, z: 63, count: 4 },
    { type: 'maple', x: 43, z: 54, count: 4 },
  ];
  const offsets = [[0, 0], [3.2, 1.4], [-2.8, 2.6], [2.4, -3.1], [-3.4, -1.8]];
  const out = [];
  for (const grove of groves) {
    for (let i = 0; i < grove.count; i++) {
      const [dx, dz] = offsets[i];
      out.push(node(
        `tree_${grove.type}_${i}`,
        'chop',
        grove.type,
        grove.x + dx,
        grove.z + dz,
        3,
        'Oakhollow',
        NODE_RESPAWN[grove.type],
      ));
    }
  }
  return out;
}

/** Every sheep of the open world (src/data/sheep.js): shorn by one hunter, it is shorn for all until its fleece is back. */
function sheepNodes() {
  return SHEEP_SPOTS.map((s) => node(s.id, 'shear', s.type, s.x, s.z, s.y, zoneAt(s.x, s.z), SHEEP[s.type].respawn));
}

function fishSpots() {
  const lake = [
    { kind: 'net', type: 'shrimp', x: 56.6, z: 98.6 },
    { kind: 'net', type: 'shrimp', x: 60.4, z: 103.4 },
    { kind: 'rod', type: 'trout', x: 51.9, z: 101 },
    { kind: 'rod', type: 'trout', x: 57.6, z: 105.6 },
  ].map((s, i) => node(`fish_lake_${i}`, s.kind, s.type, s.x, s.z, 0.35, 'Oakhollow', NODE_RESPAWN[s.type]));
  const river = [
    { kind: 'net', type: 'pikeminnow', z: 190.5, x: 42.9 },
    { kind: 'rod', type: 'salmon', z: 207.5, x: 41.2 },
    { kind: 'net', type: 'pikeminnow', z: 224.5, x: 42.9 },
    { kind: 'rod', type: 'salmon', z: 241.5, x: 41.2 },
    { kind: 'net', type: 'baitfish', z: 258.5, x: 42.9 },
    { kind: 'rod', type: 'salmon', z: 272.5, x: 41.2 },
  ].map((s, i) => node(`fish_river_${i}`, s.kind, s.type, s.x, s.z, 0.35, 'Southford', NODE_RESPAWN[s.type]));
  const ice = [[87.5, 55.5], [97.5, 57.5]].map(([lx, lz], i) => {
    const spot = node(`fish_ice_${i}`, 'rod', 'pike', 432 + lx + 0.5, -288 + lz + 0.5, 2, 'Glimmerfrost', 12);
    spot.catches = ['pike', 'sturgeon'];
    return spot;
  });
  // Pirate Shore pier: the client places ten spots around its platform.
  const pierX = -288 + 104.5, pierEnd = 288 + 132;
  const seaPositions = [];
  for (const side of [-1, 1]) {
    for (const dz of [-14, -4]) seaPositions.push([pierX + side * 3.5, pierEnd + dz]);
    for (const dz of [3, 8]) seaPositions.push([pierX + side * 7.8, pierEnd + dz]);
  }
  seaPositions.push([pierX - 2.5, pierEnd + 13.2], [pierX + 2.5, pierEnd + 13.2]);
  const sea = seaPositions.map(([x, z], i) => {
    const spot = node(`fish_sea_${i}`, 'rod', 'tuna', x, z, 0, 'Pirate Shore', 15);
    spot.catches = ['tuna', 'stingray', 'tigershark'];
    return spot;
  });
  const charter = CHARTER_FISH_SPOTS.map((s) => {
    const spot = node(s.serverId, s.kind, s.catches[0], s.x, s.z, FISHING_CHARTER.waterY, 'cave', 18);
    spot.catches = [...s.catches];
    spot.tool = s.tool;
    spot.charter = true;
    return spot;
  });
  // Casindora (src/data/casindoraFishing.js): every spot catches only what lives in its water.
  const casindora = CAS_FISH_SPOTS.map((s) => {
    const spot = node(s.id, s.kind, s.catches[0], s.x, s.z, s.y, 'Casindora', NODE_RESPAWN[s.catches[0]] ?? 15);
    spot.catches = [...s.catches];
    return spot;
  });
  // Windward Haven's piers (src/data/windwardFishing.js): one kind of fish to a hole.
  const windward = WINDWARD_FISH_SPOTS.map((s) => {
    const spot = node(s.id, s.kind, s.catches[0], s.x, s.z, s.y, 'Windward Haven', NODE_RESPAWN[s.catches[0]] ?? 15);
    spot.catches = [...s.catches];
    return spot;
  });
  return [...lake, ...river, ...ice, ...sea, ...charter, ...casindora, ...windward];
}

/**
 * A guild-master gathering point (the balance document's `resources.add`) as a World 1 node, or null when its type
 * is not a real ore, tree or fish for that tool. Ids start `res_`, so they never meet a built-in node.
 */
export function resourceNode(row) {
  if (!row || typeof row.id !== 'string' || !row.id.startsWith('res_')) return null;
  const zone = zoneAt(row.x, row.z);
  if (row.kind === 'ore') {
    // Silver and gold deposits are never placed: World 1 grows them from a mined rock above copper.
    if (!ROCKS[row.type]?.ore || ROCKS[row.type].precious) return null;
    return { ...node(row.id, 'mine', row.type, row.x, row.z, row.y ?? 2, zone, NODE_RESPAWN[row.type]), custom: true };
  }
  if (row.kind === 'tree') {
    if (!TREES[row.type]?.log) return null;
    return { ...node(row.id, 'chop', row.type, row.x, row.z, row.y ?? 3, zone, NODE_RESPAWN[row.type] ?? TREES[row.type].respawn), custom: true };
  }
  if (row.kind === 'sheep') {
    if (!SHEEP[row.type]) return null;
    return { ...node(row.id, 'shear', row.type, row.x, row.z, row.y ?? 3, zone, SHEEP[row.type].respawn), custom: true };
  }
  if (row.kind === 'fish') {
    const tool = row.tool === 'net' ? 'net' : row.tool === 'rod' ? 'rod' : '';
    const catches = (row.catches || []).filter((id) => FISH[id]?.tool === tool);
    if (!tool || !catches.length) return null;
    const spot = node(row.id, tool, catches[0], row.x, row.z, row.y ?? 0.35, zone, NODE_RESPAWN[catches[0]] ?? 15);
    spot.catches = catches;
    spot.custom = true;
    return spot;
  }
  return null;
}

/**
 * The built-in gathering nodes minus `edits.remove`, plus `edits.add` (each made by resourceNode). World 1 rebuilds
 * its list from this on every balance change (server/world.js reconcileResources).
 */
export function applyResourceEdits(base, edits) {
  const drop = new Set(edits?.remove || []);
  const out = (base || []).filter((n) => !drop.has(n.id));
  const ids = new Set(out.map((n) => n.id));
  for (const row of edits?.add || []) {
    if (ids.has(row.id)) continue;
    const made = resourceNode(row);
    if (!made) continue;
    ids.add(made.id);
    out.push(made);
  }
  return out;
}

export function createNodes() {
  return [...mineRocks(), ...groveTrees(), ...fishSpots(), ...sheepNodes()];
}

/**
 * Resolve a server-owned node to the only reward it may grant. Keeping this
 * mapping server-side prevents a client from choosing an arbitrary inventory
 * id while still allowing the shared node list to remain compact.
 */
export function gatherYield(node, requestedType = null) {
  if (!node || typeof node !== 'object') return null;
  if (node.kind === 'mine') {
    const rock = ROCKS[node.type];
    return rock?.ore ? { skill: 'mining', id: rock.ore, amount: 1, xp: Number(rock.xp) || 0 } : null;
  }
  if (node.kind === 'chop') {
    const tree = TREES[node.type];
    return tree?.log ? { skill: 'woodcutting', id: tree.log, amount: 1, xp: Number(tree.xp) || 0 } : null;
  }
  if (node.kind === 'shear') {
    const sheep = SHEEP[node.type];
    return sheep ? { skill: 'weaving', id: fleeceId(sheep.id), amount: 1, xp: Number(sheep.xp) || 0 } : null;
  }
  if (node.kind === 'net' || node.kind === 'rod') {
    const fish = FISH[requestedType || node.type];
    if (requestedType && !(node.catches || [node.type]).includes(requestedType)) return null;
    if (fish && fish.tool === node.kind) {
      return { skill: 'fishing', id: fish.id, amount: 1, xp: Number(fish.xp) || 0 };
    }
  }
  return null;
}
