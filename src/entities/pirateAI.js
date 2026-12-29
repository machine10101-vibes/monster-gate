import { kneeLift } from './limbJoints.js';
import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { PIRATE_TIMES, CURSED_TIMES, S } from '../data/pirates.js';
import { GUARD, HIP_Y, STAFF_PITCH } from './pirates.js';
import { buildCursedPirate } from './cursedPirate.js';
import { buildCorsair } from './corsair.js';
import { buildGunner } from './gunner.js';
import { buildPirate } from './pirate.js';
import { fallMan, poseMan } from './man.js';
import { buildSunlessBlade } from './sunlessBlade.js';
import { buildDrownedPirate } from './drownedPirate.js';
import { buildFirstMate } from './firstMate.js';
import { FEL_BOLT, felBoltMs } from '../data/orcWarband.js';
import { GUNNER_SHOT } from '../data/pirateKing.js';
import { buildSunlessGuard } from './sunlessGuard.js';
import { buildSunlessHexer } from './sunlessHexer.js';
import { HEX_BOLT, NOCT } from '../data/darkPrince.js';
import { EMBER, IRON_BOLT } from '../data/blackRock.js';
import { buildArbalest } from './arbalest.js';
import { buildSlagmaster } from './slagmaster.js';
import { buildCinderThrall } from './cinderThrall.js';
import { buildEmberCaster } from './emberCaster.js';
import { buildFlamecaller } from './flamecaller.js';
import { buildFurnaceWarden } from './furnaceWarden.js';
import { buildCyclopsBrute } from './cyclopsBrute.js';
import { buildCyclopsHurler } from './cyclopsHurler.js';
import { buildHerdmaster } from './herdmaster.js';
import { buildStoneSeer } from './stoneSeer.js';
import { buildIronbreaker } from './ironbreaker.js';
import { HURLED_ROCK, OGRE } from '../data/cyclopsKing.js';
import { EMBER_BOLT, MAGMA } from '../data/magmaLord.js';
import { HELL, HELL_BOLT } from '../data/pitTyrant.js';
import { SUN, TOMB_BOLT } from '../data/greatSphinx.js';
import { BLOOD, BLOOD_BOLT, BRASS, GRAND_MOBS, STAR_BOLT } from '../data/grandBosses.js';
import { buildCastleHalberd } from './giantModel.js';
import { buildBrassSentinel } from './grand/mobs/brassSentinel.js';
import { buildPaleFootman } from './grand/mobs/footman.js';
import { buildRedHandmaid } from './grand/mobs/handmaid.js';
import { buildSpringwinder } from './grand/mobs/springwinder.js';
import { buildStarReader } from './grand/mobs/starReader.js';
import { buildTombJackal } from './tombJackal.js';
import { buildEmbalmer } from './embalmer.js';
import { buildSunVizier } from './sunVizier.js';
import { buildHellcaller } from './hellcaller.js';
import { buildRavager } from './ravager.js';
import { buildChainWarden } from './chainWarden.js';
import { BROOD, COURT, COURT_BOLT, GREAT_CASTERS, GREAT_MOBS } from '../data/greatMobs.js';
import { buildBloodAcolyte } from './bloodAcolyte.js';
import { buildGraveHusk } from './graveHusk.js';
import { buildCourtThrall } from './courtThrall.js';
import { buildHiveGuard } from './hiveGuard.js';
import { buildMothCaller } from './mothCaller.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { castPose, swingPose } from './strokes.js';
import { scatter, shock, spray } from './impactFx.js';

/**
 * The Pirate and the Cursed Pirate: brains and body language.
 *
 * Pirate (cutlass)
 *   Overhead Chop  raises the cutlass behind the head and brings it straight down
 *   Side Slash     a fast backhand sweep across the body
 *   Lunge          drops low, then dashes in with the point out; open to a counter while it recovers
 *   Staggers if struck while winding up. Circles at cutlass range between attacks.
 * Cursed Pirate (bloody cutlass)
 *   Grave Combo    two slashes (three once the curse stirs), each leaving a green afterimage of the blade
 *   Grave Smash    a two-handed chop that sends a ring of cursed light out around him
 *   Relentless, rarely staggers, and fights faster below half health.
 *
 * The crew of Blacktide Cove fight the same way: the Blacktide Corsair and First Mate Ironjaw as pirates, the
 * Drowned Deckhand as a cursed one (its light is the cold blue of deep water, not grave green).
 * Blacktide Gunner (flintlock pistol)
 *   Pistol Shot    stands off, levels the pistol down a marked line, and fires; a step off the line dodges the ball
 *
 * The dark elves of the Sunless Court fight on the same rig: the Sunless Blade as a corsair, the Shadowguard as
 * the First Mate, and the Sunless Hexer as a gunner whose shot is a bolt of shadow thrown from the left hand.
 *
 * The giants of the Titan's Fold and the cinderkin of the Emberdeep fight on it too (src/entities/giantModel.js):
 * the One-Eyed Brute and the Cinder Thrall (a body of its own, src/entities/cinderThrall.js) as corsairs, Brakk the Herdmaster (src/entities/herdmaster.js) and Skorr the Furnace Warden as the
 * First Mate, and the One-Eyed Hurler (a body of his own, src/entities/cyclopsHurler.js), Mogra the Stone-Seer (hers, src/entities/stoneSeer.js), the Ember Caster and Ashara the Flamecaller as gunners
 * whose shot is a boulder or a bolt of fire thrown from the hand. So do the demons of Hellmaw and the dead guard of
 * the Tomb of Riddles: the Ravager and the Tomb Jackal as corsairs, Krazhul the Chain-Warden as the First Mate, and the
 * Hellcaller, the Embalmer and Horemkhu the Sun-Vizier as gunners. The guards of the two great instances
 * (src/data/greatMobs.js) are the last of them: the Court Thrall, the Gravehusk and the Hive Guard as corsairs, the Blood
 * Acolyte and the Moth-Caller as gunners.
 *
 * Solo, `think` runs them. On World 1 the server runs them and sends `windup` and `attack`, which
 * src/entities/serverAnim.js turns into one of the attacks above; `serverState` then shows the stroke.
 */
const TAU = Math.PI * 2;
const GHOST = [0x6aff9a, 0xb8ffd0, 0x3ad87a];
const DEEP = [0x6ae8ff, 0xb8f4ff, 0x3ab8d8];
const BONES = [0xd9cfb4, 0xe6dcc2, 0xa09474, 0x6aff9a];

/** Those of the two great instances who go on two legs; the Silkling is src/entities/silklingAI.js. */
const GREAT_GUARDS = Object.keys(GREAT_MOBS).filter((t) => GREAT_MOBS[t].kind !== 'crawler');

/** The poses here keep the blow's own time (src/entities/strokes.js): Monster.animate need not show them ahead of it. */
export const LEAD = 0;
/** The guards of the two great instances who have a body and a way of moving of their own. */
const REMADE = { courtthrall: buildCourtThrall, bloodacolyte: buildBloodAcolyte, gravehusk: buildGraveHusk, hiveguard: buildHiveGuard, mothcaller: buildMothCaller };
export const TYPES = new Set(['pirate', 'cursedpirate', 'corsair', 'drownedpirate', 'gunner', 'firstmate', 'darkelfblade', 'darkelfhexer', 'shadowguard', 'darkdwarfaxe', 'darkdwarfbolt', 'slagmaster', 'cyclopsbrute', 'cyclopshurler', 'herdmaster', 'stoneseer', 'cinderthrall', 'embercaster', 'furnacewarden', 'flamecaller', 'hellbrute', 'hellcaller', 'chainwarden', 'tombjackal', 'embalmer', 'sunvizier', 'brasssentinel', 'starreader', 'springwinder', 'palefootman', 'redhandmaid', 'castlehalberd', ...GREAT_GUARDS]);
/** Those who stand off and shoot down a marked line: the gunner's pistol, the hexer's bolt of shadow, the arbalest's crossbow, a giant's boulder, a cinderkin's fire, a demon's burning skull, the tomb's scarabs and its noon, a star, a drop of blood. */
const SHOOTERS = new Set(['gunner', 'darkelfhexer', 'darkdwarfbolt', 'cyclopshurler', 'stoneseer', 'embercaster', 'flamecaller', 'hellcaller', 'embalmer', 'sunvizier', 'starreader', 'redhandmaid', ...GREAT_CASTERS]);
/** The dark elves: their steel leaves violet light, not gold. */
const ELVES = new Set(['darkelfblade', 'darkelfhexer', 'shadowguard']);
/** The dark dwarfs: their iron leaves the light of the forge. */
const DWARFS = new Set(['darkdwarfaxe', 'darkdwarfbolt', 'slagmaster']);
/** The one-eyed giants: their clubs leave dust, not light. */
const GIANTS = new Set(['cyclopsbrute', 'cyclopshurler', 'herdmaster', 'stoneseer']);
/** The cinderkin: everything they swing trails fire. */
const CINDERKIN = new Set(['cinderthrall', 'embercaster', 'furnacewarden', 'flamecaller']);
/** The demons of Hellmaw and the dead guard of the Tomb of Riddles: blood-red fire, and gold. */
const DEMONS = new Set(['hellbrute', 'hellcaller', 'chainwarden']);
const ENTOMBED = new Set(['tombjackal', 'embalmer', 'sunvizier']);
/** The guards of the Starfall Orrery and of Castle Sangrave: starlight off brass, and blood off silver. */
const ORRERY = new Set(['brasssentinel', 'starreader', 'springwinder']);
const CASTLE = new Set(['palefootman', 'redhandmaid', 'castlehalberd']);
/** What each shooter throws, and the line it marks first. */
const SHOT = {
  darkelfhexer: ['hexbolt', HEX_BOLT], darkdwarfbolt: ['ironbolt', IRON_BOLT],
  cyclopshurler: ['hurledrock', HURLED_ROCK], stoneseer: ['seeingstone', HURLED_ROCK],
  embercaster: ['emberbolt', EMBER_BOLT], flamecaller: ['sunbolt', EMBER_BOLT],
  hellcaller: ['skullbolt', HELL_BOLT], embalmer: ['scarabbolt', TOMB_BOLT], sunvizier: ['noonlance', TOMB_BOLT],
  bloodacolyte: ['bloodbolt', COURT_BOLT], mothcaller: ['mothbolt', COURT_BOLT],
  starreader: ['starbolt', STAR_BOLT], redhandmaid: ['blooddrop', BLOOD_BOLT],
};
/** What src/data/grandBosses.js says of one of the guards of the two great halls. */
const guard = (type, build) => {
  const { name, level, hp, radius, speed, dmg, aggro } = GRAND_MOBS[type];
  return { name, hp, radius, speed, dmg, gold: [Math.round(level * 1.5), Math.round(level * 2.1)], aggro, build };
};

