import { JOINT_TYPES, addJoints, kneeLift, poseJoints, relaxJoints } from './limbJoints.js';
import { buildDarkElfScout, buildDarkDwarfCannoneer, buildDarkElfRogue, buildDarkDwarfHunter, buildDarkElfMage, buildDarkDwarfWarrior, dwarfGrip } from './darkRaiders.js';
import { TIDE_DEN, inGrandiosePool } from '../data/tideDen.js';
import { worldClockSynced, worldMs } from '../world/worldClock.js';
import * as THREE from 'three';
import { wormSand } from './sandwormAI.js';
import { serverAnimState, strokesOf, leadOf, hopsToAttack, hopHeight } from './serverAnim.js';
import { dragonLanded, poseDragonBlow, wraithSwoop } from './dragonBlow.js';
import { blowTime, noteBlow, noteLocalBlow, strokeOf, worldBlow } from './blow.js';
import { addSpecialPose, dropSpecial, glowSpecial, noteSpecial, tickSpecial, undoSpecialPose } from './bossSpecials.js';
import { calmGlow, stepOf, tickStrike } from './strikeFx.js';
import { INTERP_DELAY, pushSample, sampleAt } from './serverMotion.js';
import { armoredDamage, monsterArmor, monsterHp, monsterLevel } from '../data/combatStats.js';

import { CROC_ZONE } from './oasiscrocAI.js';
import { WOLF_SCALE, ALPHA_SCALE, WOLF_PACKS, WOLF_PACK_SIZE } from './wolfAI.js';
import { GREATER_DEMON_SCALE } from './demonModel.js';
import { NORTH_FOREST_KINDS } from '../world/northForest.js';
import { REGIONS, landsNear, nextRegionType, inLands, REGION_MIN_FROM_PLAYER, REGION_NPC_CLEAR, REGION_CULL } from './regionMobs.js';
import { OASIS } from '../world/desert.js';
import { buildBudgeDragon, buildLavaBudgeDragon, buildGiantBudgeDragon, buildFowl } from './creatures.js';
import { buildSlime, buildBoar, buildWraith } from './gateBrood.js';
import { giantBudgeThink, giantBudgeState } from './giantBudgeAI.js';
import { GIANT_BUDGE_STATES } from '../data/giantBudge.js';
import { varkarnState } from './varkarnAI.js';
import { VARKARN_SCALE, TUSKBEETLE_SCALE } from './varkarnModel.js';
import { morrowState } from './morrowgauntAI.js';
import { MORROW_SCALE, GLOAMHOUND_SCALE } from './morrowgauntModel.js';
import { bellwardenState } from './bellwardenAI.js';
import { BELLWARDEN_SCALE, SHELLSCUTTLER_SCALE } from './bellwardenModel.js';
import { velthraState } from './velthraAI.js';
import { VELTHRA_SCALE, THORNLING_SCALE } from './velthraModel.js';
import { skyrendState } from './skyrendAI.js';
import { SKYREND_SCALE, STORMFLEDGLING_SCALE } from './skyrendModel.js';
import { quagmawState } from './quagmawAI.js';
import { QUAGMAW_SCALE, BOGLING_SCALE } from './quagmawModel.js';
import { grimthreshState } from './grimthreshAI.js';
import { sobekarState } from './sobekarAI.js';
import { SOBEKAR_SCALE, SICKLERAPTOR_SCALE } from './sobekarModel.js';
import { PIRATE_KING_SCALE, CORSAIR_SCALE, DROWNED_SCALE, GUNNER_SCALE, FIRST_MATE_SCALE } from '../data/pirateKing.js';
import { DARK_PRINCE_SCALE, DARK_BLADE_SCALE, DARK_HEXER_SCALE, SHADOWGUARD_SCALE } from '../data/darkPrince.js';
import { BLACK_ROCK_SCALE, DARK_DWARF_SCALE, SLAGMASTER_SCALE } from '../data/blackRock.js';
import { CYCLOPS_BRUTE_SCALE, CYCLOPS_HURLER_SCALE, CYCLOPS_KING_SCALE, HERDMASTER_SCALE, STONESEER_SCALE } from '../data/cyclopsKing.js';
import { CINDER_THRALL_SCALE, EMBER_CASTER_SCALE, FLAMECALLER_SCALE, FURNACE_WARDEN_SCALE, MAGMA_LORD_SCALE } from '../data/magmaLord.js';
import { CHAIN_WARDEN_SCALE, HELL_BRUTE_SCALE, HELL_CALLER_SCALE, PIT_TYRANT_SCALE } from '../data/pitTyrant.js';
import { GRAND_BOSSES, GRAND_MOBS, GRAND_SCALE } from '../data/grandBosses.js';
import { EMBALMER_SCALE, GREAT_SPHINX_SCALE, SUN_VIZIER_SCALE, TOMB_JACKAL_SCALE } from '../data/greatSphinx.js';
import { GRIMTHRESH_SCALE, STRAWLING_SCALE } from './grimthreshModel.js';
import { buildDarksycleDragon } from './darksycle.js';
import { fallDarksycle, poseDarksycle } from './darksycleAnim.js';
import { buildVolcanumDragon } from './volcanum.js';
import { volcanumThink, volcanumPose } from './volcanumAI.js';
import { buildOrcScout, buildOrcWarrior, buildOrcWarlock, BLADE_GUARD, GRIP } from './orc.js';
import { FEL_BOLT, felBoltMs } from '../data/orcWarband.js';
import { buildSnowYeti, buildYetiKing } from './yeti.js';
import { buildHolyKnight, buildDemonKnight } from './knights.js';
import { knightThink, animateKnight, knightHoldsWarn, KNIGHT_BUSY } from './knightAI.js';
import { KNIGHT_TYPES } from '../data/knights.js';
import { THRONE_SCALE } from '../data/throneLords.js';
import { GREAT_BOSSES, isGreatBoss } from '../data/greatBosses.js';
import { GREAT_MOBS } from '../data/greatMobs.js';
import { yetiThink, animateYeti, yetiHoldsWarn, YETI_BUSY, YETI_WIND } from './yetiAI.js';
import { FAMILY_DEFS, FAMILY_BY_TYPE, familyFx } from './mobFamilies.js';
import { clamp, lerp, RNG } from '../engine/voxel.js';
import { bendWing } from './dragonWing.js';
import { statusFx } from '../systems/skillfx.js';
import { isHidden } from '../systems/rogue.js';
import { clockPhase, monsterDice, monsterEvents } from './monsterDice.js';
import { debugTankHpLabel } from '../debug/flags.js';
import { ZONE, GATE, TOWN, WATER_Y, CENTER, MINE, LAKE } from '../world/terrain.js';
import { CHICKEN_NESTS, CHICKEN_RESPAWN } from '../data/chickens.js';
import { blowHeard, monsterVoice } from '../net/hunterSound.js';

/** Damage numbers further than this from the hunter are not shown. */
export const DAMAGE_TEXT_RANGE = 45;
/** How long a status another hunter spent early keeps running here: the cast that spent it is told just after. */
export const ENDED_LINGER = 0.5;

/** The Budge Dragon and its lava cousin share one brain and one set of animations. */
const isBudge = (type) => type === 'budgedragon' || type === 'lavabudgedragon' || type === 'giantbudgedragon';
/** The Ravenous Snow Yeti King is a Snow Yeti grown huge: the same brain, body and death. */
const isYeti = (type) => type === 'snowyeti' || type === 'yetiking';
/** The raider-camp orcs: the scout, the warrior and the warlock share one body (src/entities/orc.js). */
const CAMP_TYPES = new Set(['orcscout', 'orcwarrior', 'orcwarlock', 'darkelfscout', 'darkdwarfcannoneer', 'darkelfrogue', 'darkdwarfhunter', 'darkelfmage', 'darkdwarfwarrior']);
const isCampFighter = (type) => CAMP_TYPES.has(type);
/**
 * The melee orcs' fight, in solo play: how fast they amble, where they stop and start the swing, the marked line, the
 * windup, the window the blow lands in and how far it reaches, the knockback, and the rest after. The scout hacks
 * quickly; the warrior's great axe comes down slower and harder. On World 1 the server times both.
 */
const ORC_MELEE = {
  darkelfscout: { wander: 1.4, stop: 1.5, start: 2.4, tele: [1.1, 2.7], wind: 0.42, hit: [0.1, 0.22], reach: 1.2, knock: 4, strike: 0.4, rest: 0.35, cd: [0.7, 0.3], tone: [230, 120] },
  darkelfrogue: { wander: 1.4, stop: 1.5, start: 2.4, tele: [1.1, 2.7], wind: 0.34, hit: [0.1, 0.22], reach: 1.2, knock: 4, strike: 0.4, rest: 0.35, cd: [0.55, 0.25], tone: [230, 120] },
  orcscout: { wander: 1.05, stop: 1.65, start: 2.35, tele: [1.2, 2.6], wind: 0.42, hit: [0.1, 0.22], reach: 1.15, knock: 5, strike: 0.48, rest: 0.42, cd: [0.85, 0.4], tone: [90, 70] },
  darkdwarfwarrior: { wander: 0.9, stop: 1.75, start: 2.6, tele: [1.6, 3], wind: 0.65, hit: [0.12, 0.26], reach: 1.45, knock: 8, strike: 0.55, rest: 0.6, cd: [1.2, 0.4], tone: [82, 42] },
  orcwarrior: { wander: 0.95, stop: 1.85, start: 2.6, tele: [1.6, 3], wind: 0.55, hit: [0.12, 0.26], reach: 1.45, knock: 7, strike: 0.55, rest: 0.55, cd: [1.1, 0.4], tone: [70, 52] },
};
/** How each orc walks and swings: stride, pace of the gait, and its windup and strike times for the pose. */
const ORC_GAIT = {
  darkelfscout: { stride: 0.68, pace: 1.15, wind: 0.42, strike: 0.2 },
  darkelfrogue: { stride: 0.68, pace: 1.28, wind: 0.34, strike: 0.2 },
  darkdwarfcannoneer: { stride: 0.5, pace: 0.9, wind: FEL_BOLT.windMs / 1000, strike: 0.2 },
  darkdwarfhunter: { stride: 0.5, pace: 1.05, wind: FEL_BOLT.windMs / 1000, strike: 0.2 },
  orcscout: { stride: 0.62, pace: 1, wind: 0.42, strike: 0.2 },
  darkdwarfwarrior: { stride: 0.53, pace: 0.98, wind: 0.65, strike: 0.22 },
  darkelfmage: { stride: 0.42, pace: 0.94, wind: FEL_BOLT.windMs / 1000, strike: 0.14 },
  orcwarrior: { stride: 0.55, pace: 0.88, wind: 0.55, strike: 0.22 },
  orcwarlock: { stride: 0.42, pace: 0.92, wind: FEL_BOLT.windMs / 1000, strike: 0.14 },
};
const _felHand = new THREE.Vector3();
/** What a fallen orc crumbles into: green skin and its own gear (the scout's leather, the warrior's iron, the warlock's robe). */
const ORC_DUST = {
  darkelfscout: [0x402769, 0x50ffda, 0xe9e1ff],
  darkelfrogue: [0x34304c, 0xe099ff, 0x982346],
  darkdwarfcannoneer: [0x49546b, 0xe9a34d, 0xb55728],
  darkdwarfhunter: [0x175649, 0x9cfc8a, 0xb69a76],
  orcscout: [0x6a9a48, 0x5a4030, 0xe6dcc4],
  darkdwarfwarrior: [0xb62b22, 0x7592a6, 0xff7934],
  darkelfmage: [0x4d2384, 0xcc84ff, 0xffedff],
  orcwarrior: [0x6a9a48, 0x5d6b7a, 0xe6dcc4],
  orcwarlock: [0x7a9a6a, 0x4a2a6a, 0x86ff4e],
};

/** An orc ambling round its camp between fights: a new spot every few seconds, walked to at `pace`. */
function orcAmble(m, dt, pace) {
  m.wanderT -= dt;
  if (m.wanderT <= 0) {
    m.wanderT = 2 + Math.random() * 2.4;
    const a = Math.random() * TAU;
    const rr = 2 + Math.random() * 7;
    m.target = { x: m.home.x + Math.cos(a) * rr, z: m.home.z + Math.sin(a) * rr };
  }
  const tx = m.target.x - m.x;
  const tz = m.target.z - m.z;
  const td = Math.hypot(tx, tz);
  if (td <= 0.6) return [0, 0];
  m.yaw += angDiff(m.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 5);
  return [(tx / td) * pace, (tz / td) * pace];
}

/**
 * The warlock lets go of the fel fire in its hand, at the point (ax, ay, az). In solo play the bolt is real and
 * strikes the hunter it meets. On World 1 it only shows: the server decides whether it lands, and the bolt flies the
 * same time the server waits (felBoltMs), bursting where it was aimed.
 */
function fireCampProjectile(m, ax, ay, az, looksOnly) {
  const g = m.game;
  const mage = m.type === 'darkelfmage';
  const cannon = m.type === 'darkdwarfcannoneer';
  const hunter = m.type === 'darkdwarfhunter';
  const orb = (hunter || cannon) ? m.model?.parts?.muzzle : m.model?.parts?.orb;
  if (orb) orb.getWorldPosition(_felHand);
  else _felHand.set(m.x + Math.sin(m.yaw) * 0.7, m.y + 1.5, m.z + Math.cos(m.yaw) * 0.7);
  const hx = _felHand.x;
  const hy = _felHand.y;
  const hz = _felHand.z;
  const dist = Math.hypot(ax - m.x, az - m.z);
  m.shotAt = [ax, ay, az];
  const T = looksOnly ? Math.max(0.12, felBoltMs(dist) / 1000 - (m.t || 0)) : Math.max(0.12, dist / FEL_BOLT.speed);
  const vx = (ax - hx) / T;
  const vz = (az - hz) / T;
  const vy = (ay - hy) / T;
  const life = looksOnly ? T : T + (FEL_BOLT.carry + 2) / FEL_BOLT.speed;
  g.spawnProjectile({ owner: 'enemy', kind: mage ? 'moonbolt' : hunter ? 'hunterbolt' : cannon ? 'cannonball' : 'felbolt', x: hx, y: hy, z: hz, vx, vz, vy, dmg: looksOnly ? 0 : m.def.dmg, life, r: 0.45, ...(looksOnly ? { cosmetic: true, pierce: true } : {}) });
  if (mage) {
    g.fx.burst(hx, hy, hz, [0xffedff, 0xcc84ff, 0x8d45ea], 12, 3, 0.09, 0.4);
    g.vfx?.flash?.(hx, hy, hz, 0xcc84ff, 2.4, 0.16);
    g.audio.tone(610, 0.23, 'sine', 0.07, -330);
    return;
  }
  if (hunter) {
    g.fx.burst(hx, hy, hz, [0xc6ffbe, 0x73bd68], 6, 2, 0.05, 0.2);
    g.audio.tone(510, 0.13, 'triangle', 0.09, -300);
    return;
  }
  if (cannon) {
    g.fx.burst(hx, hy, hz, [0xffec96, 0xee7622, 0x635652], 18, 4, 0.11, 0.42);
    g.vfx?.flash?.(hx, hy, hz, 0xff8a29, 3, 0.18);
    g.audio.tone(114, 0.3, 'sawtooth', 0.12, -88);
    return;
  }
  g.fx.burst(hx, hy, hz, [0xdcffb4, 0x86ff4e, 0x3cc624], 10, 3, 0.09, 0.4);
  g.vfx?.flash?.(hx, hy, hz, 0x5ee82c, 2.4, 0.16);
  g.audio.tone(330, 0.2, 'sawtooth', 0.05, -220);
}

const TAU = Math.PI * 2;
function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function hitReactionPose(dx, dz, yaw, weight = 1) {
  const length = Math.hypot(dx, dz) || 1;
  const nx = dx / length;
  const nz = dz / length;
  const forward = nx * Math.sin(yaw) + nz * Math.cos(yaw);
  const side = nx * Math.cos(yaw) - nz * Math.sin(yaw);
  const mass = clamp(weight, 0.25, 1.5);
  return {
    pitch: -forward * 0.22 * mass,
    roll: -side * 0.28 * mass,
    twist: side * 0.14 * mass,
  };
}

function ease(t) {
  return t * t * (3 - 2 * t);
}
function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

const DEATH_DUR = { slime: 0.6, voidslime: 0.65, boar: 1.3, wraith: 0.9, budgedragon: 1.8, lavabudgedragon: 2.0, giantbudgedragon: 2.6, darksycledragon: 2.6, volcanum: 2.6, darkelfmage: 1.35, darkdwarfwarrior: 1.4, darkelfrogue: 1.25, darkdwarfhunter: 1.35, darkelfscout: 1.25, darkdwarfcannoneer: 1.35, orcscout: 1.25, orcwarrior: 1.4, orcwarlock: 1.35, snowyeti: 2.3, yetiking: 2.9, demonknight: 2.2, holyknight: 2.2, chicken: 0.65 };
const TELE_COL = { boar: 0xff5a3a, budgedragon: 0xff7a2a, lavabudgedragon: 0xff4a10, giantbudgedragon: 0xff6a2a, darksycledragon: 0xb25cff, volcanum: 0xff5a12, wraith: 0xc27bff, darkelfmage: 0xc584ff, darkdwarfwarrior: 0xff7934, darkelfrogue: 0xe099ff, darkdwarfhunter: 0x9cfc8a, darkelfscout: 0x50ffda, darkdwarfcannoneer: 0xff9526, orcscout: 0xc45a2a, orcwarrior: 0xd0402a, orcwarlock: 0x5ee82c, snowyeti: 0x7fd0ff, yetiking: 0x7fd0ff, demonknight: 0xff3a1a, holyknight: 0x6fb8ff };

const DRAGON_HOVER = 1.0;
const DRAGON_AIR_H = 5.2;
const DRAGON_ASCEND = 0.95;
const DRAGON_AIR = 4.0;
const DRAGON_DESCEND = 0.75;
const DRAGON_AIR_PLAN = [
  { at: 0.12, k: 'fan' },
  { at: 1.0, k: 'rain' },
  { at: 1.9, k: 'gloom' },
  { at: 2.65, k: 'fan' },
  { at: 3.2, k: 'rain' },
];
const AIR_STATES = new Set(['ascend', 'air', 'descend']);


export const DEFS = {
  chicken: { name: 'Chicken', hp: 8, radius: 0.42, speed: 3.4, dmg: 0, gold: [1, 2], aggro: 0, build: buildFowl },
  slime: { name: 'Gate Slime', hp: 18, radius: 0.5, speed: 2.6, dmg: 2, gold: [2, 5], aggro: 9, build: () => buildSlime('green') },
  voidslime: { name: 'Void Slime', hp: 26, radius: 0.55, speed: 3.0, dmg: 3, gold: [4, 8], aggro: 11, build: () => buildSlime('purple') },
  boar: { name: 'Thorn Boar', hp: 38, radius: 0.7, speed: 2.5, dmg: 3, gold: [5, 10], aggro: 10, build: buildBoar },
  wraith: { name: 'Gate Wraith', hp: 24, radius: 0.5, speed: 2.2, dmg: 2, gold: [6, 12], aggro: 13, build: buildWraith },
  budgedragon: { name: 'Green Budge Dragon', hp: 64, radius: 0.85, speed: 3.1, dmg: 4, gold: [12, 22], aggro: 12, build: buildBudgeDragon },
  // The Volcano Den's guards: a Budge Dragon grown huge on lava. Level 150 (see the catalog).
  lavabudgedragon: { name: 'Lava Budge Dragon', hp: 520, radius: 1.15, speed: 3.7, dmg: 7, gold: [140, 240], aggro: 16, build: buildLavaBudgeDragon },
  giantbudgedragon: { name: 'Giant Budge Dragon', hp: 640, radius: 2.1, speed: 2.9, dmg: 6, gold: [260, 420], aggro: 20, build: buildGiantBudgeDragon },
  darksycledragon: { name: 'Darksycle Dragon', hp: 155, radius: 1.9, speed: 2.7, dmg: 5, gold: [30, 48], aggro: 17, build: buildDarksycleDragon },
  volcanum: { name: 'Volcanum', hp: 2400, radius: 2.55, speed: 3.15, dmg: 12, gold: [700, 1100], aggro: 30, build: buildVolcanumDragon },
  snowyeti: { name: 'Ravenous Snow Yeti', hp: 210, radius: 2.4, speed: 3.0, dmg: 5, gold: [55, 85], aggro: 18, build: buildSnowYeti },
  // The Frozen Throne's lord: the largest of the yetis, crowned in ice, with a giant frozen axe. Level 300 (see the catalog).
  yetiking: { name: 'Ravenous Snow Yeti King', hp: 2600, radius: 3.6, speed: 3.0, dmg: 12, gold: [800, 1200], aggro: 30, build: buildYetiKing },
  demonknight: { name: 'Demon Knight', hp: 320, radius: 1.05, speed: 3.1, dmg: 5, gold: [90, 140], aggro: 14, build: buildDemonKnight },
  holyknight: { name: 'Holy Knight', hp: 300, radius: 1.05, speed: 3.0, dmg: 5, gold: [90, 140], aggro: 14, build: buildHolyKnight },
  keepwarden: { name: 'Keep Warden', hp: 420, radius: 1.12, speed: 3.05, dmg: 7, gold: [110, 160], aggro: 16, build: buildDemonKnight },
  darkelfscout: { name: 'Dark Elf Scout', hp: 58, radius: 0.52, speed: 3.8, dmg: 5, gold: [5, 11], aggro: 13, build: buildDarkElfScout },
  darkelfmage: { name: 'Dark Elf Mage', hp: 62, radius: 0.55, speed: 2.6, dmg: 8, gold: [7, 14], aggro: 14, build: buildDarkElfMage },
  darkdwarfwarrior: { name: 'Dark Dwarf Warrior', hp: 98, radius: 0.74, speed: 2.45, dmg: 8, gold: [7, 14], aggro: 12, build: buildDarkDwarfWarrior },
  darkelfrogue: { name: 'Dark Elf Rogue', hp: 54, radius: 0.52, speed: 4.1, dmg: 6, gold: [5, 11], aggro: 13, build: buildDarkElfRogue },
  darkdwarfcannoneer: { name: 'Dark Dwarf Cannoneer', hp: 86, radius: 0.7, speed: 2.1, dmg: 7, gold: [6, 13], aggro: 14, build: buildDarkDwarfCannoneer },
  darkdwarfhunter: { name: 'Dark Dwarf Hunter', hp: 76, radius: 0.7, speed: 2.7, dmg: 7, gold: [6, 13], aggro: 14, build: buildDarkDwarfHunter },
  orcscout: { name: 'Orc Scout', hp: 36, radius: 0.6, speed: 2.7, dmg: 4, gold: [2, 8], aggro: 12, build: buildOrcScout },
  // The scouts' camp-mates: the armoured warrior with his great axe, and the warlock who throws fel bolts (src/data/orcWarband.js).
  orcwarrior: { name: 'Orc Warrior', hp: 70, radius: 0.75, speed: 2.5, dmg: 6, gold: [5, 12], aggro: 12, build: buildOrcWarrior },
  orcwarlock: { name: 'Orc Warlock', hp: 46, radius: 0.6, speed: 2.4, dmg: 5, gold: [5, 12], aggro: 14, build: buildOrcWarlock },
};

Object.assign(DEFS, FAMILY_DEFS);
for (const [type, fx] of Object.entries(Object.fromEntries([...FAMILY_BY_TYPE].map(([t, f]) => [t, f.FX[t]])))) {
  if (fx.deathDur) DEATH_DUR[type] = fx.deathDur;
  if (fx.tele) TELE_COL[type] = fx.tele;
}

// Every monster is built with its wrists, ankles and feet jointed (src/entities/limbJoints.js), wherever it is shown.
for (const [type, d] of Object.entries(DEFS)) {
  const build = d.build;
  if (JOINT_TYPES.includes(type)) d.build = () => addJoints(type, build());
}

export const MONSTER_BUILDERS = Object.fromEntries(Object.entries(DEFS).map(([k, v]) => [k, v.build]));
export const MONSTER_STATS = Object.fromEntries(Object.entries(DEFS).map(([k, v]) => [k, { hp: v.hp, dmg: v.dmg, speed: v.speed }]));

/** Region / biome packs the World 1 server does not own. Do not spawn these while mmo is live. */
export const LOCAL_ONLY_ONLINE = new Set([
  'tiger', 'raptor', 'cursedpirate', 'pirate', 'sandworm', 'scorpion',
  'oasiscroc', 'timberwolf', 'grizzly', 'trex', 'orcscout', 'orcwarrior', 'orcwarlock', 'darkelfscout', 'darkdwarfcannoneer', 'darkelfrogue', 'darkdwarfhunter', 'darkelfmage', 'darkdwarfwarrior', 'snowyeti', 'volcanum', 'lesserdemon', 'greaterdemon',
]);