export const DEFS = {
  pirate: { name: 'Pirate', hp: 70, radius: 0.6, speed: 3.0, dmg: 4, gold: [20, 40], aggro: 14, build: buildPirate },
  cursedpirate: { name: 'Cursed Pirate', hp: 110, radius: 0.6, speed: 3.1, dmg: 6, gold: [45, 70], aggro: 15, build: buildCursedPirate },
  corsair: { name: 'Blacktide Corsair', hp: 440, radius: 0.65, speed: 3.6, dmg: 6, gold: [90, 140], aggro: 15, build: buildCorsair },
  drownedpirate: { name: 'Drowned Deckhand', hp: 520, radius: 0.66, speed: 3.3, dmg: 7, gold: [110, 160], aggro: 15, build: buildDrownedPirate },
  gunner: { name: 'Blacktide Gunner', hp: 360, radius: 0.63, speed: 3.3, dmg: 7, gold: [100, 150], aggro: 16, build: buildGunner },
  firstmate: { name: 'First Mate Ironjaw', hp: 1500, radius: 0.85, speed: 3.4, dmg: 10, gold: [400, 600], aggro: 17, build: buildFirstMate },
  darkelfblade: { name: 'Sunless Blade', hp: 480, radius: 0.65, speed: 3.7, dmg: 7, gold: [100, 150], aggro: 15, build: buildSunlessBlade },
  darkelfhexer: { name: 'Sunless Hexer', hp: 390, radius: 0.63, speed: 3.3, dmg: 8, gold: [110, 160], aggro: 16, build: buildSunlessHexer },
  shadowguard: { name: 'Vael, the Shadowguard', hp: 1700, radius: 0.85, speed: 3.5, dmg: 11, gold: [450, 650], aggro: 17, build: buildSunlessGuard },
  // The dark dwarfs of the Blackrock Delve (level 72 and up): slower than elves, and harder to put down.
  darkdwarfaxe: { name: 'Blackrock Ironbreaker', hp: 560, radius: 0.7, speed: 3.2, dmg: 8, gold: [115, 170], aggro: 15, build: buildIronbreaker },
  darkdwarfbolt: { name: 'Blackrock Arbalest', hp: 420, radius: 0.68, speed: 3.0, dmg: 9, gold: [125, 180], aggro: 16, build: buildArbalest },
  slagmaster: { name: 'Gorrim, the Slagmaster', hp: 1900, radius: 0.95, speed: 3.1, dmg: 12, gold: [500, 700], aggro: 17, build: buildSlagmaster },
  cyclopsbrute: { name: 'One-Eyed Brute', hp: 680, radius: 1.25, speed: 3.3, dmg: 9, gold: [140, 200], aggro: 16, build: buildCyclopsBrute },
  cyclopshurler: { name: 'One-Eyed Hurler', hp: 520, radius: 1.1, speed: 3.0, dmg: 10, gold: [150, 210], aggro: 17, build: buildCyclopsHurler },
  herdmaster: { name: 'Brakk, the Herdmaster', hp: 2200, radius: 1.6, speed: 3.4, dmg: 13, gold: [600, 820], aggro: 18, build: buildHerdmaster },
  stoneseer: { name: 'Mogra, the Stone-Seer', hp: 2400, radius: 1.45, speed: 3.0, dmg: 13, gold: [640, 860], aggro: 19, build: buildStoneSeer },
  cinderthrall: { name: 'Cinder Thrall', hp: 780, radius: 1.05, speed: 3.4, dmg: 10, gold: [165, 230], aggro: 16, build: buildCinderThrall },
  embercaster: { name: 'Ember Caster', hp: 600, radius: 0.95, speed: 3.0, dmg: 11, gold: [175, 240], aggro: 17, build: buildEmberCaster },
  furnacewarden: { name: 'Skorr, the Furnace Warden', hp: 2600, radius: 1.55, speed: 3.3, dmg: 14, gold: [700, 940], aggro: 18, build: buildFurnaceWarden },
  flamecaller: { name: 'Ashara, the Flamecaller', hp: 2800, radius: 1.2, speed: 3.0, dmg: 14, gold: [740, 980], aggro: 19, build: buildFlamecaller },
  // The demons of Hellmaw and the dead guard of the Tomb of Riddles (level 97 and up).
  hellbrute: { name: 'Hellmaw Ravager', hp: 900, radius: 1.2, speed: 3.5, dmg: 11, gold: [190, 260], aggro: 16, build: buildRavager },
  hellcaller: { name: 'Hellcaller', hp: 700, radius: 1, speed: 3.0, dmg: 12, gold: [200, 275], aggro: 17, build: buildHellcaller },
  chainwarden: { name: 'Krazhul, the Chain-Warden', hp: 3200, radius: 1.6, speed: 3.4, dmg: 15, gold: [820, 1100], aggro: 19, build: buildChainWarden },
  tombjackal: { name: 'Tomb Jackal', hp: 840, radius: 1, speed: 3.9, dmg: 11, gold: [180, 250], aggro: 16, build: buildTombJackal },
  embalmer: { name: 'The Embalmer', hp: 650, radius: 0.95, speed: 3.0, dmg: 12, gold: [190, 260], aggro: 17, build: buildEmbalmer },
  sunvizier: { name: 'Horemkhu, the Sun-Vizier', hp: 3000, radius: 1.25, speed: 3.1, dmg: 15, gold: [780, 1040], aggro: 19, build: buildSunVizier },
  ...Object.fromEntries(GREAT_GUARDS.map((t) => { const { name, hp, radius, speed, dmg, gold, aggro } = GREAT_MOBS[t]; return [t, { name, hp, radius, speed, dmg, gold, aggro, build: REMADE[t] }]; })),
  // The guards of the Starfall Orrery and Castle Sangrave (level 108 and up).
  brasssentinel: guard('brasssentinel', buildBrassSentinel),
  starreader: guard('starreader', buildStarReader),
  springwinder: guard('springwinder', buildSpringwinder),
  palefootman: guard('palefootman', buildPaleFootman),
  redhandmaid: guard('redhandmaid', buildRedHandmaid),
  castlehalberd: guard('castlehalberd', buildCastleHalberd),
};

export const FX = {
  pirate: {
    spark: [0xfff2c0, 0xffb347, 0xffffff],
    burst: [0xc9967a, 0xff5a46, 0xffffff],
    death: [0x2a3f78, 0xd4b050, 0xc9967a, 0xffffff],
    tele: 0xffd23f,
    accel: 10,
    accelFn: (m) => (m.state === 'dash' ? 30 : m.state.startsWith('strike') ? 16 : 10),
    knock: 2.2,
    stun: 0.3,
    plateY: 2.1,
    deathDur: 1.7,
    heavy: false,
    rage: false,
  },
  cursedpirate: {
    spark: [0xe6f9d0, 0x6aff9a, 0xffffff],
    burst: [0xd8cdb0, 0x3aff7a, 0xffffff],
    death: [0xd9cfb4, 0x6aff9a, 0xb8ffd0, 0x3ad87a],
    tele: 0x3aff7a,
    accel: 9,
    accelFn: (m) => (m.state.startsWith('strike') ? 12 : 9),
    knock: 3.4,
    stun: 0.2,
    plateY: 2.1,
    deathDur: 2.6,
    heavy: true,
    rage: true,
    rageText: 'The Curse Stirs!',
    noLift: true,
    slowmo: true,
  },
};
FX.corsair = { ...FX.pirate, spark: [0xffe0c0, 0xff6a4a, 0xffffff], burst: [0x2c2c36, 0xc21f27, 0xffffff], death: [0x24242c, 0xc21f27, 0x967a42, 0xffffff], tele: 0xff5a3a, plateY: 2.25 };
FX.gunner = { ...FX.pirate, spark: [0xfff0c0, 0xffb040, 0xffffff], burst: [0x4e515a, 0xdcae2c, 0xffffff], death: [0x44464e, 0xdcae2c, 0xa88838, 0xffffff], tele: 0xffb040, plateY: 2.2 };
FX.firstmate = { ...FX.pirate, spark: [0xe6f0ff, 0x8ab4e0, 0xffffff], burst: [0x1d3d5c, 0xc0c8d2, 0xffffff], death: [0x17324c, 0xa8b0ba, 0xe6e6ea, 0xffffff], tele: 0xff5a3a, plateY: 2.95, heavy: true };
FX.darkelfblade = { ...FX.pirate, spark: [0xf0e4ff, 0xb06aff, 0xffffff], burst: [0x2a2246, 0x7e34cc, 0xffffff], death: [0x221b3a, 0x7e34cc, 0xbcc2d6, 0xffffff], tele: 0xb06aff, plateY: 2.5 };
FX.darkelfhexer = { ...FX.pirate, spark: [0xf0e4ff, 0xb06aff, 0xffffff], burst: [0x421c5e, 0xb06aff, 0xffffff], death: [0x381650, 0xb06aff, 0xccd0e2, 0xffffff], tele: 0xb06aff, plateY: 2.7 };
FX.shadowguard = { ...FX.pirate, spark: [0xf0e4ff, 0x9c6aff, 0xffffff], burst: [0x1d1a26, 0x989eb0, 0xffffff], death: [0x17151e, 0x989eb0, 0xb06aff, 0xffffff], tele: 0xb06aff, plateY: 3.55, heavy: true, deathDur: 2.4 };
FX.darkdwarfaxe = { ...FX.pirate, spark: [0xffe8b0, 0xff7a1a, 0xffffff], burst: [0x2a2727, 0x54565e, 0xff7a1a], death: [0x232020, 0x54565e, 0xff7a1a, 0xffffff], tele: 0xff7a1a, plateY: 1.95 };
FX.darkdwarfbolt = { ...FX.pirate, spark: [0xffe8b0, 0xff7a1a, 0xffffff], burst: [0x3c3026, 0x54565e, 0xff7a1a], death: [0x332820, 0x54565e, 0xff7a1a, 0xffffff], tele: 0xff7a1a, plateY: 1.9 };
FX.slagmaster = { ...FX.pirate, spark: [0xffe8b0, 0xff7a1a, 0xffffff], burst: [0x201d1d, 0x80592a, 0xff962e], death: [0x1a1717, 0x80592a, 0xff7a1a, 0xffffff], tele: 0xff7a1a, plateY: 2.5, heavy: true };
const DUST_FX = { spark: [0xf2e6cc, OGRE.dust, 0xffffff], tele: 0xffb347 };
FX.cyclopsbrute = { ...FX.pirate, ...DUST_FX, burst: [OGRE.skin, OGRE.hide, OGRE.bone], death: [OGRE.skinDeep, OGRE.hide, OGRE.bone, 0xffffff], plateY: 4.75, heavy: true };
FX.cyclopshurler = { ...FX.pirate, ...DUST_FX, burst: [OGRE.skin, OGRE.rock, OGRE.bone], death: [OGRE.skinDeep, OGRE.rock, OGRE.bone, 0xffffff], plateY: 4.45, heavy: true };
FX.herdmaster = { ...FX.pirate, ...DUST_FX, burst: [OGRE.skin, OGRE.bone, 0xf0e8d0], death: [OGRE.skinDeep, OGRE.bone, 0xf0e8d0, 0xffffff], plateY: 6.3, heavy: true };
FX.stoneseer = { ...FX.pirate, spark: [OGRE.eyeHi, OGRE.eye, 0xffffff], burst: [OGRE.rock, OGRE.rockHi, OGRE.eye], death: [OGRE.rockDeep, OGRE.rock, OGRE.eye, 0xffffff], tele: OGRE.eye, plateY: 6.35, heavy: true };
const FIRE_FX = { spark: [MAGMA.white, MAGMA.fire, 0xffffff], tele: MAGMA.fire };
FX.cinderthrall = { ...FX.pirate, ...FIRE_FX, burst: [MAGMA.crust, MAGMA.crustHi, MAGMA.fire], death: [MAGMA.crustDeep, MAGMA.crustHi, MAGMA.fire, MAGMA.fireHi], plateY: 4.1, heavy: true };
FX.embercaster = { ...FX.pirate, ...FIRE_FX, burst: [MAGMA.crust, MAGMA.fire, MAGMA.fireHi], death: [MAGMA.crustDeep, MAGMA.fire, MAGMA.fireHi, MAGMA.white], plateY: 4.9, heavy: true };
FX.furnacewarden = { ...FX.pirate, ...FIRE_FX, burst: [MAGMA.crust, 0x54565e, MAGMA.fire], death: [MAGMA.crustDeep, 0x54565e, MAGMA.fire, MAGMA.fireHi], plateY: 6.6, heavy: true };
FX.flamecaller = { ...FX.pirate, ...FIRE_FX, burst: [MAGMA.ash, MAGMA.fire, MAGMA.white], death: [MAGMA.ash, MAGMA.fire, MAGMA.fireHi, MAGMA.white], plateY: 7.1, heavy: true };
const HELL_FX = { spark: [HELL.white, HELL.fire, 0xffffff], tele: HELL.fire, heavy: true };
FX.hellbrute = { ...FX.pirate, ...HELL_FX, burst: [HELL.hide, HELL.hideHi, HELL.fire], death: [HELL.hideDeep, HELL.hide, HELL.iron, HELL.fireHi], plateY: 4.7 };
FX.hellcaller = { ...FX.pirate, ...HELL_FX, burst: [HELL.hide, HELL.bone, HELL.fire], death: [HELL.hideDeep, HELL.bone, HELL.fire, HELL.fireHi], plateY: 4.9 };
FX.chainwarden = { ...FX.pirate, ...HELL_FX, burst: [HELL.hide, HELL.ironHi, HELL.fire], death: [HELL.hideDeep, HELL.ironHi, HELL.fire, HELL.fireHi], plateY: 7.2 };
const TOMB_FX = { spark: [SUN.white, SUN.sun, 0xffffff], tele: SUN.sun, heavy: true };
FX.tombjackal = { ...FX.pirate, ...TOMB_FX, burst: [SUN.jackal, SUN.gold, SUN.linen], death: [SUN.jackal, SUN.gold, SUN.lapis, SUN.linen], plateY: 4.9 };
FX.embalmer = { ...FX.pirate, ...TOMB_FX, burst: [SUN.linen, SUN.linenDeep, SUN.gold], death: [SUN.linenDeep, SUN.linen, SUN.gold, SUN.sand], plateY: 4.2 };
FX.sunvizier = { ...FX.pirate, ...TOMB_FX, burst: [SUN.linen, SUN.gold, SUN.lapis], death: [SUN.linen, SUN.gold, SUN.lapis, SUN.sunHi], plateY: 7.4 };
const COURT_FX = { ...FX.pirate, spark: [COURT.white, COURT.blood, 0xffffff], tele: COURT.blood, heavy: true };
const BROOD_FX = { ...FX.pirate, spark: [BROOD.violetHi, BROOD.silver, 0xffffff], tele: BROOD.violet, heavy: true };
FX.courtthrall = { ...COURT_FX, burst: [COURT.plate, COURT.plateHi, COURT.clothHi], death: [COURT.plateDeep, COURT.plateHi, COURT.clothHi, COURT.blood], plateY: GREAT_MOBS.courtthrall.plateY };
FX.bloodacolyte = { ...COURT_FX, burst: [COURT.cloth, COURT.clothHi, COURT.blood], death: [COURT.cloth, COURT.clothHi, COURT.trim, COURT.bloodHi], plateY: GREAT_MOBS.bloodacolyte.plateY };
FX.gravehusk = { ...COURT_FX, burst: [COURT.fleshDeep, COURT.bone, COURT.earth], death: [COURT.earth, COURT.bone, COURT.fleshDeep, COURT.soul], plateY: GREAT_MOBS.gravehusk.plateY };
FX.hiveguard = { ...BROOD_FX, burst: [BROOD.chitin, BROOD.chitinHi, BROOD.amber], death: [BROOD.chitinDeep, BROOD.chitinHi, BROOD.amber, BROOD.venom], plateY: GREAT_MOBS.hiveguard.plateY };
FX.mothcaller = { ...BROOD_FX, burst: [BROOD.silkDeep, BROOD.silk, BROOD.moon], death: [BROOD.silkDeep, BROOD.silk, BROOD.moon, 0xffffff], plateY: GREAT_MOBS.mothcaller.plateY };
const STAR_FX = { spark: [BRASS.starHi, BRASS.star, 0xffffff], tele: BRASS.star };
FX.brasssentinel = { ...FX.pirate, ...STAR_FX, burst: [BRASS.brass, BRASS.brassHi, BRASS.star], death: [BRASS.brass, BRASS.brassHi, BRASS.night, BRASS.star], plateY: 4.9 };
FX.starreader = { ...FX.pirate, ...STAR_FX, burst: [BRASS.night, BRASS.nightHi, BRASS.star], death: [BRASS.nightDeep, BRASS.night, BRASS.star, BRASS.starHi], plateY: 3.5 };
FX.springwinder = { ...FX.pirate, ...STAR_FX, burst: [BRASS.brass, BRASS.steel, BRASS.gold], death: [BRASS.brassDeep, BRASS.brass, BRASS.night, BRASS.sun], plateY: 4.5, heavy: true };
const BLOOD_FX = { spark: [BLOOD.white, BLOOD.bloodHi, 0xffffff], tele: BLOOD.blood };
FX.palefootman = { ...FX.pirate, ...BLOOD_FX, burst: [BLOOD.wine, BLOOD.silverHi, BLOOD.blood], death: [BLOOD.wine, BLOOD.silver, BLOOD.pale, BLOOD.blood], plateY: 3.7 };
FX.redhandmaid = { ...FX.pirate, ...BLOOD_FX, burst: [BLOOD.cloth, BLOOD.pale, BLOOD.blood], death: [BLOOD.black, BLOOD.pale, BLOOD.blood, BLOOD.bloodDeep], plateY: 3.1 };
FX.castlehalberd = { ...FX.pirate, ...BLOOD_FX, burst: [BLOOD.black, BLOOD.silver, BLOOD.blood], death: [BLOOD.black, BLOOD.silverDeep, BLOOD.wine, BLOOD.blood], plateY: 4.2, heavy: true };
FX.drownedpirate = {
  ...FX.cursedpirate,
  spark: [0xd0f6ff, 0x6ae8ff, 0xffffff],
  burst: [0xa6b8a8, 0x3ab8d8, 0xffffff],
  death: [0xa6b8a8, 0x6ae8ff, 0xb8f4ff, 0x285650],
  tele: 0x3ad0f0,
  plateY: 2.3,
  rageText: 'The Tide Takes Hold!',
};

const PIRATE_WIND = new Set(['windO', 'windS', 'windL', 'windP']);
const PIRATE_BUSY = new Set(['strikeO', 'strikeS', 'strikeP', 'dash', 'recover']);
/** The pistol: how long the gunner aims and how long the shot holds, on the clock World 1 runs it by. */
const PISTOL = { wind: FEL_BOLT.windMs / 1000, strike: FEL_BOLT.releaseMs / 1000, rest: FEL_BOLT.restMs / 1000 };
const CURSED_WIND = new Set(['windC', 'windG']);
const CURSED_BUSY = new Set(['strikeC1', 'linkC1', 'strikeC2', 'linkC2', 'strikeC3', 'strikeG', 'recover']);

const rageOf = (m) => (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 1.3 : 1);
const isCursed = (m) => m.type === 'cursedpirate' || m.type === 'drownedpirate';
/** The light a dead pirate burns with: grave green, or the blue of deep water for the drowned. */
const ghostOf = (m) => (m.type === 'drownedpirate' ? DEEP : GHOST);
const glowOf = (m) => (m.type === 'drownedpirate' ? 0x3ad0f0 : 0x3aff7a);

export function busy(m) {
  if (isCursed(m)) return CURSED_BUSY.has(m.state) || (rageOf(m) > 1 && CURSED_WIND.has(m.state));
  return PIRATE_BUSY.has(m.state);
}

export const holdsWarn = (m) => PIRATE_WIND.has(m.state) || CURSED_WIND.has(m.state);

function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
const turn = (m, to, rate, dt) => {
  m.yaw += clamp(angDiff(m.yaw, to), -rate * dt, rate * dt);
};

function pirateDur(state) {
  const t = PIRATE_TIMES;
  return { windO: t.overhead.wind, strikeO: t.overhead.strike, windS: t.side.wind, strikeS: t.side.strike, windL: t.lunge.wind, dash: t.lunge.dash, windP: PISTOL.wind, strikeP: PISTOL.strike }[state];
}
function cursedDur(m, state) {
  const c = CURSED_TIMES;
  const r = rageOf(m);
  const d = { windC: c.combo.wind, strikeC1: c.combo.strike1, linkC1: c.combo.link, strikeC2: c.combo.strike2, linkC2: c.combo.link * 0.8, strikeC3: c.combo.strike2 * 1.1, windG: c.smash.wind, strikeG: c.smash.strike }[state] || 0.5;
  return CURSED_WIND.has(state) ? d / r : state.startsWith('link') ? d / r : d;
}

function lateral(m, P, fromX, fromZ) {
  const dx = P.pos.x - fromX;
  const dz = P.pos.z - fromZ;
  const s = Math.sin(m.yaw);
  const c = Math.cos(m.yaw);
  return { along: dx * s + dz * c, perp: Math.abs(dx * c - dz * s), dist: Math.hypot(dx, dz), ang: Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) };
}
const reachable = (m, P) => !P.dead && P.pos.y < m.y + 2.6;

function hurtLine(m, P, reach, half, dmg, knock, cols) {
  if (!reachable(m, P)) return false;
  const l = lateral(m, P, m.x, m.z);
  if (l.along < -0.3 || l.along > reach || l.perp > half) return false;
  return landed(m, P, dmg, knock, cols);
}
function hurtArc(m, P, reach, arc, dmg, knock, cols) {
  if (!reachable(m, P)) return false;
  const l = lateral(m, P, m.x, m.z);
  if (l.dist > reach || l.ang > arc) return false;
  return landed(m, P, dmg, knock, cols);
}
function landed(m, P, dmg, knock, cols) {
  if (!P.hurt(dmg, m.x, m.z, knock)) return false;
  m.game.fx.burst(P.pos.x, P.pos.y + 1.1, P.pos.z, cols, 10, 3.4, 0.09, 0.4);
  return true;
}

function pickOrbit(m) {
  m.orbitT = 1.2 + Math.random() * 2.2;
  if (Math.random() < 0.5) m.orbitDir = -(m.orbitDir || 1);
  m.orbitDir = m.orbitDir || 1;
}

function patrol(m, dt, speed) {
  m.pauseT = (m.pauseT ?? Math.random() * 2) - dt;
  if (m.pauseT > 0) return [0, 0];
  if (!m.target) {
    const a = Math.random() * TAU;
    const r = 2 + Math.random() * 5;
    m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
  }
  const tx = m.target.x - m.x;
  const tz = m.target.z - m.z;
  const td = Math.hypot(tx, tz);
  m.patrolT = (m.patrolT || 0) + dt;
  if (td > 0.7 && m.patrolT < 6) {
    turn(m, Math.atan2(tx, tz), 3, dt);
    return [(tx / td) * speed, (tz / td) * speed];
  }
  m.pauseT = 1.6 + Math.random() * 3;
  m.patrolT = 0;
  m.target = null;
  return [0, 0];
}

/* ------------------------------------------------------------------ */
/* Ghost afterimages                                                    */
/* ------------------------------------------------------------------ */
const _mat4 = new THREE.Matrix4();
export function ghostBlade(m, color = 0x4dff8a, life = 0.28, opacity = 0.55) {
  const sword = m.model.parts.sword;
  const g = m.game;
  if (!sword || !g?.scene || !g.vfx?.add) return;
  sword.updateWorldMatrix(true, true);
  const meshes = [];
  sword.traverse((o) => o.isMesh && meshes.push(o));
  const grp = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const src of meshes) {
    const c = new THREE.Mesh(src.geometry, mat);
    c.matrixAutoUpdate = false;
    _mat4.copy(src.matrixWorld);
    c.matrix.copy(_mat4);
    c.frustumCulled = false;
    grp.add(c);
  }
  g.scene.add(grp);
  // It fades on the game's own clock, like everything else that is drawn.
  g.vfx.add({
    update() {
      const k = this.t / life;
      if (k >= 1) return false;
      mat.opacity = opacity * (1 - k) ** 1.4;
      return true;
    },
    dispose() {
      g.scene.remove(grp);
      mat.dispose();
    },
  });
}

/* ------------------------------------------------------------------ */
/* Pirate brain                                                         */
/* ------------------------------------------------------------------ */
function beginPirate(m, atk, P, dist) {
  const g = m.game;
  m.atk = atk;
  m.lastAtk = atk;
  m.t = 0;
  m.hitDone = false;
  if (atk === 'overhead') {
    m.state = 'windO';
    m.warn('line', 1.9, 3.1, PIRATE_TIMES.overhead.wind);
    g.audio.tone(130, 0.35, 'sawtooth', 0.08, -40);
  } else if (atk === 'side') {
    m.state = 'windS';
    m.warn('line', 3.4, 2.9, PIRATE_TIMES.side.wind);
    g.audio.tone(200, 0.25, 'sawtooth', 0.07, -80);
  } else if (atk === 'shot') {
    m.state = 'windP';
    m.warn('line', GUNNER_SHOT.markWidth, GUNNER_SHOT.markLength, PISTOL.wind);
    g.audio.tone(620, 0.12, 'square', 0.05, -200);
  } else {
    m.state = 'windL';
    m.warn('line', 1.4, Math.min(8, Math.max(5.5, dist + 1.5)), PIRATE_TIMES.lunge.wind);
    g.audio.tone(90, 0.45, 'triangle', 0.09, 120);
  }
}