/** A monster World 1 does not run: made by this browser alone (not a debug spawn, not one already dying). */
export function localOnlyMonster(m) {
  return !!m && !m.serverAuthoritative && !m.dead && !m.remove && !m.debugSpawn && !m.puppet;
}

export function worldCombatLive(game) {
  return game?.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
}

export function tickServerSpawn(spawnT, dt) {
  return Math.max(0, (Number(spawnT) || 0) - Math.max(0, dt));
}

/** Seconds since World 1 began a monster's state (its `sa`, on the world clock), or 0 if unknown or far off. */
function stateAge(startedAt) {
  const at = Number(startedAt);
  if (!Number.isFinite(at) || !worldClockSynced()) return 0;
  const age = (worldMs() - at) / 1000;
  return age > 0 && age < 3 ? age : 0;
}

/**
 * The walking speed a turn on the spot counts as (src/entities/monsters.js animate): about the body's width of foot
 * travel a radian, up to a slow walk, and none while striking (an attack pose turns the whole body as it is).
 */
export function turnStepSpeed(yawRate, radius = 0.8, state = 'idle') {
  if (!Number.isFinite(yawRate) || /wind|attack|strike|bite|slam|snap|swipe|rake|gore|lunge|pounce|charge|dead/.test(String(state))) return 0;
  const v = Math.abs(yawRate) * Math.max(0.5, Math.min(2.5, radius || 0.8)) * 0.9;
  return v < 0.15 ? 0 : Math.min(1.1, v);
}

/** The screen's own steady clock (ms) for drawing World 1 monsters between server updates. */
const motionClock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** How big the demons of Hellmaw, the guard of the Tomb of Riddles and all of the four great instances stand. */
const DEN_SCALE = { hellbrute: HELL_BRUTE_SCALE, hellcaller: HELL_CALLER_SCALE, chainwarden: CHAIN_WARDEN_SCALE, pittyrant: PIT_TYRANT_SCALE, tombjackal: TOMB_JACKAL_SCALE, embalmer: EMBALMER_SCALE, sunvizier: SUN_VIZIER_SCALE, greatsphinx: GREAT_SPHINX_SCALE, ...GRAND_SCALE, ...Object.fromEntries([...Object.entries(GREAT_BOSSES), ...Object.entries(GREAT_MOBS)].map(([k, b]) => [k, b.scale])) };


export class Monster {
  constructor(game, type, x, z) {
    this.game = game;
    this.type = type;
    const d = DEFS[type];
    this.def = d;
    this.name = d.name;
    this.radius = d.radius;
    // Every monster has a level (the catalog's); it sets its armor and how hard it is to hit.
    this.level = monsterLevel(type);
    this.armor = monsterArmor(this.level);
    this.maxHp = monsterHp(d.hp);
    this.hp = this.maxHp;
    this.x = x;
    this.z = z;
    this.home = { x, z };
    this.y = game.world.heightAt(x, z);
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.yaw = Math.random() * TAU;
    this.state = 'idle';
    this.t = Math.random() * 3;
    this.cd = 1 + Math.random();
    this.hitCd = 0;
    this.stun = 0;
    this.poisonT = 0;
    this.poisonDps = 0;
    this.burnT = 0;
    this.burnDps = 0;
    this.slowT = 0;
    this.slowMul = 1;
    this.markT = 0;
    this.markAmp = 0;
    this.flash = 0;
    this.dead = false;
    this.deadT = 0;
    this.wanderT = 0;
    this.target = { x, z };
    this.phase = Math.random() * 10;
    this.spawnT = 0.6;
    this.id = 'm' + Math.random().toString(36).slice(2, 8);
    this.hover = type === 'wraith' ? 1.15 : type === 'darksycledragon' || type === 'volcanum' ? 1.0 : 0;
    this.realm = 'over';
    this.skyCd = 3.5 + Math.random() * 2.5;
    this.strikes = [];
    this.airCharge = null;
    this.airChargeT = 0;
    this.airEv = 0;
    this.orbitDir = Math.random() < 0.5 ? -1 : 1;

    const built = d.build();
    this.model = built;
    this.obj = new THREE.Group();
    this.obj.add(built.root);
    game.scene.add(this.obj);
    this.obj.position.set(x, this.y, z);
    this.baseScale = type === 'voidslime' ? 1.15 : type === 'lavabudgedragon' ? 1.45 : type === 'giantbudgedragon' ? 2.7 : type === 'darksycledragon' ? 2 : type === 'volcanum' ? 2.7 : type === 'trex' ? 3 : type === 'sandworm' ? 2.6 : type === 'oasiscroc' ? 1.1 : type === 'timberwolf' ? WOLF_SCALE : type === 'giantsnowwolf' ? WOLF_SCALE * 2.1 : type === 'yetiking' ? 3.2 : type === 'snowyeti' ? 2 : type === 'keepwarden' ? 1.12 : THRONE_SCALE[type] ? THRONE_SCALE[type] : type === 'grandiose' ? TIDE_DEN.scale : type === 'varkarn' ? VARKARN_SCALE : type === 'tuskbeetle' ? TUSKBEETLE_SCALE : type === 'morrowgaunt' ? MORROW_SCALE : type === 'gloamhound' ? GLOAMHOUND_SCALE : type === 'bellwarden' ? BELLWARDEN_SCALE : type === 'shellscuttler' ? SHELLSCUTTLER_SCALE : type === 'velthra' ? VELTHRA_SCALE : type === 'thornling' ? THORNLING_SCALE : type === 'skyrend' ? SKYREND_SCALE : type === 'stormfledgling' ? STORMFLEDGLING_SCALE : type === 'quagmaw' ? QUAGMAW_SCALE : type === 'bogling' ? BOGLING_SCALE : type === 'grimthresh' ? GRIMTHRESH_SCALE : type === 'strawling' ? STRAWLING_SCALE : type === 'sobekar' ? SOBEKAR_SCALE : type === 'sickleraptor' ? SICKLERAPTOR_SCALE : type === 'pirateking' ? PIRATE_KING_SCALE : type === 'darkprince' ? DARK_PRINCE_SCALE : type === 'darkelfblade' ? DARK_BLADE_SCALE : type === 'darkelfhexer' ? DARK_HEXER_SCALE : type === 'shadowguard' ? SHADOWGUARD_SCALE : type === 'cyclopsbrute' ? CYCLOPS_BRUTE_SCALE : type === 'cyclopshurler' ? CYCLOPS_HURLER_SCALE : type === 'herdmaster' ? HERDMASTER_SCALE : type === 'stoneseer' ? STONESEER_SCALE : type === 'cyclopsking' ? CYCLOPS_KING_SCALE : type === 'cinderthrall' ? CINDER_THRALL_SCALE : type === 'embercaster' ? EMBER_CASTER_SCALE : type === 'furnacewarden' ? FURNACE_WARDEN_SCALE : type === 'flamecaller' ? FLAMECALLER_SCALE : type === 'magmalord' ? MAGMA_LORD_SCALE : DEN_SCALE[type] ? DEN_SCALE[type] : type === 'blackrockking' ? BLACK_ROCK_SCALE : type === 'slagmaster' ? SLAGMASTER_SCALE : type === 'darkdwarfaxe' || type === 'darkdwarfbolt' ? DARK_DWARF_SCALE : type === 'corsair' ? CORSAIR_SCALE : type === 'gunner' ? GUNNER_SCALE : type === 'firstmate' ? FIRST_MATE_SCALE : type === 'drownedpirate' ? DROWNED_SCALE : type === 'greaterdemon' ? GREATER_DEMON_SCALE : type === 'orcwarrior' ? 1.16 : type === 'orcwarlock' ? 1.04 : 1;
    this.air = false;
    this.attacking = false;
    this.chargeDir = new THREE.Vector3();
    this.hitT = 0;
    this.landT = 0;
    this.pend = null;
    this.pendT = 0;
    this.teleSlot = null;
    this.teleKind = null;
    this.kick = 0;
    this.px = x;
    this.pz = z;
    this.avx = 0;
    this.avz = 0;
    this.yawRate = 0;
    this.prevYaw = this.yaw;
    this.stepIdx = 0;
    this.deadSide = Math.random() < 0.5 ? -1 : 1;
    this.hvy = 0;
    this.deadFlags = {};
    this.flashDir = { x: 0, z: 1 };
  }

  warn(kind, w, l, dur, atCenter = false) {
    const g = this.game;
    this.teleKind = kind;
    this.teleCenter = atCenter;
    this.teleSlot = g.fx.telegraph(this.x, this.y + this.hover * 0.2, this.z, this.yaw, kind, w, l, TELE_COL[this.type] || 0xff4a3a, dur);
    this.teleSlot.owner = this;
    this.teleL = l;
  }

  clearWarn() {
    if (this.teleSlot) {
      if (this.teleSlot.owner === this) this.game.fx.cancelTelegraph(this.teleSlot);
      this.teleSlot = null;
    }
  }

  placeWarn() {
    const sl = this.teleSlot;
    if (!sl || sl.owner !== this || !sl.active || this.teleKind === 'dive') return;
    const m = sl.mesh;
    const gy = this.game.world.heightAt(this.x, this.z);
    if (this.teleKind === 'line') {
      m.position.set(this.x + Math.sin(this.yaw) * this.teleL * 0.5, gy + 0.1, this.z + Math.cos(this.yaw) * this.teleL * 0.5);
      m.rotation.y = this.yaw;
    } else m.position.set(this.x, gy + 0.1, this.z);
  }

  afflict(kind, time, power) {
    if (this.dead) return;
    if (kind === 'poison') {
      this.poisonT = Math.max(this.poisonT || 0, time);
      this.poisonDps = Math.max(this.poisonDps || 0, power);
      this.ownPoisonT = Math.max(this.ownPoisonT || 0, time);
    } else if (kind === 'burn') {
      this.burnT = Math.max(this.burnT || 0, time);
      this.burnDps = Math.max(this.burnDps || 0, power);
      this.ownBurnT = Math.max(this.ownBurnT || 0, time);
    } else if (kind === 'slow') {
      const longer = time >= (this.slowT || 0);
      this.slowT = Math.max(this.slowT || 0, time);
      this.slowMul = longer ? power : Math.min(this.slowMul || 1, power);
    } else if (kind === 'mark') {
      this.markT = Math.max(this.markT || 0, time);
      this.markAmp = power;
    } else if (kind === 'stun') {
      this.stun = Math.max(this.stun || 0, time);
    }
    // A World 1 monster's movement and attacks run on the server, so it has to hear about these.
    if ((kind === 'stun' || kind === 'slow') && this.serverAuthoritative && this.serverId) {
      this.game?.mmo?.sendMonsterStatus?.(this.serverId, kind, time, kind === 'slow' ? this.slowMul : 0);
    }
    if (this.serverAuthoritative && this.serverId) this.tellAffliction(kind);
  }

  /**
   * Every hunter near a shared monster sees what a hit left on it (the flames, the poison, the slow, the mark, the
   * stars): told when it starts or is lengthened, at most a few times a second per kind (src/net/hunterFx.js).
   */
  tellAffliction(kind) {
    const left = kind === 'poison' ? this.poisonT : kind === 'burn' ? this.burnT : kind === 'slow' ? this.slowT : kind === 'mark' ? this.markT : this.stun;
    const now = Number(this.game?.time) || 0;
    const sent = (this.toldFx ||= {});
    if (!(left > 0) || now + left <= (sent[kind] || 0) + 0.25) return;
    sent[kind] = now + left;
    const v = kind === 'slow' ? this.slowMul : kind === 'mark' ? this.markAmp : 0;
    this.game?.mmo?.sendHunterFx?.({ k: 'afflict', a: kind, m: String(this.serverId), t: Math.round(left * 100) / 100, s: Math.round((v || 0) * 100) / 100 });
  }

  /**
   * A status spent before its time on this screen (Venom Burst bursting the poison): it ends here, and on every
   * screen that was shown it, at once.
   */
  endAffliction(kind) {
    const key = kind === 'poison' ? 'poisonT' : kind === 'burn' ? 'burnT' : kind === 'slow' ? 'slowT' : kind === 'mark' ? 'markT' : kind === 'stun' ? 'stun' : null;
    if (!key || !(this[key] > 0)) return;
    this[key] = 0;
    if (this.toldFx) this.toldFx[kind] = 0;
    if (this.serverAuthoritative && this.serverId) this.game?.mmo?.sendHunterFx?.({ k: 'afflict', a: kind, m: String(this.serverId), t: 0, s: 0 });
  }

  /** An affliction another hunter's hit left on this monster: the same look, never the damage (that is theirs). */
  showAffliction(kind, time, power) {
    if (this.dead) return;
    // Spent early on the other hunter's screen: it ends here too, after a short beat. The skill that spent it
    // (Venom Burst) is told just after this, and its stand-in must still find the poisoned foe to burst.
    if (time === 0) {
      const end = (t) => Math.min(t || 0, ENDED_LINGER);
      if (kind === 'poison') this.poisonT = end(this.poisonT);
      else if (kind === 'burn') this.burnT = end(this.burnT);
      else if (kind === 'slow') this.slowT = end(this.slowT);
      else if (kind === 'mark') this.markT = end(this.markT);
      else if (kind === 'stun') this.stun = end(this.stun);
      return;
    }
    if (!(time > 0)) return;
    if (kind === 'poison') this.poisonT = Math.max(this.poisonT || 0, time);
    else if (kind === 'burn') this.burnT = Math.max(this.burnT || 0, time);
    else if (kind === 'slow') {
      this.slowT = Math.max(this.slowT || 0, time);
      if (power > 0) this.slowMul = power;
    } else if (kind === 'mark') {
      this.markT = Math.max(this.markT || 0, time);
      if (power > 0) this.markAmp = power;
    } else if (kind === 'stun') this.stun = Math.max(this.stun || 0, time);
  }

  /**
   * Status effects on a server-driven monster: timers run here as in solo, and each poison or
   * burn tick is sent to the server as a damage-over-time hit instead of being taken off locally.
   */
  tickServerStatus(dt) {
    if (this.dead) return;
    const tick = (timeKey, dpsKey, accKey, carryKey, color, ownKey) => {
      // The puff every hunter sees leaves twice a second of World 1's clock, the same moments on every screen.
      const puffs = monsterEvents(this, timeKey, 2, this[timeKey] > 0);
      if (puffs.length) this.game.fx.burst(this.x, this.y + 0.8 + (this.hover || 0), this.z, color, 3, 1.4, 0.07, 0.35);
      if (!(this[timeKey] > 0)) return;
      this[timeKey] = Math.max(0, this[timeKey] - dt);
      // Only this hunter's own poison or burn deals its damage from here; one another hunter left is only shown.
      const own = this[ownKey] > 0;
      if (own) this[ownKey] = Math.max(0, this[ownKey] - dt);
      this[accKey] = (this[accKey] || 0) + dt;
      if (this[accKey] < 0.5) return;
      this[accKey] -= 0.5;
      if (own) this[carryKey] = (this[carryKey] || 0) + (this[dpsKey] || 0) * 0.5;
      const whole = Math.floor(this[carryKey]);
      if (whole >= 1) {
        this[carryKey] -= whole;
        this.game.strikeMonster(this, whole, 0, 0, 0, false, 'dot');
      }
    };
    tick('poisonT', 'poisonDps', '_poisAcc', '_poisCarry', 0x7dff5a, 'ownPoisonT');
    tick('burnT', 'burnDps', '_burnAcc', '_burnCarry', 0xff7a1a, 'ownBurnT');
    if (this.slowT > 0) this.slowT = Math.max(0, this.slowT - dt);
    if (this.markT > 0) this.markT = Math.max(0, this.markT - dt);
    this.stun = Math.max(0, (this.stun || 0) - dt);
  }