function pirateThink(m, dt, c) {
  const { g, P, dx, dz, dist, sees, toP } = c;
  const speed = m.def.speed;
  let mvx = 0;
  let mvz = 0;
  const st = m.state;
  const camp = Math.hypot(m.x - m.home.x, m.z - m.home.z);

  const struck = m._hpSeen !== undefined && m.hp < m._hpSeen;
  m._hpSeen = m.hp;
  if (PIRATE_WIND.has(st) && struck) {
    m.clearWarn();
    m.state = 'stagger';
    m.t = 0;
    m.cd = 0.5;
    g.hud.floatText(...g.screenOf(m.x, m.y + 2.2, m.z), 'Staggered', 'gold');
    return [0, 0];
  }

  if (st === 'idle' || st === 'wander') {
    m.state = 'idle';
    if (sees && camp < 40) {
      m.state = 'chase';
      m.cd = Math.min(m.cd, 0.7);
      pickOrbit(m);
      g.audio.tone(150, 0.3, 'sawtooth', 0.07, 40);
    } else [mvx, mvz] = patrol(m, dt, 1.15);
  } else if (st === 'chase') {
    if ((!sees && dist > m.def.aggro * 1.5) || camp > 40) {
      m.state = 'idle';
      m.target = { x: m.home.x, z: m.home.z };
      m.pauseT = 0;
      return [0, 0];
    }
    turn(m, toP, 7, dt);
    m.orbitT = (m.orbitT ?? 0) - dt;
    if (m.orbitT <= 0) pickOrbit(m);
    const nx = dx / dist;
    const nz = dz / dist;
    if (dist > 3.0) {
      const sp = speed * (dist > 9 ? 1.15 : 1);
      mvx = nx * sp;
      mvz = nz * sp;
    } else {
      const back = dist < 1.9 ? -0.5 : dist < 2.3 ? 0 : 0.25;
      mvx = (nx * back - nz * m.orbitDir * 0.55) * speed;
      mvz = (nz * back + nx * m.orbitDir * 0.55) * speed;
    }
    if (SHOOTERS.has(m.type)) {
      // The gunner keeps pistol range: it closes to it, gives ground if the hunter crowds it, and fires when ready.
      const want = dist > FEL_BOLT.reach - 0.5 ? 1 : dist < FEL_BOLT.near ? -0.6 : 0;
      mvx = nx * want * speed;
      mvz = nz * want * speed;
      if (m.cd <= 0 && !P.dead && dist <= FEL_BOLT.reach) beginPirate(m, 'shot', P, dist);
      return [mvx, mvz];
    }
    if (m.cd <= 0 && !P.dead) {
      const r = Math.random();
      if (dist < 3.2) beginPirate(m, m.lastAtk === 'overhead' && r < 0.6 ? 'side' : r < 0.58 ? 'overhead' : 'side', P, dist);
      // (One with no lunge of its own, as on World 1, walks up to them.)
      else if (dist > 4 && dist < 9 && r < 0.7 && (!m.model.kind || m.model.kind.blows.lunge)) beginPirate(m, 'lunge', P, dist);
      else m.cd = 0.25;
    }
  } else if (PIRATE_WIND.has(st)) {
    const rate = st === 'windL' ? 9 : st === 'windS' ? 7 : 5;
    if (m.t < pirateDur(st) - 0.12) turn(m, toP, rate, dt);
    if (st === 'windO' && dist > 2.6) {
      mvx = (dx / dist) * speed * 0.45;
      mvz = (dz / dist) * speed * 0.45;
    }
    if (m.t > pirateDur(st)) {
      m.clearWarn();
      m.t = 0;
      m.hitDone = false;
      if (st === 'windL') {
        m.state = 'dash';
        g.audio.tone(70, 0.3, 'square', 0.1, 100);
        spray(g, m.x, m.y + 0.2, m.z, 0xd9c9a0, 8, 2.4, 0.08, 0.35);
      } else if (st === 'windP') {
        m.state = 'strikeP';
        m.kick = 1;
        firePistol(m, P.pos.x, P.pos.y + 1, P.pos.z, false);
      } else {
        m.state = st === 'windO' ? 'strikeO' : 'strikeS';
        m.kick = 1;
        strikePirate(m, P);
      }
    }
  } else if (st === 'strikeO' || st === 'strikeS' || st === 'strikeP') {
    if (m.t > pirateDur(st)) {
      m.state = 'recover';
      m.t = 0;
    }
  } else if (st === 'dash') {
    const v = 13;
    mvx = Math.sin(m.yaw) * v;
    mvz = Math.cos(m.yaw) * v;
    if (Math.random() < dt * 40) g.fx.dust(m.x, m.y, m.z, 1, 1.2, 0xd9c9a0);
    if (!m.hitDone && dist < m.radius + 1.45 && reachable(m, P)) {
      m.hitDone = true;
      if (!P.dead && P.hurt(m.def.dmg + 1, m.x, m.z, 9)) {
        scatter(g, P.pos.x, P.pos.y + 1.1, P.pos.z, [0xfff2c0, 0xff5a46, 0xffffff], 10, 3.4, 0.09, 0.4);
        g.shake(0.15);
      }
      g.vfx.hit(m.x + Math.sin(m.yaw) * 1.3, m.y + 1.0, m.z + Math.cos(m.yaw) * 1.3, Math.sin(m.yaw), Math.cos(m.yaw), 0xffe2a0, 0.8);
    }
    if (m.t > pirateDur('dash') || m.hitDone) {
      m.state = 'recover';
      m.t = 0;
    }
  } else if (st === 'recover') {
    const long = m.atk === 'lunge';
    if (m.t > (long ? 0.75 : m.atk === 'shot' ? PISTOL.rest : m.atk === 'side' ? 0.4 : 0.5)) {
      m.state = 'chase';
      m.cd = m.atk === 'shot' ? 0.2 : 0.55 + Math.random() * 0.7;
      pickOrbit(m);
    }
  } else if (st === 'stagger') {
    mvx = -Math.sin(m.yaw) * 0.6;
    mvz = -Math.cos(m.yaw) * 0.6;
    if (m.t > 0.42) {
      m.state = 'chase';
      m.cd = 0.35 + Math.random() * 0.3;
    }
  } else m.state = 'chase';
  return [mvx, mvz];
}

/**
 * The gunner fires at (ax, ay, az): a tongue of flame and a bank of smoke at the muzzle, and a ball that flies the
 * line. Solo the ball is real. On World 1 it only shows (`looksOnly`): the server decides whether it lands, and the
 * ball flies for exactly as long as the server waits (felBoltMs), so a hunter who steps off the line sees it miss.
 */
function firePistol(m, ax, ay, az, looksOnly) {
  const g = m.game;
  const gun = m.model?.parts?.gun;
  const k = m.baseScale || 1;
  const at = new THREE.Vector3(m.x + Math.sin(m.yaw) * 1.1 * k, m.y + 1.55 * k, m.z + Math.cos(m.yaw) * 1.1 * k);
  const muzzle = m.model?.parts?.muzzle;
  if (muzzle) muzzle.getWorldPosition(at);
  else if (gun) {
    gun.updateWorldMatrix(true, false);
    const [mx, my, mz] = gun.userData.muzzle || [0, 17, -1.5];
    at.set(mx * S, my * S, mz * S).applyMatrix4(gun.matrixWorld);
  }
  const hex = m.type === 'darkelfhexer';
  const quarrel = m.type === 'darkdwarfbolt';
  const rock = GIANTS.has(m.type);
  const fire = CINDERKIN.has(m.type);
  const tint = DEMONS.has(m.type) ? HELL : ENTOMBED.has(m.type) ? SUN : null;
  const star = ORRERY.has(m.type);
  const blood = CASTLE.has(m.type);
  // The hexer's bolt leaves the knot of shadow in its hand; a giant's boulder, a cinderkin's fire and the rest leave theirs.
  if (gun && (hex || rock || fire || tint || star || blood)) gun.getWorldPosition(at);
  const dist = Math.hypot(ax - m.x, az - m.z);
  m.shotAt = [ax, ay, az];
  const T = looksOnly ? Math.max(0.12, felBoltMs(dist) / 1000 - (m.t || 0)) : Math.max(0.12, dist / FEL_BOLT.speed);
  const life = looksOnly ? T : T + (FEL_BOLT.carry + 2) / FEL_BOLT.speed;
  g.spawnProjectile?.({ owner: 'enemy', kind: SHOT[m.type]?.[0] || 'pistolshot', x: at.x, y: at.y, z: at.z, vx: (ax - at.x) / T, vy: (ay - at.y) / T, vz: (az - at.z) / T, dmg: looksOnly ? 0 : m.def.dmg, life, r: 0.3, ...(looksOnly ? { cosmetic: true, pierce: true } : {}) });
  if (hex) {
    g.vfx?.flash?.(at.x, at.y, at.z, NOCT.violet, 2.4, 0.16);
    scatter(g, at.x, at.y, at.z, [NOCT.violetHi, NOCT.violet, NOCT.violetDeep, NOCT.shadowHi], 12, 5, 0.09, 0.3, 0, 0.6);
    g.audio.tone(300, 0.3, 'triangle', 0.12, -180);
    g.audio.tone(70, 0.25, 'sawtooth', 0.07, 30);
    return;
  }
  if (rock) {
    // A thrown boulder: the grunt of the throw and grit off the hand.
    scatter(g, at.x, at.y, at.z, [OGRE.dust, OGRE.rock, OGRE.rockHi], 8, 3.4, 0.1, 0.3, 4, 0.5);
    if (m.type === 'stoneseer') g.vfx?.flash?.(at.x, at.y, at.z, OGRE.eye, 2.2, 0.16);
    g.audio.tone(96, 0.24, 'sawtooth', 0.12, -30);
    g.audio.tone(240, 0.12, 'triangle', 0.08, -160);
    return;
  }
  if (fire) {
    g.vfx?.flash?.(at.x, at.y, at.z, MAGMA.fire, m.type === 'flamecaller' ? 3.2 : 2.4, 0.16);
    scatter(g, at.x, at.y, at.z, [MAGMA.white, MAGMA.fireHi, MAGMA.fire, MAGMA.fireDeep], 12, 5, 0.09, 0.3, -1, 0.6);
    g.audio.tone(210, 0.3, 'sawtooth', 0.11, -120);
    g.audio.tone(60, 0.25, 'triangle', 0.08, 30);
    return;
  }
  if (tint) {
    // A demon's skull goes screaming; the tomb's scarabs whirr, and its noon rings like struck glass.
    const demon = tint === HELL;
    g.vfx?.flash?.(at.x, at.y, at.z, demon ? HELL.fire : SUN.sun, m.type === 'sunvizier' ? 3.2 : 2.4, 0.16);
    scatter(g, at.x, at.y, at.z, demon ? [HELL.white, HELL.fireHi, HELL.fire, HELL.fireDeep] : [SUN.white, SUN.sunHi, SUN.gold, SUN.lapis], 12, 5, 0.09, 0.3, -1, 0.6);
    g.audio.tone(demon ? 260 : 680, 0.3, demon ? 'sawtooth' : 'triangle', 0.1, demon ? -170 : 240);
    g.audio.tone(demon ? 54 : 340, 0.25, 'triangle', 0.08, 30);
    return;
  }
  if (star) {
    // A star let go: it rings.
    g.vfx?.flash?.(at.x, at.y, at.z, BRASS.star, 2.4, 0.16);
    scatter(g, at.x, at.y, at.z, [BRASS.starHi, BRASS.star, BRASS.starDeep], 12, 4.4, 0.08, 0.4, -0.5, 0.6);
    g.audio.tone(880, 0.3, 'triangle', 0.09, 320);
    g.audio.tone(1320, 0.22, 'sine', 0.05, -120);
    return;
  }
  if (blood) {
    // Blood flung out of the jug: nothing burns, it only falls.
    g.vfx?.flash?.(at.x, at.y, at.z, BLOOD.blood, 1.6, 0.14);
    scatter(g, at.x, at.y, at.z, [BLOOD.bloodHi, BLOOD.blood, BLOOD.bloodDeep], 14, 3.6, 0.1, 0.45, 9, 1.2);
    g.audio.tone(190, 0.22, 'sine', 0.12, -90);
    g.audio.tone(420, 0.1, 'triangle', 0.06, -240);
    return;
  }
  if (quarrel) {
    // The crossbow: no flame and no smoke, only the string's crack and a few sparks off the steel.
    scatter(g, at.x, at.y, at.z, [EMBER.spark, EMBER.fire, EMBER.iron], 6, 3, 0.07, 0.2, 2, 0.4);
    g.audio.tone(520, 0.09, 'square', 0.1, -380);
    g.audio.tone(140, 0.16, 'triangle', 0.1, -60);
    return;
  }
  if (GREAT_CASTERS.includes(m.type)) {
    // The Duke's priests cast blood, the moth-callers moonlight: light and motes off the hand, and no powder smoke.
    const moon = m.type === 'mothcaller';
    g.vfx?.flash?.(at.x, at.y, at.z, moon ? BROOD.moon : COURT.blood, 2.6, 0.16);
    scatter(g, at.x, at.y, at.z, moon ? [BROOD.moonHi, BROOD.moon, BROOD.violet, BROOD.silver] : [COURT.bloodHi, COURT.blood, COURT.bloodDeep, COURT.white], 12, 5, 0.09, 0.3, moon ? -1 : 3, 0.6);
    g.audio.tone(moon ? 620 : 180, 0.3, 'triangle', 0.1, moon ? 260 : -90);
    g.audio.tone(moon ? 310 : 62, 0.25, 'sine', 0.08, 30);
    return;
  }
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  g.vfx?.flash?.(at.x, at.y, at.z, 0xffb040, 2.6, 0.14);
  scatter(g, at.x, at.y, at.z, [0xfff0c0, 0xffb040, 0xff6a1e, 0xffffff], 12, 6, 0.09, 0.22, 2, 0.5);
  for (let i = 0; i < 3; i++) g.vfx?.puff?.(at.x + fx * i * 0.4, at.y + 0.08 * i, at.z + fz * i * 0.4, fx * (1.2 - i * 0.25), 0.45, fz * (1.2 - i * 0.25), [0x6a6a72, 0x8a8a92, 0x4a4a52][i], 0.7 + i * 0.2, 1.2);
  g.audio.tone(110, 0.22, 'square', 0.14, -70);
  g.audio.tone(980, 0.08, 'sawtooth', 0.06, -760);
}

function strikePirate(m, P) {
  const g = m.game;
  const s = Math.sin(m.yaw);
  const c = Math.cos(m.yaw);
  const dmg = m.def.dmg;
  const col = [0xfff2c0, 0xffb347, 0xffffff];
  if (m.atk === 'overhead') {
    g.fx.dust(m.x + s * 2.0, m.y, m.z + c * 2.0, 4, 1.4, 0xd9c9a0);
    g.audio.tone(170, 0.2, 'square', 0.1, -110);
    hurtLine(m, P, 2.9, 0.95, dmg + 1, 7, col);
  } else {
    g.audio.tone(240, 0.16, 'square', 0.09, -140);
    hurtArc(m, P, 3.0, 1.15, dmg, 6, col);
  }
}

/* ------------------------------------------------------------------ */
/* Cursed brain                                                         */
/* ------------------------------------------------------------------ */
function beginCursed(m, atk) {
  const g = m.game;
  m.atk = atk;
  m.lastAtk = atk;
  m.t = 0;
  m.hitDone = false;
  const dur = atk === 'combo' ? cursedDur(m, 'windC') : cursedDur(m, 'windG');
  if (atk === 'combo') {
    m.state = 'windC';
    m.warn('line', 2.5, 3.5, dur);
    g.audio.tone(80, 0.5, 'sawtooth', 0.09, -20);
  } else {
    m.state = 'windG';
    m.warn('circle', 3.0, 0, dur);
    g.audio.tone(60, 0.8, 'triangle', 0.1, 80);
  }
}

function strikeCursed(m, P, step) {
  const g = m.game;
  const s = Math.sin(m.yaw);
  const c = Math.cos(m.yaw);
  const dmg = m.def.dmg;
  const cols = [0x6aff9a, 0xd9cfb4, 0xffffff];
  const tilt = step === 1 ? 0.75 : step === 2 ? -0.75 : 1.4;
  g.vfx.slashArc(m.x + s * 0.3, m.y + 1.4, m.z + c * 0.3, m.yaw, {
    radius: 2.7, thick: 1.4, sweep: 2.8, color: 0x3aff7a, hot: 0xd8ffe0, tilt, flip: step === 2 ? -1 : 1, life: 0.32, sweepT: 0.14, tail: 0.95,
  });
  scatter(g, m.x + s * 2.0, m.y + 1.0, m.z + c * 2.0, GHOST, 8, 3, 0.1, 0.5, 2, 1.5);
  g.audio.tone(step === 3 ? 90 : 140, 0.25, 'sawtooth', 0.1, -100);
  ghostBlade(m, 0x4dff8a, 0.3, 0.6);
  if (step === 3) {
    g.shake(0.2);
    hurtLine(m, P, 3.2, 1.2, dmg + 2, 10, cols);
  } else hurtArc(m, P, 3.2, 1.2, dmg + (step === 2 ? 1 : 0), step === 2 ? 8 : 6, cols);
}

function smashCursed(m, P) {
  const g = m.game;
  const s = Math.sin(m.yaw);
  const c = Math.cos(m.yaw);
  const ix = m.x + s * 1.6;
  const iz = m.z + c * 1.6;
  const gy = g.world.heightAt(ix, iz);
  shock(g, ix, gy, iz, 0x9fffc0, 3.2);
  spray(g, ix, gy + 0.25, iz, 0x3aff7a, 24, 5.4, 0.12, 0.55);
  scatter(g, ix, gy + 0.5, iz, [0x6aff9a, 0xd9cfb4, 0xffffff], 18, 4.4, 0.12, 0.8, 7, 3);
  g.vfx.glow(ix, gy + 0.6, iz, 0x3aff7a, 4.5, 0.4, { grow: 0.8 });
  ghostBlade(m, 0x4dff8a, 0.36, 0.65);
  g.shake(0.35);
  g.punch?.(0.25);
  g.audio.tone(55, 0.5, 'square', 0.16, -20);
  if (!P.dead && P.pos.y < m.y + 2.6 && Math.hypot(P.pos.x - m.x, P.pos.z - m.z) < 3.0) {
    if (P.hurt(m.def.dmg + 3, m.x, m.z, 11)) scatter(g, P.pos.x, P.pos.y + 1.1, P.pos.z, [0x6aff9a, 0xd9cfb4, 0xffffff], 12, 3.6, 0.1, 0.5);
  }
}

function cursedThink(m, dt, c) {
  const { g, P, dx, dz, dist, sees, toP } = c;
  const rage = rageOf(m);
  const speed = m.def.speed * (rage > 1 ? 1.2 : 1);
  let mvx = 0;
  let mvz = 0;
  const st = m.state;
  const camp = Math.hypot(m.x - m.home.x, m.z - m.home.z);

  const struck = m._hpSeen !== undefined && m.hp < m._hpSeen;
  m._hpSeen = m.hp;
  if (CURSED_WIND.has(st) && rage <= 1 && struck) {
    m.clearWarn();
    m.state = 'stagger';
    m.t = 0;
    m.cd = 0.45;
    return [0, 0];
  }

  if (rage > 1 && Math.random() < dt * 4) {
    g.fx.emit(m.x + (Math.random() - 0.5) * 0.7, m.y + 0.2 + Math.random() * 1.6, m.z + (Math.random() - 0.5) * 0.7, 0, 1.0 + Math.random(), 0, ghostOf(m)[(Math.random() * 3) | 0], 0.1, 0.9, -0.4);
  }

  if (st === 'idle' || st === 'wander') {
    m.state = 'idle';
    if (sees && camp < 46) {
      m.state = 'chase';
      m.cd = Math.min(m.cd, 0.8);
      g.audio.tone(70, 0.5, 'sawtooth', 0.08, -20);
      scatter(g, m.x, m.y + 1.6, m.z, GHOST, 6, 1.8, 0.09, 0.6, -0.5, 0.5);
    } else [mvx, mvz] = patrol(m, dt, 0.8);
  } else if (st === 'chase') {
    if ((!sees && dist > m.def.aggro * 1.6) || camp > 50) {
      m.state = 'idle';
      m.target = { x: m.home.x, z: m.home.z };
      m.pauseT = 0;
      return [0, 0];
    }
    turn(m, toP, 4.8 * rage, dt);
    if (dist > 2.2) {
      mvx = (dx / dist) * speed;
      mvz = (dz / dist) * speed;
    }
    if (m.cd <= 0 && !P.dead && dist < 3.6) {
      const smash = Math.random() < (rage > 1 ? 0.38 : 0.28) && m.lastAtk !== 'smash';
      beginCursed(m, smash ? 'smash' : 'combo');
    }
  } else if (CURSED_WIND.has(st)) {
    turn(m, toP, st === 'windG' ? 3.5 : 6, dt);
    if (dist > 2.4) {
      mvx = (dx / dist) * speed * 0.35;
      mvz = (dz / dist) * speed * 0.35;
    }
    if (m.t > cursedDur(m, st)) {
      m.clearWarn();
      m.t = 0;
      m.kick = 1;
      if (st === 'windC') {
        m.state = 'strikeC1';
        strikeCursed(m, P, 1);
      } else {
        m.state = 'strikeG';
        smashCursed(m, P);
      }
    }
  } else if (st === 'strikeC1' || st === 'strikeC2' || st === 'strikeC3' || st === 'strikeG') {
    turn(m, toP, 2.2, dt);
    if (m.t > cursedDur(m, st)) {
      m.t = 0;
      if (st === 'strikeC1') m.state = 'linkC1';
      else if (st === 'strikeC2' && rage > 1) m.state = 'linkC2';
      else m.state = 'recover';
    }
  } else if (st === 'linkC1' || st === 'linkC2') {
    turn(m, toP, 7 * rage, dt);
    mvx = (dx / Math.max(dist, 0.1)) * speed * 0.7;
    mvz = (dz / Math.max(dist, 0.1)) * speed * 0.7;
    if (dist < 1.4) {
      mvx = 0;
      mvz = 0;
    }
    if (m.t > cursedDur(m, st)) {
      m.t = 0;
      m.kick = 1;
      m.state = st === 'linkC1' ? 'strikeC2' : 'strikeC3';
      strikeCursed(m, P, st === 'linkC1' ? 2 : 3);
    }
  } else if (st === 'recover') {
    if (m.t > (m.atk === 'smash' ? 0.9 : 0.75) / rage) {
      m.state = 'chase';
      m.cd = (0.45 + Math.random() * 0.45) / rage;
    }
  } else if (st === 'stagger') {
    mvx = -Math.sin(m.yaw) * 0.5;
    mvz = -Math.cos(m.yaw) * 0.5;
    if (m.t > 0.35) {
      m.state = 'chase';
      m.cd = 0.3;
    }
  } else m.state = 'chase';
  return [mvx, mvz];
}

export function think(m, dt, c) {
  return isCursed(m) ? cursedThink(m, dt, c) : pirateThink(m, dt, c);
}

const SERVER_ATK = { windO: 'overhead', windS: 'side', windL: 'lunge', windC: 'combo', windG: 'smash', windP: 'shot' };

/**
 * A World 1 state change from the server (already turned into one of this family's states): remember which attack
 * it is, so the recovery starts from the right pose, and show the stroke. The server judges the hit.
 */
export function serverState(m, next) {
  if (SERVER_ATK[next]) m.atk = SERVER_ATK[next];
  const g = m.game;
  // The gunner marks the line it is aiming down for as long as it aims, then fires at the point World 1 aimed at.
  if (next === 'windP' && g) {
    try {
      const mark = SHOT[m.type]?.[1] || GUNNER_SHOT;
      m.warn('line', mark.markWidth, mark.markLength, Math.max(0.1, PISTOL.wind - (m.t || 0)));
    } catch { /* a screen with no effects yet */ }
    return;
  }
  if (next === 'strikeP' && g) {
    m.clearWarn?.();
    const aim = m.serverAim || [m.x + Math.sin(m.yaw) * FEL_BOLT.reach, m.y + 1, m.z + Math.cos(m.yaw) * FEL_BOLT.reach];
    m.serverAim = null;
    try {
      firePistol(m, aim[0], aim[1], aim[2], true);
    } catch { /* a screen with no effects yet */ }
    return;
  }
  if (!g || !next.startsWith('strike')) return;
  const s = Math.sin(m.yaw);
  const c = Math.cos(m.yaw);
  const k = m.baseScale || 1;
  try {
    if (next === 'strikeO') {
      g.audio.tone(170, 0.2, 'square', 0.1, -110);
    } else if (next === 'strikeS') {
      g.audio.tone(240, 0.16, 'square', 0.09, -140);
    } else if (next === 'strikeC1') {
      scatter(g, m.x + s * 2.0, m.y + 1.0, m.z + c * 2.0, ghostOf(m), 8, 3, 0.1, 0.5, 2, 1.5);
      g.audio.tone(140, 0.25, 'sawtooth', 0.1, -100);
    } else if (next === 'strikeG') {
      const ix = m.x + s * 1.6;
      const iz = m.z + c * 1.6;
      shock(g, ix, m.y, iz, glowOf(m), 2.6);
      spray(g, ix, m.y + 0.25, iz, glowOf(m), 20, 4.4, 0.12, 0.5);
      g.audio.tone(55, 0.5, 'square', 0.16, -20);
    }
  } catch { /* node tests and the model viewer stub fx */ }
}

/* ------------------------------------------------------------------ */
/* Poses                                                                */
/* ------------------------------------------------------------------ */
export const ease = (t) => t * t * (3 - 2 * t);
export const easeIn = (t) => t * t;
export const easeOut = (t) => 1 - (1 - t) * (1 - t);

/**
 * lean/twist/roll: torso. rx/rz/re: sword shoulder and elbow. rb: absolute blade pitch (the wrist is solved from it),
 * rr: blade roll. lx/lz/le: free arm. hy: how far what the left hand carries upright is tipped. ll/lr/kl/kr: thighs and knees. crouch: how far the hips sink.
 */
export const READY = { lean: 0.05, twist: 0, roll: 0, ...GUARD, rr: 0, lx: 0.05, lz: 0.08, le: -0.25, ll: 0, lr: 0, kl: 0, kr: 0, crouch: 0, hx: 0, hy: 0 };
const KEYS = Object.keys(READY);
export const K = (o) => ({ ...READY, ...o });
/** How this body carries its weapon between blows, where it has a way of its own (`parts.guard`). */
const standOf = (p) => (p.guard ? (p.standing ||= K(p.guard)) : READY);
export const mixPose = (a, b, u) => {
  const out = {};
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * u;
  return out;
};