  tickStatus(dt) {
    if (this.dead) return false;
    const tick = (timeKey, dpsKey, accKey, color) => {
      if (this[timeKey] <= 0) return;
      this[timeKey] = Math.max(0, this[timeKey] - dt);
      this[accKey] = (this[accKey] || 0) + dt;
      if (this[accKey] < 0.5) return;
      this[accKey] -= 0.5;
      this.hp -= (this[dpsKey] || 0) * 0.5;
      this.game.fx.burst(this.x, this.y + 0.8 + (this.hover || 0), this.z, color, 3, 1.4, 0.07, 0.35);
    };
    tick('poisonT', 'poisonDps', '_poisAcc', 0x7dff5a);
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
      return true;
    }
    tick('burnT', 'burnDps', '_burnAcc', 0xff7a1a);
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
      return true;
    }
    if (this.slowT > 0) this.slowT = Math.max(0, this.slowT - dt);
    if (this.markT > 0) this.markT = Math.max(0, this.markT - dt);
    return false;
  }

  takeHit(dmg, dx, dz, knock, crit = false) {
    if (this.dead) return;
    if (this.markT > 0) dmg = Math.max(1, Math.round(dmg * (1 + (this.markAmp || 0.4))));
    dmg = armoredDamage(dmg, this.level);
    const g = this.game;
    this.hp -= dmg;
    this.flash = 0.18;
    const drake = isBudge(this.type);
    const dusk = this.type === 'darksycledragon';
    const volc = this.type === 'volcanum';
    const dragon = dusk || volc;
    const yeti = isYeti(this.type);
    const knight = KNIGHT_TYPES.has(this.type);
    const fam = FAMILY_BY_TYPE.get(this.type);
    const ffx = fam ? fam.FX[this.type] : null;
    const heavy = drake || dragon || yeti || knight || !!ffx?.heavy;
    this.stun = fam ? (fam.busy(this) ? 0 : ffx.stun ?? 0.2) : knight ? (KNIGHT_BUSY.has(this.state) ? 0 : 0.1) : yeti ? (YETI_BUSY.has(this.state) ? 0 : 0.1) : this.type === 'boar' && this.state === 'charge' ? 0.05 : heavy ? (this.state === 'windup' || this.state === 'breath' || this.state === 'bite' || AIR_STATES.has(this.state) || GIANT_BUDGE_STATES.has(this.state) ? 0 : 0.12) : 0.28;
    if (this.state === 'windup' && !heavy) {
      this.state = 'chase';
      this.clearWarn();
    }
    this.pend = null;
    this.hitT = 0.34;
    this.flashDir = { x: dx, z: dz };
    // Light creatures visibly give way; armored and massive enemies absorb more of the blow.
    this.hitWeight = clamp((0.45 + dmg / 55 + knock / 22) * (heavy ? 0.62 : 1.08), 0.35, 1.25);
    if (dragon && this.state === 'windup' && dmg >= (volc ? 28 : 14) && this.atk !== 'breath') {
      this.state = 'recover';
      this.t = 0;
      this.cd = 1.3;
      this.clearWarn();
      g.fx.ring(this.x, this.y + this.hover + 1.2, this.z, 0xffe27a, 12, 3, 0.1, 0.4);
      g.hud.floatText(...g.screenOf(this.x, this.y + this.hover + 2.4, this.z), 'Staggered', 'gold');
    }
    if (yeti && ['rakewind', 'breathwind', 'hurlwind'].includes(this.state) && dmg >= 20) {
      this.state = 'recover';
      this.t = 0;
      this.cd = 1.2;
      this.clearWarn();
      g.fx.ring(this.x, this.y + 2.2, this.z, 0xffe27a, 12, 3, 0.1, 0.4);
      g.hud.floatText(...g.screenOf(this.x, this.y + 4.2, this.z), 'Staggered', 'gold');
    }
    const inLeap = yeti && (this.state === 'leap' || this.state === 'slamwind');
    const k = knock / (ffx ? ffx.knock ?? 3 : this.type === 'boar' ? 1.6 : drake ? 2.4 : dragon ? 3.4 : yeti ? 5.5 : knight ? 6 : 1);
    this.vx = inLeap ? this.vx : dx * k * 1.7;
    this.vz = inLeap ? this.vz : dz * k * 1.7;
    if (!inLeap) this.vy = this.type === 'wraith' || dragon || yeti || knight || ffx?.noLift ? 0 : drake ? 1.2 : 2.6;
    if (drake && !this.enraged && this.hp > 0 && this.hp < this.maxHp * 0.4) this.enrage();
    if ((dragon || yeti || knight || ffx?.rage) && !this.enraged && this.hp > 0 && this.hp < this.maxHp * 0.5) this.enrage();
    this.air = this.type === 'slime' || this.type === 'voidslime' || inLeap ? this.air : false;
    const hx = this.x;
    const hy = this.y + 0.7 + this.hover;
    const hz = this.z;
    const sparkCol = ffx ? ffx.spark : this.type === 'chicken' ? [0xfffaf0, 0xf59a2a] : this.type === 'slime' ? [0xa4f58f, 0xffffff] : this.type === 'voidslime' || this.type === 'wraith' ? [0xdcb4ff, 0xffffff] : volc ? [0xffe08a, 0xff5a12, 0xffffff] : dusk ? [0xd8b0ff, 0xffffff] : yeti ? [0xe6f9ff, 0x9fdcff, 0xffffff] : this.type === 'demonknight' ? [0xff8a4a, 0xff3a1a, 0xffffff] : this.type === 'holyknight' ? [0xfff0b0, 0x9fd0ff, 0xffffff] : [0xfff2c0, 0xffb347, 0xffffff];
    g.fx.impact(hx - dx * this.radius * 0.6, hy + 0.2, hz - dz * this.radius * 0.6, dx, dz, sparkCol, (crit ? 0.85 : 0.5) * Math.min(1, 0.4 + dmg / 28));
    g.fx.burst(hx, hy, hz, ffx ? ffx.burst : this.type === 'chicken' ? [0xfffaf0, 0xf59a2a, 0xe03a3a, 0xffffff] : this.type === 'slime' ? [0x57d46c, 0xa4f58f, 0xffffff] : this.type === 'voidslime' || this.type === 'wraith' ? [0xc27bff, 0x8c52da, 0xffffff] : volc ? [0xff5a12, 0xffe08a, 0x1a1210] : dusk ? [0xb25cff, 0x4b3f8c, 0xffffff] : yeti ? [0xb4d0e6, 0xdcecf8, 0xffffff] : this.type === 'demonknight' ? [0x3a3a42, 0x6a6a74, 0xff3a1a] : this.type === 'holyknight' ? [0xdfe1e6, 0xffd27a, 0xffffff] : [0xc9967a, 0xff5a46, 0xffffff], crit ? 6 : 4, 1.15, 0.05, 0.28);
    // Only numbers the hunter could be watching: a sandworm mauling a boar across the map used to
    // pop its damage onto the hunter's screen.
    const hp0 = g.player?.pos;
    if (!hp0 || Math.hypot(hx - hp0.x, hz - hp0.z) <= DAMAGE_TEXT_RANGE) g.hud.floatText(...g.screenOf(hx, hy + 0.9, hz), String(dmg) + (crit ? '!' : ''), crit ? 'crit' : '');
    if ((this.state === 'idle' || this.state === 'wander' || this.state === 'peck') && this.type !== 'chicken') this.state = 'chase';
    if (this.hp <= 0) this.die();
  }

  /**
   * The direction a server-told blow came from, so the impact and the flinch point away from the hunter who struck,
   * on every screen alike: the local hunter, or another hunter's figure.
   */
  faceBlowFrom(attackerId) {
    const g = this.game;
    const who = attackerId != null ? String(attackerId) : '';
    if (!who) return false;
    const mine = who === String(g?.mmo?.you?.id ?? '');
    const remote = mine ? null : g?.remotes?.get?.('wv:' + who);
    const x = mine ? g?.player?.pos?.x : remote?.x;
    const z = mine ? g?.player?.pos?.z : remote?.z;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const dx = this.x - x;
    const dz = this.z - z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) return false;
    this.flashDir = { x: dx / d, z: dz / d };
    return true;
  }

  /**
   * One impact / spark / flinch per server hit_id, from whichever of
   * monster_state or combat_result arrives first. Its sound is heard by distance on every screen, and not at all
   * where the hunter who struck (`attackerId`) already played the blow's hit at their contact frame.
   */
  playServerHitFx(attackerId) {
    const id = this.lastServerHitId;
    if (id != null && this.lastServerHitFx === id) return false;
    if (id != null) this.lastServerHitFx = id;
    const g = this.game;
    this.flash = Math.max(this.flash || 0, 0.18);
    this.hitT = 0.34;
    this.kick = Math.max(this.kick || 0, 0.45);
    const hx = this.x;
    const hy = this.y + 0.7 + (this.hover || 0);
    const hz = this.z;
    const dx = this.flashDir?.x || 0;
    const dz = this.flashDir?.z || 1;
    try {
      g.fx?.impact?.(hx - dx * this.radius * 0.6, hy + 0.2, hz - dz * this.radius * 0.6, dx, dz, [0xfff2c0, 0xffb347, 0xffffff], 0.55);
      g.fx?.burst?.(hx, hy, hz, [0xfff2c0, 0xff5a46, 0xffffff], 4, 1.15, 0.05, 0.28);
      g.vfx?.sparks?.(hx, hy + 0.5, hz, [0xffffff, 0xffd67a], 8, 2, 0.06, 0.3, 1);
      if (!blowHeard(g, attackerId)) monsterVoice(g, this).hit();
    } catch { /* node tests stub fx */ }
    return true;
  }

  /**
   * Plays a server-driven attack lifecycle with this type's own animation states. The state
   * timer restarts on every change so a windup builds up instead of snapping to its end pose.
   */
  applyServerAnimState(serverState, startedAt = null) {
    noteBlow(this, String(serverState || 'idle'), stateAge(startedAt));
    noteSpecial(this, String(serverState || 'idle'), stateAge(startedAt));
    const next = serverAnimState(this.type, serverState, strokeOf(this, strokesOf(this.type)));
    if (next === this.state) return;
    this.state = next;
    // Time in the state from when World 1 began it (sa), not from when this screen heard: every screen poses the
    // windup, the strike and the fall at the same moment.
    this.t = stateAge(startedAt);
    if (this.type === 'giantbudgedragon') giantBudgeState(this, next);
    if (this.type === 'varkarn') varkarnState(this, next);
    if (this.type === 'morrowgaunt') morrowState(this, next);
    if (this.type === 'bellwarden') bellwardenState(this, next);
    if (this.type === 'velthra') velthraState(this, next);
    if (this.type === 'skyrend') skyrendState(this, next);
    if (this.type === 'quagmaw') quagmawState(this, next);
    if (this.type === 'grimthresh') grimthreshState(this, next);
    if (this.type === 'sobekar') sobekarState(this, next);
    // A family may have its own say (the pirates and the Pirate King: which stroke this is, and its mark on the ground).
    FAMILY_BY_TYPE.get(this.type)?.serverState?.(this, next);
    // The warlock lets the bolt go the moment World 1 says it did, at the point World 1 aimed it; the server decides
    // whether it strikes (src/data/orcWarband.js).
    if ((this.type === 'orcwarlock' || this.type === 'darkelfmage' || this.type === 'darkdwarfcannoneer' || this.type === 'darkdwarfhunter') && next === 'cast' && this.serverAim && this.game?.spawnProjectile) {
      fireCampProjectile(this, this.serverAim[0], this.serverAim[1], this.serverAim[2], true);
      this.serverAim = null;
    }
    if (next === 'wind' || next === 'strike' || this.type === 'darksycledragon') this.atk ||= 'slash';
    if (!hopsToAttack(this.type)) return;
    if (serverState === 'windup') {
      // The squash before the leap; the server owns the timing, so the hop itself waits for 'attack'.
      this.pend = { dx: 0, dz: 0, power: 0 };
      this.pendT = 0.55;
    } else if (serverState === 'attack') {
      if (!this.blow?.leapt) this.leap();
    } else this.pend = null;
  }

  /** A slime leaves the ground. */
  leap() {
    this.pend = null;
    this.svHop = 0;
    if (this.blow) this.blow.leapt = true;
    this.game?.fx?.dust?.(this.x, this.y, this.z, 3, 1, this.type === 'slime' ? 0xa4f58f : 0xc99aff);
  }

  /** Advances the visual hop of a server-driven slime (the server owns its position). */
  tickServerHop(dt) {
    if (this.pend) this.pendT = Math.max(0, this.pendT - dt);
    // It leaves the ground in time to come down on the hunter as World 1 lands the blow.
    if (this.pend && this.blow?.phase === 'wind' && this.blow.wind - this.blow.t < 0.34) this.leap();
    if (this.svHop == null) return;
    const HOP = 0.42;
    this.svHop += dt;
    const u = this.svHop / HOP;
    if (u >= 1) {
      this.svHop = null;
      this.hover = 0;
      this.air = false;
      this.vy = 0;
      this.landT = 0.26;
      return;
    }
    this.hover = hopHeight(u);
    this.air = true;
    this.vy = Math.cos(Math.PI * u) * 6;
  }

  applyServerState(state) {
    if (!state || !Number.isFinite(Number(state.hp))) return;
    this.serverAuthoritative = true;
    // The server runs every shared monster's chase, windup and strike, and only it can damage a
    // hunter. A browser that took control moved the monster locally but could never hurt anyone,
    // and its moves kept the server from attacking, so the monster crept after the hunter forever.
    this.serverController = false;
    this.adoptServerLooks();
    if (Number.isFinite(Number(state.sq))) this.stateN = Number(state.sq);
    const previousHp = this.hp;
    const maxHp = Number(state.maxHp ?? state.max_hp);
    if (Number.isFinite(maxHp) && maxHp > 0) this.maxHp = maxHp;
    // World 1's level for this one: the guild master may have moved its instance's (src/data/instances.js).
    const level = Number(state.level);
    if (Number.isFinite(level) && level > 0 && level !== this.level) {
      this.level = level;
      this.armor = monsterArmor(level);
    }
    if ([state.x, state.y, state.z].every((value) => Number.isFinite(Number(value)))) {
      const target = { x: Number(state.x), y: Number(state.y), z: Number(state.z), yaw: Number(state.yaw) || 0 };
      if (!this.serverTarget || this.serverController || Math.hypot(target.x - this.x, target.z - this.z) > 12) {
        this.x = target.x; this.y = target.y; this.z = target.z; this.yaw = target.yaw;
        // A jump (first sight, a respawn): no path to walk from where it was.
        this.motionBuf = [];
      }
      this.serverTarget = target;
      // The path it walked, drawn a moment behind so it moves at an even pace (src/entities/serverMotion.js).
      pushSample(this.motionBuf ||= [], target, motionClock());
    }
    // A fallen monster keeps falling: the server's last state (its last strike) must not play again on the corpse
    // when a later message about it arrives.
    // Where World 1 aimed a thrown attack (the Orc Warlock's fel bolt): every screen throws it at the same point.
    if (Array.isArray(state.aim) && state.aim.length === 3 && state.aim.every((v) => Number.isFinite(Number(v)))) this.serverAim = state.aim.map(Number);
    // Where its signature attack stands, faces and aims, and which one it is (src/entities/bossSpecials.js).
    if (Array.isArray(state.sp)) this.serverSp = state.sp;
    if (typeof state.state === 'string' && !this.dead) this.applyServerAnimState(state.state, state.sa);
    this.hp = Math.max(0, Math.min(this.maxHp, Number(state.hp)));
    const freshHit = state.hit_id != null && state.hit_id !== this.lastServerHitId;
    if (freshHit) this.lastServerHitId = state.hit_id;
    if (freshHit) this.faceBlowFrom(state.attacker_id);
    if (freshHit || (state.hit_id == null && this.hp < previousHp && this.hp > 0)) {
      const dealt = freshHit ? Number(state.damage) || 0 : previousHp - this.hp;
      const hp0 = this.game.player?.pos;
      if (dealt > 0 && (!hp0 || Math.hypot(this.x - hp0.x, this.z - hp0.z) <= DAMAGE_TEXT_RANGE)) {
        this.game.hud.floatText(...this.game.screenOf(this.x, this.y + 1.6, this.z), String(dealt) + (state.crit ? '!' : ''), state.crit ? 'crit' : '');
      }
      this.playServerHitFx(state.attacker_id);
    }
    if (state.attacker_id) this.lastAttackerId = state.attacker_id;
    if (this.hp <= 0 && !this.dead) this.die();
    else if (this.hp > 0 && this.dead) {
      this.dead = false;
      this.deadT = 0;
      this.remove = false;
      this.spawnT = 0;
      this.state = 'idle';
      this.vx = this.vz = this.vy = 0;
      this.obj.visible = true;
      this.obj.position.set(this.x, this.game.world.heightAt(this.x, this.z), this.z);
      this.clearWarn();
      this.clearStrikes();
    }
  }

  /**
   * Once a monster is the world's (it has its server id), what it shows comes from dice every screen shares
   * (src/entities/monsterDice.js): which way it falls, the phase of its sway.
   */
  adoptServerLooks() {
    if (this.serverId == null || this.looksFor === this.serverId) return;
    this.looksFor = this.serverId;
    const R = monsterDice(this, 'looks', 0);
    this.deadSide = R() < 0.5 ? -1 : 1;
    this.lookPhase = R() * 10;
    this.phase = clockPhase(this);
  }

  enrage() {
    const g = this.game;
    this.enraged = true;
    this.cd = Math.min(this.cd, 0.3);
    const dusk = this.type === 'darksycledragon';
    const volc = this.type === 'volcanum';
    const yeti = isYeti(this.type);
    if (dusk || volc) this.skyCd = Math.min(this.skyCd, 1.5);
    if (yeti) {
      this.state = 'roar';
      this.t = 0;
      this.roarBlast = false;
      this.clearWarn();
      g.shake(0.3);
    }
    const knight = KNIGHT_TYPES.has(this.type);
    const ffx = familyFx(this.type);
    g.audio.tone(dusk ? 160 : volc ? 70 : 90, 0.55, 'sawtooth', 0.16, -30);
    g.fx.ring(this.x, this.y + 0.3 + this.hover, this.z, ffx ? ffx.tele : volc ? 0xff5a12 : dusk ? 0xb25cff : yeti ? 0x7fd0ff : this.type === 'holyknight' ? 0x6fb8ff : this.type === 'demonknight' ? 0xff3a1a : 0xff6a2a, 10, 2.6, 0.1, 0.5);
    g.hud.floatText(...g.screenOf(this.x, this.y + this.hover + (ffx ? ffx.plateY : yeti ? (this.type === 'yetiking' ? 13.5 : 8.6) : knight ? 3.8 : volc ? 4.2 : 2.2), this.z), ffx?.rageText || (volc ? 'The mountain wakes!' : dusk ? 'Dusk Frenzy!' : yeti ? (this.type === 'yetiking' ? 'The King\'s Hunger!' : 'Ravenous Frenzy!') : knight ? 'The Eternal War!' : 'Enraged!'), 'crit');
  }

  die() {
    if (this.dead) return;
    dropSpecial(this);
    undoSpecialPose(this);
    const g = this.game;
    this.dead = true;
    this.deadT = 0;
    g.onMonsterKilled(this, { serverAuthoritative: !!this.serverAuthoritative });
    g.fx.burst(this.x, this.y + 0.7 + this.hover, this.z, familyFx(this.type) ? familyFx(this.type).death : this.type === 'boar' ? [0xc9967a, 0x8a5634, 0xffffff] : this.type === 'budgedragon' ? [0x6fd45a, 0xf1e6c6, 0xffffff] : this.type === 'lavabudgedragon' ? [0xff5a12, 0xffb236, 0x2a2428, 0xffffff] : this.type === 'volcanum' ? [0xff5a12, 0xffe08a, 0x1a1210] : this.type === 'darksycledragon' ? [0xb25cff, 0xd8d3ee, 0x2b2450] : isYeti(this.type) ? [0xb4d0e6, 0xe6f9ff, 0x7fd0ff, 0xffffff] : this.type === 'demonknight' ? [0x3a3a42, 0xff3a1a, 0xff8a2a, 0xffffff] : this.type === 'holyknight' ? [0xdfe1e6, 0xffd27a, 0x6fb8ff, 0xffffff] : [0xc27bff, 0x57d46c, 0xffffff], 22, 4.5, 0.14, 0.8);
    // Heard by distance, wherever the word of its fall comes from (a server message is not inside the monster loop).
    monsterVoice(g, this).pop();
    g.hud.removePlate(this.id);
    this.clearWarn();
    this.clearStrikes();
    this.pend = null;
    this.blow = null;
    this.blowState = null;
    this.state = 'dead';
    this.vy = Math.max(this.vy, this.type === 'slime' || this.type === 'voidslime' ? 3.5 : 1.5);
    g.fx.impact(this.x, this.y + 0.9 + this.hover, this.z, this.flashDir.x, this.flashDir.z, [0xffffff, 0xfff2c0], 2.2);
    if (isBudge(this.type) || this.type === 'darksycledragon' || this.type === 'volcanum' || isYeti(this.type) || KNIGHT_TYPES.has(this.type) || familyFx(this.type)?.slowmo) {
      g.slowmo(0.55, 0.3);
      g.shake(0.35);
      g.punch(0.5);
    } else if (this.type === 'boar') {
      g.slowmo(0.3, 0.4);
      g.punch(0.25);
    }
  }

  clearStrikes() {
    for (const s of this.strikes) this.game.fx.cancelTelegraph(s.slot);
    this.strikes.length = 0;
  }

  beginFlight() {
    const g = this.game;
    this.state = 'ascend';
    this.t = 0;
    this.airEv = 0;
    this.airCharge = null;
    this.orbitDir = Math.random() < 0.5 ? -1 : 1;
    this.clearWarn();
    const lava = this.type === 'volcanum';
    g.audio.tone(lava ? 80 : 140, 0.55, 'sawtooth', 0.12, 140);
    g.fx.ring(this.x, this.y + 0.3, this.z, lava ? 0xff5a12 : 0xb25cff, 18, 5, 0.1, 0.5);
    g.fx.shockwave(this.x, this.y, this.z, lava ? 0xff8a24 : 0xb9a6e0, 2.6);
    g.shake(0.25);
    g.hud.floatText(...g.screenOf(this.x, this.y + this.hover + 2.4, this.z), lava ? 'The mountain rises!' : 'Takes flight!', 'gold');
  }

  beginDescend(P) {
    const g = this.game;
    this.state = 'descend';
    this.t = 0;
    this.airCharge = null;
    const tx = P.pos.x;
    const tz = P.pos.z;
    this.dive = { x: tx, z: tz };
    const gy = g.world.heightAt(tx, tz);
    this.teleSlot = g.fx.telegraph(tx, gy, tz, 0, 'circle', 8.8, 0, this.type === 'volcanum' ? 0xff5a12 : 0xb25cff, DRAGON_DESCEND);
    this.teleSlot.owner = this;
    this.teleKind = 'dive';
    g.audio.tone(380, DRAGON_DESCEND, 'sawtooth', 0.1, -280);
  }

  slam(P) {
    const g = this.game;
    this.hover = DRAGON_HOVER;
    this.clearWarn();
    const lava = this.type === 'volcanum';
    g.fx.shockwave(this.x, this.y, this.z, lava ? 0xff8a24 : 0xb9a6e0, 3);
    g.fx.ring(this.x, this.y + 0.3, this.z, lava ? 0xff5a12 : 0xb25cff, 24, 6, 0.12, 0.55);
    g.vfx.glow(this.x, this.y + 0.6, this.z, lava ? 0xff5a12 : 0xb25cff, 5, 0.35, { grow: 0.8, gain: 0.8 });
    g.shake(0.45);
    g.punch(0.3);
    g.audio.tone(90, 0.35, 'square', 0.14, -40);
    if (Math.hypot(P.pos.x - this.x, P.pos.z - this.z) < 8.8 && P.pos.y < this.y + 2.4) {
      if (P.hurt(this.def.dmg + (lava ? 6 : 2), this.x, this.z, 18)) g.fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, lava ? [0xffe08a, 0xff5a12] : [0xd8d3ee, 0xb25cff], 8, 3, 0.09, 0.35);
    }
    this.state = 'recover';
    this.t = -0.45;
    this.cd = 1.1;
    this.skyCd = (this.enraged ? 7 : 11) + Math.random() * 4;
  }

  airFire(kind, P, dist) {
    const g = this.game;
    const frenzy = !!this.enraged;
    const a = Math.atan2(P.pos.x - this.x, P.pos.z - this.z);
    const mx = this.x + Math.sin(a) * 4.4;
    const mz = this.z + Math.cos(a) * 4.4;
    const my = this.y + this.hover + 3.2;
    const aim = (speed) => clamp((P.pos.y + 1.0 - my) / Math.max(0.5, Math.max(dist - 1.5, 1) / speed), -9, 9);
    if (kind === 'fan') {
      const fan = frenzy ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.26, 0, 0.26];
      for (const spread of fan) g.spawnProjectile({ owner: 'enemy', kind: 'crescent', x: mx, y: my, z: mz, vx: Math.sin(a + spread) * 9.5, vz: Math.cos(a + spread) * 9.5, vy: aim(9.5), dmg: this.def.dmg, life: 2.2, r: 0.5 });
      g.fx.burst(mx, my, mz, [0xb25cff, 0xd8d3ee, 0xffffff], 10, 3.2, 0.1, 0.4);
      g.audio.tone(520, 0.16, 'sawtooth', 0.09, -300);
    } else if (kind === 'gloom') {
      g.spawnProjectile({ owner: 'enemy', kind: 'gloom', x: mx, y: my, z: mz, vx: Math.sin(a) * 5.4, vz: Math.cos(a) * 5.4, vy: aim(5.4), dmg: this.def.dmg + 2, life: 4.4, r: 0.55, homing: 2.4 });
      g.fx.ring(mx, my, mz, 0xb25cff, 8, 1.8, 0.08, 0.4);
      g.audio.tone(210, 0.3, 'sine', 0.12, 120);
    } else {
      const n = frenzy ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const off = i === 0 ? 0 : (i % 2 ? 1 : -1) * (2.6 + Math.floor((i - 1) / 2) * 1.6);
        const sx = P.pos.x + Math.cos(a) * off + (Math.random() - 0.5) * 0.8;
        const sz = P.pos.z - Math.sin(a) * off + (Math.random() - 0.5) * 0.8;
        const gy = g.world.heightAt(sx, sz);
        const dur = 0.95 + i * 0.12;
        const slot = g.fx.telegraph(sx, gy, sz, 0, 'circle', 2.1, 0, 0x7a5cff, dur);
        this.strikes.push({ x: sx, z: sz, gy, t: 0, dur, slot, r: 2.1 });
      }
      g.fx.burst(mx, my, mz, [0x7a5cff, 0x9ad4ff, 0xffffff], 12, 3, 0.1, 0.4);
      g.audio.tone(260, 0.3, 'triangle', 0.1, 200);
    }
    this.kick = 1;
  }

  tickStrikes(dt, P) {
    if (!this.strikes.length) return;
    const g = this.game;
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i];
      s.t += dt;
      const u = clamp(s.t / s.dur, 0, 1);
      const h = (1 - u) * 7;
      for (let k = 0; k < 2; k++) g.fx.emit(s.x + (Math.random() - 0.5) * 0.35, s.gy + h + k * 0.5, s.z + (Math.random() - 0.5) * 0.35, 0, -9, 0, k ? 0x9ad4ff : 0x7a5cff, 0.14, 0.18, 0);
      if (s.t < s.dur) continue;
      this.strikes.splice(i, 1);
      g.fx.shockwave(s.x, s.gy, s.z, 0x9a8cff, 1.8);
      g.fx.ring(s.x, s.gy + 0.2, s.z, 0x7a5cff, 16, 4.2, 0.1, 0.45);
      g.fx.burst(s.x, s.gy + 0.4, s.z, [0x7a5cff, 0x9ad4ff, 0xffffff], 12, 3.2, 0.1, 0.5);
      g.vfx.glow(s.x, s.gy + 0.8, s.z, 0x7a5cff, 3.2, 0.3, { grow: 0.7, gain: 0.8 });
      g.shake(0.12);
      g.audio.tone(150, 0.18, 'square', 0.08, -60);
      if (!P.dead && Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < s.r + 0.2 && P.pos.y < s.gy + 1.4) {
        if (P.hurt(this.def.dmg, s.x, s.z, 14)) g.fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, [0xd8d3ee, 0x7a5cff], 8, 3, 0.09, 0.35);
      }
    }
  }

  groundOk(x, z) {
    const w = this.game.world;
    if (this.type === 'sandworm' && !wormSand(w,x,z)) return false;
    // Grandiose swims: open water in his pool is his ground, and nothing else is.
    if (this.type === 'grandiose') return inGrandiosePool(x, z);
    if (this.type === 'oasiscroc') {
      // Crocodiles keep to the Oasis: the shallows, the waterline and a short way up the bank.
      const d = Math.hypot(x - OASIS.x, z - OASIS.z);
      if (d > CROC_ZONE.leash) return false;
      if (d < OASIS.r) return d >= CROC_ZONE.swimIn;
    }
    if (!w.playable(x, z)) return false;
    const h = w.heightAt(x, z);
    if (h - this.y > 1.01 || h < WATER_Y - 0.1 || h > 9) return false;
    const zn = w.zoneAt(x, z);
    if (zn === ZONE.TOWN || zn === ZONE.MINE || w.onDock(x, z, 0.4)) return false;
    return true;
  }

  moveBy(dx, dz) {
    const nx = this.x + dx;
    const nz = this.z + dz;
    if (this.groundOk(nx, nz)) {
      this.x = nx;
      this.z = nz;
    } else if (this.groundOk(nx, this.z)) this.x = nx;
    else if (this.groundOk(this.x, nz)) this.z = nz;
    const p = { x: this.x, z: this.z };
    this.game.world.resolve(p, this.radius * 0.8);
    if (this.type !== 'sandworm' || wormSand(this.game.world,p.x,p.z)) {
      this.x = p.x;
      this.z = p.z;
    }
  }

  /** Hosts chase whichever hunter is closest, including friends in the world. */
  hunter() {
    const g = this.game;
    const local = g.player;
    if (g.net?.role !== 'host' || !g.remotes?.size) return local;
    let best = null;
    let bestD = Math.hypot(local.pos.x - this.x, local.pos.z - this.z);
    for (const rp of g.remotes.values()) {
      if (rp.dead || !rp.ready) continue;
      const d = Math.hypot(rp.x - this.x, rp.z - this.z);
      if (d < bestD) {
        bestD = d;
        best = rp;
      }
    }
    if (!best) return local;
    return {
      pos: best,
      dead: false,
      invuln: 0,
      hurt: (dmg, x, z, knock) => {
        g.net.sendHurt(best.id, dmg, x, z, knock || 6);
        return true;
      },
    };
  }

  snap(s) {
    this.x = s.x;
    this.y = s.y;
    this.z = s.z;
    this.yaw = s.yaw;
    if (s.state) this.state = s.state;
    if (s.hp < this.hp) {
      const dealt = this.hp - s.hp;
      this.flash = 0.12;
      const g = this.game;
      g.hud.floatText(...g.screenOf(this.x, this.y + 1.6, this.z), String(dealt));
      g.audio.hit();
    }
    this.hp = s.hp;
    if (this.hp <= 0 && !this.dead) this.die();
  }

  update(dt) {
    const g = this.game;
    const home = this.realm || 'over';
    const here = g.world?.realm || 'over';
    // Both dens are the 'cave' realm: a monster of the other den stays out of sight.
    const otherDen = home === 'cave' && here === 'cave' && g.world?.den && !g.world.den.contains(this.x, this.z);
    if (home !== here || otherDen) {
      this.obj.visible = false;
      dropSpecial(this);
      FAMILY_BY_TYPE.get(this.type)?.hide?.(this);
      if (this.dead) this.deadAnim(dt);
      return;
    }
    this.obj.visible = true;
    if (this.dead) {
      this.deadAnim(dt);
      return;
    }
    if (this.serverAuthoritative) {
      this.spawnT = Math.max(0, this.spawnT - dt);
      const state = g.mmo?.entities?.monsters?.find((entry) => entry.id === this.serverId);
      if (!state) {
        this.obj.visible = false;
        dropSpecial(this);
        FAMILY_BY_TYPE.get(this.type)?.hide?.(this);
        this.t += dt;
        this.flash = Math.max(0, this.flash - dt);
        this.hitT = Math.max(0, this.hitT - dt);
        return;
      }
      if (this.serverTarget) {
        const blend = 1 - Math.exp(-dt * 10);
        const at = this.motionBuf?.length ? sampleAt(this.motionBuf, motionClock() - INTERP_DELAY) : null;
        if (at) {
          this.x = at.x;
          this.z = at.z;
        } else {
          this.x += (this.serverTarget.x - this.x) * blend;
          this.z += (this.serverTarget.z - this.z) * blend;
        }
        // The server keeps one spawn height; stand on the ground the monster is actually over.
        const ground = g.world?.heightAt?.(this.x, this.z);
        this.y = Number.isFinite(ground) ? ground : this.y + (this.serverTarget.y - this.y) * blend;
        if (at) this.yaw = at.yaw;
        else this.yaw += Math.atan2(Math.sin(this.serverTarget.yaw - this.yaw), Math.cos(this.serverTarget.yaw - this.yaw)) * blend;
      }
      if (Number.isFinite(Number(state.sq))) this.stateN = Number(state.sq);
      if (Array.isArray(state.sp)) this.serverSp = state.sp;
      if (state.state) this.applyServerAnimState(state.state, state.sa);
      this.hp = state.hp;
      this.obj.position.set(this.x, this.y, this.z);
      this.obj.rotation.y = this.yaw;
      this.t += dt;
      this.phase = clockPhase(this);
      this.flash = Math.max(0, this.flash - dt);
      this.hitT = Math.max(0, this.hitT - dt);
      this.landT = Math.max(0, (this.landT || 0) - dt);
      statusFx(g, this, dt);
      this.tickServerStatus(dt);
      this.tickServerHop(dt);
      this.animate(dt, 99);
      return;
    }
    if (this.puppet) {
      // The landing tour can run a puppet's own attacks here, for show only (src/landing/showcase.js, drive).
      if (this.drive?.(dt)) return;
      this.spawnT = Math.max(0, this.spawnT - dt);
      this.t += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.hitT = Math.max(0, this.hitT - dt);
      this.kick = Math.max(0, this.kick - dt * 4.5);
      if (this.type === 'darksycledragon' || this.type === 'volcanum') {
        const up = this.state === 'ascend' || this.state === 'air';
        const goal = up ? (this.type === 'volcanum' ? 6.6 : DRAGON_AIR_H) : DRAGON_HOVER;
        this.hover += (goal - this.hover) * Math.min(1, dt * (up ? 3 : 5));
      }
      this.animate(dt, 99);
      return;
    }
    const P = this.hunter();
    this.t += dt;
    this.cd -= dt;
    this.stun = Math.max(0, this.stun - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.spawnT = Math.max(0, this.spawnT - dt);
    this.hitT = Math.max(0, this.hitT - dt);
    this.landT = Math.max(0, this.landT - dt);
    this.kick = Math.max(0, this.kick - dt * 4.5);
    if (!this.serverAuthoritative && this.tickStatus(dt)) return;
    statusFx(g, this, dt);
    if (this.pend && this.stun <= 0) {
      this.pendT -= dt;
      if (this.pendT <= 0) this.launchHop();
    }

    const dx = P.pos.x - this.x;
    const dz = P.pos.z - this.z;
    const dist = Math.hypot(dx, dz);
    // A Rogue in stealth is not there to be seen: nothing notices them, and whatever was hunting them gives up.
    const hidden = isHidden(P);
    const sees = dist < this.def.aggro && !P.dead && !hidden;
    if (hidden && this.state === 'chase') this.state = 'idle';
    const toP = Math.atan2(dx, dz);

    let mvx = 0;
    let mvz = 0;

    if (this.stun <= 0) {
      switch (this.type) {
        case 'slime':
        case 'voidslime': {
          if (this.state === 'idle' || this.state === 'wander') {
            if (sees) this.state = 'chase';
            else if (!this.air && this.cd <= 0) {
              this.cd = 1.3 + Math.random() * 1.6;
              const a = Math.random() * TAU;
              const px = this.home.x + Math.cos(a) * 3;
              const pz = this.home.z + Math.sin(a) * 3;
              this.hopTo(px - this.x, pz - this.z, 1.4);
            }
          } else if (this.state === 'chase') {
            if (!sees && dist > this.def.aggro * 1.6) this.state = 'idle';
            if (!this.air && this.cd <= 0) {
              this.cd = 0.85;
              this.hopTo(dx, dz, this.def.speed * 0.8);
              this.yaw = toP;
            }
          }
          if (this.air && dist < this.radius + 0.55 && P.invuln <= 0 && this.hitCd <= 0) {
            this.contact(P);
          }
          break;
        }
        case 'boar': {
          if (this.state === 'idle' || this.state === 'wander') {
            if (sees) this.state = 'chase';
            else {
              this.wanderT -= dt;
              if (this.wanderT <= 0) {
                this.wanderT = 2 + Math.random() * 3;
                const a = Math.random() * TAU;
                this.target = { x: this.home.x + Math.cos(a) * 4, z: this.home.z + Math.sin(a) * 4 };
              }
              const tx = this.target.x - this.x;
              const tz = this.target.z - this.z;
              const td = Math.hypot(tx, tz);
              if (td > 0.6) {
                mvx = (tx / td) * 1.0;
                mvz = (tz / td) * 1.0;
                this.yaw += angDiff(this.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 5);
              }
            }
          } else if (this.state === 'chase') {
            if (!sees && dist > this.def.aggro * 1.5) this.state = 'idle';
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 6);
            if (dist > 1.8) {
              mvx = (dx / dist) * this.def.speed;
              mvz = (dz / dist) * this.def.speed;
            }
            if ((dist < 6.5 && dist > 2.6 && this.cd <= 0) || (dist < 1.7 && this.cd <= 0)) {
              this.state = 'windup';
              this.t = 0;
              this.chargeDir.set(dx / dist, 0, dz / dist);
              this.warn('line', 1.5, 6.8, 0.65);
              g.audio.tone(110, 0.3, 'sawtooth', 0.07, -20);
            }
          } else if (this.state === 'windup') {
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 8);
            this.chargeDir.set(dx / (dist || 1), 0, dz / (dist || 1));
            if (this.t > 0.65) {
              this.state = 'charge';
              this.t = 0;
              this.hitDone = false;
              this.clearWarn();
              this.kick = 1;
              g.fx.dust(this.x, this.y, this.z, 8, 2);
              g.audio.tone(140, 0.25, 'sawtooth', 0.12, 60);
            }
          } else if (this.state === 'charge') {
            mvx = this.chargeDir.x * 9.5;
            mvz = this.chargeDir.z * 9.5;
            this.yaw = Math.atan2(this.chargeDir.x, this.chargeDir.z);
            if (Math.random() < dt * 45) g.fx.dust(this.x - this.chargeDir.x * 0.6, this.y, this.z - this.chargeDir.z * 0.6, 1, 1.4);
            if (!this.hitDone && dist < this.radius + 0.5) {
              this.hitDone = true;
              if (P.hurt(this.def.dmg, this.x, this.z, 8)) {
                this.state = 'recover';
                this.t = 0;
                g.fx.shockwave(this.x, this.y, this.z, 0xd9c9a0, 1.2);
              }
            }
            if (this.t > 0.7) {
              this.state = 'recover';
              this.t = 0;
              g.fx.dust(this.x, this.y, this.z, 8, 2.2);
            }
          } else if (this.state === 'recover') {
            if (this.t > 1.0) {
              this.state = 'chase';
              this.cd = 1.8;
            }
          }
          break;
        }
        case 'wraith': {
          const preferred = 5.2;
          if (this.state === 'idle' || this.state === 'wander') {
            if (sees) this.state = 'chase';
            else {
              this.wanderT -= dt;
              if (this.wanderT <= 0) {
                this.wanderT = 2 + Math.random() * 2;
                const a = Math.random() * TAU;
                this.target = { x: this.home.x + Math.cos(a) * 3, z: this.home.z + Math.sin(a) * 3 };
              }
              const tx = this.target.x - this.x;
              const tz = this.target.z - this.z;
              const td = Math.hypot(tx, tz);
              if (td > 0.5) {
                mvx = (tx / td) * 0.8;
                mvz = (tz / td) * 0.8;
              }
            }
          } else if (this.state === 'chase') {
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 6);
            const away = dist < preferred - 1 ? -1 : dist > preferred + 1.5 ? 1 : 0;
            const sx = Math.cos(this.t * 0.8 + this.phase) * 0.5;
            mvx = (dx / dist) * this.def.speed * away + (dz / dist) * sx * 2;
            mvz = (dz / dist) * this.def.speed * away - (dx / dist) * sx * 2;
            if (!sees && dist > this.def.aggro * 1.5) this.state = 'idle';
            if (this.cd <= 0 && dist < 11) {
              this.state = 'windup';
              this.t = 0;
              this.warn('line', 1.1, 9, 0.7);
            }
          } else if (this.state === 'windup') {
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 10);
            if (this.t > 0.7) {
              this.clearWarn();
              this.kick = 1;
              const a = Math.atan2(dx, dz);
              g.spawnProjectile({ owner: 'enemy', kind: 'orb', x: this.x + Math.sin(a) * 0.6, y: this.y + 1.5, z: this.z + Math.cos(a) * 0.6, vx: Math.sin(a) * 6.5, vz: Math.cos(a) * 6.5, dmg: this.def.dmg, life: 3.2, r: 0.4 });
              g.audio.tone(300, 0.2, 'sawtooth', 0.08, -150);
              this.state = 'chase';
              this.cd = 2.2 + Math.random();
            }
          }
          break;
        }
        case 'budgedragon':
        case 'lavabudgedragon': {
          const rage = this.enraged ? 1.3 : 1;
          if (this.state === 'idle' || this.state === 'wander') {
            if (sees) {
              this.state = 'chase';
              this.cd = 0.5;
              g.audio.tone(130, 0.4, 'sawtooth', 0.1, -50);
            } else {
              this.wanderT -= dt;
              if (this.wanderT <= 0) {
                this.wanderT = 2.5 + Math.random() * 3;
                const a = Math.random() * TAU;
                this.target = { x: this.home.x + Math.cos(a) * 4, z: this.home.z + Math.sin(a) * 4 };
              }
              const tx = this.target.x - this.x;
              const tz = this.target.z - this.z;
              const td = Math.hypot(tx, tz);
              if (td > 0.7) {
                mvx = (tx / td) * 0.9;
                mvz = (tz / td) * 0.9;
                this.yaw += angDiff(this.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 4);
              }
            }
          } else if (this.state === 'chase') {
            if (!sees && dist > this.def.aggro * 1.6) this.state = 'idle';
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 7);
            const spit = dist > 4.5 && dist < 10 && Math.random() < dt * 0.55;
            if (dist > 1.9) {
              mvx = (dx / dist) * this.def.speed * rage;
              mvz = (dz / dist) * this.def.speed * rage;
            }
            if (this.cd <= 0 && dist < 2.4) {
              this.state = 'windup';
              this.atk = 'bite';
              this.t = 0;
              this.warn('line', 1.7, 2.9, 0.34 / rage);
            } else if (this.cd <= 0 && spit) {
              this.state = 'windup';
              this.atk = 'spit';
              this.t = 0;
              this.warn('line', 2.4, 9, 0.75 / rage);
            }
          } else if (this.state === 'windup') {
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 9);
            const wind = this.atk === 'spit' ? 0.75 : 0.34;
            if (this.t > wind / rage) {
              this.clearWarn();
              this.kick = 1;
              if (this.atk === 'spit') {
                const a = Math.atan2(dx, dz);
                for (const spread of [-0.16, 0, 0.16]) {
                  g.spawnProjectile({ owner: 'enemy', kind: 'ember', x: this.x + Math.sin(a) * 1.4, y: this.y + 1.05, z: this.z + Math.cos(a) * 1.4, vx: Math.sin(a + spread) * 8, vz: Math.cos(a + spread) * 8, dmg: this.def.dmg - 1, life: 1.5, r: 0.38 });
                }
                g.fx.burst(this.x + Math.sin(a) * 1.4, this.y + 1.05, this.z + Math.cos(a) * 1.4, [0xff9a2a, 0xffe27a, 0xffffff], 10, 3, 0.1, 0.4);
                g.audio.tone(220, 0.25, 'sawtooth', 0.09, -120);
                this.state = 'recover';
                this.t = 0;
                this.cd = 1.6 / rage;
              } else {
                this.state = 'bite';
                this.t = 0;
                g.vfx.slashArc(this.x, this.y + 0.95, this.z, Math.atan2(dx, dz), { radius: 1.9, thick: 1.0, sweep: 1.9, color: 0xfff0d0, hot: 0xffffff, tilt: 0.5, life: 0.22, sweepT: 0.1, forward: 0 });
                g.vfx.glow(this.x + Math.sin(this.yaw) * 1.5, this.y + 1, this.z + Math.cos(this.yaw) * 1.5, 0xff6a5a, 2.2, 0.2, { grow: 0.5 });
                this.hitDone = false;
                this.chargeDir.set(dx / (dist || 1), 0, dz / (dist || 1));
                this.vx = this.chargeDir.x * 7.5;
                this.vz = this.chargeDir.z * 7.5;
                g.audio.tone(180, 0.15, 'square', 0.1, -90);
              }
            }
          } else if (this.state === 'bite') {
            if (!this.hitDone && dist < this.radius + 1.0) {
              this.hitDone = true;
              if (P.hurt(this.def.dmg, this.x, this.z, 7)) g.fx.burst(this.x, this.y + 0.9, this.z, [0xfff8e2, 0xff4d5a], 6, 2.5, 0.08, 0.3);
            }
            if (this.t > 0.3) {
              this.state = 'recover';
              this.t = 0;
              this.cd = (this.hitDone ? 0.7 : 0.45) / rage;
            }
          } else if (this.state === 'recover') {
            if (this.t > 0.45 / rage) this.state = 'chase';
          }
          if (this.enraged && Math.random() < dt * 6) g.fx.burst(this.x + Math.sin(this.yaw) * 1.5, this.y + 1.0, this.z + Math.cos(this.yaw) * 1.5, [0x9a9a9a, 0x6a6a6a], 1, 0.8, 0.12, 0.6, -0.6, 0.5);
          break;
        }
        case 'volcanum': {
          [mvx, mvz] = volcanumThink(this, dt, { g, P, dx, dz, dist, sees, toP });
          break;
        }
        case 'giantbudgedragon': {
          [mvx, mvz] = giantBudgeThink(this, dt, { g, P, dx, dz, dist, sees, toP });
          break;
        }
        case 'darksycledragon': {
          const frenzy = !!this.enraged;
          const preferred = 8.5;
          this.skyCd -= dt;
          this.tickStrikes(dt, P);
          if (!AIR_STATES.has(this.state) && Math.abs(this.hover - DRAGON_HOVER) > 0.01) this.hover += (DRAGON_HOVER - this.hover) * Math.min(1, dt * 10);
          if (this.state === 'idle' || this.state === 'wander') {
            if (sees) {
              this.state = 'chase';
              this.cd = 0.7;
              g.audio.tone(170, 0.45, 'sawtooth', 0.1, -60);
            } else {
              this.wanderT -= dt;
              if (this.wanderT <= 0) {
                this.wanderT = 2.5 + Math.random() * 3;
                const a = Math.random() * TAU;
                this.target = { x: this.home.x + Math.cos(a) * 5, z: this.home.z + Math.sin(a) * 5 };
              }
              const tx = this.target.x - this.x;
              const tz = this.target.z - this.z;
              const td = Math.hypot(tx, tz);
              if (td > 0.7) {
                mvx = (tx / td) * 0.9;
                mvz = (tz / td) * 0.9;
                this.yaw += angDiff(this.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 3);
              }
            }
          } else if (this.state === 'chase') {
            if (!sees && dist > this.def.aggro * 1.6) this.state = 'idle';
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 6);
            const away = dist < preferred - 2.5 ? -1 : dist > preferred + 2.5 ? 1 : 0;
            const orbit = Math.sin(this.t * 0.7 + this.phase);
            const sp = this.def.speed * (frenzy ? 1.25 : 1);
            mvx = (dx / dist) * sp * away * (away < 0 ? 1.25 : 1) + (dz / dist) * orbit * sp * 0.75;
            mvz = (dz / dist) * sp * away * (away < 0 ? 1.25 : 1) - (dx / dist) * orbit * sp * 0.75;
            if (this.cd <= 0.2 && this.skyCd <= 0 && sees && dist < 16) {
              this.beginFlight();
            } else if (this.cd <= 0 && sees) {
              if (dist < 7.2) this.atk = 'slash';
              else if (dist < 16) this.atk = Math.random() < (frenzy ? 0.45 : 0.3) ? 'gloom' : 'sickle';
              else this.atk = null;
              if (this.atk) {
                this.state = 'windup';
                this.t = 0;
                const wt = { slash: 0.38, sickle: 0.65, gloom: 0.95 }[this.atk] / (frenzy ? 1.25 : 1);
                if (this.atk === 'slash') this.warn('circle', 9.6, 0, wt, true);
                else if (this.atk === 'sickle') this.warn('line', frenzy ? 4.2 : 2.6, 13, wt);
                else this.warn('line', 1.3, 10, wt);
              }
            }
          } else if (this.state === 'windup') {
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 9);
            mvx = -(dx / dist) * 0.6;
            mvz = -(dz / dist) * 0.6;
            const wind = { slash: 0.38, sickle: 0.65, gloom: 0.95 }[this.atk] / (frenzy ? 1.25 : 1);
            if (this.t > wind) {
              this.clearWarn();
              this.kick = 1;
              const a = Math.atan2(dx, dz);
              const mx = this.x + Math.sin(a) * 4.4;
              const mz = this.z + Math.cos(a) * 4.4;
              const my = this.y + this.hover + 3.2;
              const aim = (speed) => clamp(((P.pos.y + 1.0 - my) / Math.max(0.5, dist / speed)), -5, 5);
              if (this.atk === 'sickle') {
                const fan = frenzy ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.24, 0, 0.24];
                for (const spread of fan) g.spawnProjectile({ owner: 'enemy', kind: 'crescent', x: mx, y: my, z: mz, vx: Math.sin(a + spread) * 9.5, vz: Math.cos(a + spread) * 9.5, vy: aim(9.5), dmg: this.def.dmg, life: 2.2, r: 0.5 });
                g.fx.burst(mx, my, mz, [0xb25cff, 0xd8d3ee, 0xffffff], 10, 3.2, 0.1, 0.4);
                g.audio.tone(520, 0.16, 'sawtooth', 0.09, -300);
                this.cd = (1.7 + Math.random() * 0.5) * (frenzy ? 0.7 : 1);
              } else if (this.atk === 'gloom') {
                g.spawnProjectile({ owner: 'enemy', kind: 'gloom', x: mx, y: my, z: mz, vx: Math.sin(a) * 5.4, vz: Math.cos(a) * 5.4, vy: aim(5.4), dmg: this.def.dmg + 2, life: 4.2, r: 0.55, homing: 2.4 });
                g.fx.ring(mx, my, mz, 0xb25cff, 6, 1.6, 0.08, 0.4);
                g.audio.tone(210, 0.3, 'sine', 0.12, 120);
                this.cd = (2.4 + Math.random() * 0.7) * (frenzy ? 0.7 : 1);
              } else {
                if (dist < 9.6 && P.hurt(this.def.dmg + 2, this.x, this.z, 16)) g.fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, [0xd8d3ee, 0xb25cff], 8, 3, 0.09, 0.35);
                g.fx.ring(this.x, this.y + this.hover - 0.2, this.z, 0xb25cff, 14, 8.4, 0.1, 0.4);
                g.vfx.slashArc(this.x, this.y + this.hover + 1.8, this.z, a, { radius: 6.8, thick: 2.4, sweep: 5.8, color: 0xb25cff, hot: 0xf0e0ff, life: 0.4, sweepT: 0.22, tail: 0.95, follow: () => ({ x: this.x, y: this.y + this.hover, z: this.z }) });
                g.vfx.glow(this.x, this.y + this.hover + 0.9, this.z, 0xb25cff, 4, 0.3, { grow: 0.6, gain: 0.7 });
                g.fx.dust(this.x, this.y, this.z, 6, 2.4, 0xb9a6e0);
                this.vx = -(dx / dist) * 9;
                this.vz = -(dz / dist) * 9;
                g.audio.tone(300, 0.14, 'square', 0.09, -160);
                this.cd = 0.9;
              }
              this.state = 'recover';
              this.t = 0;
            }
          } else if (this.state === 'recover') {
            mvx = -(dx / dist) * 0.8;
            mvz = -(dz / dist) * 0.8;
            if (this.t > 0.5) this.state = 'chase';
          } else if (this.state === 'ascend') {
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 6);
            this.hover = DRAGON_HOVER + (DRAGON_AIR_H - DRAGON_HOVER) * ease(clamp(this.t / DRAGON_ASCEND, 0, 1));
            mvx = -(dx / dist) * 1.2;
            mvz = -(dz / dist) * 1.2;
            if (Math.random() < dt * 45) g.fx.dust(this.x + (Math.random() - 0.5) * 2, this.y, this.z + (Math.random() - 0.5) * 2, 1, 2.2, 0xb9a6e0);
            if (this.t >= DRAGON_ASCEND) {
              this.state = 'air';
              this.t = 0;
              this.airEv = 0;
            }
          } else if (this.state === 'air') {
            this.hover = DRAGON_AIR_H;
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 8);
            const away = dist < 6 ? -1 : dist > 10.5 ? 1 : 0;
            const sp = this.def.speed * (frenzy ? 1.35 : 1.15);
            mvx = (dx / dist) * sp * away + (dz / dist) * sp * 0.85 * this.orbitDir;
            mvz = (dz / dist) * sp * away - (dx / dist) * sp * 0.85 * this.orbitDir;
            const ev = DRAGON_AIR_PLAN[this.airEv];
            if (ev && !this.airCharge && this.t >= ev.at) {
              this.airCharge = ev.k;
              this.airChargeT = 0;
            }
            if (this.airCharge) {
              this.airChargeT += dt;
              if (this.airChargeT >= 0.38) {
                this.airFire(this.airCharge, P, dist);
                this.airCharge = null;
                this.airEv++;
              }
            }
            if (this.t >= DRAGON_AIR && !this.airCharge) this.beginDescend(P);
          } else if (this.state === 'descend') {
            const d = this.dive;
            this.yaw += angDiff(this.yaw, Math.atan2(d.x - this.x, d.z - this.z)) * Math.min(1, dt * 8);
            const u = clamp(this.t / DRAGON_DESCEND, 0, 1);
            this.hover = DRAGON_AIR_H + (DRAGON_HOVER - DRAGON_AIR_H) * u * u;
            const k = Math.min(1, dt * 4.5);
            this.moveBy((d.x - this.x) * k, (d.z - this.z) * k);
            if (this.t >= DRAGON_DESCEND) this.slam(P);
          }
          if (frenzy && Math.random() < dt * 5) g.fx.burst(this.x, this.y + this.hover + 0.9, this.z, [0xb25cff, 0x2b2450], 1, 0.8, 0.12, 0.7, -0.5, 0.5);
          break;
        }
        case 'snowyeti':
        case 'yetiking': {
          [mvx, mvz] = yetiThink(this, dt, { g, P, dx, dz, dist, sees, toP });
          break;
        }
        case 'demonknight':
        case 'holyknight':
        case 'keepwarden': {
          [mvx, mvz] = knightThink(this, dt, { g, P, dx, dz, dist, sees, toP });
          break;
        }
        case 'darkdwarfwarrior':
        case 'darkelfrogue':
        case 'darkelfscout':
        case 'orcscout':
        case 'orcwarrior': {
          // The scout's quick hack and the warrior's two-handed chop: one camp brain, timed per fighter (ORC_MELEE).
          const O = ORC_MELEE[this.type];
          const leashed = Math.hypot(this.x - this.home.x, this.z - this.home.z) > 18;
          if (this.state === 'idle' || this.state === 'wander') {
            if (sees && !leashed) this.state = 'chase';
            else [mvx, mvz] = orcAmble(this, dt, O.wander);
          } else if (this.state === 'chase') {
            if ((!sees && dist > this.def.aggro * 1.4) || leashed) this.state = 'idle';
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 7);
            if (dist > O.stop) {
              mvx = (dx / dist) * this.def.speed;
              mvz = (dz / dist) * this.def.speed;
            }
            if (dist < O.start && this.cd <= 0) {
              this.state = 'windup';
              this.t = 0;
              this.warn('line', O.tele[0], O.tele[1], O.wind);
              g.audio.tone(O.tone[0], 0.18, 'sawtooth', 0.08, -40);
            }
          } else if (this.state === 'windup') {
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 8);
            if (this.t > O.wind) {
              this.clearWarn();
              this.state = 'bite';
              this.t = 0;
              this.hitDone = false;
              this.kick = 1;
              g.audio.tone(O.tone[1], 0.16, 'square', 0.1, -20);
            }
          } else if (this.state === 'bite') {
            if (!this.hitDone && this.t > O.hit[0] && this.t < O.hit[1] && dist < this.radius + O.reach) {
              this.hitDone = true;
              P.hurt(this.def.dmg, this.x, this.z, O.knock);
              g.fx.burst(this.x + Math.sin(this.yaw) * 0.8, this.y + 1.1, this.z + Math.cos(this.yaw) * 0.8, [0xd5d8de, 0x6a9a48, 0xffffff], 8, 2.4, 0.08, 0.35);
              if (this.type === 'orcwarrior' || this.type === 'darkdwarfwarrior') g.shake(0.08);
            }
            if (this.t > O.strike) {
              this.state = 'recover';
              this.t = 0;
            }
          } else if (this.state === 'recover') {
            if (this.t > O.rest) {
              this.state = 'chase';
              this.cd = O.cd[0] + Math.random() * O.cd[1];
            }
          }
          break;
        }
        case 'darkelfmage':
        case 'darkdwarfhunter':
        case 'darkdwarfcannoneer':
        case 'orcwarlock': {
          // Ranged camp enemies share the same dodge window and projectile timing.
          const B = FEL_BOLT;
          const leashed = Math.hypot(this.x - this.home.x, this.z - this.home.z) > 20;
          if (this.state === 'idle' || this.state === 'wander') {
            if (sees && !leashed) this.state = 'chase';
            else [mvx, mvz] = orcAmble(this, dt, 0.95);
          } else if (this.state === 'chase') {
            if ((!sees && dist > this.def.aggro * 1.4) || leashed) this.state = 'idle';
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 7);
            if (dist > B.reach - 0.6) {
              mvx = (dx / dist) * this.def.speed;
              mvz = (dz / dist) * this.def.speed;
            } else if (dist < B.near) {
              mvx = (-dx / dist) * this.def.speed * 0.7;
              mvz = (-dz / dist) * this.def.speed * 0.7;
            }
            if (dist < B.reach && this.cd <= 0) {
              this.state = 'windup';
              this.t = 0;
              this.warn('line', 1, Math.min(B.reach, dist + 1), B.windMs / 1000);
              g.audio.tone(210, 0.3, 'triangle', 0.06, 260);
            }
          } else if (this.state === 'windup') {
            this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 8);
            if (dist < B.near) {
              mvx = (-dx / dist) * this.def.speed * 0.4;
              mvz = (-dz / dist) * this.def.speed * 0.4;
            }
            if (this.t > B.windMs / 1000) {
              this.clearWarn();
              this.state = 'cast';
              this.t = 0;
              this.kick = 0.6;
              fireCampProjectile(this, P.pos.x, P.pos.y + 1, P.pos.z, false);
            }
          } else if (this.state === 'cast') {
            if (this.t > B.releaseMs / 1000) {
              this.state = 'recover';
              this.t = 0;
            }
          } else if (this.state === 'recover') {
            if (this.t > B.restMs / 1000) {
              this.state = 'chase';
              this.cd = 0.5 + Math.random() * 0.6;
            }
          }
          break;
        }
        case 'chicken': {
          const flee = dist < 3.6 && !P.dead;
          if (flee) {
            this.state = 'flee';
            const d = Math.max(0.2, dist);
            mvx = (-dx / d) * 3.6;
            mvz = (-dz / d) * 3.6;
            this.yaw += angDiff(this.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 10);
          } else {
            this.wanderT -= dt;
            if (this.wanderT <= 0) {
              this.wanderT = 1.1 + Math.random() * 2.4;
              if (Math.random() < 0.5) {
                this.state = 'peck';
              } else {
                this.state = 'wander';
                if (this.pen) {
                  this.target = {
                    x: this.pen.cx + (Math.random() - 0.5) * this.pen.hx * 1.6,
                    z: this.pen.cz + (Math.random() - 0.5) * this.pen.hz * 1.6,
                  };
                } else {
                  const a = Math.random() * TAU;
                  const rr = 1.2 + Math.random() * 2.4;
                  this.target = { x: this.home.x + Math.cos(a) * rr, z: this.home.z + Math.sin(a) * rr };
                }
              }
            }
            if (this.state !== 'peck' && this.target) {
              const tx = this.target.x - this.x;
              const tz = this.target.z - this.z;
              const td = Math.hypot(tx, tz);
              if (td > 0.3) {
                mvx = (tx / td) * 0.95;
                mvz = (tz / td) * 0.95;
                this.yaw += angDiff(this.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 7);
              }
            }
          }
          if (this.pen) {
            const ox = this.x - this.pen.cx;
            const oz = this.z - this.pen.cz;
            if (Math.abs(ox) > this.pen.hx) mvx = -Math.sign(ox) * 2.2;
            if (Math.abs(oz) > this.pen.hz) mvz = -Math.sign(oz) * 2.2;
          } else {
            const hx = this.home.x - this.x;
            const hz = this.home.z - this.z;
            const hd = Math.hypot(hx, hz);
            if (hd > 6) {
              mvx = (hx / hd) * 2.4;
              mvz = (hz / hd) * 2.4;
            }
          }
          break;
        }
        default: {
          const fam = FAMILY_BY_TYPE.get(this.type);
          if (fam) [mvx, mvz] = fam.think(this, dt, { g, P, dx, dz, dist, sees, toP });
        }
      }
    }

    this.hitCd = Math.max(0, (this.hitCd || 0) - dt);
    this.vx *= Math.max(0, 1 - dt * (this.air ? 0.4 : 7));
    this.vz *= Math.max(0, 1 - dt * (this.air ? 0.4 : 7));
    if (this.slowT > 0) {
      const slow = this.slowMul == null ? 0.6 : this.slowMul;
      mvx *= slow;
      mvz *= slow;
    }
    const accel = this.type === 'boar' ? (this.state === 'charge' ? 24 : 9) : isBudge(this.type) ? 8 : this.type === 'darksycledragon' ? 5 : this.type === 'wraith' ? 4 : isCampFighter(this.type) ? (this.type === 'orcwarrior' ? 9 : 11) : isYeti(this.type) ? 7 : KNIGHT_TYPES.has(this.type) ? (this.state === 'dash' ? 30 : 8) : familyFx(this.type) ? (familyFx(this.type).accelFn ? familyFx(this.type).accelFn(this) : familyFx(this.type).accel ?? 10) : 30;
    const ak = 1 - Math.exp(-accel * dt);
    this.smx = (this.smx || 0) + (mvx - (this.smx || 0)) * ak;
    this.smz = (this.smz || 0) + (mvz - (this.smz || 0)) * ak;
    const sx = this.smx + this.vx;
    const sz = this.smz + this.vz;
    this.moveSpd = Math.hypot(sx, sz);
    this.moveBy(sx * dt, sz * dt);

    const gh = this.game.world.heightAt(this.x, this.z);
    const floor = Math.max(gh, WATER_Y - 0.25);
    if (this.hover > 0) {
      this.y += (floor - this.y) * Math.min(1, dt * 8);
    } else {
      this.vy -= 22 * dt;
      this.y += this.vy * dt;
      if (this.y <= floor) {
        if (this.air && this.vy < -1) {
          this.air = false;
          const lc = this.type === 'slime' ? 0xa4f58f : isYeti(this.type) ? 0xcdeeff : 0xc99aff;
          g.fx.ring(this.x, this.y + 0.1, this.z, lc, 7, 1.6, 0.08, 0.4);
          g.fx.dust(this.x, this.y, this.z, 3, 1.1, lc);
          this.landT = 0.26;
          this.cd = Math.max(this.cd, 0.3);
        }
        this.y = floor;
        this.vy = 0;
      } else if (this.y > floor + 0.05) this.air = this.air || this.type === 'slime' || this.type === 'voidslime';
    }

    this.animate(dt, dist);
  }

  hopTo(dx, dz, power) {
    this.pend = { dx, dz, power };
    this.pendT = 0.17;
    this.yaw = Math.atan2(dx, dz);
  }

  launchHop() {
    const { dx, dz, power } = this.pend;
    this.pend = null;
    const d = Math.hypot(dx, dz) || 1;
    this.vx = (dx / d) * power * 1.5;
    this.vz = (dz / d) * power * 1.5;
    this.vy = 5.2;
    this.air = true;
    this.yaw = Math.atan2(dx, dz);
    this.game.fx.dust(this.x, this.y, this.z, 3, 1, this.type === 'slime' ? 0xa4f58f : 0xc99aff);
  }

  contact(P) {
    if (P.hurt(this.def.dmg, this.x, this.z, 6)) {
      this.hitCd = 0.8;
    } else this.hitCd = 0.4;
  }

  /**
   * The pose of this frame. World 1 hurts the hunter as a windup ends, so a body that only starts its stroke then would
   * land it late: it is shown a moment ahead (LEADS) while it strikes, and is on its mark as the blow lands. The bodies
   * that keep the blow's own time (src/entities/strokes.js) need no such lead.
   */
  animate(dt, dist) {
    tickSpecial(this, dt);
    if (this.drive || (!this.puppet && !this.serverAuthoritative)) noteLocalBlow(this);
    const b = this.blow;
    if (b) b.t += dt;
    const lead = worldBlow(this) ? (FAMILY_BY_TYPE.get(this.type)?.LEAD ?? leadOf(this.type, strokeOf(this, strokesOf(this.type)))) : 0;
    const { state, t, phase } = this;
    if (lead) {
      const left = b.wind - b.t;
      if (b.phase === 'wind' && left < lead) {
        this.state = serverAnimState(this.type, b.name, strokeOf(this, strokesOf(this.type)));
        this.t = lead - Math.max(0, left);
        this.leading = true;
      } else if (b.phase === 'strike') this.t += lead;
      this.phase += t - this.t;
    }
    this.poseFrame(dt, dist);
    this.state = state;
    this.t = t;
    this.phase = phase;
    this.leading = false;
    const root = this.model.root;
    if (b) {
      calmGlow(this);
      root.position.z = stepOf(this);
    } else if (root.position.z) root.position.z = Math.abs(root.position.z) < 0.004 ? 0 : root.position.z * Math.max(0, 1 - dt * 10);
    // Feet that keep their place on the ground are set once the body above them is where it will be drawn.
    this.model.settle?.(this, dt);
    if (b) tickStrike(this, dt);
  }

  poseFrame(dt, dist) {
    undoSpecialPose(this);
    const o = this.obj;
    const m = this.model;
    const g = this.game;
    const t = this.t + this.phase;
    if (dt > 1e-4) {
      const kk = Math.min(1, dt * 8);
      this.avx += ((this.x - this.px) / dt - this.avx) * kk;
      this.avz += ((this.z - this.pz) / dt - this.avz) * kk;
      this.yawRate += (clamp(angDiff(this.prevYaw, this.yaw) / dt, -12, 12) - this.yawRate) * kk;
    }
    this.px = this.x;
    this.pz = this.z;
    this.prevYaw = this.yaw;
    // Turning on the spot, a beast steps its feet round rather than spinning on them: a turn counts as a slow walk
    // for the gait (the feet travel about its body's width per radian).
    const spd = Math.max(Math.hypot(this.avx, this.avz), turnStepSpeed(this.yawRate, this.radius, this.state));
    const lat = this.avx * Math.cos(this.yaw) - this.avz * Math.sin(this.yaw);
    const spawnS = easeOutBack(1 - clamp(this.spawnT / 0.6, 0, 1));
    const hk = this.hitT > 0 ? this.hitT / 0.34 : 0;
    const yeti = isYeti(this.type);
    const giantWind = this.type === 'giantbudgedragon' && GIANT_BUDGE_STATES.has(this.state) && this.state.endsWith('wind');
    const winding = this.state === 'windup' || giantWind || (yeti && YETI_WIND.has(this.state));
    const knight = KNIGHT_TYPES.has(this.type);
    const fam = FAMILY_BY_TYPE.get(this.type);
    const keepWarn = this.leading || (fam && fam.holdsWarn(this)) || (knight && knightHoldsWarn(this.state)) || winding || (this.type === 'darksycledragon' && this.state === 'descend') || (yeti && (yetiHoldsWarn(this.state) || this.state === 'rake3'));
    if (!keepWarn && this.teleSlot) this.clearWarn();
    else if (keepWarn) this.placeWarn();

    let hoverY = 0;
    if (this.type === 'wraith') hoverY = Math.sin(t * 2.2) * 0.12 + (winding ? 0.18 * Math.min(1, this.t / 0.6) : 0);
    o.position.set(this.x, this.y + this.hover + hoverY, this.z);
    const bankT = this.type === 'darksycledragon' ? -lat * 0.05 - this.yawRate * 0.012 : this.type === 'wraith' ? -lat * 0.07 : -this.yawRate * 0.008;
    this.bank += (clamp(bankT, -0.32, 0.32) - (this.bank || 0)) * Math.min(1, dt * 7);
    if (Number.isNaN(this.bank)) this.bank = 0;
    if (this.vyaw == null) this.vyaw = this.yaw;
    this.vyaw += angDiff(this.vyaw, this.yaw) * (1 - Math.exp(-(this.type === 'boar' ? 13 : this.type === 'wraith' ? 8 : 10) * dt));
    const along = this.avx * Math.sin(this.yaw) + this.avz * Math.cos(this.yaw);
    if (dt > 1e-4) this.accAlong = (this.accAlong || 0) + (((along - (this.prevAlong || 0)) / dt) - (this.accAlong || 0)) * Math.min(1, dt * 6);
    this.prevAlong = along;
    const pl = g.player.pos;
    const lookYaw = this.dead ? 0 : clamp(angDiff(this.yaw, Math.atan2(pl.x - this.x, pl.z - this.z)), -0.75, 0.75) * (dist < 15 && this.state !== 'windup' && this.state !== 'charge' && !(yeti && YETI_BUSY.has(this.state)) && !(knight && KNIGHT_BUSY.has(this.state)) && !(fam && fam.busy(this)) ? 0.7 : 0);
    this.lookSm = (this.lookSm || 0) + (lookYaw - (this.lookSm || 0)) * Math.min(1, dt * 5);
    o.rotation.set(0, this.vyaw, this.type === 'slime' || this.type === 'voidslime' ? 0 : this.bank);

    const heavy = isBudge(this.type) || this.type === 'darksycledragon' || yeti || knight || !!fam?.FX[this.type].heavy;
    const hitPose = hk > 0 ? hitReactionPose(this.flashDir.x, this.flashDir.z, this.yaw, this.hitWeight || 1) : null;
    let rootX = -hk * (heavy ? 0.1 : 0.3) + (this.type === 'slime' || this.type === 'voidslime' ? 0 : clamp(-(this.accAlong || 0) * (heavy ? 0.004 : 0.007), -0.12, 0.12));
    if (hitPose) rootX += hitPose.pitch * hk;
    let rootZ = Math.sin(this.t * 70) * 0.05 * hk * (heavy ? 0.5 : 1) + (hitPose ? hitPose.roll * hk : 0);
    let rootY = 0;
    let spin = 0;
    let rootSZ = 1;
    let rootSXY = 1;

    if (this.type === 'slime' || this.type === 'voidslime') {
      const idle = Math.sin(t * 3.5) * 0.06;
      let sx;
      let sy;
      if (this.pend) {
        const u = 1 - clamp(this.pendT / 0.17, 0, 1);
        sy = 1 - 0.38 * u;
        sx = 1 + 0.26 * u;
      } else if (this.air) {
        const st = clamp(this.vy / 6, -1, 1);
        sy = 1 + st * 0.3;
        sx = 1 - st * 0.17;
      } else if (this.landT > 0) {
        const u = 1 - this.landT / 0.26;
        const w = Math.exp(-u * 3.2) * Math.cos(u * 11);
        sy = 1 - 0.34 * w;
        sx = 1 + 0.22 * w;
      } else {
        sy = 1 + idle;
        sx = 1 - idle * 0.5;
      }
      if (hk > 0) {
        const w = hk * Math.cos((1 - hk) * 14);
        sy *= 1 - 0.34 * w;
        sx *= 1 + 0.24 * w;
      }
      o.scale.set(sx * this.baseScale * spawnS, sy * this.baseScale * spawnS, sx * this.baseScale * spawnS);
    } else if (this.type === 'boar') {
      const p = m.parts;
      const charging = this.state === 'charge';
      const rec = this.state === 'recover';
      // On World 1 it does not run its hunter down: it digs in, drives forward and hooks its tusks up through them.
      const hook = charging && worldBlow(this) ? clamp((blowTime(this) + 0.06) / 0.1, 0, 1) - clamp((blowTime(this) - 0.2) / 0.3, 0, 1) : 0;
      const gait = charging ? (worldBlow(this) ? 0.45 : 1) : rec ? 0 : Math.min(1, spd / 2.2);
      this.gaitC = (this.gaitC || 0) + dt * (charging ? 17 : 4.5 + spd * 2.4);
      const c = this.gaitC;
      const step = Math.floor(c / Math.PI);
      if (step !== this.stepIdx) {
        this.stepIdx = step;
        if (gait > 0.7) {
          g.fx.dust(this.x, this.y, this.z, charging ? 2 : 1, charging ? 1.3 : 0.7);
          if (charging && dist < 9) g.shake(0.045);
        }
      }
      const lk = Math.min(1, dt * 22);
      p.legs.forEach((l, i) => {
        let ph = i === 0 || i === 3 ? 0 : Math.PI;
        if (charging) ph = i < 2 ? 0 : 0.9;
        let ang = Math.sin(c + ph) * (charging ? 0.95 : 0.65) * gait;
        if (winding) {
          if (i === 0) ang = -0.45 - Math.max(0, Math.sin(this.t * 26)) * 0.95;
          else if (i === 2 || i === 3) ang = 0.12;
          else ang = -0.05;
        } else if (rec) ang = Math.sin(t * 3 + i) * 0.04;
        l.rotation.x += (ang - l.rotation.x) * lk;
      });
      for (const e of monsterEvents(this, 'paw', 40, winding && Math.sin(this.t * 26) > 0.9)) {
        g.fx.dust(this.x + Math.sin(this.yaw) * 0.8 - Math.cos(this.yaw) * 0.3, this.y, this.z + Math.cos(this.yaw) * 0.8 + Math.sin(this.yaw) * 0.3, 2, 1.4);
      }
      let headX = Math.sin(t * 2) * 0.03 + (this.state === 'wander' || this.state === 'idle' ? Math.max(0, Math.sin(t * 5)) * 0.05 : 0);
      if (winding) headX = 0.5 + Math.min(0.2, this.t * 0.4) + Math.sin(t * 40) * 0.04;
      else if (charging) headX = 0.42 - hook * 1.15;
      else if (rec) headX = 0.32 + Math.sin(t * 7) * 0.04;
      p.head.rotation.x += (headX - p.head.rotation.x) * Math.min(1, dt * (hook ? 30 : 14));
      p.head.rotation.y = this.lookSm * 0.8;
      p.head.rotation.z = hook * 0.22;
      p.body.rotation.z = winding ? Math.sin(t * 50) * 0.03 : Math.sin(c) * 0.025 * gait;
      p.body.scale.y = 1 + Math.sin(t * (rec ? 10 : 2.4)) * (rec ? 0.035 : 0.01);
      p.tail.rotation.z = Math.sin(t * (charging ? 16 : 8)) * 0.5;
      rootY = Math.abs(Math.sin(c)) * 0.065 * gait * (charging ? 1.4 : 1) - (winding ? 0.04 : 0);
      rootX += (charging ? 0.1 + Math.sin(c) * 0.04 - hook * 0.22 : winding ? 0.09 : rec ? -0.02 : 0) * 1;
      rootSZ = 1 + 0.14 * this.kick;
      rootSXY = 1 - 0.06 * this.kick;
      o.scale.setScalar(spawnS * this.baseScale);
      if (winding) this.model.mat.emissive.setRGB(0.35 + Math.sin(t * 30) * 0.15, 0.03, 0.0);
    } else if (fam) {
      const r = fam.animate(this, dt, { spd, t, hk, spawnS, dist, lookSm: this.lookSm, lat, bank: this.bank });
      rootY = r.rootY || 0;
      rootX += r.rootX || 0;
      spin = r.spin || 0;
      o.scale.setScalar(spawnS * this.baseScale);
    } else if (knight) {
      const r = animateKnight(this, dt, { spd, t, hk, spawnS, dist, lookSm: this.lookSm });
      rootY = r.rootY;
      o.scale.setScalar(spawnS * this.baseScale);
    } else if (yeti) {
      const r = animateYeti(this, dt, { spd, t, hk, spawnS, dist, lookSm: this.lookSm });
      rootY = r.rootY;
      rootX += r.rootX;
    } else if (isCampFighter(this.type)) {
      const p = m.parts;
      const G = ORC_GAIT[this.type];
      const hammer = this.type === 'darkdwarfwarrior';
      const warrior = hammer || this.type === 'orcwarrior';
      const mage = this.type === 'darkelfmage';
      const warlock = mage || this.type === 'orcwarlock';
      const gait = Math.min(1, spd / 2.3);
      this.gaitC = (this.gaitC || 0) + dt * (3.2 + spd * 2.1) * G.pace;
      const c = this.gaitC;
      const lk = Math.min(1, dt * 14);
      const stepL = Math.sin(c) * G.stride * gait;
      const stepR = Math.sin(c + Math.PI) * G.stride * gait;
      // One who shoots stands braced for the kick: one foot forward, the other behind.
      const brace = p.gun && (this.state === 'windup' || this.state === 'cast') ? 0.34 : 0;
      p.legL.rotation.x += (stepL - brace - p.legL.rotation.x) * lk;
      p.legR.rotation.x += (stepR + brace - p.legR.rotation.x) * lk;
      p.kneeL.rotation.x += (kneeLift(c) * G.stride * gait * 1.5 + brace * 0.7 - p.kneeL.rotation.x) * lk;
      p.kneeR.rotation.x += (kneeLift(c + Math.PI) * G.stride * gait * 1.5 - p.kneeR.rotation.x) * lk;
      // The free arm swings with the stride; the warrior brings it up to the haft for the chop, the warlock lifts
      // its open hand and gathers the fel fire in it.
      let armL = 0.06 - stepL * 0.5;
      let armLZ = 0.1;
      let flexL = -0.28 - Math.max(0, -stepL) * 0.5;
      // The weapon arm: the scouts' blades up in guard, the warrior's axe held out before him, the warlock's staff upright.
      let chop = warrior ? -0.4 + Math.sin(c) * 0.06 * gait : warlock ? -0.12 + Math.sin(c) * 0.05 * gait : BLADE_GUARD.arm + Math.sin(c) * 0.08 * gait;
      let flex = warrior ? -1 : warlock ? -0.95 : BLADE_GUARD.elbow;
      let bladeWrist = BLADE_GUARD.wrist;
      let chopZ = warrior ? -0.08 : warlock ? -0.06 : -0.1;
      let orbS = 0;
      // The warrior's wrist: the axe upright in his fist, cocked back over the shoulder, then thrown out in line with
      // the arm as it comes down, so the bit lands in front of him.
      let wrist = GRIP.warrior.wrist;
      const wk = this.state === 'windup' ? ease(Math.min(1, this.t / G.wind)) : 0;
      const sk = this.state === 'bite' || this.state === 'cast' ? ease(clamp(this.t / G.strike, 0, 1)) : 0;
      if (hammer) chopZ = 0.29;
      if (mage) chopZ = 0.1;
      if (this.type === 'darkelfscout') {
        chopZ = 0.13;
        armLZ = -0.13;
      }
      if (this.type === 'darkelfrogue') {
        // Draw both blades apart, then cross them in one strike.
        const draw = this.state === 'bite' ? 1 - sk : wk;
        const slash = Math.sin(Math.PI * sk);
        chop = BLADE_GUARD.arm - 1.6 * draw - 0.65 * slash;
        armL = BLADE_GUARD.arm - 1.15 * draw - 0.85 * slash - stepL * 0.12;
        chopZ = 0.13 + 0.65 * draw - 0.78 * slash;
        armLZ = -chopZ;
        p.elbowR.rotation.z = -1.08 * slash;
        p.elbowL.rotation.z = 1.08 * slash;
        flex = BLADE_GUARD.elbow + 0.78 * slash;
        flexL = flex;
        // The points come forward as the blades cross.
        bladeWrist += 1.3 * slash;
      } else if (p.gun) {
        const hunter = this.type === 'darkdwarfhunter';
        // It settles the weapon into the shoulder as it aims; the shot throws it back and up, and the arms with it.
        const kick = this.state === 'cast' ? 1 - sk : 0;
        const aim = wk - Math.sin(t * 47) * 0.05 * wk * wk;
        p.gun.position.z = 0.12 - 0.05 * aim - kick * (hunter ? 0.13 : 0.24);
        p.gun.rotation.x = -0.08 + 0.05 * aim - kick * (hunter ? 0.15 : 0.36);
        ({ chop, chopZ, flex, armL, armLZ, flexL } = dwarfGrip);
        chop += kick * (hunter ? 0.2 : 0.34) + 0.07 * aim;
        armL += kick * (hunter ? 0.16 : 0.3) + 0.07 * aim;
        flexL -= kick * 0.2;
      } else if (warrior) {
        if (this.state === 'windup') {
          chop = -0.4 - wk * 2.35;
          flex = -1 + wk * 0.65;
          wrist = GRIP.warrior.wrist - wk * 0.25;
          armL = 0.06 - wk * 2.56;
          armLZ = 0.1 - wk * 0.42;
          flexL = -0.28 - wk * 0.22;
          if (hammer) {
            // Keep the hammer head above the crest and gather both hands to the haft.
            wrist = 1.5 + wk;
            chopZ = 0.29 - 0.67 * wk;
            armLZ = 0.1 + 0.55 * wk;
          }
        } else if (this.state === 'bite') {
          chop = -2.75 + sk * 1.8;
          flex = -0.35 + sk * 0.2;
          wrist = GRIP.warrior.wrist - 0.25 + sk * 1.6;
          armL = -2.5 + sk * 1.65;
          armLZ = -0.32 - sk * 0.04;
          flexL = -0.5 + sk * 0.2;
          if (hammer) {
            wrist = 2.5 + 0.35 * sk;
            chopZ = -0.38 + 0.26 * sk;
            armLZ = 0.65 - 0.45 * sk;
          }
        }
      } else if (warlock) {
        if (this.state === 'windup') {
          armL = 0.06 - wk * 1.96;
          armLZ = mage ? 0.1 - wk * 0.62 : 0.1 + wk * 0.1;
          flexL = -0.28 - wk * 0.62;
          chop = -0.12 - wk * 0.18;
          flex = -0.95 + wk * 0.1;
          orbS = wk;
        } else if (this.state === 'cast') {
          armL = -1.9 + sk * 0.45;
          armLZ = 0.2;
          flexL = -0.9 + sk * 0.85;
          chop = -0.3;
          flex = -0.85;
          orbS = this.t < 0.12 ? 1.4 : 0;
        } else if (this.state === 'recover') {
          armL = -1.2;
          flexL = -0.4;
        }
      } else if (this.state === 'windup') {
        const w = ease(Math.min(1, this.t / 0.42));
        chop = BLADE_GUARD.arm - w * 2.2;
        flex = BLADE_GUARD.elbow + w * 0.07;
      } else if (this.state === 'bite') {
        const u = ease(clamp(this.t / 0.2, 0, 1));
        chop = -2.5 + u * 1.9;
        flex = -0.88 + u * 0.55;
        bladeWrist += (BLADE_GUARD.cut - BLADE_GUARD.wrist) * u;
      }
      const swing = this.state === 'bite' || this.state === 'cast' ? 26 : 12;
      const ak = warrior || warlock ? Math.min(1, dt * swing) : lk;
      p.armL.rotation.x += (armL - p.armL.rotation.x) * ak;
      p.armL.rotation.z += (armLZ - p.armL.rotation.z) * ak;
      p.elbowL.rotation.x += (flexL - p.elbowL.rotation.x) * ak;
      p.armR.rotation.x += (chop - p.armR.rotation.x) * Math.min(1, dt * swing);
      p.armR.rotation.z += (chopZ - p.armR.rotation.z) * lk;
      p.elbowR.rotation.x += (flex - p.elbowR.rotation.x) * Math.min(1, dt * swing);
      for (const blade of p.blades) blade.rotation.x += (bladeWrist - blade.rotation.x) * Math.min(1, dt * swing);
      if (warrior) p.hand.rotation.x += (wrist - p.hand.rotation.x) * Math.min(1, dt * swing);
      if (p.orb) {
        p.orb.visible = orbS > 0.01;
        if (p.orb.visible) {
          const flick = 1 + Math.sin(t * 31) * 0.08;
          p.orb.scale.setScalar(Math.max(0.001, orbS * flick));
          p.orb.getWorldPosition(_felHand);
          g.vfx.glowNow(_felHand.x, _felHand.y, _felHand.z, mage ? 0xcc84ff : 0x5ee82c, 0.8 + orbS * 1.6, 0.85);
        }
      }
      const lean = p.gun
        ? (this.state === 'windup' ? 0.12 + 0.1 * wk : this.state === 'cast' ? 0.12 - 0.5 * (1 - sk) * (this.type === 'darkdwarfhunter' ? 0.6 : 1) : 0.12) + gait * 0.05
        : warrior
        ? (this.state === 'windup' ? -0.12 * wk + 0.1 * (1 - wk) : this.state === 'bite' ? 0.34 : 0.1) + gait * 0.05
        : warlock
          ? (this.state === 'windup' ? -0.04 : this.state === 'cast' ? 0.12 : 0.06) + gait * 0.04
          : (this.state === 'windup' ? 0.02 : this.state === 'bite' ? 0.3 : 0.12) + gait * 0.05;
      p.body.rotation.x += (lean - p.body.rotation.x) * (p.gun && this.state === 'cast' ? Math.min(1, dt * 40) : lk);
      p.body.rotation.z = Math.sin(c) * (warrior ? 0.045 : 0.035) * gait;
      p.head.rotation.y += (this.lookSm * 0.7 - p.head.rotation.y) * Math.min(1, dt * 8);
      p.head.rotation.x += ((this.state === 'chase' ? 0.04 : -0.1) - p.head.rotation.x) * lk;
      p.cloth.rotation.x = Math.sin(c * 2) * (warlock ? 0.03 : 0.05) * gait + Math.sin(t * 2) * 0.02;
      rootY = Math.abs(Math.sin(c)) * 0.04 * gait;
      // The windup shows in the body as well: the warrior reddens with the effort, the warlock glows fel green.
      if (this.state === 'windup' && warrior) this.model.mat.emissive.setRGB(0.18 * wk + Math.sin(t * 24) * 0.04 * wk, 0.02, 0);
      else if (this.state === 'windup' && mage) this.model.mat.emissive.setRGB(0.09 * wk, 0.01, 0.2 * wk);
      else if (this.state === 'windup' && warlock) this.model.mat.emissive.setRGB(0.02, 0.16 * wk + Math.sin(t * 20) * 0.04 * wk, 0.02);
      o.scale.setScalar(spawnS * this.baseScale);
    } else if (isBudge(this.type)) {
      const p = m.parts;
      const walk = this.puppet ? 0.6 : Math.min(1, spd / 2.4);
      this.gaitC = (this.gaitC || 0) + dt * (3 + spd * 1.7);
      const c = this.gaitC;
      const step = Math.floor(c / Math.PI);
      if (step !== this.stepIdx) {
        this.stepIdx = step;
        if (walk > 0.6) {
          g.fx.dust(this.x, this.y, this.z, 2, 0.9);
          if (dist < 8) g.shake(0.02);
        }
      }
      const lk = Math.min(1, dt * 20);
      p.legs.forEach((l, i) => {
        const tgt = Math.sin(c + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7 * walk;
        l.rotation.x += (tgt - l.rotation.x) * lk;
      });
      const wk = winding ? Math.min(1, this.t / (this.atk === 'spit' ? 0.7 : 0.3)) : 0;
      p.bodyG.position.y = 6 * 0.054 + Math.abs(Math.sin(c)) * 0.04 * walk + Math.sin(t * 2.2) * 0.008 - wk * 0.045;
      p.bodyG.rotation.z = Math.sin(c) * 0.045 * walk + clamp(-this.yawRate * 0.012, -0.12, 0.12);
      p.bodyG.scale.y = 1 + Math.sin(t * 2.2) * 0.012 + (winding && this.atk === 'spit' ? wk * 0.05 : 0);
      p.tail.forEach((sg, i) => {
        const swing = this.state === 'chase' ? 5 : 2.4;
        sg.rotation.y = Math.sin(t * swing - i * 0.9) * (0.32 + i * 0.05) + clamp(this.yawRate * -0.04, -0.4, 0.4) * (i + 1) * 0.35;
        sg.rotation.x = i === 0 ? -0.12 : 0.05;
      });
      const flying = this.state === 'chase' || this.state === 'bite';
      const wl = Math.min(1, dt * 18);
      p.wings.forEach((w, i) => {
        const sgn = i === 0 ? -1 : 1;
        const tgt = winding ? sgn * (1.05 + Math.sin(t * 14) * 0.1 * wk) : sgn * (flying ? 0.74 + Math.sin(t * 11) * 0.62 : 1.22 + Math.sin(t * 2.5) * 0.06);
        w.rotation.z += (tgt - w.rotation.z) * wl;
        // Thrown wide to threaten, beating in a charge, folded when it stands.
        bendWing(p.wingJoints[i], sgn, winding ? { ph: t * 14, beat: 0.25 * wk, fold: 0.7 - 0.62 * wk } : flying ? { ph: t * 11, beat: 1, fold: 0.08 } : { ph: t * 2.5, beat: 0.08, fold: 0.6 }, wl);
      });
      let headX = Math.sin(t * 1.7) * 0.04;
      let jawX = 0.05 + Math.max(0, Math.sin(t * 0.9 + this.phase)) * 0.06;
      let lean = 0;
      const headY = Math.sin(t * 0.8) * 0.1 * (this.state === 'idle' ? 1 : 0);
      if (winding) {
        headX = -0.42 * wk;
        jawX = 0.2 + 0.75 * wk;
        lean = -0.14 * wk;
        // A quick red pulse, dim enough that the scales still show through it.
        this.model.mat.emissive.setRGB(0.075 + Math.sin(t * 34) * 0.035, 0.012, 0);
        if (this.atk === 'spit') g.vfx.glowNow(this.x + Math.sin(this.yaw) * 1.4, this.y + 1.05, this.z + Math.cos(this.yaw) * 1.4, 0xff8a1e, 0.6 + wk * 1.6, 0.9);
        for (const { R } of monsterEvents(this, 'spit', 36, this.atk === 'spit')) {
          g.fx.emit(this.x + Math.sin(this.yaw) * 1.4, this.y + 1.05, this.z + Math.cos(this.yaw) * 1.4, (R() - 0.5) * 0.8, 0.8 + R(), (R() - 0.5) * 0.8, [0xff9a2a, 0xffe27a][R() < 0.5 ? 0 : 1], 0.09, 0.35, -1);
        }
      } else if (this.state === 'bite') {
        const k = Math.min(1, this.t / 0.1);
        headX = 0.3 * k;
        jawX = 0.8 * (1 - Math.min(1, this.t / 0.22)) + 0.04;
        lean = 0.14 * k;
      } else if (this.state === 'chase') {
        headX = 0.1 + Math.sin(c * 0.5) * 0.03 + Math.sin(c) * 0.04 * walk;
        jawX = 0.12 + Math.max(0, Math.sin(t * 3)) * 0.1;
      } else if (this.state === 'recover') {
        headX = 0.12;
        jawX = 0.04;
      }
      if (this.type === 'giantbudgedragon') {
        // The Giant's own attacks: it coils and spins its tail round (sweep), rears and beats its wings
        // (gust), or rears up high and comes down on its forefeet (slam).
        const sk = this.atk;
        let spin = 0;
        if (winding) {
          const k = Math.min(1, this.t / 0.8);
          if (sk === 'sweep') {
            spin = -0.7 * k;
            p.tail.forEach((sg) => (sg.rotation.y += (0.5 * k - sg.rotation.y) * 0.5));
          } else {
            lean = -(sk === 'slam' ? 0.55 : 0.35) * k;
            headX = -0.5 * k;
            jawX = 0.3 + 0.6 * k;
            rootY += (sk === 'slam' ? 0.5 : 0.2) * k;
          }
        } else if (this.state === 'sweep') {
          const k = Math.min(1, this.t / 0.3);
          spin = -0.7 + k * (Math.PI * 2 + 0.7);
          p.tail.forEach((sg, i) => (sg.rotation.y = -0.6 - i * 0.1));
        } else if (this.state === 'gust') {
          lean = -0.25;
          p.wings.forEach((w, i) => {
            const sgn = i === 0 ? -1 : 1;
            w.rotation.z = sgn * (0.2 + Math.abs(Math.sin(this.t * 22)) * 1.1);
            bendWing(p.wingJoints[i], sgn, { ph: this.t * 44 - Math.PI / 2, beat: 1 });
          });
        } else if (this.state === 'slam') {
          const k = Math.min(1, this.t / 0.12);
          lean = 0.35 * k;
          headX = 0.35 * k;
          jawX = 0.9;
        }
        p.bodyG.rotation.y = spin % (Math.PI * 2);
      }
      headX += this.kick * 0.35;
      lean += this.kick * 0.2;
      p.head.rotation.x += (headX - p.head.rotation.x) * Math.min(1, dt * 16);
      p.head.rotation.y += (headY + this.lookSm - p.head.rotation.y) * Math.min(1, dt * 6);
      p.jaw.rotation.x += (jawX - p.jaw.rotation.x) * Math.min(1, dt * 22);
      p.bodyG.rotation.x += (lean - p.bodyG.rotation.x) * Math.min(1, dt * 12);
      // Rearing, the forelegs go up with the trunk, paws hanging, and come down with it. Their hips are 4 above and 6.5 ahead of its hinge.
      const rear = Math.min(0, p.bodyG.rotation.x);
      for (const l of p.legs.slice(0, 2)) {
        l.position.y = (6 + 4 * Math.cos(rear) - 6.5 * Math.sin(rear)) * 0.054;
        l.position.z = (4 * Math.sin(rear) + 6.5 * Math.cos(rear)) * 0.054;
      }
      o.scale.setScalar(spawnS * this.baseScale);
    } else if (this.type === 'darksycledragon') {
      spin = poseDarksycle(this, dt, t);
      if (worldBlow(this)) dragonLanded(this, dist);
      o.scale.setScalar(spawnS * this.baseScale);
    } else if (this.type === 'volcanum') {
      const p = m.parts;
      const moving = this.puppet ? 1 : Math.min(1, spd / 2);
      const ascending = this.state === 'ascend';
      const inAir = this.state === 'air';
      const diving = this.state === 'descend';
      const flying = ascending || inAir || diving;
      const chargeK = this.airCharge ? clamp(this.airChargeT / 0.38, 0, 1) : 0;
      const dive = diving ? clamp(this.t / DRAGON_DESCEND, 0, 1) : 0;
      const flapRate = ascending ? 8.5 : inAir ? 6 : diving ? 3 : this.state === 'breath' ? 12 : winding ? 4 : 7.5 + moving * 2.5;
      const lk = Math.min(1, dt * 10);
      const gaitRate = 4.2 + Math.min(spd, 3.2) * 2.1;
      this.gaitPhase = (this.gaitPhase || 0) + dt * gaitRate * (moving > 0.04 ? 1 : 0.18);
      const phase = this.gaitPhase;
      let plantedStep = false;
      p.legs.forEach((l, i) => {
        const front = i < 2;
        const side = i % 2 === 0 ? -1 : 1;
        // Diagonal gait pairs share a rhythm; each foot lifts on recovery and
        // reaches forward before taking weight again.
        const gaitPhase = (i === 0 || i === 3) ? 0 : Math.PI;
        const cycle = phase + gaitPhase;
        const swing = Math.sin(cycle);
        const lift = Math.max(0, Math.cos(cycle));
        let thigh = front ? -0.55 : 0.45;
        let knee = front ? 0.85 : -0.7;
        if (flying && !diving) {
          thigh = front ? -0.95 : 0.85;
          knee = front ? 1.55 : -1.45;
        } else if (diving) {
          thigh = front ? -1.15 : -0.35;
          knee = front ? -0.1 : -0.5;
        } else if (moving > 0.04) {
          thigh += swing * moving * (front ? 0.3 : 0.38);
          // Front elbows tuck on lift; hind knees fold more deeply to clear
          // the ground and extend into the push-off.
          knee += lift * moving * (front ? 0.62 : 0.78);
          if (lift > 0.92 && moving > 0.55) plantedStep = true;
        } else {
          thigh += Math.sin(t * 1.1 + i * 1.7) * 0.025;
          knee += Math.sin(t * 1.4 + i) * 0.035;
        }
        l.rotation.x += (thigh - l.rotation.x) * lk;
        l.rotation.z += (side * (front ? -0.045 : 0.035) * (moving > 0.04 ? 1 : 0.35) - l.rotation.z) * lk;
        p.knees[i].rotation.x += (knee - p.knees[i].rotation.x) * lk;
      });
      if (plantedStep && moving > 0.65 && !flying && (this.lastStepT || 0) <= 0) {
        this.lastStepT = 0.34;
        g.fx.dust(this.x, this.y + 0.04, this.z, 1.1, 0.55);
      }
      this.lastStepT = Math.max(0, (this.lastStepT || 0) - dt);
      const last = p.tail.length - 1;
      p.tail.forEach((sg, i) => {
        const sway = Math.sin(t * (winding || chargeK > 0 ? 6 : 2.6) - i * 0.8) * (0.2 + i * 0.06);
        let slash = 0;
        if (winding && this.atk === 'slash') slash = (this.t / 0.38) * 2.2 - 1.1;
        const follow = this.state === 'recover' && this.atk === 'slash' ? Math.max(0, 1 - this.t * 3) * 1.1 : 0;
        sg.rotation.y = sway + (i === 0 ? (slash + follow) * 0.7 : (slash + follow) * 0.45) + clamp(-lat * 0.06, -0.5, 0.5) * (i + 1) * 0.3;
        const trail = flying ? (diving ? -0.18 : 0.1) : 0;
        const curl = i === 0 ? -0.32 : i === last ? 0.48 : -0.06 + i * 0.05;
        sg.rotation.x = curl + trail;
      });
      p.wings.forEach((w, i) => {
        const sgn = i === 0 ? -1 : 1;
        let base = this.state === 'breath' ? 0.35 : winding ? 0.8 : 0.3;
        let amp = this.state === 'breath' ? 0.22 : winding ? 0.2 : 0.55 + moving * 0.12;
        let sweep = this.state === 'breath' ? 0.18 : winding ? 0.25 : 0.05;
        let sweepAmp = winding || this.state === 'breath' ? 0 : 0.12;
        if (!flying && !winding && this.state !== 'breath') {
          base = 1.05;
          amp = 0.14;
          sweep = -0.22;
          sweepAmp = 0.04;
        }
        if (ascending) {
          base = 0.12;
          amp = 0.95;
          sweep = 0.05;
        } else if (inAir) {
          base = 0.2 + chargeK * 0.45;
          amp = 0.72 - chargeK * 0.55;
          sweep = 0.05;
        } else if (diving) {
          base = 0.55 + dive * 0.7;
          amp = 0.1;
          sweep = 0.3 + dive * 0.45;
          sweepAmp = 0;
        }
        const stroke = Math.sin(t * flapRate) + 0.3 * Math.sin(2 * t * flapRate);
        w.rotation.z = sgn * (base + stroke * amp);
        w.rotation.y = sgn * (sweep - Math.cos(t * flapRate) * sweepAmp);
        // The outer wing follows the shoulder through each stroke; it closes in a dive and half closes at a walk.
        const still = !flying && !winding && this.state !== 'breath';
        bendWing(p.wingJoints[i], sgn, {
          ph: t * flapRate,
          beat: diving ? 0.1 : still ? 0.32 : winding || this.state === 'breath' ? 0.4 : 1 - chargeK * 0.6,
          fold: diving ? 0.45 + dive * 0.5 : still ? 0.5 : 0.06,
        });
      });
      let headX = 0.08 + Math.sin(t * 1.6) * 0.04;
      let jawX = 0.38;
      let neckX = Math.sin(t * 0.72) * 0.035;
      let lean = 0.06 * moving + Math.sin(t * flapRate) * 0.025 + clamp(spd * 0.01, 0, 0.06);
      if (ascending) {
        const k = clamp(this.t / DRAGON_ASCEND, 0, 1);
        headX = -0.25 * k;
        jawX = 0.2 + 0.35 * k;
        lean = -0.34 * Math.sin(k * Math.PI * 0.8) - 0.04;
      } else if (inAir) {
        headX = 0.12 - 0.5 * chargeK;
        jawX = 0.12 + 0.6 * chargeK;
        lean = -0.1 - 0.12 * chargeK + Math.sin(t * flapRate) * 0.04;
      } else if (diving) {
        headX = 0.35 + 0.2 * dive;
        jawX = 0.7;
        lean = 0.25 + 0.55 * dive;
      } else if (this.state === 'breath') {
        headX = 0.28 + Math.sin(t * 34) * 0.06;
        jawX = 1.05;
        lean = 0.24 + Math.sin(t * 16) * 0.035;
      } else if (winding) {
        const wind = { slash: 0.38, tail: 0.5, sickle: 0.65, gloom: 0.95, breath: 0.85 }[this.atk] || 0.6;
        const k = Math.min(1, this.t / wind);
        headX = this.atk === 'slash' || this.atk === 'tail' ? 0.12 : this.atk === 'breath' ? -0.15 + 0.35 * k : -0.4 * k;
        jawX = this.atk === 'breath' ? 0.2 + 0.85 * k : 0.1 + 0.55 * k;
        lean = this.atk === 'breath' ? 0.08 * k : -0.24 * k;
      } else if (this.state === 'recover') {
        headX = 0.2;
        jawX = 0.3 * Math.max(0, 1 - this.t * 3);
      }
      const gather = worldBlow(this) ? 0 : this.state === 'breath' ? 1 : winding && this.atk !== 'slash' && this.atk !== 'tail' ? Math.min(1, this.t / ({ sickle: 0.65, gloom: 0.95, breath: 0.85 }[this.atk] || 0.6)) : chargeK;
      const gathers = monsterEvents(this, 'gather', 40, gather > 0);
      if (gather > 0) {
        const pulse = 0.18 + gather * 0.25 + Math.sin(t * 30) * 0.06;
        // Volcanum reddens like iron in a forge, no further: any brighter and his scales wash out to one flat colour.
        this.model.mat.emissive.setRGB(pulse * 0.13, pulse * 0.014, 0);
        const reach = 2.4 * this.baseScale * 0.55;
        const mx = this.x + Math.sin(this.yaw) * reach;
        const mz = this.z + Math.cos(this.yaw) * reach;
        const my = this.y + this.hover + 2.3;
        g.vfx.glowNow(mx, my, mz, 0xff6a12, 0.6 + gather * 2.8, 0.9);
        for (const { R } of gathers) {
          if (R() >= gather) continue;
          const a = R() * TAU;
          const col = [0xff5a12, 0xffe08a];
          g.fx.emit(mx + Math.cos(a) * 0.7, my + Math.sin(a) * 0.7, mz, Math.sin(this.yaw) * 3 - Math.cos(a) * 1.8, -Math.sin(a) * 1.8, Math.cos(this.yaw) * 3, col[R() < 0.5 ? 0 : 1], 0.08, 0.38, 2);
        }
      }
      for (const { R } of monsterEvents(this, 'wingdust', 16, inAir)) g.fx.emit(this.x + (R() - 0.5) * 2.2, this.y + this.hover + 0.8, this.z + (R() - 0.5) * 2.2, 0, -1.2, 0, [0x4c97e8, 0x9258e4][R() < 0.5 ? 0 : 1], 0.08, 0.5, 0);
      headX += this.kick * 0.3;
      lean += this.kick * 0.2;
      if (ascending) neckX = -0.16;
      else if (diving) neckX = 0.22 + dive * 0.12;
      else if (this.state === 'breath') neckX = 0.12 + Math.sin(t * 16) * 0.025;
      else if (winding) neckX = this.atk === 'breath' ? -0.08 : -0.18;
      // Neck follows the target more slowly; the head adds its own counter-look
      // and small exploratory motion, producing two visible independent joints.
      if (p.neck) {
        p.neck.rotation.x += (neckX - p.neck.rotation.x) * Math.min(1, dt * 7);
        p.neck.rotation.y += (this.lookSm * 0.62 - p.neck.rotation.y) * Math.min(1, dt * 4.5);
        const neckRoll = -this.yawRate * 0.004 + this.bank * 0.16;
        p.neck.rotation.z += (neckRoll - p.neck.rotation.z) * Math.min(1, dt * 5);
      }
      p.head.rotation.x += (headX - p.head.rotation.x) * Math.min(1, dt * 14);
      const headLook = this.lookSm * 0.38 + Math.sin(t * 0.9) * (moving < 0.1 ? 0.045 : 0.012);
      p.head.rotation.y += (headLook - p.head.rotation.y) * Math.min(1, dt * 8);
      p.head.rotation.z += ((-this.yawRate * 0.012) - p.head.rotation.z) * Math.min(1, dt * 5);
      p.jaw.rotation.x += (jawX - p.jaw.rotation.x) * Math.min(1, dt * 18);
      p.bodyG.rotation.x += (lean - p.bodyG.rotation.x) * Math.min(1, dt * (diving ? 14 : 8));
      const breathing = 1 + Math.sin(t * 1.75) * (moving < 0.08 ? 0.012 : 0.006);
      p.body.scale.y += (breathing - p.body.scale.y) * Math.min(1, dt * 3.5);
      p.bodyG.rotation.z = Math.sin(t * 1.3) * 0.04 + this.bank * 0.12;
      volcanumPose(this, p, t, dt, { flying, diving, dive, flapRate, winding });
      const [turned, sunk] = poseDragonBlow(this, p);
      spin = turned;
      rootY += sunk;
      if (worldBlow(this)) dragonLanded(this, dist);
      o.scale.setScalar(spawnS * this.baseScale);
    } else if (this.type === 'chicken') {
      const b = m.body;
      const fleeing = this.state === 'flee';
      const walking = spd > 0.2 && !fleeing;
      const peck = this.state === 'peck' ? Math.sin(t * 16) * 0.4 + 0.12 : fleeing ? -0.22 : 0;
      const bob = fleeing ? Math.sin(t * 22) * 0.12 : walking ? Math.sin(t * 10) * 0.06 : 0;
      if (b) {
        b.rotation.x += (peck - b.rotation.x) * Math.min(1, dt * 10);
        b.rotation.z = bob;
      }
      o.scale.setScalar(spawnS * this.baseScale);
    } else if (this.type === 'wraith') {
      const b = m.body;
      const speedLean = clamp(spd * 0.07, 0, 0.22);
      const wk = winding ? Math.min(1, this.t / 0.7) : 0;
      b.rotation.z = Math.sin(t * 1.7) * 0.06 + this.bank * 0.5;
      b.rotation.x += ((winding ? -0.3 * wk : speedLean + 0.05 * Math.sin(t * 2)) - b.rotation.x) * Math.min(1, dt * 9) + this.kick * 0.02;
      b.scale.set(1 - wk * 0.08 + this.kick * 0.12, 1 + wk * 0.12 - this.kick * 0.1, 1 - wk * 0.08 + this.kick * 0.12);
      const [swoop, fall] = wraithSwoop(this);
      rootX += swoop;
      rootY += fall / this.baseScale;
      o.scale.setScalar(spawnS * this.baseScale);
      const drawing = winding && !(blowTime(this) > -0.26);
      if (drawing) {
        this.model.mat.emissive.setRGB(0.25 + Math.sin(t * 36) * 0.15, 0.0, 0.35);
        g.vfx.glowNow(this.x + Math.sin(this.yaw) * 0.6, this.y + this.hover + 1.5, this.z + Math.cos(this.yaw) * 0.6, 0xc27bff, 0.5 + wk * 1.5, 0.9);
      }
      for (const { R } of monsterEvents(this, 'gloom', 30, drawing)) {
        if (R() < wk) {
          const a = R() * TAU;
          g.fx.emit(this.x + Math.sin(this.yaw) * 0.6 + Math.cos(a) * 0.6, this.y + this.hover + 1.5 + Math.sin(a) * 0.6, this.z + Math.cos(this.yaw) * 0.6, -Math.cos(a) * 1.6, -Math.sin(a) * 1.6, 0, 0xc27bff, 0.08, 0.35, 0);
        }
      }
    }
    const act = addSpecialPose(this);
    rootY = poseJoints(this, dt, rootY + act.y);
    m.root.rotation.x = rootX + act.x;
    m.root.rotation.y = (hitPose ? hitPose.twist * hk : 0) + spin + act.spin;
    m.root.rotation.z = rootZ + act.z;
    m.root.position.y = rootY;
    m.root.scale.set(rootSXY, rootSXY, rootSZ);
    if (this.flash > 0) this.model.mat.emissive.setRGB(0.38, 0.32, 0.22);
    else if (!(this.type !== 'slime' && this.type !== 'voidslime' && this.state === 'windup') && !(this.type === 'scorpion' && this.state === 'stingwind') && !(this.type === 'sandworm' && this.state.endsWith('wind')) && !((this.type === 'varkarn' || this.type === 'tuskbeetle' || this.type === 'velthra' || this.type === 'thornling' || this.type === 'skyrend' || this.type === 'stormfledgling') && this.state.endsWith('wind')) && !((this.type === 'quagmaw' || this.type === 'bogling' || this.type === 'grizzly' || this.type === 'lesserdemon' || this.type === 'greaterdemon') && this.state.endsWith('wind')) && !((this.type === 'grimthresh' || this.type === 'strawling') && this.state.endsWith('wind')) && !(this.type === 'sobekar' || this.type === 'pirateking' || this.type === 'darkprince' || this.type === 'blackrockking' || this.type === 'cyclopsking' || this.type === 'magmalord' || this.type === 'pittyrant' || this.type === 'greatsphinx' || this.type === 'holyjuggernaut' || this.type === 'shadowking' || GRAND_BOSSES[this.type] || isGreatBoss(this.type) || ((this.type === 'sickleraptor' || GRAND_MOBS[this.type]) && this.state.endsWith('wind'))) && !(this.type === 'grimthresh' && this.hp < this.maxHp / 2) && !((this.type === 'morrowgaunt' || this.type === 'gloamhound') && this.state.endsWith('wind')) && !(this.type === 'morrowgaunt' && this.hp < this.maxHp / 2) && !((this.type === 'bellwarden' || this.type === 'shellscuttler') && this.state.endsWith('wind')) && !(this.type === 'darksycledragon' && this.airCharge) && !(this.type === 'volcanum' && (this.state === 'breath' || this.state === 'air' || this.state === 'ascend')) && !(yeti && (this.state === 'hurlwind' || this.state === 'breathwind'))) this.model.mat.emissive.setRGB(0, 0, 0);
    glowSpecial(this);

    if ((this.debugTank && !this.dead) || (dist < 14 && this.hp < this.maxHp)) {
      const [sx2, sy2, vis] = g.screenOf(this.x, this.y + this.hover + (this.type === 'chicken' ? 0.9 : this.type === 'boar' ? 1.5 : this.type === 'wraith' ? 2.5 : this.type === 'budgedragon' ? 2.1 : this.type === 'giantbudgedragon' ? 6.2 : this.type === 'darksycledragon' ? 7.6 : this.type === 'volcanum' ? 7.2 : isCampFighter(this.type) ? (this.type === 'orcwarrior' ? 2.95 : this.type === 'orcwarlock' ? 2.85 : 2.55) : fam ? fam.FX[this.type].plateY : yeti ? (this.type === 'yetiking' ? 13.8 : 8.8) : knight ? 3.9 : 1.25), this.z, true);
      g.hud.monsterPlate(this, this.debugTank ? debugTankHpLabel(this) : '');
      g.hud.placePlate(this.id, sx2, sy2, vis, { dist });
    } else g.hud.removePlate(this.id);
  }


  deadAnim(dt) {
    const g = this.game;
    const o = this.obj;
    const m = this.model;
    const fx = g.fx;
    this.deadT += dt;
    relaxJoints(this, dt);
    // It falls out of whatever step or turn its last blow had it in.
    m.root.position.z *= Math.max(0, 1 - dt * 12);
    m.root.rotation.y = angDiff(0, m.root.rotation.y) * Math.max(0, 1 - dt * 12);
    const u = this.deadT;
    const dur = DEATH_DUR[this.type] || 0.6;
    const bs = this.baseScale;
    const w = g.world;
    const floor = Math.max(w.heightAt(this.x, this.z), WATER_Y - 0.25);
    const fl = this.deadFlags;
    const side = this.deadSide;
    const f = clamp(u / 0.1, 0, 1);
    this.vx *= Math.max(0, 1 - dt * 5);
    this.vz *= Math.max(0, 1 - dt * 5);
    this.moveBy(this.vx * dt, this.vz * dt);
    this.vy -= 22 * dt;
    this.y += this.vy * dt;
    if (this.y < floor) {
      this.y = floor;
      this.vy = 0;
    }
    const white = u < 0.1 ? 0.8 * (1 - f) + 0.2 : 0;
    m.mat.emissive.setRGB(white, white, white);
    // A body with loot on it stays where it fell until it is looted: nothing dissolves or fades away.
    const keepBody = !!this.loot;
    // The motes it dissolves into leave on World 1's clock with shared dice: the same motes on every screen.
    const dissolve = (start, len, cols, n = 2) => {
      if (keepBody) return 0;
      const k = clamp((u - start) / len, 0, 1);
      for (const { R } of monsterEvents(this, 'dissolve', 70, k > 0 && k < 1)) {
        for (let i = 0; i < n; i++) {
          const a = R() * TAU;
          const r = R() * 0.9 * bs;
          fx.emit(this.x + Math.cos(a) * r, this.y + this.hover + 0.2 + R() * 1.0, this.z + Math.sin(a) * r, (R() - 0.5) * 0.6, 1.2 + R() * 1.6, (R() - 0.5) * 0.6, cols[Math.floor(R() * cols.length)], 0.1 + R() * 0.08, 0.7, -0.4);
        }
      }
      return k;
    };

    if (this.type === 'slime' || this.type === 'voidslime') {
      let sx;
      let sy;
      if (u < 0.12) {
        const k = u / 0.12;
        sy = 1 + 0.4 * k;
        sx = 1 - 0.2 * k;
      } else {
        const k = clamp((u - 0.12) / 0.3, 0, 1);
        sy = 1.4 * (1 - k) + 0.1 * k;
        sx = 0.8 + 0.9 * k;
        const fade = keepBody ? 0 : clamp((u - 0.38) / 0.22, 0, 1);
        sy *= 1 - fade;
        sx *= 1 - fade * 0.7;
      }
      if (!fl.pop && u > 0.36) {
        fl.pop = true;
        const col = this.type === 'slime' ? [0x57d46c, 0xa4f58f, 0xffffff] : [0xc27bff, 0x8c52da, 0xffffff];
        fx.ring(this.x, this.y + 0.15, this.z, col[1], 14, 3.2, 0.1, 0.45);
        fx.burst(this.x, this.y + 0.3, this.z, col, 16, 4.2, 0.12, 0.7, 10, 2);
      }
      o.scale.set(sx * bs, Math.max(0.001, sy) * bs, sx * bs);
      o.position.set(this.x, this.y, this.z);
      o.rotation.set(0, this.yaw, 0);
    } else if (this.type === 'boar') {
      const p = m.parts;
      const k = ease(clamp(u / 0.3, 0, 1));
      const bn = u > 0.3 ? Math.exp(-(u - 0.3) * 8) * Math.sin((u - 0.3) * 28) * 0.08 : 0;
      o.position.set(this.x, this.y, this.z);
      o.rotation.set(0, this.yaw, side * (k * 1.5 + bn));
      m.root.position.y = 0.34 * k;
      m.root.rotation.x = 0;
      p.legs.forEach((l, i) => (l.rotation.x = Math.sin(u * 30 + i * 1.7) * 0.8 * Math.max(0, 1 - u / 0.75)));
      p.head.rotation.x = 0.3 * k;
      if (!fl.land && u > 0.28) {
        fl.land = true;
        fx.shockwave(this.x, this.y, this.z, 0xd9c9a0, 1.2);
        g.shake(0.14);
      }
      const k2 = dissolve(0.85, 0.45, [0xc9967a, 0xffffff, 0x9bd06a]);
      o.scale.setScalar(bs * (1 - k2 * k2));
    } else if (isYeti(this.type)) {
      const p = m.parts;
      const k = ease(clamp(u / 0.75, 0, 1));
      const bn = u > 0.75 ? Math.exp(-(u - 0.75) * 7) * Math.sin((u - 0.75) * 24) * 0.05 : 0;
      o.position.set(this.x, this.y, this.z);
      o.rotation.set(0, this.yaw, 0);
      m.root.rotation.x = -1.5 * k + bn;
      m.root.position.y = 0.25 * k;
      p.armL.rotation.x = -2.4 * (1 - k) - 0.4 * k;
      p.armR.rotation.x = -2.0 * (1 - k) - 0.6 * k;
      p.armL.rotation.z = -0.5 - k * 0.6;
      p.armR.rotation.z = 0.5 + k * 0.6;
      p.elbowL.rotation.x = -0.4;
      p.elbowR.rotation.x = -0.4;
      p.legL.rotation.x = -0.4 * k;
      p.legR.rotation.x = 0.2 * k;
      p.kneeL.rotation.x = 0.5 * k;
      p.head.rotation.x = -0.6 * (1 - k) + 0.2 * k;
      p.jaw.rotation.x = 1.0 * (1 - k) + 0.3 * k;
      if (!fl.land && u > 0.72) {
        fl.land = true;
        fx.shockwave(this.x, this.y, this.z, 0xcdeeff, 3.4);
        fx.ring(this.x, this.y + 0.3, this.z, 0x7fd0ff, 22, 6, 0.12, 0.55);
        fx.burst(this.x, this.y + 0.8, this.z, [0xb4d0e6, 0xe6f9ff, 0x7fd0ff, 0xffffff], 22, 5, 0.14, 0.9, 8, 3);
        g.shake(0.5);
        g.punch(0.35);
      }
      for (const { R } of monsterEvents(this, 'frost', 30, u > 0.2 && u < 1.3)) {
        const a = R() * TAU;
        fx.emit(this.x + Math.cos(a) * 1.4, this.y + 0.4 + R() * 1.6, this.z + Math.sin(a) * 1.4, 0, 1.2, 0, [0xbfeaff, 0xffffff, 0x7fd0ff][Math.floor(R() * 3)], 0.12, 0.7, -0.5);
      }
      const k2 = dissolve(1.25, 0.85, [0xb4d0e6, 0xe6f9ff, 0x7fd0ff, 0xffffff], 5);
      if (k2 >= 1 && !fl.shatter) {
        fl.shatter = true;
        fx.burst(this.x, this.y + 0.8, this.z, [0xe6f9ff, 0x7fd0ff, 0xffffff], 26, 4.5, 0.14, 0.9, 6, 3);
      }
      o.scale.setScalar(bs * (1 - k2 * k2));
    } else if (FAMILY_BY_TYPE.has(this.type)) {
      FAMILY_BY_TYPE.get(this.type).dead(this, dt, { u, dissolve, ease, side, bs, fl, floor });
    } else if (KNIGHT_TYPES.has(this.type)) {
      const p = m.parts;
      const demon = this.type === 'demonknight';
      const k = ease(clamp(u / 0.6, 0, 1));
      const bn = u > 0.6 ? Math.exp(-(u - 0.6) * 7) * Math.sin((u - 0.6) * 24) * 0.04 : 0;
      o.position.set(this.x, this.y, this.z);
      o.rotation.set(0, this.yaw, 0);
      m.root.rotation.x = -1.35 * k + bn;
      m.root.position.y = 0.22 * k;
      p.legL.rotation.x = -0.5 * k;
      p.legR.rotation.x = 0.3 * k;
      p.kneeL.rotation.x = 0.7 * k;
      p.kneeR.rotation.x = 0.2 * k;
      p.armL.rotation.x = -0.3 * (1 - k) - 0.2 * k;
      p.armR.rotation.x = -0.3 * (1 - k) - 0.2 * k;
      p.head.rotation.x = 0.5 * k;
      if (!fl.land && u > 0.58) {
        fl.land = true;
        fx.shockwave(this.x, this.y, this.z, demon ? 0x6a5a58 : 0xfff0d0, 3);
        fx.ring(this.x, this.y + 0.3, this.z, demon ? 0xff3a1a : 0x6fb8ff, 20, 5, 0.12, 0.5);
        g.shake(0.4);
        g.punch(0.3);
      }
      const k2 = dissolve(1.2, 0.9, demon ? [0x3a3a42, 0xff3a1a, 0xff8a2a, 0xffffff] : [0xdfe1e6, 0xffd27a, 0x6fb8ff, 0xffffff], 5);
      o.scale.setScalar(bs * (1 - k2 * k2));
    } else if (isCampFighter(this.type)) {
      const p = m.parts;
      const k = ease(clamp(u / 0.28, 0, 1));
      if (p.orb) p.orb.visible = false;
      o.position.set(this.x, this.y, this.z);
      o.rotation.set(0, this.yaw, side * (k * 1.45));
      m.root.position.y = 0.15 * k;
      p.legL.rotation.x = 0.4 * k;
      p.legR.rotation.x = -0.2 * k;
      p.armR.rotation.x = -0.4 + k * 0.6;
      p.armL.rotation.z = 0.9 * k;
      p.kneeL.rotation.x = 0.5 * k;
      p.head.rotation.x = 0.4 * k;
      const k2 = dissolve(0.7, 0.5, ORC_DUST[this.type]);
      o.scale.setScalar(bs * (1 - k2 * k2));
    } else if (isBudge(this.type)) {
      const p = m.parts;
      const kr = ease(clamp(u / 0.3, 0, 1));
      const kt = ease(clamp((u - 0.3) / 0.45, 0, 1));
      const bn = u > 0.75 ? Math.exp(-(u - 0.75) * 6) * Math.sin((u - 0.75) * 22) * 0.07 : 0;
      o.position.set(this.x, this.y, this.z);
      o.rotation.set(0, this.yaw, side * (kt * 1.52 + bn));
      m.root.rotation.x = -0.4 * kr * (1 - kt);
      m.root.position.y = 0.62 * kt;
      p.head.rotation.x = -0.65 * kr * (1 - kt) + 0.25 * kt;
      p.jaw.rotation.x = 0.9 * (1 - kt) + 0.25 * kt;
      p.wings.forEach((wg, i) => (wg.rotation.z = (i === 0 ? -1 : 1) * (1.15 * (1 - kt) + 1.5 * kt + Math.sin(u * 14) * 0.08 * (1 - kt))));
      p.wingJoints.forEach((joints, i) => bendWing(joints, i === 0 ? -1 : 1, { ph: u * 14, beat: 0.4 * (1 - kt), fold: 0.15 + kt * 0.7 }, Math.min(1, dt * 14)));
      p.legs.forEach((l, i) => (l.rotation.x = Math.sin(u * 22 + i) * 0.6 * Math.max(0, 1 - u / 0.9)));
      p.tail.forEach((sg, i) => (sg.rotation.y = Math.sin(u * 5 - i * 0.9) * 0.4 * Math.max(0.15, 1 - u / 1.3)));
      if (!fl.land && u > 0.74) {
        fl.land = true;
        fx.shockwave(this.x, this.y, this.z, 0xc8d8a0, 2);
        g.shake(0.4);
        g.punch(0.3);
      }
      const k2 = dissolve(1.15, 0.6, [0x6fd45a, 0xf1e6c6, 0xffffff], 3);
      o.scale.setScalar(bs * (1 - k2 * k2));
    } else if (this.type === 'darksycledragon') {
      // Out of the air he drops like a stone, and has no time to cry out; on his feet, his legs go from under him.
      const aloft = this.hover > DRAGON_HOVER;
      if (aloft) {
        fl.fell = true;
        this.hvy -= 24 * dt;
        this.hover = Math.max(DRAGON_HOVER, this.hover + this.hvy * dt);
      } else fl.downT ??= u;
      const since = aloft ? 0 : u - fl.downT + (fl.fell ? 0.3 : 0);
      o.position.set(this.x, this.y + this.hover, this.z);
      o.rotation.set(0, this.vyaw ?? this.yaw, 0);
      m.root.rotation.x *= Math.max(0, 1 - dt * 12);
      m.root.rotation.z *= Math.max(0, 1 - dt * 12);
      m.root.position.y = 0;
      if (!fl.land && since > 0.62) {
        fl.land = true;
        fx.shockwave(this.x, this.y, this.z, 0xb9a6e0, 2.4);
        fx.ring(this.x, this.y + 0.3, this.z, 0x3a90ff, 16, 5, 0.12, 0.5);
        g.shake(0.5);
        g.punch(0.4);
      }
      const k2 = dissolve(1.7, 0.8, [0x3a90ff, 0xb25cff, 0x2b2450], 4);
      o.scale.setScalar(bs * (1 - k2 * k2));
      fallDarksycle(this, dt, since, aloft);
    } else if (this.type === 'volcanum') {
      const p = m.parts;
      if (this.hover > 0) {
        this.hvy -= 24 * dt;
        this.hover = Math.max(0, this.hover + this.hvy * dt);
      }
      const air = this.hover > 0;
      if (!air && !fl.land) {
        fl.land = true;
        fl.landT = u;
        fx.shockwave(this.x, this.y, this.z, 0xff8a24, 2.4);
        fx.ring(this.x, this.y + 0.3, this.z, 0xff5a12, 16, 5, 0.12, 0.5);
        g.shake(0.5);
        g.punch(0.4);
      }
      const kt = fl.land ? ease(clamp((u - fl.landT) / 0.5, 0, 1)) : 0;
      const dive = air ? Math.min(0.6, u * 1.6) : 0.6 * (1 - kt);
      o.position.set(this.x, this.y + this.hover, this.z);
      o.rotation.set(0, this.yaw, side * kt * 1.5);
      m.root.rotation.x = dive;
      m.root.position.y = 0.6 * kt;
      p.head.rotation.x = -0.4 * (1 - kt) + 0.2 * kt;
      p.jaw.rotation.x = 0.7 * (1 - kt) + 0.2 * kt;
      p.wings.forEach((wg, i) => {
        const sg = i === 0 ? -1 : 1;
        wg.rotation.z = sg * (0.9 + Math.sin(u * 22) * 0.6 * (air ? 1 : 0) + kt * 0.7);
        bendWing(p.wingJoints[i], sg, { ph: u * 22, beat: air ? 1 : 0, fold: air ? 0.1 : 0.25 + kt * 0.6 }, Math.min(1, dt * 14));
      });
      p.tail.forEach((sg, i) => (sg.rotation.y = Math.sin(u * 9 - i) * 0.5 * Math.max(0.1, 1 - u / 1.4)));
      const flick = Math.max(0, 1 - u / 1.2) * (0.5 + 0.5 * Math.sin(u * 40));
      if (u > 0.1) m.mat.emissive.setRGB(flick, flick * 0.35, flick * 0.05);
      const k2 = dissolve(1.3, 0.75, [0xff5a12, 0xffe08a, 0x1a1210], 3);
      o.scale.setScalar(bs * (1 - k2 * k2));
    } else if (this.type === 'chicken') {
      const k = ease(clamp(u / 0.22, 0, 1));
      o.position.set(this.x, this.y, this.z);
      o.rotation.set(0, this.yaw, side * k * 1.45);
      m.root.position.y = 0.1 * k;
      if (m.body) m.body.rotation.x = 0.35 * k;
      const k2 = dissolve(0.22, 0.4, [0xfffaf0, 0xf59a2a, 0xe03a3a, 0xffffff]);
      o.scale.setScalar(bs * (1 - k2 * k2));
    } else {
      const k = clamp(u / dur, 0, 1);
      // A body that stays settles after the first third of the animation instead of spinning away.
      const settled = keepBody && k >= 0.35;
      if (!settled) {
        this.yaw += dt * (10 + 22 * k);
        this.hover += dt * (1.2 + 2 * k);
      }
      const sq = settled ? 1 - 0.35 * 0.35 * 0.95 : 1 - k * k * 0.95;
      o.position.set(this.x, this.y + this.hover, this.z);
      o.rotation.set(0, this.yaw, 0);
      const ks = settled ? 0.35 : k;
      o.scale.set(bs * sq, bs * (1 + 0.8 * ks) * (1 - ks * ks * 0.9), bs * sq);
      const fl2 = settled ? 0 : 0.4 + 0.4 * Math.sin(u * 50);
      m.mat.emissive.setRGB(fl2 * 0.5, 0, fl2);
      for (const { R } of monsterEvents(this, 'swirl', 80, !settled)) {
        const a = u * 18 + R();
        fx.emit(this.x + Math.cos(a) * 0.5 * (1 - k), this.y + this.hover + 0.2 + k * 1.5, this.z + Math.sin(a) * 0.5 * (1 - k), Math.cos(a) * 0.8, 1.4, Math.sin(a) * 0.8, [0xc27bff, 0xffffff, 0x8c52da][Math.floor(R() * 3)], 0.1, 0.5, -0.5);
      }
    }
    if (u >= dur) {
      this.remove = true;
      this.leaveBody = keepBody;
    }
  }

  dispose() {
    dropSpecial(this);
    FAMILY_BY_TYPE.get(this.type)?.gone?.(this);
    this.game.scene.remove(this.obj);
    this.game.hud.removePlate(this.id);
    this.obj.traverse((o) => {
      if (o.isMesh && o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
    });
  }
}

const JUNGLE_QUOTA = { tiger: 5, raptor: 7, cursedpirate: 6, pirate: 7 };
/** Monsters cannot step onto ground higher than 9 (see groundOk); spawn a little below that. */
export const STAND_MAX_H = 8.5;
const DESERT_QUOTA = { sandworm: 3, scorpion: 6 };
/** Oasis Crocodiles alive at once, all around the Oasis pool. */
export const OASIS_CROCS = 10;

export class Spawner {
  constructor(game) {
    this.game = game;
    this.timer = 1;
    this.rng = new RNG(4242);
    this.max = 9;
    const penned = (game.world?.chickenNests || []).map((n) => ({ x: n.x, z: n.z, t: 0, pen: n.pen }));
    this.nests = CHICKEN_NESTS.map(([x, z]) => ({ x, z, t: 0 })).concat(penned);
  }

  populate(nearOnly = false) {
    const w = this.game.world;
    const spots = [
      ['slime', 60, 40], ['slime', 84, 44], ['voidslime', 68, 28], ['wraith', 78, 29],
      ['boar', 52, 44], ['boar', 94, 48], ['slime', 118, 60], ['slime', 44, 70], ['slime', 76, 102],
      ['budgedragon', 120, 74],
    ];
    for (const [t, x, z] of spots) {
      // A fixed spot can end up somewhere a monster cannot walk (the land around it was reshaped);
      // move it to the nearest ground it can stand and roam on rather than freeze it there.
      const at = this.standable(x, z) ? { x, z } : this.nearestStandable(x, z) || { x, z };
      this.spawn(t, at.x, at.z, false);
    }
    this.fillChickens(99);
    // The iPad dies if the dragon, knights and jungle packs are built in the same breath as the first picture.
    if (nearOnly) {
      this.volcanumT = 0;
      return;
    }
    const camp = w.orcCamp;
    if (camp) {
      // Six scouts, a warrior and a warlock, as World 1's camp has (server/overworld-posts.js).
      const pack = [[-2.2, 0.6], [1.8, -1.1], [0.3, 2.5], [8.2, 4.8], [-6.4, 6.6], [2.4, -9.2], [-1.4, -3.8, 'orcwarrior'], [4.6, 1.6, 'orcwarlock']];
      for (const [ox, oz, type = 'orcscout'] of pack) this.spawn(type, camp.x + ox, camp.z + oz, false);
    }
    if (w.yetiPeak) {
      for (const [ox, oz] of [[0, 0], [-7.5, 5.5], [8, -4.5], [-3, -9.5]]) this.spawn('snowyeti', w.yetiPeak.x + ox, w.yetiPeak.z + oz, false);
    }
    for (const [key, type] of [['demonKeep', 'demonknight'], ['holyKeep', 'holyknight']]) {
      const keep = w[key];
      if (keep) for (const [ox, oz] of keep.posts) this.spawn(type, keep.x + ox, keep.z + oz, false);
    }
    if (w.warfield) this.spawn('keepwarden', w.warfield.x, w.warfield.z, false);
    const jungle = w.jungle;
    if (jungle) {
      for (const [type, n] of Object.entries(JUNGLE_QUOTA)) {
        for (let i = 0; i < Math.ceil(n * 0.7); i++) {
          const at = this.jungleSpot(type, 0);
          if (at) this.spawn(type, at.x, at.z, false);
        }
      }
    }
    const desert = w.desert;
    if (desert) {
      for (const [type, n] of Object.entries(DESERT_QUOTA)) {
        for (let i = 0; i < n; i++) {
          const at = this.desertSpot(type, 0);
          if (at) this.spawn(type, at.x, at.z, false);
        }
      }
    }
    if (desert) {
      for (let i = 0; i < OASIS_CROCS; i++) {
        const at = this.crocSpot(i, 0);
        if (at) this.spawn('oasiscroc', at.x, at.z, false);
      }
    }
    if (w.cave) {
      const den = this.spawn('darksycledragon', w.cave.nest.x, w.cave.nest.z, false);
      den.realm = 'cave';
    }
  }

  /**
   * On World 1 every monster on screen is one of the world's. On the first live tick of each World 1 session,
   * every monster this browser made for itself goes: the field brood `populate()` planted (slimes, boars, wraiths,
   * the Budge Dragon, hens), region packs, and anything the client refilled while the socket was down. The world's
   * own monsters arrive with its first snapshot. A dying one finishes its fall; debug spawns and puppets stay.
   */
  cullLocalOnlineMobs() {
    if (this._culledWorld) return;
    this._culledWorld = true;
    for (const m of this.game.monsters || []) {
      if (localOnlyMonster(m)) m.remove = true;
    }
  }

  /** Arm the World 1 cull again, so the next live tick (a reconnect, a new session) clears local monsters anew. */
  resetOnlineCull() {
    this._culledWorld = false;
  }

  spawn(type, x, z, fx = true) {
    const g = this.game;
    const m = new Monster(g, type, x, z);
    g.monsters.push(m);
    if (fx) {
      g.fx.burst(x, m.y + 0.5, z, [0xc27bff, 0x6af4ff, 0xffffff], 14, 3, 0.1, 0.6);
      g.fx.ring(x, m.y + 0.1, z, 0xc27bff, 16, 4, 0.1, 0.5);
    }
    return m;
  }

  /** Ground a roaming monster can stand and move on: playable, dry, out of town and the mine, below the climb cap. */
  standable(x, z) {
    const w = this.game.world;
    // A world that cannot answer (no terrain yet) keeps the spot as given.
    if (typeof w?.playable !== 'function' || typeof w.heightAt !== 'function') return true;
    if (!w.playable(x, z)) return false;
    const h = w.heightAt(x, z);
    if (h < WATER_Y + 0.15 || h > STAND_MAX_H) return false;
    const zn = typeof w.zoneAt === 'function' ? w.zoneAt(x, z) : ZONE.FIELD;
    return zn !== ZONE.TOWN && zn !== ZONE.WATER && zn !== ZONE.LAKE && zn !== ZONE.MINE;
  }

  /** The closest standable spot within 24 units, searching outward in rings; null if there is none. */
  nearestStandable(x, z) {
    for (let r = 1; r <= 24; r += 1) {
      const n = Math.max(8, Math.round(r * 6));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (this.standable(px, pz)) return { x: px, z: pz };
      }
    }
    return null;
  }

  pickSpot() {
    const g = this.game;
    const w = g.world;
    const P = g.player.pos;
    for (let i = 0; i < 24; i++) {
      const r = this.rng;
      const roll = r.next();
      let x;
      let z;
      if (roll < 0.45) {
        const a = r.range(0, TAU);
        const rr = r.range(2.5, 8);
        x = GATE.x + Math.cos(a) * rr;
        z = GATE.z + Math.sin(a) * rr + 3;
      } else {
        const a = r.range(0, TAU);
        const rr = r.range(15, 38);
        x = CENTER.x + Math.cos(a) * rr;
        z = CENTER.z + Math.sin(a) * rr;
      }
      if (!w.playable(x, z)) continue;
      const zn = w.zoneAt(x, z);
      if (zn === ZONE.TOWN || zn === ZONE.WATER || zn === ZONE.LAKE || zn === ZONE.MINE) continue;
      if (Math.hypot(x - MINE.x, z - MINE.z) < 17 || Math.hypot(x - LAKE.x, z - LAKE.z) < 16) continue;
      if (w.heightAt(x, z) < 0.9 || w.heightAt(x, z) > 7) continue;
      if (Math.hypot(x - P.x, z - P.z) < 14) continue;
      return { x, z, nearGate: roll < 0.45 };
    }
    return null;
  }

  update(dt) {
    if (this.game.net?.role === 'guest') return;
    // On World 1 the world runs the hens too (src/data/chickens.js): no browser keeps a flock of its own.
    if (worldCombatLive(this.game)) {
      this.cullLocalOnlineMobs();
      return;
    }
    // Not live (socket down, solo, guest): the next World 1 session must cull again.
    this._culledWorld = false;
    this.fillChickens(dt);
    this.fillKnights(dt);
    if (this.game.world?.realm === 'cave' || this.game.world?.realm === 'rift') return;
    const g = this.game;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 3.5;
    this.fillOrcs();
    this.fillYetis();
    this.fillWarden();
    this.fillVolcanum();
    this.fillJungle();
    this.fillTrex();
    this.fillDesert();
    this.fillOasis();
    this.fillWolves();
    this.fillRegions();
    const alive = g.monsters.filter((m) => !m.dead && !m.region && m.type !== 'chicken' && !isCampFighter(m.type) && m.type !== 'snowyeti' && m.type !== 'volcanum' && !KNIGHT_TYPES.has(m.type) && !FAMILY_BY_TYPE.has(m.type)).length;
    if (alive >= this.max) return;
    const spot = this.pickSpot();
    if (!spot) return;
    const r = this.rng.next();
    let type;
    if (spot.nearGate) type = r < 0.35 ? 'voidslime' : r < 0.7 ? 'wraith' : 'slime';
    else type = r < 0.45 ? 'slime' : r < 0.85 ? 'boar' : 'voidslime';
    if (g.sky.night > 0.6 && r > 0.6) type = 'wraith';
    const drakes = g.monsters.filter((m) => !m.dead && !m.region && m.type === 'budgedragon').length;
    if (!spot.nearGate && drakes < 2 && this.rng.next() < 0.3) type = 'budgedragon';
    this.spawn(type, spot.x, spot.z);
    if (spot.nearGate) g.audio.portal();
  }

  fillChickens(dt) {
    const g = this.game;
    const P = g.player?.pos;
    const w = g.world;
    if (!P || !w || !this.nests) return;
    for (const nest of this.nests) {
      const live = g.monsters.some((m) => m.nest === nest && !m.dead);
      if (live) {
        nest.t = 0;
        continue;
      }
      nest.t += dt;
      if (nest.t < CHICKEN_RESPAWN) continue;
      let x = nest.x;
      let z = nest.z;
      if (Math.hypot(P.x - x, P.z - z) < 1.5) {
        const a = Math.atan2(z - P.z, x - P.x);
        x += Math.cos(a) * 1.4;
        z += Math.sin(a) * 1.4;
      }
      if (!w.playable(x, z) || w.heightAt(x, z) < 0.6) {
        x = nest.x;
        z = nest.z;
      }
      if (!w.playable(x, z)) continue;
      nest.t = 0;
      const hen = this.spawn('chicken', x, z, false);
      hen.nest = nest;
      hen.pen = nest.pen || null;
      hen.home.x = nest.x;
      hen.home.z = nest.z;
    }
  }

  fillYetis() {
    const peak = this.game.world.yetiPeak;
    if (!peak) return;
    const g = this.game;
    const n = g.monsters.filter((m) => !m.dead && !m.region && m.type === 'snowyeti').length;
    if (n >= 4) return;
    this.yetiT = (this.yetiT || 0) + 1;
    if (this.yetiT < 14) return;
    const w = g.world;
    const P = g.player.pos;
    const a = this.rng.range(0, TAU);
    const rr = this.rng.range(3, 14);
    const x = peak.x + Math.cos(a) * rr;
    const z = peak.z + Math.sin(a) * rr;
    if (!w.playable(x, z) || Math.hypot(x - P.x, z - P.z) < 18) return;
    this.yetiT = 0;
    this.spawn('snowyeti', x, z);
  }

  fillKnights(dt) {
    const g = this.game;
    const w = g.world;
    if (!w || (w.realm && w.realm !== 'over')) return;
    this.knightRespawn = this.knightRespawn || {};
    for (const [key, type] of [['demonKeep', 'demonknight'], ['holyKeep', 'holyknight']]) {
      const keep = w[key];
      if (!keep) continue;
      const n = g.monsters.filter((m) => !m.dead && m.type === type).length;
      if (n >= keep.posts.length) {
        this.knightRespawn[type] = 0;
        continue;
      }
      this.knightRespawn[type] = (this.knightRespawn[type] || 0) + dt;
      if (this.knightRespawn[type] < 180) continue;
      const available = keep.posts.filter(([ox, oz]) => {
        const x = keep.x + ox, z = keep.z + oz;
        return w.playable(x,z) && Math.hypot(x-g.player.pos.x,z-g.player.pos.z) >= 22 &&
          !g.monsters.some(m => !m.dead && m.type === type && Math.hypot(m.x-x,m.z-z)<5);
      });
      if (!available.length) continue;
      const [ox, oz] = available[this.rng.int(0, available.length - 1)];
      this.spawn(type, keep.x + ox, keep.z + oz);
      this.knightRespawn[type] = 0;
    }
  }

  /**
   * Volcanum no longer stands outside. He lives in the Volcano Den, behind the rune gate on Cinderfall's
   * south shoulder; the den stocks him and the Lava Budge Dragons (src/world/cave.js), and on World 1 the
   * server runs them. Nothing to tend on the overworld.
   */
  fillVolcanum() {}

  fillWarden() {
    const g = this.game;
    const field = g.world?.warfield;
    if (!field || g.world?.realm !== 'over') return;
    this.wardenT = (this.wardenT || 0) + 1;
    if (this.wardenT < 80) return;
    if (g.monsters.some((m) => !m.dead && m.type === 'keepwarden')) return;
    if (Math.hypot(field.x - g.player.pos.x, field.z - g.player.pos.z) < 22) return;
    this.wardenT = 0;
    this.spawn('keepwarden', field.x, field.z);
  }

  /** A spot for a jungle or shipyard mob: tigers, raptors and skeleton pirates in the trees, pirates around the docks and the jungle gate. */
  jungleSpot(type, minFromPlayer = 22) {
    const g = this.game;
    const w = g.world;
    const J = w.jungle;
    if (!J) return null;
    const P = g.player.pos;
    const r = this.rng;
    for (let i = 0; i < 30; i++) {
      let x;
      let z;
      if (type === 'pirate') {
        const a = J.yards[r.int(0, J.yards.length - 1)];
        const ang = r.range(0, TAU);
        const rr = r.range(2, a.r);
        x = a.x + Math.cos(ang) * rr;
        z = a.z + Math.sin(ang) * rr;
      } else {
        const land = J.lands[r.int(0, J.lands.length - 1)];
        x = land.x0 + r.range(14, 130);
        z = land.z0 + r.range(14, 130);
        if (J.yards.some((a) => Math.hypot(x - a.x, z - a.z) < a.r + 10)) continue;
      }
      if (!w.playable(x, z) || w.isWater(x, z)) continue;
      const h = w.heightAt(x, z);
      if (h < 0.9 || h > 6.5 || !w.free(x, z, 1.1)) continue;
      if (type !== 'pirate' && (h < 1.8 || w.zoneAt(x, z) !== ZONE.FOREST)) continue;
      if (minFromPlayer && Math.hypot(x - P.x, z - P.z) < minFromPlayer) continue;
      return { x, z };
    }
    return null;
  }

  /** One Tyrant Rex walks the jungle strip from the Lagoon to Pirate Shore; he returns a while after he falls. */
  fillTrex() {
    const g = this.game;
    const J = g.world.jungle;
    if (!J) return;
    if (g.monsters.some((m) => !m.dead && m.type === 'trex')) {
      this.trexT = 0;
      return;
    }
    this.trexT = (this.trexT || 0) + 1;
    if (this.trexT < 45) return;
    const lagoon = J.lands.find((l) => l.kind === 'lagoon');
    if (!lagoon) return;
    const P = g.player.pos;
    const w = g.world;
    for (let i = 0; i < 20; i++) {
      const x = lagoon.x0 + this.rng.range(20, 124);
      const z = lagoon.z0 + this.rng.range(20, 124);
      if (!w.playable(x, z) || w.isWater(x, z) || !w.free(x, z, 3)) continue;
      const hh = w.heightAt(x, z);
      if (hh < 1 || hh > 7 || Math.hypot(x - P.x, z - P.z) < 40) continue;
      this.trexT = 0;
      this.spawn('trex', x, z);
      return;
    }
  }

  fillJungle() {
    const g = this.game;
    if (!g.world.jungle) return;
    const P = g.player.pos;
    const J = g.world.jungle;
    const near = J.lands.some((l) => P.x >= l.x0 - 40 && P.x < l.x0 + 184 && P.z >= l.z0 - 40 && P.z < l.z0 + 184);
    if (!near) return;
    this.jungleT = (this.jungleT || 0) + 1;
    if (this.jungleT < 4) return;
    for (const [type, quota] of Object.entries(JUNGLE_QUOTA)) {
      const n = g.monsters.filter((m) => !m.dead && !m.region && m.type === type).length;
      if (n >= quota) continue;
      const at = this.jungleSpot(type);
      if (!at) continue;
      this.jungleT = 0;
      this.spawn(type, at.x, at.z);
      return;
    }
  }

  desertSpot(type, minFromPlayer = 16) {
    const g = this.game;
    const w = g.world;
    const D = w.desert;
    if (!D) return null;
    const P = g.player.pos;
    const mine = D.mine;
    const oasis = D.oasis;
    for (let n = 0; n < 24; n++) {
      const land = D.lands[Math.floor(Math.random() * D.lands.length)];
      const x = land.x0 + 12 + this.rng.range(0, 120);
      const z = land.z0 + 12 + this.rng.range(0, 100);
      if (!w.playable(x, z)) continue;
      if (type === 'sandworm' && (!wormSand(w,x,z) || g.monsters.some(m => !m.dead && m.type === type && Math.hypot(m.x-x,m.z-z)<24))) continue;
      const zn = w.zoneAt(x, z);
      if (zn === ZONE.WATER || zn === ZONE.MINE) continue;
      const h = w.heightAt(x, z);
      if (h < 0.9 || h > 6.5) continue;
      if (Math.hypot(x - mine.x, z - mine.z) < mine.rimR + 2) continue;
      if (Math.hypot(x - oasis.x, z - oasis.z) < oasis.r + 6) continue;
      if (minFromPlayer && Math.hypot(x - P.x, z - P.z) < minFromPlayer) continue;
      return { x, z };
    }
    return null;
  }

  /** A spot on the Oasis waterline, spread round the pool by index, out of the hunter's sight. */
  crocSpot(i = Math.floor(Math.random() * OASIS_CROCS), minFromPlayer = 22) {
    const g = this.game;
    const P = g.player.pos;
    for (let n = 0; n < 16; n++) {
      const a = ((i + this.rng.range(-0.35, 0.35)) / OASIS_CROCS) * TAU;
      const r = CROC_ZONE.edge - 3 + this.rng.range(0, 8);
      const x = OASIS.x + Math.cos(a) * r;
      const z = OASIS.z + Math.sin(a) * r;
      if (minFromPlayer && Math.hypot(x - P.x, z - P.z) < minFromPlayer) continue;
      if (g.monsters.some((m) => !m.dead && m.type === 'oasiscroc' && Math.hypot(m.x - x, m.z - z) < 5)) continue;
      return { x, z };
    }
    return null;
  }

  fillOasis() {
    const g = this.game;
    if (!g.world.desert) return;
    const P = g.player.pos;
    if (Math.hypot(P.x - OASIS.x, P.z - OASIS.z) > 260) return;
    this.oasisT = (this.oasisT || 0) + 1;
    if (this.oasisT < 5) return;
    const n = g.monsters.filter((m) => !m.dead && m.type === 'oasiscroc').length;
    if (n >= OASIS_CROCS) return;
    const at = this.crocSpot();
    if (!at) return;
    this.oasisT = 0;
    this.spawn('oasiscroc', at.x, at.z);
  }

  fillDesert() {
    const g = this.game;
    const D = g.world.desert;
    if (!D) return;
    const P = g.player.pos;
    const near = D.lands.some((l) => P.x >= l.x0 - 30 && P.x < l.x0 + 174 && P.z >= l.z0 - 30 && P.z < l.z0 + 174);
    if (!near) return;
    this.desertT = (this.desertT || 0) + 1;
    if (this.desertT < 4) return;
    for (const [type, quota] of Object.entries(DESERT_QUOTA)) {
      const n = g.monsters.filter((m) => !m.dead && m.type === type).length;
      if (n >= quota) continue;
      const at = this.desertSpot(type);
      if (!at) continue;
      this.desertT = 0;
      this.spawn(type, at.x, at.z);
      return;
    }
  }

  /** The six Northern Forest lands, where the wolf packs den. */
  forestLands() {
    return (this.game.world?.lands || []).filter((l) => NORTH_FOREST_KINDS.includes(l.kind));
  }

  /** Wolf packs alive now, one per den. */
  wolfPacks() {
    const dens = new Set();
    for (const m of this.game.monsters) if (!m.dead && m.type === 'timberwolf') dens.add(`${m.home.x},${m.home.z}`);
    return dens.size;
  }

  /** A den for a wolf pack: dry forest floor clear of trees and water, apart from the other packs, out of the hunter's sight. */
  denSpot(minFromPlayer = 34) {
    const g = this.game;
    const w = g.world;
    const lands = this.forestLands();
    if (!lands.length) return null;
    const P = g.player.pos;
    for (let n = 0; n < 40; n++) {
      const land = lands[this.rng.int(0, lands.length - 1)];
      const x = land.x0 + this.rng.range(18, 126);
      const z = land.z0 + this.rng.range(18, 126);
      if (!this.standable(x, z)) continue;
      if (typeof w.isWater === 'function' && w.isWater(x, z)) continue;
      const hh = w.heightAt(x, z);
      if (hh < 1.2 || hh > 7) continue;
      if (typeof w.free === 'function' && !w.free(x, z, 2.5)) continue;
      if (minFromPlayer && Math.hypot(x - P.x, z - P.z) < minFromPlayer) continue;
      if (g.monsters.some((m) => !m.dead && m.type === 'timberwolf' && Math.hypot(m.home.x - x, m.home.z - z) < 40)) continue;
      return { x, z };
    }
    return null;
  }

  /** Three or four wolves round a den; the first is the alpha, bigger, and the one the pack follows. */
  spawnPack(at, fx = true) {
    const n = this.rng.int(WOLF_PACK_SIZE[0], WOLF_PACK_SIZE[1]);
    const pack = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + this.rng.range(-0.4, 0.4);
      const r = i === 0 ? 0 : this.rng.range(1.8, 3.4);
      let x = at.x + Math.cos(a) * r;
      let z = at.z + Math.sin(a) * r;
      if (!this.standable(x, z)) {
        x = at.x;
        z = at.z;
      }
      const m = this.spawn('timberwolf', x, z, fx);
      m.home = { x: at.x, z: at.z };
      if (i === 0) {
        m.alpha = true;
        m.baseScale = WOLF_SCALE * ALPHA_SCALE;
        m.phase = -1; // the lowest phase leads the pack
      }
      pack.push(m);
    }
    return pack;
  }

  /** Wolf packs den in the Northern Forest while a hunter is near; a pack returns a while after the last of it falls. */
  fillWolves() {
    const g = this.game;
    if (g.world?.realm && g.world.realm !== 'over') return;
    const lands = this.forestLands();
    if (!lands.length) return;
    const P = g.player.pos;
    const near = lands.some((l) => P.x >= l.x0 - 40 && P.x < l.x0 + 184 && P.z >= l.z0 - 40 && P.z < l.z0 + 184);
    if (!near) return;
    const packs = this.wolfPacks();
    if (packs >= WOLF_PACKS) {
      this.wolfT = 0;
      return;
    }
    this.wolfT = (this.wolfT || 0) + 1;
    // The first packs are already there when a hunter arrives; after that, one returns every half minute or so.
    if (packs > 1 && this.wolfT < 9) return;
    const at = this.denSpot();
    if (!at) return;
    this.wolfT = 0;
    this.spawnPack(at, false);
  }

  /** A roaming spot in one of the region's lands near the hunter: standable, dry, clear, away from villagers. */
  regionSpot(lands, type) {
    const g = this.game;
    const w = g.world;
    const P = g.player.pos;
    const npcs = g.ambient?.npcs || [];
    for (let n = 0; n < 30; n++) {
      const land = lands[this.rng.int(0, lands.length - 1)];
      const x = land.x0 + this.rng.range(14, 130);
      const z = land.z0 + this.rng.range(14, 130);
      if (!this.standable(x, z)) continue;
      if (typeof w.isWater === 'function' && w.isWater(x, z)) continue;
      const hh = w.heightAt(x, z);
      if (hh < 0.9 || hh > (type === 'snowyeti' ? STAND_MAX_H : 7)) continue;
      if (typeof w.free === 'function' && !w.free(x, z, 1.5)) continue;
      if (Math.hypot(x - P.x, z - P.z) < REGION_MIN_FROM_PLAYER) continue;
      if (npcs.some((v) => Math.hypot(v.x - x, v.z - z) < REGION_NPC_CLEAR)) continue;
      return { x, z };
    }
    return null;
  }

  /** Fills the regions the hunter is near, one monster per region every couple of ticks, up to each quota. */
  fillRegions() {
    const g = this.game;
    if (g.world?.realm && g.world.realm !== 'over') return;
    const lands = g.world?.lands || [];
    const P = g.player.pos;
    this.regionT = this.regionT || {};
    // Clear what every hunter in the world has left far behind, unless it is chasing someone.
    const hunters = [P, ...[...(g.remotes?.values?.() || [])].filter((r) => r && Number.isFinite(r.x))];
    for (const m of g.monsters) {
      if (!m.region || m.dead || m.remove) continue;
      if (m.state !== 'idle' && m.state !== 'wander') continue;
      if (hunters.every((h) => Math.hypot(m.x - h.x, m.z - h.z) > REGION_CULL)) m.remove = true;
    }
    for (const region of REGIONS) {
      const near = landsNear(lands, region, P);
      if (!near.length) continue;
      // Quotas count only this region's monsters in the lands round the hunter.
      const local = g.monsters.filter((m) => m.region === region.id && !m.remove && inLands(near, m.x, m.z));
      const type = nextRegionType(region, local);
      if (!type) {
        this.regionT[region.id] = 0;
        continue;
      }
      this.regionT[region.id] = (this.regionT[region.id] || 0) + 1;
      if (this.regionT[region.id] < 2) continue;
      const at = this.regionSpot(near, type);
      if (!at) continue;
      this.regionT[region.id] = 0;
      const m = this.spawn(type, at.x, at.z, false);
      m.region = region.id;
    }
  }

  fillOrcs() {
    const camp = this.game.world.orcCamp;
    if (!camp) return;
    const g = this.game;
    const n = g.monsters.filter((m) => !m.dead && m.type === 'orcscout').length;
    if (n >= 6) return;
    const w = g.world;
    const P = g.player.pos;
    const a = this.rng.range(0, TAU);
    const rr = this.rng.range(2, 12);
    const x = camp.x + Math.cos(a) * rr;
    const z = camp.z + Math.sin(a) * rr;
    if (!w.playable(x, z) || w.heightAt(x, z) > 6) return;
    if (Math.hypot(x - P.x, z - P.z) < 12) return;
    this.spawn('orcscout', x, z);
  }
}

export { lerp, TOWN };