const PIRATE_POSES = {
  O0: K({ lean: -0.24, twist: -0.18, rx: -2.85, rz: 0.1, re: -0.55, rb: -2.55, lx: -0.7, lz: 0.55, le: -0.6, ll: 0.35, lr: -0.12, kl: 0.25, crouch: 0.1, hx: -0.15 }),
  O1: K({ lean: 0.5, twist: 0.2, rx: -0.55, rz: 0.12, re: -0.2, rb: 0.6, lx: 0.5, lz: 0.5, le: -0.3, ll: 0.5, lr: -0.55, kr: 0.5, crouch: 0.22, hx: 0.2 }),
  // Drawn back high over the right shoulder, then down across the body to the left hip.
  S0: K({ lean: 0.02, twist: 1.05, rx: -1.55, rz: 1.0, re: -0.85, rb: -1.15, rr: -1.1, lx: -0.9, lz: 0.05, le: -0.8, ll: 0.3, lr: -0.25, kl: 0.2, crouch: 0.12 }),
  S1: K({ lean: 0.34, twist: -1.05, rx: -0.95, rz: 0.35, re: -0.18, rb: 0.12, rr: -1.45, lx: 0.55, lz: 0.9, le: -0.2, ll: -0.3, lr: 0.35, kr: 0.3, crouch: 0.16 }),
  L0: K({ lean: -0.08, twist: 0.45, rx: 0.25, rz: 0.04, re: -1.85, rb: 0.0, lx: -0.9, lz: 0.2, le: -0.9, ll: 0.55, lr: -0.9, kl: 0.5, kr: 1.1, crouch: 0.28, hx: -0.1 }),
  // The pistol: the left arm straight out at the shoulder, the body turned side-on behind it; then the kick.
  P0: K({ lean: 0.04, twist: -0.55, rx: 0.1, rz: 0.35, re: -0.9, rb: -0.6, lx: -1.5, lz: -0.5, le: -0.06, ll: 0.3, lr: -0.25, kl: 0.15, crouch: 0.06, hx: 0.05 }),
  P1: K({ lean: -0.1, twist: -0.6, rx: 0.15, rz: 0.4, re: -0.9, rb: -0.6, lx: -1.95, lz: -0.5, le: -0.5, ll: 0.3, lr: -0.25, kl: 0.15, crouch: 0.05, hx: -0.05 }),
  L1: K({ lean: 0.42, twist: -0.4, rx: -1.72, rz: 0.05, re: -0.06, rb: -0.36, lx: 0.55, lz: 0.9, le: -0.3, ll: 0.9, lr: -1.0, kl: 0.4, kr: 0.9, crouch: 0.22, hx: 0.05 }),
};

const CURSED_POSES = {
  W: K({ lean: -0.2, twist: 0.7, rx: -2.7, rz: 0.4, re: -0.6, rb: -2.3, rr: 0.3, lx: -0.6, lz: 0.6, le: -0.5, ll: 0.3, lr: -0.1, crouch: 0.1, hx: -0.2 }),
  A: K({ lean: 0.45, twist: -0.75, rx: -0.75, rz: -0.2, re: -0.3, rb: 0.5, rr: 0.1, lx: 0.5, lz: 0.5, le: -0.3, ll: 0.45, lr: -0.5, kr: 0.4, crouch: 0.22, hx: 0.15 }),
  B: K({ lean: 0.25, twist: -0.8, rx: -1.1, rz: -0.1, re: -0.5, rb: 0.2, rr: 3.1, lx: 0.4, lz: 0.5, le: -0.4, ll: 0.3, lr: -0.4, kr: 0.3, crouch: 0.15 }),
  C: K({ lean: 0.2, twist: 0.85, rx: -1.0, rz: 0.9, re: -0.4, rb: -0.3, rr: 3.1, lx: -0.5, lz: 0.4, le: -0.5, ll: -0.3, lr: 0.4, kl: 0.4, crouch: 0.15 }),
  G0: K({ lean: -0.35, twist: 0, rx: -2.9, rz: 0.1, re: -0.45, rb: -2.7, lx: -2.8, lz: -0.05, le: -0.5, ll: 0.3, lr: -0.2, kl: 0.25, crouch: 0.12, hx: -0.3 }),
  G1: K({ lean: 0.62, twist: 0.1, rx: -0.75, rz: 0.1, re: -0.2, rb: 0.65, lx: -0.9, lz: 0.2, le: -0.6, ll: 0.55, lr: -0.6, kr: 0.6, crouch: 0.28, hx: 0.25 }),
};

/** Each stroke: the top of its windup, where it ends, and how it is swung (src/entities/strokes.js). */
const SWINGS = {
  overhead: ['O0', 'O1', { past: 0.1, hold: 0.3 }],
  side: ['S0', 'S1', { swing: 0.19, late: 0.08, past: 0.16, hold: 0.24 }],
  lunge: ['L0', 'L1', { swing: 0.13, late: 0.01, past: 0.07, hold: 0.3 }],
};
/** A giant bends to what stands below him: his cut across comes in low, and his chop ends at the hunter's feet. */
const LOW = { S1: K({ lean: 0.62, twist: -1.0, rx: -0.62, rz: 0.4, re: -0.15, rb: 0.42, rr: -1.45, lx: 0.5, lz: 0.9, le: -0.4, ll: 0.45, lr: -0.4, kl: 0.3, kr: 0.4, crouch: 0.32, hx: 0.25 }) };
const STAGGER = K({ lean: -0.3, twist: -0.3, rx: -0.6, rz: 0.7, re: -0.6, rb: -0.5, lx: 0.2, lz: 1.0, le: -0.2, ll: 0.25, lr: -0.2, kl: 0.3, crouch: 0.1, hx: -0.4 });
const IN_BLOW = new Set(['windO', 'strikeO', 'windS', 'strikeS', 'windL', 'dash', 'windP', 'strikeP', 'windC', 'strikeC1', 'windG', 'strikeG', 'recover']);

/** The heavier the weapon, the further it is drawn back and the longer it takes to come round. */
const HEAVY = new Set(['firstmate', 'shadowguard', 'slagmaster', 'cyclopsbrute', 'herdmaster', 'furnacewarden', 'hellbrute', 'chainwarden', 'springwinder', 'castlehalberd']);

/** `s` seconds from the moment the blow lands, `wind` seconds of windup before it. */
function pirateTarget(m, st, s, wind) {
  if (st === 'stagger') return STAGGER;
  if (!IN_BLOW.has(st)) return null;
  const atk = m.atk || 'overhead';
  const own = m.model.parts.poses;
  const stand = standOf(m.model.parts);
  if (atk === 'shot') return castPose(stand, own?.P0 || PIRATE_POSES.P0, own?.P1 || PIRATE_POSES.P1, s, wind);
  const [from, to, how] = SWINGS[atk] || SWINGS.overhead;
  const end = own?.[to] || ((m.baseScale || 1) > 1.5 && LOW[to]) || PIRATE_POSES[to];
  return swingPose(stand, own?.[from] || PIRATE_POSES[from], end, s, wind, HEAVY.has(m.type) ? { ...how, swing: 0.2, past: how.past * 1.25, hold: how.hold + 0.08 } : how);
}

function cursedTarget(m, st, s, wind, u) {
  const P = CURSED_POSES;
  switch (st) {
    // Solo it goes on from the first cut to a second and a third; World 1 lands one blow at a time.
    case 'linkC1': return mixPose(P.A, P.B, ease(u));
    case 'strikeC2': return mixPose(P.B, P.C, easeIn(clamp(u * 1.5, 0, 1)));
    case 'linkC2': return mixPose(P.C, P.W, ease(u));
    case 'strikeC3': return mixPose(P.W, P.A, easeIn(clamp(u * 1.5, 0, 1)));
    case 'stagger': return K({ lean: -0.35, twist: 0.3, rx: -0.5, rz: 0.8, re: -0.6, rb: -0.5, lx: 0.3, lz: 1.0, le: -0.3, ll: 0.2, lr: -0.2, crouch: 0.08, hx: -0.5 });
    default:
      if (!IN_BLOW.has(st)) return null;
      if (st === 'recover' && (m.lastStrike === 'strikeC3' || m.lastStrike === 'strikeC2')) return mixPose(P.C, READY, ease(clamp((u - 0.15) / 0.85, 0, 1)));
      return m.atk === 'smash' ? swingPose(READY, P.G0, P.G1, s, wind, { swing: 0.2, past: 0.12, hold: 0.36 }) : swingPose(READY, P.W, P.A, s, wind, { past: 0.18, hold: 0.24 });
  }
}

/** The blows struck with the weapon itself, as against a shot or a spell from the other hand. */
const MELEE_STATES = new Set(['windO', 'strikeO', 'windS', 'strikeS', 'windL', 'dash']);
const STRIKE_OF = { overhead: 'strikeO', side: 'strikeS', lunge: 'dash', shot: 'strikeP' };
const STRIKE_STATES = new Set(['strikeO', 'strikeS', 'strikeP', 'dash', 'strikeC1', 'strikeC2', 'strikeC3', 'strikeG']);

/**
 * Eases the rig toward pose `T` and lays it on the joints: torso, head, both arms (the sword wrist is solved from
 * the blade's pitch), legs, coat skirts, hat and bandana. `o.rate` is how fast it follows; `o.c` the stride clock.
 * Returns the eased pose. Shared with the Dark Prince (src/entities/darkPrinceAI.js).
 */
export function poseRig(m, T, dt, { hk, t, lookSm }, { undead = false, gait = 0, c = 0, idle = false, rate = 11 }) {
  const p = m.model.parts;
  const sp = m.pose || (m.pose = { ...T });
  const lk = Math.min(1, dt * rate);
  for (const k of KEYS) sp[k] += (T[k] - sp[k]) * lk;

  const dh = 0.82 * (1 - Math.cos(sp.crouch * 2.2));
  p.hip.position.y = HIP_Y * S - dh * 0.55;
  p.body.rotation.set(sp.lean - hk * 0.22, sp.twist, sp.roll);

  const look = idle ? (undead ? Math.round(Math.sin(t * 0.55) * 1.4) * 0.55 : Math.sin(t * 0.6) * 0.5) : lookSm * 0.7;
  p.head.rotation.x += ((sp.hx + (undead ? 0 : Math.sin(t * 1.1) * 0.015) - sp.lean * 0.7) - hk * 0.45 - p.head.rotation.x) * Math.min(1, dt * 10);
  p.head.rotation.y += (look - sp.twist * 0.55 - p.head.rotation.y) * Math.min(1, dt * 7);

  const rw = clamp(sp.rb - sp.rx - sp.re, -2.6, 2.6);
  p.armR.rotation.set(sp.rx, 0, sp.rz);
  p.elbowR.rotation.x = sp.re;
  p.handR.rotation.set(rw, 0, sp.rr);
  p.armL.rotation.set(sp.lx + hk * 0.3, 0, -sp.lz - hk * 0.3);
  p.elbowL.rotation.x = sp.le;

  p.legL.rotation.x = sp.ll - sp.crouch;
  p.legR.rotation.x = sp.lr - sp.crouch;
  p.kneeL.rotation.x = sp.kl + sp.crouch * 2;
  p.kneeR.rotation.x = sp.kr + sp.crouch * 2;

  const ck = Math.min(1, dt * 12);
  const swayA = Math.sin(t * 2.1) * 0.02;
  p.clothL.rotation.x += ((p.legL.rotation.x < 0 ? p.legL.rotation.x * 0.7 : p.legL.rotation.x * 0.45) + swayA + gait * 0.04 - p.clothL.rotation.x) * ck;
  p.clothR.rotation.x += ((p.legR.rotation.x < 0 ? p.legR.rotation.x * 0.7 : p.legR.rotation.x * 0.45) + swayA + gait * 0.04 - p.clothR.rotation.x) * ck;
  p.clothL.rotation.z = -Math.sin(c) * 0.03 * gait - 0.02;
  p.clothR.rotation.z = Math.sin(c) * 0.03 * gait + 0.02;

  const accel = clamp((m.accAlong || 0) * 0.02, -0.5, 0.5);
  p.hat.rotation.x += ((undead ? 0.06 : 0.04) - hk * 0.35 - accel * 0.3 + Math.sin(c * 2) * 0.02 * gait - p.hat.rotation.x) * Math.min(1, dt * 9);
  p.hat.rotation.z += (Math.sin(c) * 0.025 * gait - p.hat.rotation.z) * Math.min(1, dt * 9);
  p.knot.rotation.z = -0.12 + Math.sin(t * 3.1) * 0.08 + Math.sin(c * 2 + 1) * 0.22 * gait;
  p.knot.rotation.x = 0.1 + gait * 0.25 + Math.sin(t * 2.3) * 0.05 - accel * 0.4;
  return sp;
}


/**
 * What hangs from the guards of the great halls and what turns in them, by World 1's clock (`t`) and the stride `c`:
 * a gown follows the knee that goes ahead, sleeves and strips of cloth hang down whichever way the body leans, and
 * clockwork goes a tooth at a time.
 */
function dressed(p, sp, t, c, gait) {
  const sway = Math.sin(t * 1.7) * 0.02;
  if (p.gown) p.gown.rotation.set(Math.min(sp.ll, sp.lr) * 0.42 + gait * 0.07 + sway * 0.6 - sp.crouch * 0.12, 0, Math.sin(c) * 0.035 * gait);
  if (p.tails) p.tails.forEach((g, i) => { g.rotation.x = -sp.lean * 0.9 + 0.03 + gait * 0.06 + Math.sin(t * 1.9 + i * 2) * 0.025 + Math.sin(c * 2 + i) * 0.05 * gait; });
  if (p.sleeves) {
    const [l, r] = [sp.lean + sp.lx + sp.le, sp.lean + sp.rx + sp.re];
    [l, r].forEach((a, i) => { p.sleeves[i].rotation.x = clamp(-a * 0.82, -0.6, 2.1) + Math.sin(t * 2.2 + i * 1.7) * 0.03; });
  }
  // What is carried upright (a jug) stays upright in the hand.
  if (p.upright) p.upright.rotation.set(-(sp.lean + sp.lx + sp.le) + sp.hy + Math.sin(c * 2) * 0.03 * gait, 0, sp.lz * 0.8 + (p.tip || 0));
  const tick = Math.floor(t) + ease(clamp((t % 1) / 0.16, 0, 1));
  if (p.key) p.key.rotation.z = tick * 0.42;
  if (p.rings) {
    p.rings[0].rotation.y = t * 0.9;
    p.rings[1].rotation.set(0.5, t * -1.7, 0);
  }
}

const _g = { a: new THREE.Vector3(), d: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), r: new THREE.Quaternion(), z: new THREE.Vector3(0, 0, 1), one: new THREE.Quaternion() };
/** Turns the wrist up until nothing of the weapon is in the floor. `p.reach`: [along it, out to its edge] of what goes lowest. */
function offFloor(p, sp) {
  const roll = Math.max(0, Math.cos(sp.rr));
  for (let i = 0; i < 40; i++) {
    _g.m.makeTranslation(0, p.hip.position.y, 0);
    for (const o of [p.body, p.armR, p.elbowR, p.handR]) { o.updateMatrix(); _g.m.multiply(o.matrix); }
    const e = _g.m.elements;
    const along = p.sword.position.z;
    let low = 1;
    for (const [z, x] of p.reach) low = Math.min(low, e[13] + e[9] * (z * S + along) - Math.abs(e[5]) * x * S * roll);
    if (low > 0.02) return;
    p.handR.rotation.x -= 0.035;
  }
}
/**
 * The left hand on the haft that the right one swings: `p.second.at` voxels along it from the right fist (below 0 toward
 * the butt), or as near to that as the arm reaches. `w` is how far it has taken hold, 0 to 1.
 */
function grasp(p, w) {
  const [upper, fore] = [-p.elbowL.position.y, -p.handL.position.y];
  _g.m.identity();
  for (const o of [p.armR, p.elbowR, p.handR]) { o.updateMatrix(); _g.m.multiply(o.matrix); }
  _g.a.setFromMatrixPosition(_g.m).sub(p.armL.position);
  _g.d.setFromMatrixColumn(_g.m, 2).normalize();
  // Along the haft, the stretch of it within reach.
  const far = (upper + fore) * 0.985;
  const mid = -_g.a.dot(_g.d);
  const off2 = _g.a.lengthSq() - mid * mid;
  const half = Math.sqrt(Math.max(0, far * far - off2));
  const at = clamp(p.second.at * S, mid - half, mid + half);
  _g.v.copy(_g.a).addScaledVector(_g.d, at);
  const reach = clamp(_g.v.length(), Math.abs(upper - fore) + 0.02, far);
  const bend = -Math.acos(clamp((reach * reach - upper * upper - fore * fore) / (2 * upper * fore), -1, 1));
  _g.v.normalize();
  _g.w.set(0, -upper - fore * Math.cos(bend), -fore * Math.sin(bend)).normalize();
  _g.q.setFromUnitVectors(_g.w, _g.v);
  // The elbow stands a little out from the ribs.
  _g.q.premultiply(_g.r.setFromAxisAngle(_g.v, p.second.out ?? 0.5));
  p.armL.quaternion.slerp(_g.q, w);
  p.elbowL.rotation.x += (bend - p.elbowL.rotation.x) * w;
  // The fist turns to the haft, by the shorter way.
  _g.q.copy(p.armL.quaternion).multiply(p.elbowL.quaternion).invert();
  _g.d.applyQuaternion(_g.q);
  if (_g.d.z < 0) _g.d.negate();
  p.handL.quaternion.copy(_g.one).slerp(_g.r.setFromUnitVectors(_g.z, _g.d), w);
}

/* ------------------------------------------------------------------ */
/* Animation                                                            */
/* ------------------------------------------------------------------ */
/** A pirate's windup shows warm; a dark elf's shows violet; a dark dwarf's the orange of the forge. */
function warmed(m, t) {
  const k = 0.17 + Math.sin(t * 30) * 0.06;
  if (ELVES.has(m.type)) m.model.mat.emissive.setRGB(k * 0.62, k * 0.2, k);
  else if (DEMONS.has(m.type)) m.model.mat.emissive.setRGB(k * 0.72, k * 0.08, k * 0.1);
  else if (ENTOMBED.has(m.type)) m.model.mat.emissive.setRGB(k * 0.56, k * 0.4, k * 0.09);
  else if (ORRERY.has(m.type)) m.model.mat.emissive.setRGB(k * 0.2, k * 0.36, k * 0.66);
  else if (CASTLE.has(m.type)) m.model.mat.emissive.setRGB(k * 0.72, k * 0.05, k * 0.09);
  else if (DWARFS.has(m.type) || CINDERKIN.has(m.type)) m.model.mat.emissive.setRGB(k * 1.1, k * 0.42, 0.0);
  else if (m.type === 'stoneseer') m.model.mat.emissive.setRGB(k, k * 0.7, 0.05);
  else m.model.mat.emissive.setRGB(k, 0.1, 0.0);
}

/** What the curse sheds: wisps off him as he hunts, light off his blade, and a glow in him as he winds up or rages. */
function cursedLight(m, st, t, rage) {
  if (st === 'chase' || STRIKE_STATES.has(st)) {
    const g = m.game;
    for (const { R } of monsterEvents(m, 'wisps', 8)) {
      if (R() >= (6 * rage) / 8) continue;
      const a = R() * TAU;
      g.fx.emit(m.x + Math.cos(a) * 0.5, m.y + 0.3 + R() * 1.5, m.z + Math.sin(a) * 0.5, 0, 0.8, 0, ghostOf(m)[(R() * 3) | 0], 0.07, 0.7, -0.3);
    }
  }
  for (const { R } of monsterEvents(m, 'blade', 30, STRIKE_STATES.has(st) && st !== 'strikeG' && m._at < 0.18)) ghostBlade(m, glowOf(m), 0.22, 0.42);
  // The curse shows through as it stirs and as he winds up: grave green, or deep-water blue for the drowned.
  const deep = m.type === 'drownedpirate';
  if (m.flash <= 0 && rage > 1) {
    const k = 0.16 + Math.sin(t * 6) * 0.04;
    m.model.mat.emissive.setRGB(0.04, deep ? k * 0.7 : k, deep ? k : 0.07);
  }
  if (st.startsWith('wind') && m.flash <= 0) {
    const k = 0.13 + Math.sin(t * 30) * 0.05;
    m.model.mat.emissive.setRGB(0.03, deep ? k * 0.7 : k, deep ? k : 0.06);
  }
}

/** Solo, he goes on from the first cut to a second and a third: which one he is in, the seconds from its landing, its windup. */
function cutOf(m, st) {
  const link = (s) => cursedDur(m, s);
  if (st === 'linkC1' || st === 'linkC2') return [st === 'linkC1' ? 'back' : 'chop', Math.min(-1e-4, m._at - link(st)), link(st)];
  if (st === 'strikeC2' || st === 'strikeC3') return [st === 'strikeC2' ? 'back' : 'chop', m._at, link('linkC1')];
  if (st === 'recover' && /C[23]$/.test(m.lastStrike)) return [m.lastStrike === 'strikeC2' ? 'back' : 'chop', cursedDur(m, m.lastStrike) + m._at, 0.2];
  return null;
}

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const undead = isCursed(m);
  const { spd, t, hk, lookSm } = ctx;
  const st = m.state === 'dead' ? 'idle' : m.state;
  const rage = undead ? rageOf(m) : 1;

  if (m._ast !== st) {
    if (STRIKE_STATES.has(m._ast) || m._ast === 'linkC1') m.lastStrike = m._ast;
    m._ast = st;
    m._at = 0;
  }
  m._at = (m._at || 0) + dt;
  const dur = undead ? cursedDur(m, st) : pirateDur(st);
  const recoverDur = st === 'recover' ? (undead ? (m.atk === 'smash' ? 0.9 : 0.75) / rage : m.atk === 'lunge' ? 0.75 : m.atk === 'side' ? 0.4 : 0.5) : 0;
  const u = clamp(m._at / (st === 'recover' ? recoverDur : st === 'stagger' ? 0.4 : dur || 1), 0, 1);

  const gait = Math.min(1, spd / (undead ? 2.4 : 2.7));
  m.gaitC = (m.gaitC || 0) + dt * ((undead ? 2.4 : 3.1) + spd * (undead ? 1.5 : 1.9));
  const c = m.gaitC;

  // Where the blow is: by World 1's word of it, or by this body's own state where nothing else drives it.
  const told = worldBlow(m);
  const strikeDur = undead ? cursedDur(m, m.atk === 'smash' ? 'strikeG' : 'strikeC1') : pirateDur(STRIKE_OF[m.atk] || 'strikeO');
  const windDur = told ? told.wind : dur && st.startsWith('wind') ? dur : 0.55;
  const s = told ? blowTime(m) : st.startsWith('wind') ? Math.min(-1e-4, m._at - windDur) : st === 'recover' ? strikeDur + m._at : m._at;
  if (m.model.kind) {
    // Those carved anew go on planted feet, by their own stances and strokes (src/entities/man.js).
    const on = undead && !told && cutOf(m, st);
    if (on) poseMan(m, dt, { t, hk, look: lookSm, s: on[1], wind: on[2], blow: on[0] });
    else poseMan(m, dt, { t, hk, look: lookSm, s: IN_BLOW.has(st) ? s : null, wind: windDur, blow: m.model.kind.shots?.[strokeOf(m, m.model.kind.shots.length)] || m.atk || 'overhead' });
    if (undead) cursedLight(m, st, t, rage);
    else if (st.startsWith('wind') && m.flash <= 0) warmed(m, t);
    return { rootY: 0, rootX: 0, rootZ: 0 };
  }
  let T = undead ? cursedTarget(m, st, s, windDur, u) : pirateTarget(m, st, s, windDur);
  const attacking = !!T;
  if (!T) {
    const sa = Math.sin(c) * (undead ? 0.5 : 0.58) * gait;
    const sb = Math.sin(c + Math.PI) * (undead ? 0.5 : 0.58) * gait;
    T = K({
      lean: 0.04 + gait * (undead ? 0.16 : 0.09) + Math.sin(t * 1.6) * 0.012,
      twist: Math.sin(c) * (undead ? 0.05 : 0.09) * gait,
      roll: Math.sin(c) * 0.035 * gait,
      rx: READY.rx + sb * 0.2 + Math.sin(t * 1.7) * 0.012,
      re: READY.re - Math.max(0, -sb) * 0.15,
      rb: READY.rb + sb * 0.15,
      lx: 0.05 - sa * 0.55 - (undead ? 0.06 : 0),
      lz: 0.08 + gait * 0.06 + Math.sin(t * 1.3) * 0.015,
      le: -0.25 - Math.max(0, sa) * 0.35,
      ll: sa,
      lr: sb,
      kl: kneeLift(c) * (undead ? 0.5 : 0.58) * gait * 1.5,
      kr: kneeLift(c + Math.PI) * (undead ? 0.5 : 0.58) * gait * 1.5,
    });
    if (undead) {
      T.hx = 0.1 + gait * 0.12;
      T.rz += Math.sin(t * 11) * 0.01 * (1 - gait);
    }
    if (st === 'chase' && spd < 0.9 && !undead) {
      T.crouch = 0.05;
      T.ll = 0.12;
      T.lr = -0.12;
      T.lean = 0.08;
    }
  }

  if (p.guard && !attacking) {
    const stand = standOf(p);
    for (const k of ['rx', 'rz', 're', 'rb', 'rr', 'lx', 'lz', 'le']) T[k] += stand[k] - READY[k];
  }
  if (p.staff) {
    // A staff stands upright by the middle of its shaft, and is taken by the end only to strike with it.
    const melee = MELEE_STATES.has(st) || (st === 'recover' && m.atk !== 'shot');
    if (!melee) T.rb = STAFF_PITCH + Math.sin(c) * 0.04 * gait;
    p.sword.position.z += ((melee ? 0 : -p.staff * S) - p.sword.position.z) * Math.min(1, dt * 10);
  }

  if (p.hobble) for (const k of ['ll', 'lr', 'kl', 'kr']) T[k] *= p.hobble;

  const sp = poseRig(m, T, dt, { hk, t, lookSm }, { undead, gait, c, idle: st === 'idle', rate: attacking ? 14 + 60 * clamp((s + windDur) / 0.12, 0, 1) : 11 });

  if (p.guard) dressed(p, sp, t, c, gait);
  if (p.reach) offFloor(p, sp);
  if (p.second) {
    const idle = p.second.idle ?? 1;
    m.held2 ??= idle;
    m.held2 += ((attacking || gait > 0.15 || st === 'chase' ? 1 : idle) - m.held2) * Math.min(1, dt * (attacking ? 20 : 9));
    grasp(p, m.held2);
  }

  if (undead) {
    const talk = st === 'idle' || st === 'chase' ? Math.max(0, Math.sin(t * 15)) * (Math.sin(t * 0.8) > 0.2 ? 0.14 : 0.02) : 0;
    const open = st.startsWith('wind') ? 0.35 : STRIKE_STATES.has(st) ? 0.55 : st === 'stagger' ? 0.5 : 0.04;
    p.jaw.rotation.x += (open + talk - p.jaw.rotation.x) * Math.min(1, dt * 18);
    if (p.fingersL) p.fingersL.rotation.x = 0.35 + Math.sin(t * 9 + 1) * 0.22 * (0.6 + Math.sin(t * 1.3) * 0.4) + hk * 0.4;
    const rattle = (Math.sin(t * 0.9) > 0.55 ? 1 : 0) * 0.012 + hk * 0.03;
    p.body.rotation.z += Math.sin(t * 46) * rattle;
    p.head.rotation.z = Math.sin(t * 52) * rattle * 2.2;
    p.hip.position.x = Math.sin(t * 61) * rattle * 0.3;
    cursedLight(m, st, t, rage);
  } else if (st.startsWith('wind') && m.flash <= 0) warmed(m, t);

  const bob = Math.abs(Math.sin(c)) * (undead ? 0.03 : 0.04) * gait;
  const dash = st === 'dash' ? 0.12 : 0;
  return { rootY: bob, rootX: dash + (undead ? 0 : 0) };
}

/* ------------------------------------------------------------------ */
/* Death                                                                */
/* ------------------------------------------------------------------ */
const PIECES = [
  ['head', null], ['hat', null], ['jaw', null], ['knot', null],
  ['armL', null], ['elbowL', null], ['armR', null], ['elbowR', null],
  ['legL', null], ['kneeL', null], ['legR', null], ['kneeR', null],
  ['clothL', null], ['clothR', null], ['body', null],
];
const REST_H = { head: 0.14, hat: 0.06, jaw: 0.04, knot: 0.03, armL: 0.07, elbowL: 0.07, armR: 0.07, elbowR: 0.07, legL: 0.09, kneeL: 0.09, legR: 0.09, kneeR: 0.09, clothL: 0.05, clothR: 0.05, body: 0.14 };

function shatter(m, c) {
  const R = monsterDice(m, 'shatter');
  const o = m.obj;
  const p = m.model.parts;
  const bone = [];
  o.updateMatrixWorld(true);
  for (const [name] of PIECES) {
    const g = p[name];
    if (!g) continue;
    o.attach(g);
    const v = new THREE.Vector3(Math.sin(m.yaw) * -1 + (R() - 0.5) * 2.2, 2.2 + R() * 2.6, Math.cos(m.yaw) * -1 + (R() - 0.5) * 2.2);
    if (name === 'head') v.y += 1.2;
    bone.push({ g, v, w: new THREE.Vector3((R() - 0.5) * 10, (R() - 0.5) * 6, (R() - 0.5) * 10), rest: REST_H[name], grounded: false, tgt: new THREE.Euler((R() < 0.5 ? 1 : -1) * Math.PI * 0.5, R() * TAU, (R() - 0.5) * 0.6) });
  }
  m.deadFlags.bone = bone;
  const g = m.game;
  scatter(g, m.x, m.y + 1.0, m.z, BONES, 24, 4.4, 0.12, 0.9, 8, 3);
  spray(g, m.x, m.y + 0.3, m.z, 0x3aff7a, 22, 4.4, 0.12, 0.6);
  g.shake(0.3);
}

export function dead(m, dt, c) {
  const o = m.obj;
  const fl = c.fl;
  const g = m.game;
  const p = m.model.parts;

  if (m.model.kind?.apart) {
    // Dead already: the curse lets go of him, and his bones fall where they will. (One that was never bones says itself what comes out of it, and when.)
    const { souls = ghostOf(m), glow = glowOf(m), bits = BONES, dust = 0xd9cfb4, falls = [0.12, 0.6, 0.8], gone = 1.9 } = m.model.kind;
    m.lasts = gone + 0.65;
    o.position.set(m.x, m.y, m.z);
    o.rotation.set(0, m.yaw, 0);
    o.scale.setScalar(c.bs);
    const F = m.model.kind.apart(m, dt, c.u, m.deadSide || 1, (b, v) => {
      if (v > 1.6) g.fx.dust(m.x + b.o.position.x * Math.cos(m.yaw) + b.o.position.z * Math.sin(m.yaw), m.y, m.z + b.o.position.z * Math.cos(m.yaw) - b.o.position.x * Math.sin(m.yaw), 1, 0.5, dust);
    });
    for (const { R } of monsterEvents(m, 'souls', 60, c.u > falls[0] && c.u < falls[1])) g.fx.emit(m.x + (R() - 0.5) * 0.4, m.y + 0.8 + R() * 0.9, m.z + (R() - 0.5) * 0.4, (R() - 0.5) * 0.6, 1.8 + R(), (R() - 0.5) * 0.6, souls[(R() * 3) | 0], 0.1, 0.8, -0.8);
    if (!fl.land && c.u > (falls[2] ?? falls[1])) {
      fl.land = true;
      shock(g, m.x, m.y, m.z, glow, 1.5);
      scatter(g, m.x, m.y + 0.3, m.z, bits, 14, 2.8, 0.09, 0.8, 8, 2.5);
      g.shake(0.2);
    }
    const k2 = c.dissolve(gone, 0.65, FX[m.type].death, 5);
    for (const b of F.all) if (b.free) b.o.scale.setScalar(1 - k2 * k2);
    for (const { R } of monsterEvents(m, 'rise', 22, k2 > 0.2 && k2 < 1)) g.fx.emit(m.x + (R() - 0.5) * 1.6, m.y + 0.3, m.z + (R() - 0.5) * 1.6, 0, 2.2 + R() * 2, 0, souls[(R() * 3) | 0], 0.14, 1.0, -0.8);
    return;
  }
  if (m.model.kind) {
    const { down = 0.78, gone = 1.35 } = m.model.kind.fall || {};
    m.lasts = gone + 0.6;
    fallMan(m, dt, c.u, m.deadSide || 1);
    o.position.set(m.x, m.y, m.z);
    o.rotation.set(0, m.yaw, 0);
    if (!fl.land && c.u > down) {
      fl.land = true;
      shock(g, m.x, m.y, m.z, 0xd9c9a0, 1.6);
      if (!isCursed(m)) scatter(g, m.x, m.y + 0.5, m.z, [0xd4b050, 0xffd23f, 0xffffff], 10, 3.2, 0.1, 0.8, 8, 2.5);
      g.shake(0.2);
    }
    const k2 = c.dissolve(gone, 0.6, FX[m.type].death, 3);
    o.scale.setScalar(c.bs * (1 - k2 * k2));
    return;
  }
  if (!isCursed(m)) {
    const k = c.ease(clamp(c.u / 0.7, 0, 1));
    const step = clamp(c.u / 0.25, 0, 1);
    o.position.set(m.x, m.y, m.z);
    o.rotation.set(0, m.yaw, 0);
    m.model.root.rotation.x = -1.5 * k * k;
    m.model.root.position.y = 0.1 * k;
    p.body.rotation.set(-0.3 * step, 0, 0);
    p.head.rotation.x = -0.5 * step + 0.4 * k;
    p.armR.rotation.set(-2.4 * (1 - k) - 0.2 * k, 0, 0.8 + k * 0.5);
    p.armL.rotation.set(-1.8 * (1 - k), 0, -(0.9 + k * 0.6));
    p.elbowR.rotation.x = -0.6;
    p.elbowL.rotation.x = -0.5;
    p.legL.rotation.x = 0.4 * step - 0.3 * k;
    p.legR.rotation.x = -0.5 * step + 0.2 * k;
    p.kneeL.rotation.x = 0.6 * k;
    p.kneeR.rotation.x = 0.3 * k;
    p.hat.rotation.x = -0.4 * k;
    if (!fl.land && c.u > 0.62) {
      fl.land = true;
      shock(g, m.x, m.y, m.z, 0xd9c9a0, 1.6);
      scatter(g, m.x, m.y + 0.5, m.z, [0xd4b050, 0xffd23f, 0xffffff], 10, 3.2, 0.1, 0.8, 8, 2.5);
      g.shake(0.2);
    }
    const k2 = c.dissolve(1.0, 0.65, FX[m.type].death, 3);
    o.scale.setScalar(c.bs * (1 - k2 * k2));
    return;
  }

  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  o.scale.setScalar(c.bs);
  if (!fl.bone) {
    if (c.u < 0.16) {
      const s = c.u / 0.16;
      m.model.root.rotation.x = -0.25 * s;
      p.head.rotation.x = -0.6 * s;
      p.jaw.rotation.x = 0.7 * s;
      p.armR.rotation.x = -1.0 * s;
      p.armL.rotation.z = -0.9 * s;
      for (const { R } of monsterEvents(m, 'souls', 40)) g.fx.emit(m.x + (R() - 0.5) * 0.5, m.y + 0.5 + R() * 1.4, m.z + (R() - 0.5) * 0.5, 0, 1.4, 0, ghostOf(m)[(R() * 3) | 0], 0.09, 0.6, -0.4);
    } else {
      m.model.root.rotation.x = 0;
      shatter(m, c);
    }
    return;
  }
  const floor = m.y;
  const k2 = c.dissolve(1.7, 0.85, FX[m.type].death, 5);
  for (const b of fl.bone) {
    const gr = b.g;
    b.v.y -= 15 * dt;
    gr.position.x += b.v.x * dt;
    gr.position.y += b.v.y * dt;
    gr.position.z += b.v.z * dt;
    const ground = b.rest + (floor - m.y);
    if (gr.position.y < ground) {
      gr.position.y = ground;
      if (b.v.y < -1.2) {
        b.v.y *= -0.32;
        b.v.x *= 0.6;
        b.v.z *= 0.6;
        b.w.multiplyScalar(0.55);
        if (monsterDice(m, `bone${fl.bone.indexOf(b)}`, (b.hops = (b.hops || 0) + 1))() < 0.5) g.fx.dust(m.x + gr.position.x, m.y, m.z + gr.position.z, 1, 0.5, 0xd9cfb4);
      } else {
        b.v.set(0, 0, 0);
        b.grounded = true;
      }
    }
    if (b.grounded) {
      gr.rotation.x += (b.tgt.x - gr.rotation.x) * Math.min(1, dt * 7);
      gr.rotation.y += (b.tgt.y - gr.rotation.y) * Math.min(1, dt * 7);
      gr.rotation.z += (b.tgt.z - gr.rotation.z) * Math.min(1, dt * 7);
    } else {
      gr.rotation.x += b.w.x * dt;
      gr.rotation.y += b.w.y * dt;
      gr.rotation.z += b.w.z * dt;
    }
    gr.scale.setScalar(1 - k2 * k2);
  }
  if (k2 > 0 && !fl.wisp) {
    fl.wisp = true;
    g.vfx.glow?.(m.x, m.y + 0.5, m.z, glowOf(m), 3.2, 0.7, { grow: 0.6 });
  }
  for (const { R } of monsterEvents(m, 'rise', 22, k2 > 0.2 && k2 < 1)) g.fx.emit(m.x + (R() - 0.5) * 1.6, m.y + 0.3, m.z + (R() - 0.5) * 1.6, 0, 2.2 + R() * 2, 0, ghostOf(m)[(R() * 3) | 0], 0.14, 1.0, -0.8);
}
