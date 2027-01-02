import { refreshDefense, startGuard, monsterDefense } from './monsterDefense.js';
import { RAT_KIT } from '../src/data/giantRat.js';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { identify, originAllowed, parseOrigins } from './auth.js';
import { activityPlace, rosterAppearance, gearAppearance, appearanceFromState, applyResourceEdits, createMonsters, createNodes, createRiftMonster, gatherYield, persistStateFromSession, retuneMonster, spawnCustom, spawnPoseFromRow, STATS, zoneAt } from './content.js';
import { applyMove, createBucket, createLimiter } from './limits.js';
import {
  AOI_FAR_HZ, AOI_NEAR, AOI_RADIUS, CLOSE_POLICY, CLOSE_TOO_LARGE,
  HELLO_MS, IDLE_MS, MAX_PAYLOAD, PRE_AUTH_BURST, PRE_AUTH_PER_SEC,
  PROTOCOL, RESUME_MS, SAVE_MS, TICK_HZ, TYPES,
  encode, errorFrame, inAoi, sameCopy, monsterView, nodeView, parseMessage, parseZoneCap,
  playerPatch, playerView, quantizedPlayer, readChat, readGather, readHello, readMove, visualOf,
  ProtocolError,
} from './protocol.js';
import { createDenCopies } from './denCopies.js';
import { protocolCreateError } from './persistence/index.js';
import { characterKey } from './persistence/ids.js';
import { createSocialRuntime } from './social.js';
import { openPersistence } from './store.js';
import { createCombatLoot } from './combat-loot.js';
import { GEAR_REQ_STATS, meetsGear, usableArmor } from './gearGate.js';
import { createPvpRuntime } from './pvp.js';
import { createGroupFinder } from './groupFinder.js';
import { createHirelings } from './hirelings.js';
import { createFinderRuns } from './finderRuns.js';
import { createFinderBoard } from './finderBoard.js';
import { groupsAfter, normalizeGroups } from '../src/data/finderRecord.js';
import { challenge, provoke, targetFor } from './threat.js';
import { normalizePvpLog } from '../src/data/pvpLog.js';
import { normalizeFieldRecord } from '../src/data/battlefield.js';
import { normalizeGauntlet } from '../src/data/gauntlet.js';
import { titleEarned } from '../src/data/pvpTitles.js';
import { normalizeCup } from '../src/data/cup.js';
import { normalizeLessons } from '../src/data/lessons.js';
import { rollInstanceRelic } from '../src/data/instanceRelicLoot.js';
import { GEAR_DROPS, MATERIALS, dropsOf, gearById } from '../src/data/catalog.js';
import { FISH, GOODS, LEVEL_SKILLS, ROCKS, TREES, TREE_RARES, levelForXp, oreStrikeSucceeds } from '../src/data/gathering.js';
import { NEED_SHEARS, SHEEP, shearChance } from '../src/data/weaving.js';
import { ITEMS } from '../src/data/items.js';
import { gatherRoomFor } from '../src/data/groundItems.js';
import { METALS } from '../src/data/metals.js';
import { healCap } from '../src/data/healing.js';
import { harmlessPay, killPay } from '../src/data/skillXp.js';
import { evadeFromUpgrades, normalizeUpgrades, rollDepositType } from '../src/data/preciousMetals.js';
import { isPortalLanding, setPlacedPortals, TOWN_RETURN } from '../src/data/portals.js';
import { TACKLE_SHOP, tacklePrice } from '../src/data/fishingTackle.js';
import { CLASSES, SKILLS } from '../src/data/skills.js';
import { skillPointsEarned } from '../src/data/talents.js';
import { COMBAT_STATS, armorReduction, hunterLevel, mitigatedDamage, monsterHitDamage, normalizeFocus, strengthMultiplier } from '../src/data/combatStats.js';
import { applyStatOverrides, boostedXp } from '../src/data/statOverrides.js';
import { cleanPortals, cleanResources, cleanSpawns } from '../supabase/functions/_shared/statBounds.js';
import { attackContactInterval, rollMeleeDamage } from '../src/entities/combatMath.js';
import { riftChestGold, riftChestGoods, riftScale, riftWaveSpawns, RIFT_COOLDOWN_MS, RIFT_WAVES } from '../src/data/rift.js';

import { WorldTrade } from './trade.js';
import { WorldMarket } from './market.js';
import { WorldGround } from './ground.js';
import { createJoinQueue, createConnTracker, createStaffLookup, clientIp, isMeaningfulInput, parseMaxConnPerIp } from './queue.js';
import { GIANT_BUDGE_COOLDOWN, GIANT_BUDGE_RAGE, GIANT_BUDGE_SKILLS, GIANT_BUDGE_STATES, giantSkillHits, pickGiantSkill } from '../src/data/giantBudge.js';
import { BUDGE_NEST } from '../src/data/budgeNest.js';
import { VARKARN_COOLDOWN, VARKARN_RAGE, VARKARN_REGROW, VARKARN_SKILLS, VARKARN_STATES, varkarnSkillHits, pickVarkarnSkill } from '../src/data/varkarn.js';
import { VARKARN_DEN } from '../src/data/varkarnDen.js';
import { MORROW_COOLDOWN, MORROW_LUNGE, MORROW_RAGE, MORROW_SKILLS, MORROW_STATES, morrowSkillHits, pickMorrowSkill } from '../src/data/morrowgaunt.js';
import { MORROW_DEN } from '../src/data/morrowgauntDen.js';
import { BELLWARDEN_COOLDOWN, BELLWARDEN_LUNGE, BELLWARDEN_RAGE, BELLWARDEN_SKILLS, BELLWARDEN_STATES, bellwardenSkillHits, pickBellwardenSkill } from '../src/data/bellwarden.js';
import { BELLWARDEN_DEN } from '../src/data/bellwardenDen.js';
import { VELTHRA_COOLDOWN, VELTHRA_LUNGE, VELTHRA_RAGE, VELTHRA_SKILLS, VELTHRA_STATES, velthraSkillHits, pickVelthraSkill } from '../src/data/velthra.js';
import { VELTHRA_DEN } from '../src/data/velthraDen.js';
import { SKYREND_COOLDOWN, SKYREND_LUNGE, SKYREND_RAGE, SKYREND_SKILLS, SKYREND_STATES, skyrendSkillHits, pickSkyrendSkill } from '../src/data/skyrend.js';
import { SKYREND_DEN } from '../src/data/skyrendDen.js';
import { QUAGMAW_COOLDOWN, QUAGMAW_LUNGE, QUAGMAW_MIRE, QUAGMAW_RAGE, QUAGMAW_SKILLS, QUAGMAW_STATES, inQuagmawPool, quagmawPools, quagmawSkillHits, pickQuagmawSkill } from '../src/data/quagmaw.js';
import { QUAGMAW_DEN } from '../src/data/quagmawDen.js';
import { GRIMTHRESH_COOLDOWN, GRIMTHRESH_LUNGE, GRIMTHRESH_RAGE, GRIMTHRESH_SKILLS, GRIMTHRESH_STATES, grimthreshSkillHits, pickGrimthreshSkill } from '../src/data/grimthresh.js';
import { GRIMTHRESH_DEN } from '../src/data/grimthreshDen.js';
import { SOBEKAR_COOLDOWN, SOBEKAR_LUNGE, SOBEKAR_RAGE, SOBEKAR_SKILLS, SOBEKAR_STATES, sobekarSkillHits, pickSobekarSkill } from '../src/data/sobekar.js';
import { SOBEKAR_DEN } from '../src/data/sobekarDen.js';
import { PIRATE_KING_COOLDOWN, PIRATE_KING_LUNGE, PIRATE_KING_RAGE, PIRATE_KING_SKILLS, PIRATE_KING_STATES, pirateKingSkillHits, pickPirateKingSkill } from '../src/data/pirateKing.js';
import { PIRATE_COVE, inPirateCove, pirateCoveFloorAt } from '../src/data/pirateCove.js';
import { DARK_PRINCE_COOLDOWN, DARK_PRINCE_LUNGE, DARK_PRINCE_RAGE, DARK_PRINCE_SKILLS, DARK_PRINCE_STATES, darkPrinceSkillHits, pickDarkPrinceSkill } from '../src/data/darkPrince.js';
import { SUNLESS_COURT, inSunlessCourt, sunlessCourtFloorAt } from '../src/data/sunlessCourt.js';
import { BLACK_ROCK_COOLDOWN, BLACK_ROCK_LUNGE, BLACK_ROCK_RAGE, BLACK_ROCK_RING, BLACK_ROCK_SKILLS, BLACK_ROCK_STATES, blackRockSkillHits, pickBlackRockSkill } from '../src/data/blackRock.js';
import { CYCLOPS_KING, CYCLOPS_KING_COOLDOWN, CYCLOPS_KING_LUNGE, CYCLOPS_KING_RAGE, CYCLOPS_KING_RING, CYCLOPS_KING_SKILLS, CYCLOPS_KING_STATES } from '../src/data/cyclopsKing.js';
import { MAGMA_LORD, MAGMA_LORD_COOLDOWN, MAGMA_LORD_LUNGE, MAGMA_LORD_RAGE, MAGMA_LORD_RING, MAGMA_LORD_SKILLS, MAGMA_LORD_STATES } from '../src/data/magmaLord.js';
import { PIT_TYRANT, PIT_TYRANT_COOLDOWN, PIT_TYRANT_LUNGE, PIT_TYRANT_RAGE, PIT_TYRANT_RING, PIT_TYRANT_SKILLS, PIT_TYRANT_STATES } from '../src/data/pitTyrant.js';
import { GREAT_SPHINX, GREAT_SPHINX_COOLDOWN, GREAT_SPHINX_LUNGE, GREAT_SPHINX_RAGE, GREAT_SPHINX_RING, GREAT_SPHINX_SKILLS, GREAT_SPHINX_STATES } from '../src/data/greatSphinx.js';
import { throneHallAt } from '../src/data/throneHalls.js';
import { THRONE_CASTERS, THRONE_KITS, THRONE_STATES } from '../src/data/throneLords.js';
import { GREAT_KITS } from '../src/data/greatKits.js';
import { GREAT_CASTERS } from '../src/data/greatMobs.js';
import { GRAND_KITS, GRAND_STATES, GRAND_THROWERS } from '../src/data/grandBosses.js';
import { cleanHunterFx, cleanTalents, cleanWornEnchants, hunterFxPoint } from '../src/net/hunterFx.js';
import { ENCHANT_BY_ID, armorGuards } from '../src/data/enchanting.js';
import { CHICKEN_FLEE_RANGE, CHICKEN_LEASH, CHICKEN_RUN, CHICKEN_WALK } from '../src/data/chickens.js';
import { COW_FRIGHT, spookCow, stepCow } from '../src/data/cows.js';
import { CEILING_DENS, CEILING_SPIKES, ceilingCooldown, ceilingOf, inCeilingChamber, packVolley, rollVolley, spikeImpactAt, underSpike } from '../src/data/ceilingSpikes.js';
import { casDenCell, casDenStep } from '../src/data/casindoraDens.js';
import { FACE_TO_STRIKE, angDiff, brake, idleStep, motionProfile, noticing, spaceApart, steer, turnToward } from './monsterMotion.js';
import { FEL_BOLT, felBoltMs, felBoltStrikes } from '../src/data/orcWarband.js';

/** An armor guard is claimed this soon after the blow that fired it (claimGuard), and no more are banked than this. */
const GUARD_CLAIM_MS = 1500;
// Follow the original post in every copy, including live changes to an encounter.
function monsterPay(m) {
  return killPay(m.level, m.zone === 'cave' ? instanceTuning(m.type, m.homeX, m.homeZ) : null);
}

/** Whoever comes into an instance is left alone this long, or until they strike: the Gate is still before their eyes. */
const ARRIVE_MS = 4000;
const ARRIVE_AGAIN_MS = 15_000;
/** A dodge roll's invulnerable span (Player.tryRoll: invuln 0.38 s), the least time between rolls, and a stamina cap. */
const ROLL_INVULN_MS = 380;
const ROLL_GAP_MS = 420;
const ROLL_BUDGET = 5;
const ROLL_BUDGET_MS = 4000;
const GUARD_CREDIT_MAX = 2;

/** What the area-attack bosses share one brain over: their skills, their rests, and the ground they keep to. */
const GIANT_BUDGE_KIT = { skills: GIANT_BUDGE_SKILLS, cooldown: GIANT_BUDGE_COOLDOWN, rage: GIANT_BUDGE_RAGE, hits: giantSkillHits, pick: pickGiantSkill, ring: BUDGE_NEST.ring, speed: 2.8 };
const VARKARN_KIT = { skills: VARKARN_SKILLS, cooldown: VARKARN_COOLDOWN, rage: VARKARN_RAGE, hits: varkarnSkillHits, pick: pickVarkarnSkill, ring: VARKARN_DEN.ring, speed: 2.6, lunge: { charge: 12, gore: 1.6 } };
const MORROW_KIT = { skills: MORROW_SKILLS, cooldown: MORROW_COOLDOWN, rage: MORROW_RAGE, hits: morrowSkillHits, pick: pickMorrowSkill, ring: MORROW_DEN.ring, speed: 2.8, lunge: MORROW_LUNGE };
const BELLWARDEN_KIT = { skills: BELLWARDEN_SKILLS, cooldown: BELLWARDEN_COOLDOWN, rage: BELLWARDEN_RAGE, hits: bellwardenSkillHits, pick: pickBellwardenSkill, ring: BELLWARDEN_DEN.ring, speed: 2.4, lunge: BELLWARDEN_LUNGE };
/** Velthra's leap is judged where she lands, inside her ring; `bloom` is hers only once she is enraged. */
const VELTHRA_KIT = {
  skills: VELTHRA_SKILLS,
  cooldown: VELTHRA_COOLDOWN,
  rage: VELTHRA_RAGE,
  hits: (skill, x, z, yaw, px, pz) => velthraSkillHits(skill, x, z, yaw, px, pz, 0.4, VELTHRA_DEN.ring),
  pick: pickVelthraSkill,
  ring: VELTHRA_DEN.ring,
  speed: 2.8,
  lunge: VELTHRA_LUNGE,
};
/** Skyrend's pounce is judged where it lands, inside its ring; its lightning by the marks; `tempest` only enraged. */
const SKYREND_KIT = {
  skills: SKYREND_SKILLS,
  cooldown: SKYREND_COOLDOWN,
  rage: SKYREND_RAGE,
  hits: (skill, x, z, yaw, px, pz) => skyrendSkillHits(skill, x, z, yaw, px, pz, 0.4, SKYREND_DEN.ring),
  pick: pickSkyrendSkill,
  ring: SKYREND_DEN.ring,
  speed: 3.0,
  lunge: SKYREND_LUNGE,
};
/** Quagmaw's surge is judged where she comes up, inside her ring; `ignite` is hers only once she is enraged. */
const QUAGMAW_KIT = {
  skills: QUAGMAW_SKILLS,
  cooldown: QUAGMAW_COOLDOWN,
  rage: QUAGMAW_RAGE,
  hits: (skill, x, z, yaw, px, pz) => quagmawSkillHits(skill, x, z, yaw, px, pz, 0.4, QUAGMAW_DEN.ring),
  pick: pickQuagmawSkill,
  ring: QUAGMAW_DEN.ring,
  speed: 2.6,
  lunge: QUAGMAW_LUNGE,
};
/** Grimthresh's hurled bale is judged where it comes down; `pyre` is his only once he is enraged. */
const GRIMTHRESH_KIT = { skills: GRIMTHRESH_SKILLS, cooldown: GRIMTHRESH_COOLDOWN, rage: GRIMTHRESH_RAGE, hits: grimthreshSkillHits, pick: pickGrimthreshSkill, ring: GRIMTHRESH_DEN.ring, speed: 2.5, lunge: GRIMTHRESH_LUNGE };
/** Sobekar's snap and rush carry him forward; `roar` is his only once he is enraged. */
const SOBEKAR_KIT = { skills: SOBEKAR_SKILLS, cooldown: SOBEKAR_COOLDOWN, rage: SOBEKAR_RAGE, hits: sobekarSkillHits, pick: pickSobekarSkill, ring: SOBEKAR_DEN.ring, speed: 3.0, lunge: SOBEKAR_LUNGE };
/** The Pirate King's cleave and boarding rush carry him forward, never off his deck; `tide` is his only once he is enraged. */
const PIRATE_KING_KIT = { skills: PIRATE_KING_SKILLS, cooldown: PIRATE_KING_COOLDOWN, rage: PIRATE_KING_RAGE, hits: pirateKingSkillHits, pick: pickPirateKingSkill, ring: PIRATE_COVE.ring, speed: 3.2, lunge: PIRATE_KING_LUNGE };
/** The Dark Prince's rend and shadowstep carry him forward, never out of his throne hall; `nightfall` is his only once he is enraged. */
const DARK_PRINCE_KIT = { skills: DARK_PRINCE_SKILLS, cooldown: DARK_PRINCE_COOLDOWN, rage: DARK_PRINCE_RAGE, hits: darkPrinceSkillHits, pick: pickDarkPrinceSkill, ring: SUNLESS_COURT.ring, speed: 3.4, lunge: DARK_PRINCE_LUNGE };
/** King Black Rock's rush carries him forward, never out of his throne hall; `fissures` is his only once he is enraged. */
const BLACK_ROCK_KIT = { skills: BLACK_ROCK_SKILLS, cooldown: BLACK_ROCK_COOLDOWN, rage: BLACK_ROCK_RAGE, hits: blackRockSkillHits, pick: pickBlackRockSkill, ring: BLACK_ROCK_RING, speed: 3.0, lunge: BLACK_ROCK_LUNGE };
/** The Cyclops King, the Magma Lord, the Pit Tyrant and the Great Sphinx fight the same way, each with their own attacks and each kept to their own hall. */
const CYCLOPS_KING_KIT = { skills: CYCLOPS_KING_SKILLS, cooldown: CYCLOPS_KING_COOLDOWN, rage: CYCLOPS_KING_RAGE, hits: CYCLOPS_KING.hits, pick: CYCLOPS_KING.pick, ring: CYCLOPS_KING_RING, speed: 3.1, lunge: CYCLOPS_KING_LUNGE };
const MAGMA_LORD_KIT = { skills: MAGMA_LORD_SKILLS, cooldown: MAGMA_LORD_COOLDOWN, rage: MAGMA_LORD_RAGE, hits: MAGMA_LORD.hits, pick: MAGMA_LORD.pick, ring: MAGMA_LORD_RING, speed: 3.1, lunge: MAGMA_LORD_LUNGE };
const PIT_TYRANT_KIT = { skills: PIT_TYRANT_SKILLS, cooldown: PIT_TYRANT_COOLDOWN, rage: PIT_TYRANT_RAGE, hits: PIT_TYRANT.hits, pick: PIT_TYRANT.pick, ring: PIT_TYRANT_RING, speed: 3.2, lunge: PIT_TYRANT_LUNGE };
const GREAT_SPHINX_KIT = { skills: GREAT_SPHINX_SKILLS, cooldown: GREAT_SPHINX_COOLDOWN, rage: GREAT_SPHINX_RAGE, hits: GREAT_SPHINX.hits, pick: GREAT_SPHINX.pick, ring: GREAT_SPHINX_RING, speed: 3.4, lunge: GREAT_SPHINX_LUNGE };
/**
 * The bosses the shared brain runs (tickAreaBoss), by type: the two giants, the Pit Tyrant and the Great Sphinx, the Holy
 * Juggernaut and the Shadow King, the twenty of the Starfall Orrery and Castle Sangrave, and the twenty of Castle
 * Hollowmere and the Loomdeep.
 */
const AREA_BOSS_KITS = { giantrat: RAT_KIT, cyclopsking: CYCLOPS_KING_KIT, magmalord: MAGMA_LORD_KIT, pittyrant: PIT_TYRANT_KIT, greatsphinx: GREAT_SPHINX_KIT, ...THRONE_KITS, ...GRAND_KITS, ...GREAT_KITS };
/** The ground each boss keeps its signature attack to (src/data/bossSpecials.js): its ring, or this far round where it lives. */
const SPECIAL_RINGS = Object.fromEntries(Object.entries({
  giantbudgedragon: GIANT_BUDGE_KIT, varkarn: VARKARN_KIT, morrowgaunt: MORROW_KIT, bellwarden: BELLWARDEN_KIT, velthra: VELTHRA_KIT, skyrend: SKYREND_KIT,
  quagmaw: QUAGMAW_KIT, grimthresh: GRIMTHRESH_KIT, sobekar: SOBEKAR_KIT, pirateking: PIRATE_KING_KIT, darkprince: DARK_PRINCE_KIT, blackrockking: BLACK_ROCK_KIT, ...AREA_BOSS_KITS,
}).map(([type, kit]) => [type, kit.ring]));
const SPECIAL_LEASH = 30;
/** The giants, cinderkin, demons, tomb guards and throne knights who stand off and throw down a marked line, as the Orc Warlock does. */
const GIANT_SHOOTERS = new Set(['cyclopshurler', 'stoneseer', 'embercaster', 'flamecaller', 'hellcaller', 'embalmer', 'sunvizier', ...THRONE_CASTERS, ...GREAT_CASTERS, ...GRAND_THROWERS]);
import { BOSS_SPECIALS, SPECIAL_COOLDOWN, inMark, markFrom, specialIn, specialPath, specialWind } from '../src/data/bossSpecials.js';
import { instanceAt, instanceTuning } from '../src/data/instances.js';
import { FISHING_CHARTER as CHARTER, inFishingCharter } from '../src/data/fishingCharter.js';
import { TIDE_DEN, inGrandiosePool, inTideDen, onTideGround } from '../src/data/tideDen.js';
import { darksycleFloorAt, inDarksycleDen } from '../src/data/darksycleDen.js';

/** The XP World 1 keeps for each hunter: the combat stats, plus Spirit for gear that asks for it (server/gearGate.js). */
const GEAR_XP_STATS = [...new Set([...COMBAT_STATS, ...GEAR_REQ_STATS])];

/** World trees: `wt:<type>:<x>:<z>` (positions on the half unit), as src/world/woodland.js names them. */
const WORLD_TREE_ID = /^wt:([a-z]+):(-?\d+(?:\.5)?):(-?\d+(?:\.5)?)$/;
const WORLD_CHOP_GAP_MS = 1200;
const MAX_WORLD_TREE_NODES = 3000;

/** How often the server looks for new balance overrides. */
const STAT_SYNC_MS = 60_000;

/** Campfires hunters light (looks only): how far from the lighter, how many each, how many in all, how often. */
const FIRE_REACH = 4;
const FIRES_EACH = 6;
const FIRES_MAX = 300;
const FIRE_GAP_MS = 900;
/** The least time between two told gathering moments of one kind, per hunter. */
const GATHER_FX_GAP_MS = { lvl: 150, cook: 900 };

/** A campfire as a screen draws it: where, which wood, which way its logs lie, how long it has burned and has left. */
export function fireView(f, now) {
  return {
    id: f.id, tree: f.tree, x: f.x, y: f.y, z: f.z, rot: f.rot, zone: f.zone,
    life: Math.max(0, (f.until - now) / 1000), age: Math.max(0, (now - f.lit) / 1000),
  };
}

/** Longest stun and slow a hunter's skill may put on a shared monster (seconds). */
export const MAX_STUN_S = 2.5;
export const MAX_SLOW_S = 6;

/** Whether a crafted-gear map holds a pickaxe or hatchet ('pickaxe' | 'hatchet') of any smithable metal. */
function ownsToolKind(crafted, kind) {
  return !!crafted && typeof crafted === 'object' && METALS.some((m) => crafted[`${m.id}${kind}`] === true);
}

/**
 * A Rogue out of sight (Stealth, Vanish, a Smoke Bomb's smoke, Shadow Dance), as their own screen tells it with
 * each pose (src/net/hunterAct.js BUFFS st and sd): a monster the server is driving does not pick them out.
 */
export function hiddenRogue(player) {
  const bf = player?.classId === 'rogue' ? player.act?.bf : null;
  return !!bf && (bf.st > 0 || bf.sd > 0);
}

/** The saved hunter's learned skills of their own class, for the hit check. */
function learnedSkills(skills) {
  if (!skills || typeof skills !== 'object' || !CLASSES[skills.classId]) return {};
  const out = {};
  // Talents and capstones the hunter took, and the skills a class trainer taught them.
  for (const src of [skills.learned, skills.trained]) {
    for (const [id, on] of Object.entries(src || {})) {
      if (on && SKILLS[id] && SKILLS[id].classId === skills.classId) out[id] = true;
    }
  }
  return out;
}

function send(ws, type, extra) {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(typeof type === 'string' && extra !== undefined ? encode(type, extra) : type);
}

// Aim between two movement packets is cosmetic. Never change the server's combat pose here.
function actionYaw(session, msg) {
  return Number.isFinite(msg.yaw) ? Math.atan2(Math.sin(msg.yaw), Math.cos(msg.yaw)) : session.yaw;
}

function frameBytes(data) {
  if (data == null) return 0;
  if (typeof data === 'string') return Buffer.byteLength(data);
  if (Buffer.isBuffer(data)) return data.length;
  if (data instanceof ArrayBuffer) return data.byteLength;
  if (ArrayBuffer.isView(data)) return data.byteLength;
  return Buffer.byteLength(String(data));
}

function closeWith(ws, code, reason) {
  if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CLOSING) {
    try { ws.close(code, reason); } catch { /* already closing */ }
  }
}

/** Healing another hunter: how far, how often and how much one cast may mend. */
const HEAL_RANGE = 26;
const HEAL_GAP_MS = 600;

/** The open world. A den, the Rift, and the Colosseum are their own places. */
function inOpenWorld(session) {
  const zone = String(session?.zone || '').toLowerCase();
  return zone !== 'rift' && zone !== 'cave' && !zone.startsWith('colosseum');
}

/** A den, the Rift, or the arena does not share its nodes with the ground outside. */
function sameActivityArea(a, b) {
  const left = String(a || '');
  const right = String(b || '');
  const isolated = (zone) => {
    const name = zone.toLowerCase();
    return name === 'cave' || name === 'rift' || name.startsWith('colosseum');
  };
  if (isolated(left) || isolated(right)) return left === right;
  return true;
}

/** Hunters, monsters or rocks by the copy of an instance they are in (null: the world's own, and the open country). */
function byCopy(list) {
  const out = new Map();
  for (const it of list) {
    const key = it.denCopy || null;
    if (out.has(key)) out.get(key).push(it);
    else out.set(key, [it]);
  }
  return out;
}

/** Two hunters in the Rift share a place only when they are in the same run. */
function sameRiftRun(a, b) {
  // Nor is one party's copy of an instance another's (server/denCopies.js).
  if (!sameCopy(a, b)) return false;
  const rift = (entity) => String(entity?.zone || '') === 'rift';
  if (!rift(a) && !rift(b)) return true;
  return rift(a) && rift(b) && !!a.riftRunId && a.riftRunId === b.riftRunId;
}
// 'mount': the riding mount in the hunter's Mount slot, so another hunter's inspect window shows it.
const GEAR_SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots', 'shield', 'neck', 'ring', 'book', 'quiver', 'cape', 'mount'];

/** A gear report cut down to catalog ids that fit their slots. */
export function cleanGear(msg) {
  const weapon = typeof msg?.weapon === 'string' && gearById(msg.weapon)?.type === 'weapon' ? msg.weapon : null;
  const armor = {};
  for (const slot of GEAR_SLOTS) {
    const id = msg?.armor?.[slot];
    const g = typeof id === 'string' ? gearById(id) : null;
    if (g && g.type === 'armor' && g.slot === slot) armor[slot] = id;
  }
  return { weapon, armor };
}

const LOOK_ID = /^[a-z0-9_-]{1,24}$/;

/**
 * How gear looks when this server build has no entry for it (the site was published ahead of the server).
 * The hunter's own word for the look is shown then, so a newer item is never drawn as a plain blade or as
 * nothing at all. Looks only: stats, drops and inspect still come from the catalog.
 */
export function unknownLooks(msg) {
  const out = { armor: {} };
  const show = msg?.show;
  if (!show || typeof show !== 'object') return out;
  if (typeof msg.weapon === 'string' && msg.weapon && !gearById(msg.weapon) && LOOK_ID.test(show.held)) out.held = show.held;
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots', 'shield', 'book', 'neck', 'cape', 'quiver']) {
    const id = msg.armor?.[slot];
    const look = show.armor?.[slot];
    if (typeof id === 'string' && id && !gearById(id) && LOOK_ID.test(look)) out.armor[slot] = look;
  }
  return out;
}

/** How long a replaced device's reconnects are refused. A deliberate new login (no resume token) always works. */
const REPLACED_MS = 6 * 60 * 60 * 1000;

function worldCombatItem(player) {
  const id = Object.hasOwn(player, 'combatWeapon') ? player.combatWeapon : player.weapon;
  const g = gearById(id);
  // A weapon the hunter lacks the levels for (the guild master may have raised them) fights bare-handed.
  if (g && !meetsGear(player, g)) return ITEMS[0];
  if (Object.hasOwn(player, 'combatWeapon')) return g?.item || ITEMS[0];
  return g?.item || ITEMS.find(item => item.held === player.held) || ITEMS[0];
}

/**
 * Move an instance monster onto open floor and stand it on that floor.
 * A monster that does not live in a Casindora instance takes the step as given.
 * Returns false when the step would enter a wall, a lake, lava or another den.
 */
function stepInstanceMonster(monster, x, z) {
  const homeX = monster.homeX ?? monster.x;
  const homeZ = monster.homeZ ?? monster.z;
  const floor = denFloorStep(monster.type, homeX, homeZ, x, z);
  if (floor === null) return false;
  const ok = casDenStep(homeX, homeZ, x, z);
  if (ok === false) return false;
  monster.x = x;
  monster.z = z;
  if (floor !== undefined) monster.y = floor;
  if (ok === true) {
    const cell = casDenCell(x, z);
    if (cell) monster.y = cell.floor;
  }
  return true;
}

/**
 * The floor under a step by a monster of the Darksycle Den, the Drowned Grotto, Blacktide Cove, the Sunless Court or a throne instance: its height, null
 * where the step would go into the cave wall, the grotto's water (Grandiose swims, so his pool is his) or the side of
 * the Pirate King's wreck, undefined for any other monster (its den does not check).
 */
export function denFloorStep(type, homeX, homeZ, x, z) {
  if (inDarksycleDen(homeX, homeZ)) return darksycleFloorAt(x, z);
  if (type !== 'grandiose' && inTideDen(homeX, homeZ)) return onTideGround(x, z) ? TIDE_DEN.floor : null;
  if (inPirateCove(homeX, homeZ)) return pirateCoveFloorAt(x, z);
  if (inSunlessCourt(homeX, homeZ)) return sunlessCourtFloorAt(x, z);
  const throne = throneHallAt(homeX, homeZ);
  if (throne) return throne.floorAt(x, z);
  return undefined;
}

function resumeToken() {
  return randomBytes(18).toString('base64url');
}

/** A cast or swing number a hunter's screen tells with it (0..65535), for the shared dice of its effects; null if none. */
export function fxSeqOf(v) {
  return Number.isInteger(v) && v >= 0 && v <= 0xffff ? v : null;
}

/**
 * A join World 1 refused. Logged by stage and code only (no account id, name or token), so a hunter stuck on the
 * join card can be traced in the server log.
 */
function logJoinRefusal(stage, code, err) {
  console.warn(`World 1 join refused at ${stage}: ${code}`, String(err?.message || err || '').slice(0, 160));
}

export class World {
  constructor(opts = {}) {
    this.persist = opts.persist;
    this.env = opts.env || process.env;
    this.now = opts.now || (() => Date.now());
    this.tickMs = opts.tickMs ?? Math.round(1000 / TICK_HZ);
    this.verifyToken = opts.verifyToken;
    this.verifyMembership = opts.verifyMembership;
    this.aoi = opts.aoi ?? AOI_RADIUS;
    this.aoiNear = opts.aoiNear ?? AOI_NEAR;
    this.farHz = opts.farHz ?? AOI_FAR_HZ;
    this.farEvery = Math.max(1, Math.round(TICK_HZ / this.farHz));
    this.zoneCap = parseZoneCap(this.env, opts.zoneCap);
    this.tickCount = 0;
    this.players = new Map();
    this.byUser = new Map();
    this.resume = new Map();
    /** Resume tokens of sessions a newer login replaced: their automatic reconnects must not kick the newer login. */
    this.replaced = new Map();
    this.chatSeq = 0;
    this.timer = null;
    this.saveTimer = null;
    this.dirty = new Set();
    this.dirtyMonsters = new Set();
    this.dirtyNodes = new Set();
    this.fires = [];
    this.fireSeq = 0;
    this.firesDirty = false;
    this.monsters = opts.monsters || createMonsters();
    this.nodes = opts.nodes || createNodes();
    this.byNode = new Map(this.nodes.map((n) => [n.id, n]));
    /** The built-in gathering nodes, kept so a node the guild master takes away can come back (reconcileResources). */
    this.baseNodes = this.nodes.slice();
    /** The balance document's `resources` as last applied; sent to every hunter on arrival and on each change. */
    this.resourceEdits = { remove: [], add: [] };
    /** The balance document's `portals` as last applied (guild-placed teleport portals); sent like resourceEdits. */
    this.portalEdits = { add: [] };
    setPlacedPortals([]);
    this.pendingSaves = new Set();
    this.riftRuns = new Map();
    this._send = send;
    /** Dice for the ceiling-spike volleys (tests pass their own). */
    this.spikeRandom = opts.spikeRandom || Math.random;
    this.nodeRandom = opts.nodeRandom || Math.random;
    // The roll that turns a regrown ore rock into a silver or gold deposit (src/data/preciousMetals.js).
    this.depositRandom = opts.depositRandom || Math.random;
    this.combatRandom = opts.combatRandom || Math.random;
    // The roll for a monster's blow missing a hunter whose armor carries silver or gold upgrades.
    this.evadeRandom = opts.evadeRandom || Math.random;
    this.specialRandom = opts.specialRandom || Math.random;
    this.combatLoot = opts.combatLoot || createCombatLoot({
      monsters: this.monsters,
      players: this.players,
      parties: { partyOf: (id) => this.social?.parties?.partyOf(id) || null, get: (id) => this.social?.parties?.parties?.get(id) || null },
      persist: this.persist,
      now: this.now,
      damageFor: (player, combo) => this.blowOf(player, combo),
      heldDown: (monster) => !!this.runs?.holdsDown(monster),
      patronOf: (champion, monster) => this.runs.patron(champion, monster),
      sharersOf: (hunter, monster) => this.runs.sharers(hunter, monster).length,
      taught: (hunter, monster, shares) => this.runs.sharers(hunter, monster).forEach((c, i) => {
        if (c.hire) this.hirelings.learn(this.ownerOf(c), c, shares[i]);
      }),
      weightOf: (by, monster) => this.runs?.weightOf(by.id, monster) || 1,
      onHit: (by, monster, dealt, felled) => {
        if (monster.zone === 'cave') provoke(monster, by.id, Math.max(1, dealt), this.runs.roleOf(by.id), this.now());
        this.runs.dealt(by, monster, dealt, felled);
        if (felled) this.runs.gone(monster, by);
      },
      cooldownFor: (player, previousCombo, combo) => {
        const item = worldCombatItem(player);
        // Allow the fastest supported passive weapon speed without trusting client timing.
        const speed = ['dual', 'shortbow'].includes(item?.style) ? 0.79 : item?.style === 'wand' ? 0.82 : 1;
        return item ? attackContactInterval(item, previousCombo, combo, speed) : 450;
      },
      hitProfile: (player) => {
        const item = worldCombatItem(player);
        const classId = player.classId || null;
        // Skills grow with talent points and Strength, not the weapon, so the check knows both.
        const levelOf = (stat) => levelForXp(player[`${stat}Xp`] || 0, stat);
        const grown = classId
          ? { points: skillPointsEarned(classId, hunterLevel(levelOf)), strength: strengthMultiplier(levelOf('strength')) } : null;
        return { weaponDmg: Number(item?.dmg) || 8, learned: player.skillsLearned || null, classId, grown };
      },
      rangeFor: (player) => {
        const item = worldCombatItem(player);
        return item?.kind === 'ranged' ? 24 : Math.max(6, Number(item?.reach) || 2.8);
      },
      // The saved weapon can lag a moment behind a swap, so the bow in hand counts too.
      shootsArrows: (player) => [worldCombatItem(player), gearById(player.weapon)?.item]
        .some((item) => item?.kind === 'ranged' && !item.proj && !item.spell),
      arrowRandom: opts.arrowRandom,
      // A hen or a cow is worth what it is worth in solo play (src/data/skillXp.js HARMLESS_PAY), and its drops.
      // Times the guild master's XP multiplier (double XP), whole numbers as kill shares are.
      xpFor: (monster) => Math.round(boostedXp(monster.passive ? harmlessPay(monster.type).xp : monsterPay(monster).xp)),
      goldFor: (monster) => {
        if (!monster.passive) return monsterPay(monster).gold;
        const [lo, hi] = harmlessPay(monster.type).gold;
        return lo + Math.floor(Math.random() * (hi - lo + 1));
      },
      dropsFor: (monster) => dropsOf(monster.type).flatMap((drop) => {
        if (Math.random() >= drop.chance) return [];
        const [min, max] = drop.qty || [1, 1];
        const amount = min + Math.floor(Math.random() * (max - min + 1));
        const kind = MATERIALS[drop.id] ? 'material' : GOODS[drop.id] ? 'good' : null;
        return kind ? [{ kind, id: drop.id, amount }] : [];
      }).concat((GEAR_DROPS[monster.type] || []).flatMap((drop) =>
        Math.random() < drop.chance ? [{ kind: 'gear', id: drop.id, amount: 1 }] : [])).concat(rollInstanceRelic(monster)),
      broadcast: (frame, audience) => {
        const targets = Array.isArray(audience) ? audience : [...this.players.values()];
        for (const player of targets) {
          if (!player?.ws || player.gone) continue;
          if (frame.type === 'reward_update' && frame.kind === 'xp' && COMBAT_STATS.includes(frame.id)) {
            const key = frame.id + 'Xp';
            player[key] = (player[key] || 0) + frame.amount;
          }
          if (!Array.isArray(audience) && frame.id && frame.type === 'monster_state'
              && !inAoi(player, this.monsters.find((m) => m.id === frame.id), this.aoi)) continue;
          this._send(player.ws, frame.type, frame);
        }
      },
    });
    this.social = opts.social || createSocialRuntime(this, {
      friends: opts.friends,
      friendsCap: opts.friendsCap,
      partyMax: opts.partyMax,
      inviteTtl: opts.inviteTtl,
    });
    this.pvp = opts.pvp || createPvpRuntime(this, { random: opts.combatRandom, arenaRandom: opts.arenaRandom, shrineRandom: opts.shrineRandom, countdownMs: opts.pvpCountdownMs, levelOf: opts.pvpLevelOf, cup: opts.pvpCup });
    // Groups of the Group Finder on their way through an instance, and the champions with them.
    const finderBusy = (s) => !!(s.pvpMatchId || s.pvpProposalId || s.riftRunId || s.charterActive || s.charterBusy);
    // The hunters for hire at Gilantre's tavern.
    this.hirelings = createHirelings({
      now: () => this.now(),
      send: (session, type, data) => send(session.ws, type, data),
      persist: () => this.persist,
      serial: (fn) => this.market.serial(fn),
      levelOf: (s) => hunterLevel((stat) => levelForXp(s[`${stat}Xp`] || 0, stat)),
      out: (session, id) => this.runs.hiredBy(session).some((c) => c.hire === id),
      refit: (c, record) => this.runs.refit(c, record),
    });
    this.runs = createFinderRuns({
      hireOf: (session, id) => this.hirelings.of(session, id),
      now: () => this.now(),
      send: (session, type, data) => send(session.ws, type, data),
      live: (id) => this.players.get(id),
      everyone: () => [...this.players.values()],
      monsters: () => this.monsters,
      reserve: (instance, sessions) => this.dens.reserve(instance, sessions),
      release: (copy, run) => this.dens.release(copy, run),
      outlook: (inst, sessions) => this.dens.outlook(inst, sessions),
      random: opts.finderRandom,
      busy: finderBusy,
      levelOf: (s) => hunterLevel((stat) => levelForXp(s[`${stat}Xp`] || 0, stat)),
      partyOf: (id) => this.social.parties.partyOf(id),
      formParty: (ids, leader, raid) => this.social.bringTogether(ids, leader, raid),
      queued: (s) => !!this.finder.ticketOf(s.id),
      /** An instance cleared goes on a hunter's record at once. */
      record: (s, instance, time) => {
        const { groups, mark } = groupsAfter(s.finderGroups, instance, time);
        s.finderGroups = groups;
        if (this.persist && s.userId && !s.guest) void this.persist.saveCharacter(s.charId || s.userId, { pvp: { groups } }, { immediate: true }).catch((err) => console.warn('group record save', err?.message || err));
        return mark;
      },
      leaveParty: (session) => { if (this.social.parties.partyOf(session.id)) void this.social.handle(session, { type: 'party_leave' }); },
      itemOf: worldCombatItem,
      dirty: (c) => this.dirty.add(c.id),
      provoke: (monster, by, amount, role) => provoke(monster, by, amount, role, this.now()),
      challenge: (monster, by, ms) => challenge(monster, by, this.now(), ms),
      danger: (monster, x, z) => this.dangerAt(monster, x, z),
      show: (c, type, frame) => {
        for (const p of this.players.values()) if (!p.gone && inAoi(p, c, this.aoi)) this._send(p.ws, type, frame);
      },
      fight: (c, monster, times) => {
        const blow = this.blowOf(c, c.combo);
        this.combatLoot.strike?.(c, monster, blow.damage * times, blow.crit)?.catch?.((err) => console.warn('champion strike', err?.message || err));
      },
    });
    // Every party has the instances to itself.
    this.dens = createDenCopies({
      now: () => this.now(),
      monsters: () => this.monsters,
      nodes: () => this.nodes,
      live: (id) => this.players.get(id),
      partyOf: (id) => this.social.parties?.partyOf?.(id) || null,
      runOf: (id) => this.runs.runOf(id),
      lying: (copy, inst) => this.ground.liesIn(copy, inst),
      changed: (m) => this.dirtyMonsters.add(m.id),
      add: ({ monsters, nodes }) => {
        this.monsters.push(...monsters);
        this.nodes.push(...nodes);
        for (const n of nodes) this.byNode.set(n.id, n);
      },
      remove: ({ monsters, nodes }) => {
        const gone = new Set([...monsters, ...nodes]);
        // In place: the fights of the world (server/combat-loot.js) go by this very list.
        let kept = 0;
        for (const m of this.monsters) if (!gone.has(m)) this.monsters[kept++] = m;
        this.monsters.length = kept;
        this.nodes = this.nodes.filter((n) => !gone.has(n));
        for (const n of nodes) this.byNode.delete(n.id);
      },
      moved: (session, copy, why) => {
        this.letGo(session);
        this.dirty.add(session.id);
        this.sendSnapshot(session);
        this.tellCopy(session, why);
      },
    });
    const finderBoard = createFinderBoard({
      now: () => this.now(),
      send: (session, type, data) => send(session.ws, type, data),
      saved: (n) => this.persist?.finderRecords?.(n) || [],
      everyone: () => this.players.values(),
      monsters: () => this.monsters.filter((m) => !m.denCopy),
    });
    this.finder = createGroupFinder({
      board: finderBoard,
      runs: this.runs,
      now: () => this.now(),
      send: (session, type, data) => send(session.ws, type, data),
      live: (id) => this.players.get(id),
      everyone: () => [...this.players.values()],
      partyOf: (id) => this.social.parties.partyOf(id),
      formParty: (ids, leader, raid) => this.social.bringTogether(ids, leader, raid),
      apart: (a, b) => this.social.unwelcome(a.userId, b.userId) || this.social.unwelcome(b.userId, a.userId),
      // In a match, the Rift or out at sea a hunter cannot be called away. They keep their place in the queue meanwhile.
      busy: finderBusy,
      // Whoever is on the Colosseum's list has somewhere to go already, and is not told of groups that want hunters.
      taken: (s) => !!s.pvpQueued,
      inside: (s, inst) => inst.instance.contains(s.x, s.z),
      levelOf: (s) => hunterLevel((stat) => levelForXp(s[`${stat}Xp`] || 0, stat)),
      bossOf: (inst, session) => this.dens.outlook(inst, [session]),
      random: opts.finderRandom,
    });
    this.market = new WorldMarket(this, { chain: opts.cryptoChain });
    this.trade = new WorldTrade(this);
    // Items dropped from bags: one list for the whole world (server/ground.js).
    this.ground = new WorldGround(this);
    this.staffLookup = opts.staffLookup || createStaffLookup({
      now: this.now,
      ttlMs: opts.staffCacheMs,
      lookup: typeof opts.isStaff === 'function'
        ? opts.isStaff
        : (userId) => this.persist?.isSupportStaff?.(userId),
    });
    this.joinQueue = opts.joinQueue || createJoinQueue({
      env: this.env,
      now: this.now,
      maxPlayers: opts.maxPlayers,
      graceMs: opts.queueGraceMs,
      idleKickMs: opts.idleKickMs,
      idleKickLegacyMs: opts.idleKickLegacyMs,
      idleWarningMs: opts.idleWarningMs,
      statusThrottleMs: opts.queueStatusThrottleMs,
      isStaff: (userId) => this.staffLookup.peek(userId),
      onStatus: (session, payload) => {
        if (session?.ws) send(session.ws, TYPES.queue_status, payload);
      },
    });
    this.conns = opts.conns || createConnTracker({
      maxPerIp: parseMaxConnPerIp(this.env, opts.maxConnPerIp),
    });
  }

  async idle() {
    await this.hirelings.saveAll([...this.players.values()]);
    const pending = [...this.pendingSaves];
    if (pending.length) await Promise.all(pending);
    await this.persist?.flushAll?.();
  }

  /**
   * Take the guild master's balance overrides from the database when they have changed (monster stats, gear
   * stats, drop chances). Live monsters are retuned in place. Returns true when something new was applied.
   */
  async syncStatOverrides() {
    const row = await this.persist?.loadStatOverrides?.();
    if (!row) return false;
    const version = Number(row.version) || 0;
    if (version === this.statVersion) return false;
    applyStatOverrides(row.data, { stats: STATS, version });
    for (const monster of this.monsters) {
      const { level, maxHp } = monster;
      retuneMonster(monster);
      // Hunters standing by see the new level and health now, not when it next moves.
      if (monster.level !== level || monster.maxHp !== maxHp) this.dirtyMonsters.add(monster.id);
    }
    this.reconcileSpawns(cleanSpawns(row.data?.spawns));
    this.reconcileResources(cleanResources(row.data?.resources));
    this.reconcilePortals(cleanPortals(row.data?.portals));
    const first = this.statVersion == null;
    this.statVersion = version;
    // Tell every game at once, so a gear or monster change reaches hunters already playing within World 1's own
    // minute instead of their ten-minute check (src/net/statLoad.js). The first load at start-up has no one to tell.
    if (!first) for (const p of this.players.values()) if (p.ws) this._send(p.ws, 'balance', { version });
    return true;
  }

  /**
   * Guild-master spawn edits (the balance document's `spawns`). Removed posts leave the live list; added posts
   * join it. The next tick tells hunters who can see them. Rift monsters are not posts.
   */
  reconcileSpawns(edits) {
    const key = JSON.stringify(edits || { remove: [], add: [] });
    if (key === this.spawnKey) return;
    this.spawnKey = key;
    const drop = new Set(edits?.remove || []);
    const addIds = new Set((edits?.add || []).map((row) => row.id));
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const monster = this.monsters[i];
      if (monster.riftRunId || monster.rift || monster.denCopy) continue;
      if (drop.has(monster.id) || (monster.customSpawn && !addIds.has(monster.id))) this.monsters.splice(i, 1);
    }
    for (const add of edits?.add || []) {
      if (this.monsters.some((monster) => monster.id === add.id)) continue;
      const made = spawnCustom(add);
      if (made) this.monsters.push(made);
    }
    this.dens.refresh();
  }

  /**
   * Guild-master gathering edits (the balance document's `resources`): built-in rocks, trees and fishing spots taken
   * away, and new ones added. Nodes that stay keep their state (a depleted rock stays depleted); world trees felled
   * right now stay. Every hunter is told the edits, so every screen draws the same rocks, trees and spots.
   */
  reconcileResources(edits) {
    const clean = { remove: [...(edits?.remove || [])], add: (edits?.add || []).map((row) => ({ ...row })) };
    const key = JSON.stringify(clean);
    if (key === this.resourceKey) return false;
    this.resourceKey = key;
    const next = applyResourceEdits(this.baseNodes, clean).map((n) => this.byNode.get(n.id) || n);
    const dynamic = this.nodes.filter((n) => n.dynamic || n.denCopy);
    this.nodes = [...next, ...dynamic];
    this.byNode = new Map(this.nodes.map((n) => [n.id, n]));
    this.dens.refresh();
    // Only what World 1 could make is passed on, so a screen never draws a point the server will not let anyone use.
    const made = new Set(next.filter((n) => n.custom).map((n) => n.id));
    this.resourceEdits = { remove: clean.remove, add: clean.add.filter((row) => made.has(row.id)) };
    for (const p of this.players.values()) if (p.ws) this._send(p.ws, 'resources', this.resourceEdits);
    return true;
  }

  /**
   * Guild-placed teleport portals (the balance document's `portals`). World 1 accepts arrivals at them (applyMove's
   * isPortalLanding reads the same list), and every hunter is told, so every screen builds the same arches.
   */
  reconcilePortals(edits) {
    const clean = { add: (edits?.add || []).map((row) => ({ ...row })) };
    const key = JSON.stringify(clean);
    if (key === this.portalKey) return false;
    this.portalKey = key;
    const kept = new Set(setPlacedPortals(clean.add).map((p) => p.id));
    this.portalEdits = { add: clean.add.filter((row) => kept.has(row.id)) };
    for (const p of this.players.values()) if (p.ws) this._send(p.ws, 'portals', this.portalEdits);
    return true;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick(), this.tickMs);
    // The balance overrides: once now, then once a minute so a change in the ledger reaches this server on its own.
    this.syncStatOverrides().catch((err) => console.warn('stat overrides', err?.message || err));
    this.statTimer = setInterval(() => {
      this.syncStatOverrides().catch((err) => console.warn('stat overrides', err?.message || err));
    }, STAT_SYNC_MS);
    if (this.statTimer.unref) this.statTimer.unref();
    if (this.timer.unref) this.timer.unref();
    this.saveTimer = setInterval(() => {
      void this.saveAll().catch((err) => console.warn('periodic save', err?.message || err));
    }, SAVE_MS);
    if (this.saveTimer.unref) this.saveTimer.unref();
    this.market.startWatcher();
  }

  stop() {
    this.market.stopWatcher();
    if (this.timer) clearInterval(this.timer);
    if (this.saveTimer) clearInterval(this.saveTimer);
    if (this.statTimer) clearInterval(this.statTimer);
    this.statTimer = null;
    this.timer = null;
    this.saveTimer = null;
    this.joinQueue?.stop?.();
  }

  get size() {
    return this.players.size;
  }

  zoneCount(zone, exceptId) {
    let n = 0;
    for (const p of this.players.values()) {
      if (p.zone === zone && p.id !== exceptId && !this.dens.of(p.id)) n++;
    }
    return n;
  }

  /** `at`: where they would stand. An instance is never full: each party has its own. */
  zoneIsFull(zone, exceptId, at = null) {
    if (zone === 'cave' && at && !inFishingCharter(at.x, at.z) && instanceAt(at.x, at.z)) return false;
    return this.zoneCap > 0 && this.zoneCount(zone, exceptId) >= this.zoneCap;
  }

  rejectZoneFull(session, zone) {
    const cap = this.zoneCap;
    const name = zone || 'This area';
    send(session.ws, errorFrame('zone_full', `${name} is full (${cap} hunters). Try another town or try again later.`));
  }

  accept(ws, req) {
    const ip = clientIp(req);
    if (!this.conns.allowed(ip)) {
      send(ws, errorFrame('rate', 'Too many connections from this network.'));
      closeWith(ws, CLOSE_POLICY, 'Too many connections');
      return;
    }
    const session = {
      ws,
      ip,
      id: '',
      helloAt: this.now(),
      last: this.now(),
      limiter: createLimiter(this.now),
      preAuth: createBucket(PRE_AUTH_PER_SEC, PRE_AUTH_BURST, this.now),
      authed: false,
      staff: false,
      caps: { queue: false, idle: false },
    };
    this.conns.add(session);
    ws.on('message', (data) => {
      void this.onMessage(session, data);
    });
    ws.on('close', () => this.drop(session));
    ws.on('error', () => this.drop(session));
    const helloTimer = setTimeout(() => {
      if (!session.authed && !session.authenticating) {
        send(ws, errorFrame('protocol', 'Say hello.'));
        ws.close();
      }
    }, HELLO_MS);
    if (helloTimer.unref) helloTimer.unref();
    session.helloTimer = helloTimer;
  }

  async onMessage(session, data) {
    if (session.gone) return;
    session.last = this.now();
    if (frameBytes(data) > MAX_PAYLOAD) {
      send(session.ws, errorFrame('protocol', 'Frame too large.'));
      closeWith(session.ws, CLOSE_TOO_LARGE, 'Frame too large');
      return;
    }
    if (!session.authed && session.preAuth && !session.preAuth.take()) {
      send(session.ws, errorFrame('rate', 'Slow down.'));
      closeWith(session.ws, CLOSE_POLICY, 'Rate limit');
      return;
    }
    let msg;
    try {
      msg = parseMessage(data);
    } catch (err) {
      const code = err instanceof ProtocolError ? err.code : (err.code || 'protocol');
      send(session.ws, errorFrame(code, err.message));
      if (err.message === 'Frame too large.') closeWith(session.ws, CLOSE_TOO_LARGE, 'Frame too large');
      else if ((code === 'auth' || code === 'debug') && !session.authed) session.ws.close();
      return;
    }
    try {
      if (session.queued) {
        if (msg.type === TYPES.ping) send(session.ws, TYPES.pong, { t: msg.t ?? this.now(), world_ms: this.now() });
        else if (msg.type === TYPES.queue_leave || msg.type === TYPES.leave) this.leaveJoinQueue(session);
        // Anything else is dropped. Floods still hit the pre-auth bucket and close the socket.
        return;
      }
      if (!session.authed) {
        if (msg.type !== TYPES.hello) throw new ProtocolError('protocol', 'Say hello first.');
        if (session.authenticating) return;
        session.authenticating = true;
        try { await this.hello(session, msg); } finally { session.authenticating = false; }
        return;
      }
      if (isMeaningfulInput(msg, session)) {
        session.lastInput = this.now();
        session.idleWarned = false;
      }
      if (msg.type === TYPES.queue_leave) return;
      if (msg.type === TYPES.move) this.move(session, msg);
      else if (msg.type === TYPES.chat && msg.channel === 'whisper') await this.social.handle(session,{...msg,type:'whisper'});
      else if (msg.type === TYPES.chat && msg.channel === 'party') this.partyChat(session, msg);
      else if (msg.type === TYPES.chat) this.chat(session, msg);
      else if (msg.type === TYPES.whisper) await this.social.handle(session,{...msg,type:'whisper'});
      else if (this.social.isSocialType(msg.type)) await this.social.handle(session, msg);
      else if (msg.type === 'charter_book' || msg.type === 'charter_return') {
        try {
          await this.charterTravel(session, msg.type === 'charter_return');
          send(session.ws, 'social_result', { request_id: String(msg.request_id || ''), ok: true });
        } catch (err) {
          send(session.ws, 'social_result', { request_id: String(msg.request_id || ''), ok: false, message: err.message });
        }
      }
      else if (msg.type === 'hire_take' || msg.type === 'hire_gear') {
        const request_id = String(msg.request_id || '');
        try {
          if (!session.limiter.allowFinder()) throw new ProtocolError('rate', 'Slow down.');
          const done = await (msg.type === 'hire_take' ? this.hirelings.take(session, msg) : this.hirelings.gear(session, msg));
          send(session.ws, 'social_result', { request_id, ok: true, ...done });
        } catch (err) {
          if (!(err instanceof ProtocolError)) console.warn('hired hunters', err?.message || err);
          send(session.ws, 'social_result', { request_id, ok: false, message: err instanceof ProtocolError ? err.message : 'World 1 could not do that. Try again.' });
          // Whatever went wrong, the screen learns how things stand.
          if (!session.guest) this.hirelings.tell(session);
        }
      }
      else if (msg.type === 'tackle_buy') {
        try {
          const paid = await this.tackleBuy(session, msg);
          send(session.ws, 'social_result', { request_id: String(msg.request_id || ''), ok: true, paid });
        } catch (err) {
          send(session.ws, 'social_result', { request_id: String(msg.request_id || ''), ok: false, message: err.message });
        }
      }
      else if (msg.type === TYPES.gather) {
        try { await this.gather(session, msg); }
        catch (err) {
          send(session.ws, 'gather_result', { request_id: String(msg.request_id || ''), ok: false, message: err.message });
          throw err;
        }
      }
      else if (msg.type.startsWith('finder_')) this.finder.handle(session, msg);
      else if (this.market.isMarketType(msg.type)) void this.market.handle(session, msg);
      else if (this.trade.isTradeType(msg.type)) void this.trade.handle(session, msg);
      else if (msg.type === 'logout_position') await this.confirmLogoutPosition(session, msg);
      else if (msg.type === 'gear_report') this.gearReport(session, msg);
      else if (msg.type === 'inspect') this.inspect(session, msg);
      else if (msg.type === 'heal_target') this.healTarget(session, msg);
      else if (msg.type === 'attack') this.combatAction(session, msg).catch((err) => this.actionError(session, err));
      else if (msg.type === 'monster_move') this.moveMonster(session, msg);
      else if (msg.type === 'arrow_shot') this.arrowShot(session, msg);
      else if (msg.type === 'monster_status') this.monsterStatus(session, msg);
      else if (msg.type === 'pve_guard') {
        if (session.authed && !session.guest && !session.gone && this.players.get(session.id) === session) {
          startGuard(session, msg.skill, this.now());
        }
      }
      else if (msg.type === 'skill_cast') this.relaySkillCast(session, msg);
      else if (msg.type === 'swing') this.relaySwing(session, msg);
      else if (msg.type === 'hunter_fx') this.relayHunterFx(session, msg);
      else if (msg.type === 'gather_fx') this.relayGatherFx(session, msg);
      else if (msg.type === 'fire_light') this.lightFire(session, msg);
      else if (msg.type === 'loot_roll_choice') this.lootChoice(session, msg).catch((err) => this.actionError(session, err));
      else if (msg.type === 'loot_corpse') this.lootCorpse(session, msg).catch((err) => this.actionError(session, err));
      else if (msg.type === 'ground_drop') this.ground.drop(session, msg).catch((err) => this.actionError(session, err));
      else if (msg.type === 'ground_take') this.ground.take(session, msg).catch((err) => this.actionError(session, err));
      else if (msg.type === 'pvp_queue') this.pvp.enqueue(session, String(msg.mode || '1v1'));
      else if (msg.type === 'pvp_confirm') this.pvp.confirm(session, msg.proposal_id, msg.accept === true, msg.wait === true);
      else if (msg.type === 'pvp_cancel') this.pvp.cancel(session);
      else if (msg.type === 'pvp_attack') this.pvp.attack(session, msg.target_id);
      else if (msg.type === 'pvp_cast' || msg.type === 'pvp_pet') {
        if (session.limiter.allowCombat ? session.limiter.allowCombat() : session.limiter.allowMove()) this.pvp[msg.type === 'pvp_cast' ? 'cast' : 'pet'](session, msg);
      }
      else if (msg.type === 'pvp_roll') this.pvp.roll(session);
      // Down it always comes, however much else they have been sending.
      else if (msg.type === 'pvp_guard') { if (msg.on !== true || (session.limiter.allowCombat ? session.limiter.allowCombat() : session.limiter.allowMove())) this.pvp.block(session, msg.on === true, Number(msg.yaw), msg.held === true); }
      else if (msg.type === 'pvp_leave') this.pvp.leave(session);
      else if (msg.type === 'pvp_status') this.pvp.status(session);
      else if (msg.type === 'pvp_again') this.pvp.again(session);
      else if (msg.type === 'pvp_practice') this.pvp.practice(session, msg);
      else if (msg.type === 'pvp_challenge') this.pvp.calls.challenge(session, msg.target_id, { even: msg.even === true });
      else if (msg.type === 'pvp_challenge_answer') this.pvp.calls.answer(session, msg.id, msg.accept === true);
      else if (msg.type === 'pvp_challenge_cancel') this.pvp.calls.withdraw(session);
      else if (msg.type === 'pvp_prefs') this.pvp.calls.prefs(session, msg);
      // Watching a match, and cheering at it (server/pvpWatch.js).
      else if (msg.type === 'pvp_watch') this.pvp.watch.watch(session, msg);
      else if (msg.type === 'pvp_cheer') this.pvp.watch.cheer(session, msg.team);
      // The Gauntlet: into the next bout, or a run from the start; and the titles won in the coliseums (server/pvpGauntlet.js).
      else if (msg.type === 'pvp_gauntlet') this.pvp.gauntlet.enter(session, { fresh: msg.fresh === true });
      // The Cup: a name put down or taken off, or the answer when it is called (server/pvpCup.js).
      else if (msg.type === 'pvp_cup') this.pvp.cup.ask(session, String(msg.do || ''));
      // A lesson on the sand, or the next one (server/pvpLessons.js).
      else if (msg.type === 'pvp_lesson') this.pvp.lessons.ask(session, msg);
      else if (msg.type === 'pvp_title') this.pvp.gauntlet.wear(session, msg.title ? String(msg.title) : null);
      else if (msg.type === 'pvp_standings') this.pvp.standings(session, msg.board).catch((err) => this.actionError(session, err));
      // Glassfall Vale, the battlefield (server/pvpField.js).
      else if (msg.type === 'bf_queue') this.pvp.field.enqueue(session, msg);
      else if (msg.type === 'bf_drill') this.pvp.field.drill(session, msg);
      else if (msg.type === 'bf_cancel') this.pvp.cancel(session);
      else if (msg.type === 'bf_raise') this.pvp.field.raise(session, String(msg.work || ''));
      else if (msg.type === 'bf_title') this.pvp.field.wear(session, msg.title ? String(msg.title) : null);
      else if (msg.type === 'bf_status') this.pvp.field.status(session);
      else if (msg.type === 'bf_buy') this.pvp.field.buy(session, String(msg.item || '')).catch((err) => this.actionError(session, err));
      else if (msg.type === 'rift_enter') this.enterRift(session).catch((err) => this.actionError(session, err));
      else if (msg.type === 'rift_chest_claim') this.claimRiftChest(session).catch((err) => this.actionError(session, err));
      else if (msg.type === 'rift_leave') this.leaveRift(session);
      else if (msg.type === TYPES.leave) this.drop(session, true);
      // world_ms: the world clock every screen sets its sky (and village folk) by (src/world/worldClock.js).
      else if (msg.type === TYPES.ping) send(session.ws, TYPES.pong, { t: msg.t ?? this.now(), world_ms: this.now() });
    } catch (err) {
      const code = err instanceof ProtocolError ? err.code : 'protocol';
      if (!session.authed) logJoinRefusal('hello', code, err);
      send(session.ws, errorFrame(code, err.message));
      if ((code === 'auth' || code === 'debug') && !session.authed) session.ws.close();
    }
  }

  /** Send one typed frame to a session (used by the Exchange). */
  sendTo(session, type, data) {
    if (session?.ws) send(session.ws, type, data);
  }

  takeResume(hello, ident) {
    if (!hello.resume) return null;
    const slot = this.resume.get(hello.resume);
    if (!slot) return null;
    if (slot.userId !== ident.userId) return null;
    if (this.now() - slot.at > RESUME_MS) {
      this.resume.delete(hello.resume);
      return null;
    }
    this.resume.delete(hello.resume);
    return slot;
  }

  rememberResume(session) {
    if (!session.authed || !session.userId) return;
    const token = session.resume || resumeToken();
    session.resume = token;
    this.resume.set(token, {
      token,
      userId: session.userId,
      id: session.id,
      charId: session.charId || session.userId,
      at: this.now(),
      pose: session.pvpReturnPose
      ? { ...playerView(session), ...session.pvpReturnPose, hp: session.pvpReturnHp ?? session.hp }
      : session.riftReturnPose ? { ...playerView(session), ...session.riftReturnPose } : playerView(session),
    });
    return token;
  }

  async hello(session, msg) {
    const hello = readHello(msg);
    let ident;
    try {
      ident = await identify(hello, this.env, this.verifyToken, this.verifyMembership);
    } catch (err) {
      if (session.helloTimer) clearTimeout(session.helloTimer);
      const code = err instanceof ProtocolError ? err.code : 'auth';
      logJoinRefusal('sign-in', code, err);
      send(session.ws, errorFrame(code, err.message || 'Sign in to hunt online.'));
      session.ws.close();
      return;
    }
    if (session.helloTimer) clearTimeout(session.helloTimer);
    if (session.gone || session.ws.readyState !== WebSocket.OPEN) return;
    session.caps = hello.caps || { queue: false, idle: false };
    const staff = await this.staffLookup.isStaff(ident.userId);
    session.staff = staff;

    const existing = this.byUser.get(ident.userId);
    // A device that was logged out by a newer login reconnects on its own with its old resume token (older game
    // builds always do). That must not kick the newer login: refuse it instead.
    if (hello.resume && this.replaced.has(hello.resume) && existing && existing !== session) {
      send(session.ws, errorFrame('replaced', 'Your hunter signed in from another tab or device.'));
      closeWith(session.ws, CLOSE_POLICY, 'Replaced');
      return;
    }
    if (existing && existing !== session) {
      if (existing.resume) this.replaced.set(existing.resume, this.now());
      // Tell the older socket why it is being closed, so it waits for the hunter instead of reconnecting and
      // kicking this one in turn (two tabs or devices on one account used to bounce each other forever).
      send(existing.ws, errorFrame('replaced', 'Your hunter signed in from another tab or device.'));
      // The same hunter is about to stand here again on the new connection, so their party seat is kept.
      await this.drop(existing, true, true);
    }

    const queued = this.joinQueue.entry(ident.userId);
    if (queued) {
      const previous = this.joinQueue.attach(queued, session, hello, ident);
      if (previous && previous !== session) {
        previous.queued = false;
        previous.gone = true;
        this.conns.remove(previous);
        send(previous.ws, errorFrame('replaced', 'Your hunter signed in from another tab or device.'));
        closeWith(previous.ws, CLOSE_POLICY, 'Replaced');
      }
      if (staff || this.joinQueue.hasRoom(this.players)) {
        this.joinQueue.remove(queued);
        if (!staff) this.joinQueue.reserve(ident.userId);
        if (session.caps.queue) send(session.ws, TYPES.queue_admitted, {});
        try {
          await this.admit(session, hello, ident);
        } finally {
          this.joinQueue.release(ident.userId);
        }
        this.joinQueue.flushStatuses();
        return;
      }
      this.joinQueue.pushStatus(queued, true);
      this.warnLegacyQueue(session);
      return;
    }

    if (!staff && !this.joinQueue.hasRoom(this.players)) {
      const row = this.joinQueue.enqueue(session, hello, ident);
      this.joinQueue.pushStatus(row, true);
      this.warnLegacyQueue(session);
      return;
    }

    if (!staff) this.joinQueue.reserve(ident.userId);
    try {
      await this.admit(session, hello, ident);
    } finally {
      this.joinQueue.release(ident.userId);
    }
    if (!session.authed && !session.queued && !session.gone) void this.tryAdmit();
  }

  async admit(session, hello, ident) {
    if (session.gone || session.ws.readyState !== WebSocket.OPEN) return;
    session.queued = false;
    const slot = this.takeResume(hello, ident);

    let row = null;
    let charId = ident.userId;
    if (this.persist) {
      try {
        // A replacement socket must observe the last accepted pose, even when
        // the previous socket's disconnect write was still in flight.
        // MG-SEC-11: list then create with the account UUID (never a hashed record id).
        await this.persist.flush?.(ident.userId);
        await this.hirelings.settled(ident.userId);
        const listed = await this.persist.listCharacters(ident.userId);
        const storedName = slot?.pose?.name;
        const match = listed.find((c) => {
          if (slot?.charId && c.userId === slot.charId) return true;
          return characterKey(c.name) === characterKey(storedName || ident.name);
        });
        if (match) {
          charId = match.userId;
          await this.persist.flush?.(charId);
          row = await this.persist.loadCharacter(charId) || match;
        } else if (!slot) {
          row = await this.createJoining(ident, hello);
          charId = row.userId;
        }
        // Resume never creates from hello.name: load the resume slot / listed row instead.
      } catch (err) {
        const mapped = protocolCreateError(err);
        if (mapped) {
          logJoinRefusal('create', mapped.code, err);
          send(session.ws, errorFrame(mapped.code, mapped.message));
          session.ws.close();
          return;
        }
        if (!slot) {
          logJoinRefusal('load', 'persist', err);
          send(session.ws, errorFrame('persist', err.message || 'Could not load your hunter.'));
          session.ws.close();
          return;
        }
      }
    }
    if (session.gone || session.ws.readyState !== WebSocket.OPEN) return;

    const pose = slot?.pose || spawnPoseFromRow(row, hello);
    session.id = slot?.id || `u_${ident.userId}`;
    session.userId = ident.userId;
    session.charId = charId;
    const savedOffshore = inFishingCharter(row?.state?.hunter?.x, row?.state?.hunter?.z);
    session.charterActive = savedOffshore && row?.state?.hunter?.charter === true;
    if (session.charterActive && !inFishingCharter(pose.x, pose.z)) {
      const { x, y, z, yaw } = row.state.hunter;
      Object.assign(pose, { x, y, z, yaw, zone: 'cave' });
    } else if (!session.charterActive && inFishingCharter(pose.x, pose.z)) {
      Object.assign(pose, CHARTER.return, { y: CHARTER.shoreY, zone: CHARTER.village });
    }
    const spawnZone = session.charterActive ? 'cave' : pose.zone || zoneAt(pose.x, pose.z);
    if (!slot && this.zoneIsFull(spawnZone, session.id, pose)) {
      this.rejectZoneFull(session, spawnZone);
      session.ws.close();
      return;
    }
    session.guest = false;
    session.authed = true;
    session.queued = false;
    session.resumed = !!slot;
    session.lastInput = this.now();
    session.idleWarned = false;
    session.interest = new Map();
    session.lastOnline = -1;
    const appear = appearanceFromState(row?.state);
    const gear = row ? appear : { look: pose.look, armor: pose.armor || {}, weapon: pose.weapon ?? null, held: pose.held || 'blade' };
    Object.assign(session, {
      name: (slot ? (row?.name || slot.pose?.name) : (row?.name || ident.name)) || pose.name,
      x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw,
      move: pose.move ?? 0, anim: pose.anim ?? 0,
      held: gear.held || 'blade',
      weapon: gear.weapon ?? null,
      ...Object.fromEntries(GEAR_XP_STATS.map(stat => [stat + 'Xp', Number(row?.state?.xp?.[stat]) || 0])),
      sheath: pose.sheath ?? null,
      look: gear.look,
      armor: gear.armor || {},
      zone: spawnZone,
      hp: pose.hp ?? 20,
      pvpRating: Number(row?.state?.pvp?.rating) || 1000,
      pvpWins: Number(row?.state?.pvp?.wins) || 0,
      pvpLosses: Number(row?.state?.pvp?.losses) || 0,
      pvpLog: normalizePvpLog(row?.state?.pvp?.log),
      pvpField: normalizeFieldRecord(row?.state?.pvp?.field),
      pvpGauntlet: normalizeGauntlet(row?.state?.pvp?.gauntlet),
      pvpCup: normalizeCup(row?.state?.pvp?.cup),
      pvpLessons: normalizeLessons(row?.state?.pvp?.lessons),
      finderGroups: normalizeGroups(row?.state?.pvp?.groups),
      pvpTitle: titleEarned(row?.state?.pvp?.gauntlet?.title, row?.state?.pvp) ? row.state.pvp.gauntlet.title : null,
      riftClearAt: Number(row?.state?.riftClearAt) || 0,
      movedAt: 0,
    });
    this.hirelings.load(session, row);
    await this.refreshAppearance(session);
    if (session.gone || session.ws.readyState !== WebSocket.OPEN) return;
    this.players.set(session.id, session);
    this.byUser.set(ident.userId, session);
    // A fighter whose connection was lost takes up their place in the match again (server/pvp.js).
    const seated = !!this.pvp.rejoin?.(session);
    const token = this.rememberResume(session);
    const home = session.pvpReturnPose || session;

    session.maxHp = session.maxHp ?? 20;
    // A hunter who closed the game while fainted used to load at 0 health in the field and could not stand up.
    if (!slot && !seated && (session.hp ?? 20) <= 0) {
      const dock = session.charterActive;
      session.x = dock ? CHARTER.return.x : TOWN_RETURN.x;
      session.z = dock ? CHARTER.return.z : TOWN_RETURN.z;
      session.y = dock ? CHARTER.shoreY : (session.y || 3.2);
      session.hp = session.maxHp || 20;
      session.zone = dock ? CHARTER.village : 'Oakhollow';
      session.charterActive = false;
    }
    send(session.ws, TYPES.welcome, {
      protocol: PROTOCOL,
      tickHz: TICK_HZ,
      aoi: this.aoi,
      aoiNear: this.aoiNear,
      farHz: this.farHz,
      zoneCap: this.zoneCap,
      resumeToken: token,
      resumed: !!slot,
      you: { id: session.id, name: session.name, guest: false, user_id: ident.userId,
        hires: session.hires, pvp_rating: session.pvpRating, pvp_wins: session.pvpWins, pvp_losses: session.pvpLosses, pvp_log: session.pvpLog, pvp_field: session.pvpField, pvp_gauntlet: session.pvpGauntlet, pvp_cup: session.pvpCup, pvp_lessons: session.pvpLessons, finder_groups: session.finderGroups },
      pose: { x: home.x, y: home.y, z: home.z, yaw: home.yaw, zone: home.zone },
      // The match they are still in: told of at once, after the snapshot (pvp_match_start).
      pvp_seat: seated ? session.pvpMatchId : null,
      features: ident.guest ? ['party'] : this.social.features,
      logout_position: true,
      market_dual_prices: true,
      market_crypto: this.market.cryptoReady(),
      pvp_duels: true,
      pvp_practice: true,
      pvp_gauntlet: true,
      pvp_cup: true,
      pvp_craft: true,
      pvp_lessons: true,
      /** Champions take the places nobody signs up for, after a while (src/data/standIns.js). */
      pvp_fill: true,
      pvp_watch: true,
      group_finder: true,
      /** Champions fill the empty places of a group, and World 1 follows it through its instance (server/finderRuns.js). */
      finder_runs: true,
      /** ... keeps what they have cleared, tells of an instance beforehand, and lets a group go on together (server/finderBoard.js). */
      finder_records: true,
      /** ... and lets its hunters mark a foe for the whole group. */
      finder_marks: true,
      /** ... and has a skill for each role, and hunters who help each other up. */
      finder_roles: true,
      /** ... and hunters bring those they have hired at the tavern (server/hirelings.js). */
      hirelings: true,
      pvp_seat_ms: this.pvp.seatMs,
      world_ms: this.now(),
      resources: this.resourceEdits,
      portals: this.portalEdits,
    });
    this.sendSnapshot(session);
    this.pvp.resume?.(session);
    if (row?.state) {
      // join: the client squares its purse with this record once, on arrival (src/main.js syncServerRewardState).
      send(session.ws, 'reward_snapshot', {
        join: true,
        gold: Number(row.state.gold ?? row.gold) || 0,
        xp: row.state.xp || {},
        goods: row.state.goods || {},
        materials: row.state.materials || {},
        crafted: row.state.crafted || {},
        riftClearAt: Number(row.state.riftClearAt) || 0,
      });
    }
    this.dirty.add(session.id);
    await this.social.onJoin(session, { claim: hello.party });
    if (!session.gone && !ident.guest) this.finder.resume(session);
  }

  /**
   * Transitional: clients that do not advertise `caps: ['queue']` still get the join-time
   * `error` `zone_full` the live Gate-is-full / retry card already understands.
   * TODO: remove warnLegacyQueue once that client is live everywhere.
   */
  warnLegacyQueue(session) {
    if (session?.caps?.queue) return;
    const cap = this.joinQueue.maxPlayers;
    send(session.ws, errorFrame('zone_full', `World 1 is full (${cap} hunters).`));
  }

  leaveJoinQueue(session) {
    const row = this.joinQueue.leave(session.userId);
    session.queued = false;
    session.gone = true;
    if (session.ws.readyState === WebSocket.OPEN) session.ws.close();
    if (row) this.joinQueue.flushStatuses();
  }

  async tryAdmit() {
    if (this._admitting) {
      this._admitAgain = true;
      return;
    }
    this._admitting = true;
    try {
      do {
        this._admitAgain = false;
        this.joinQueue.expire(this.now());
        while (this.joinQueue.hasRoom(this.players)) {
          const row = this.joinQueue.takeHeadIfReady();
          if (!row?.session) break;
          const session = row.session;
          const ident = row.ident;
          if (session.gone || session.ws.readyState !== WebSocket.OPEN) continue;
          if (!session.staff) this.joinQueue.reserve(ident.userId);
          session.queued = false;
          send(session.ws, TYPES.queue_admitted, {});
          try {
            await this.admit(session, row.hello, ident);
          } finally {
            this.joinQueue.release(ident.userId);
          }
          this.joinQueue.flushStatuses();
        }
      } while (this._admitAgain);
    } finally {
      this._admitting = false;
    }
  }

  nearbyPlayers(session) {
    const out = [];
    for (const p of this.players.values()) {
      if (p.id === session.id) continue;
      if (inAoi(session, p, this.aoi)) out.push(p);
    }
    // The Colosseum's own champions (server/pvpChampions.js), and whoever stands in for a fighter who is away, are seen like anybody else in a match.
    if (session.pvpMatchId) out.push(...this.pvp.company(session));
    for (const c of this.runs.company()) if (inAoi(session, c, this.aoi)) out.push(c);
    return out;
  }

  /** What a hunter's or a champion's plain blow comes to with the weapon they hold, before anything is taken off it. */
  blowOf(player, combo) {
    const item = worldCombatItem(player);
    const base = Number(item?.dmg) || 8;
    const strength = strengthMultiplier(levelForXp(player.strengthXp || 0, 'strength'));
    if (item?.kind === 'melee') return rollMeleeDamage(item, combo, { melee: strength }, this.combatRandom);
    return { damage: Math.round(base * (0.9 + this.combatRandom() * 0.25)), crit: false };
  }

  /** Whether what a monster is winding up to, or has begun, falls on a place. */
  dangerAt(monster, x, z) {
    const state = String(monster.state || '');
    const sp = BOSS_SPECIALS[monster.type];
    if (sp && monster.special && (state === `${sp.name}wind` || (state === sp.name && monster.special.left))) {
      return (monster.special.left || sp.marks(monster.special)).some((k) => inMark(k, x, z));
    }
    if (monster.areaKit && state.endsWith('wind') && monster.areaKit.skills[state.slice(0, -4)]) {
      return monster.areaKit.hits(state.slice(0, -4), monster.x, monster.z, monster.skillYaw ?? monster.yaw, x, z);
    }
    if (monster.mire?.length && inQuagmawPool(monster.mire, x, z)) return true;
    return (monster.spikes?.falling || []).some((s) => underSpike(s, x, monster.y, z, monster.y));
  }

  /** Whatever this hunter's game was moving is the world's again. */
  letGo(session) {
    for (const monster of this.monsters) if (monster.controllerId === session.id) monster.controllerId = null;
  }

  /** Whose the instance is that a hunter has come into (`den_copy`), and why, if they were in there already. */
  tellCopy(session, why = '') {
    const copy = this.dens.of(session.id);
    // Their screen still shows the Gate (src/ui/entering.js): nothing in there notices or hurts them until they can see it.
    // Not again and again, or stepping in and out would be a way never to be hurt.
    if (copy && !why && !(this.now() - session.arrivedAt < ARRIVE_AGAIN_MS)) {
      session.arrivedAt = this.now();
      session.arrivingUntil = session.arrivedAt + ARRIVE_MS;
    }
    if (copy) this._send(session.ws, 'den_copy', { instance: copy.inst.id, party: !!this.social.parties?.partyOf?.(session.id) || !!copy.run, ...(why ? { why } : {}) });
  }

  nearbyMonsters(session) {
    return this.monsters.filter((m) => inAoi(session, m, this.aoi));
  }

  nearbyNodes(session) {
    return this.nodes.filter((n) => inAoi(session, n, this.aoi));
  }

  entitiesPayload(session) {
    for (const monster of this.nearbyMonsters(session)) {
      if (!monster.controllerId && !monster.dead && inAoi(session, monster, (monster.aggro || 12) + 14)) monster.controllerId = session.id;
    }
    return {
      monsters: this.nearbyMonsters(session).map((m) => monsterView(m, this.now())),
      nodes: this.nearbyNodes(session).map(nodeView),
      fires: this.nearbyFires(session).map((f) => fireView(f, this.now())),
    };
  }

  /**
   * Create the joining hunter's World 1 row. When the account is out of slots, World 1 rows whose hunters are no
   * longer on the account's saved roster are retired (kept whole, just not counted) and the create is tried once
   * more: deleting a hunter from the camp frees its World 1 slot, and the player is never stuck with a slot they
   * cannot see. A hunter restored to the roster later gets its row back through create_character's slot check.
   */
  async createJoining(ident, hello) {
    const create = () => this.persist.createCharacter(ident.userId, ident.name, {
      look: hello.look,
      class: hello.look?.cls || null,
    });
    try {
      return await create();
    } catch (err) {
      if (err?.code !== 'slot_limit' || !(await this.retireOrphanHunters(ident))) throw err;
      return create();
    }
  }

  /** Retire this account's World 1 rows that are not on its cloud roster. Resolves to how many were retired. */
  async retireOrphanHunters(ident) {
    const adapter = this.persist?.adapter;
    if (!adapter?.loadRoster || !this.persist.retireCharacters) return 0;
    try {
      const roster = await adapter.loadRoster(ident.userId);
      // No readable roster: nothing can be called an orphan, so nothing is touched.
      if (!Array.isArray(roster?.chars)) return 0;
      const keep = roster.chars.map((c) => String(c?.name || '')).filter(Boolean);
      keep.push(String(ident.name || ''));
      // A hunter of this account that is in the world right now always keeps its row.
      for (const other of this.players.values()) {
        if (other?.userId === ident.userId && other.authed && other.name) keep.push(String(other.name));
      }
      const retired = await this.persist.retireCharacters(ident.userId, keep);
      if (retired.length) console.info(`World 1 freed ${retired.length} slot(s) held by hunters no longer on the roster`);
      return retired.length;
    } catch (err) {
      console.warn('retire orphan hunters', err?.message || err);
      return 0;
    }
  }

  async refreshAppearance(session) {
    const adapter = this.persist?.adapter;
    if (!adapter?.loadRoster || session.appearancePending) return;
    session.appearancePending = true;
    session.appearanceCheckedAt = this.now();
    try {
      const roster = await adapter.loadRoster(session.userId);
      const visual = rosterAppearance(roster, session.name);
      if (visual && !session.gone) {
        session.rosterVisual = visual;
        const selected = roster?.chars?.find((char) => String(char.name).toLowerCase() === String(session.name).toLowerCase());
        const hunt = selected.hunt;
        const loadout = cleanGear(hunt);
        session.combatWeapon = loadout.weapon;
        session.combatArmor = loadout.armor;
        // Silver and gold upgrades from the account save: each step on worn armor is 1% to evade a monster's blow.
        session.combatUpgrades = normalizeUpgrades(hunt?.upgrades);
        // The saved World 1 record follows the hunter's own save: what they wear and how they look. A live gear
        // report (gearReport) is newer than the account save, so once one has come it wins.
        if (!session.gear) {
          session.weapon = loadout.weapon;
          session.armor = { ...loadout.armor };
        }
        if (visual.look) session.look = visual.look;
        session.skillsLearned = learnedSkills(selected?.hunt?.skills);
        // The hunter's saved class: a Rogue's backstab is allowed a larger hit, and their stealth hides them.
        session.classId = CLASSES[selected?.hunt?.skills?.classId] ? selected.hunt.skills.classId : null;
        // Which of Strength, Attack and Defense the hunter's kills train (split evenly).
        session.trainFocus = normalizeFocus(selected?.hunt?.trainFocus);
        // The roster includes locally trained XP. Do not roll back XP already awarded by World 1.
        for (const stat of GEAR_XP_STATS) {
          const xp = Number(hunt.xp?.[stat]);
          const key = stat + 'Xp';
          if (Number.isFinite(xp) && xp > (session[key] || 0)) session[key] = xp;
        }
        refreshDefense(session, hunt);
      }
    } catch (err) {
      console.warn('roster appearance', err?.message || err);
    } finally {
      session.appearancePending = false;
    }
  }


  /** The hunter's own report of what they wear, kept so another hunter can inspect it. Ids are checked against the catalog. */
  gearReport(session, msg) {
    if (!session.authed || session.gone || session.hp <= 0) return;
    if (this.now() - (session.gearAt || 0) < 400) return;
    session.gearAt = this.now();
    session.gear = cleanGear(msg);
    // The saved World 1 record keeps what the hunter wears now, so a later join shows it from the first frame.
    session.weapon = session.gear.weapon;
    session.armor = { ...session.gear.armor };
    // The same report dresses the hunter on everyone else's screen at once. The saved roster the server
    // otherwise reads can be far behind (the account save is slow, and stops entirely on a save conflict).
    const cls = typeof msg.cls === 'string' && CLASSES[msg.cls] ? msg.cls : null;
    const known = gearAppearance(session.gear);
    const newer = unknownLooks(msg);
    const next = { armor: { ...known.armor, ...newer.armor }, held: newer.held ?? known.held, cls };
    // The enchantments worn, so every screen draws the same aura round the weapon and the body. Looks only.
    const ench = cleanWornEnchants(msg.ench);
    if (ench) next.ench = ench;
    // Skills and talents held, so another screen plays this hunter's casts at the same size and length.
    if (Array.isArray(msg.tal)) session.liveTalents = cleanTalents(msg.tal);
    if (JSON.stringify(next) !== JSON.stringify(session.liveVisual || null)) {
      session.liveVisual = next;
      this.dirty.add(session.id);
    }
  }

  /** An action may reach a new observer before the next pose tick. Introduce its actor first,
   * using the same visibility rules and patch baseline as the movement stream. */
  shareAction(session, type, data) {
    for (const observer of this.players.values()) {
      if (observer.id === session.id || observer.gone || !inAoi(observer, session, this.aoi)) continue;
      observer.interest ||= new Map();
      if (!observer.interest.has(session.id)) {
        const first = quantizedPlayer(session);
        this._send(observer.ws, TYPES.delta, { upsert: [first], remove: [] });
        observer.interest.set(session.id, first);
      }
      this._send(observer.ws, type, data);
    }
  }

  /**
   * One weapon swing or shot, told to everyone nearby the moment it starts. Looks only: the blow itself is
   * settled by the attack messages. Poses arrive a few times a second, so a quick swing read from them alone
   * can be cut short or missed; this lets every screen play the whole swing at its real speed.
   */
  relaySwing(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || session.pvpDead || session.hp <= 0) return;
    const now = this.now();
    if (now - (session.swingAt || 0) < 60) return;
    session.swingAt = now;
    const combo = Math.min(2, Math.max(0, Math.round(Number(msg.combo) || 0)));
    const dur = Math.min(4, Math.max(0.05, Number(msg.dur) || 0.4));
    const held = visualOf(session).held || 'blade';
    // The swing's number: its sparks roll the dice of this hunter and this number on every screen. Looks only.
    const n = fxSeqOf(msg.n);
    this.shareAction(session, 'swing', { caster_id: session.id, combo, dur, held, yaw: actionYaw(session, msg), ...(n != null ? { n } : {}), ...(msg.pierce === true ? { pierce: true } : {}) });
  }

  /**
   * A level-up or a fish coming off the fire, told to everyone nearby so they see the burst or the puff on the
   * hunter. Looks only: levels and cooking stay with the hunter's own save.
   */
  relayGatherFx(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || session.hp <= 0) return;
    const k = msg.k === 'lvl' || msg.k === 'cook' ? msg.k : null;
    const id = typeof msg.id === 'string' ? msg.id : '';
    if (!k || (k === 'lvl' ? !LEVEL_SKILLS[id] : !GOODS[id])) return;
    const now = this.now();
    if (!session.gatherFxAt) session.gatherFxAt = {};
    if (now - (session.gatherFxAt[k] || 0) < GATHER_FX_GAP_MS[k]) return;
    session.gatherFxAt[k] = now;
    const out = { caster_id: session.id, k, id };
    if (k === 'cook') out.b = msg.b ? 1 : 0;
    this.shareAction(session, 'gather_fx', out);
  }

  /**
   * A campfire a hunter lit. World 1 keeps it until its wood burns out, so everyone nearby, and anyone who comes
   * by later, sees the same fire. Looks only (cooking is the hunter's own); checked for place, wood and number.
   */
  lightFire(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || session.hp <= 0) return;
    const tree = TREES[msg.tree];
    const x = Number(msg.x);
    const y = Number(msg.y);
    const z = Number(msg.z);
    if (!tree || ![x, y, z].every(Number.isFinite)) return;
    if (Math.hypot(x - (session.x ?? 0), z - (session.z ?? 0)) > FIRE_REACH || Math.abs(y - (session.y ?? 0)) > FIRE_REACH) return;
    const now = this.now();
    if (now - (session.fireAt || 0) < FIRE_GAP_MS) return;
    this.expireFires(now);
    if (this.fires.length >= FIRES_MAX || this.fires.filter((f) => f.owner === session.id).length >= FIRES_EACH) return;
    session.fireAt = now;
    const rot = Number(msg.rot);
    const burn = Math.min(600, Math.max(1, Number(tree.burn) || 30));
    this.fires.push({
      id: `fire${++this.fireSeq}`, owner: session.id, tree: tree.id, x, y, z, zone: session.zone,
      riftRunId: session.zone === 'rift' ? (session.riftRunId || null) : null,
      denCopy: session.denCopy || null,
      rot: Number.isFinite(rot) ? ((rot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) : 0,
      lit: now, until: now + burn * 1000,
    });
    this.firesDirty = true;
  }

  expireFires(now) {
    const keep = this.fires.filter((f) => f.until > now);
    if (keep.length !== this.fires.length) {
      this.fires = keep;
      this.firesDirty = true;
    }
  }

  nearbyFires(session) {
    return this.fires.filter((f) => inAoi(session, f, this.aoi));
  }

  /** Another hunter's equipment (never their stats), for the inspect window. */
  inspect(session, msg) {
    if (!session.authed || session.gone) return;
    if (session.hp <= 0) {
      send(session.ws, 'inspect_result', { ok: false, message: 'You cannot look that over while defeated.' });
      return;
    }
    if (this.now() - (session.inspectAt || 0) < 700) return;
    session.inspectAt = this.now();
    const target = this.players.get(String(msg.target_id || ''));
    if (!target || target.gone || target.guest || !sameActivityArea(session.zone, target.zone) || !sameRiftRun(session, target)) {
      send(session.ws, 'inspect_result', { ok: false, message: 'That hunter is not around.' });
      return;
    }
    const gear = target.gear || { weapon: gearById(target.weapon)?.type === 'weapon' ? target.weapon : null, armor: {} };
    send(session.ws, 'inspect_result', {
      ok: true,
      id: target.id,
      name: target.name,
      look: target.rosterVisual?.look ?? target.look ?? null,
      gear,
      // Their standing in the Colosseum, which the standings show everyone too.
      pvp: { rating: Number(target.pvpRating) || 1000, wins: target.pvpWins | 0, losses: target.pvpLosses | 0 },
    });
  }

  /** A heal cast on another hunter. The hunter being healed applies it to their own health; the server checks who, how far and how often. */
  healTarget(session, msg) {
    if (!session.authed || session.gone) return;
    const target = this.players.get(String(msg.target_id || '')) || this.runs.champion(String(msg.target_id || ''));
    if (!target || target.gone || target.id === session.id || target.guest || (target.champion && target.hp <= 0)) return;
    const now = this.now();
    if (now - (session.healAt || 0) < HEAL_GAP_MS) return;
    if (Math.hypot((target.x || 0) - (session.x || 0), (target.z || 0) - (session.z || 0)) > HEAL_RANGE) return;
    if (!sameActivityArea(session.zone, target.zone) || !sameRiftRun(session, target)) return;
    // In the Colosseum World 1 alone mends anybody (server/pvpSkills.js).
    if (session.pvpMatchId || target.pvpMatchId) return;
    // The healer of a group mends more (ROLE_EFFECTS in src/data/groupFinder.js).
    const amount = Math.max(1, Math.min(healCap(target.maxHp), Math.round((Number(msg.amount) || 0) * (1 + this.runs.mendOf(session.id)))));
    session.healAt = now;
    this.runs.mended(session, target, amount);
    if (target.champion) {
      target.hp = Math.min(target.maxHp, target.hp + amount);
      this.dirty.add(target.id);
      return;
    }
    send(target.ws, 'healed', { from_id: session.id, from_name: session.name, amount });
  }

  async charterTravel(session, returning) {
    if (session.guest || !session.userId || !this.persist) throw new ProtocolError('auth', 'Sign in to book a World 1 charter.');
    if (session.charterBusy || session.riftRunId || session.pvpMatchId || session.hp <= 0) throw new ProtocolError('charter', 'You cannot sail right now.');
    const dock = returning ? CHARTER.returnCaptain : CHARTER.captain;
    if (Boolean(session.charterActive) !== returning || Math.hypot(session.x - dock.x, session.z - dock.z) > 6) {
      throw new ProtocolError('charter', 'Talk to Captain Mera to board the charter.');
    }
    const destination = returning ? CHARTER.return : CHARTER.spawn;
    const zone = returning ? CHARTER.village : 'cave';
    if (this.zoneIsFull(zone, session.id)) throw new ProtocolError('charter', 'The destination is full. Try again shortly.');
    const pose = { ...destination, y: returning ? CHARTER.shoreY : CHARTER.deckY,
      yaw: session.yaw, hp: session.hp, realm: returning ? 'over' : 'cave', charter: !returning };
    session.charterOnDeck = false;
    session.charterBusy = true;
    try {
      await this.persist.charterTravel(session.charId || session.userId, pose, returning ? 0 : CHARTER.fare);
      Object.assign(session, pose, { zone, charterActive: !returning, move: 0, anim: 0,
        charterArriveAt: this.now() + CHARTER.crossingSeconds * 1000 });
      this.dirty.add(session.id);
      this.sendSnapshot(session);
    } finally {
      session.charterBusy = false;
    }
  }

  /** The fishing supplies stall at Windward Haven sells a tool: World 1 takes the gold and records the tool in one save. */
  /** The hunter who hired one, wherever they are now; null when they are not in the world. */
  ownerOf(c) {
    const run = this.runs.runOf(c.id);
    const p = run?.people.find((x) => x.key === c.owner);
    return p ? this.players.get(p.id) || null : null;
  }

  async tackleBuy(session, msg) {
    if (session.guest || !session.userId || !this.persist?.buyTool) throw new ProtocolError('auth', 'Sign in to buy fishing tools in World 1.');
    const tool = String(msg.tool || '');
    const price = tacklePrice(tool);
    if (price === null) throw new ProtocolError('tackle', 'The stall does not sell that.');
    if (session.tackleBusy || session.charterBusy || session.riftRunId || session.pvpMatchId || session.hp <= 0) throw new ProtocolError('tackle', 'You cannot buy that right now.');
    if (session.charterActive || Math.hypot(session.x - TACKLE_SHOP.x, session.z - TACKLE_SHOP.z) > TACKLE_SHOP.reach) {
      throw new ProtocolError('tackle', `Speak to ${TACKLE_SHOP.keeper} at Windward Haven to buy that.`);
    }
    session.tackleBusy = true;
    try {
      // In line behind the purse updates sent just before it, so gold earned a moment ago counts.
      return await this.market.serial(() => this.persist.buyTool(session.charId || session.userId, tool, price));
    } finally {
      session.tackleBusy = false;
    }
  }

  move(session, msg) {
    if (session.charterBusy || this.now() < (session.charterArriveAt || 0)) return;
    if (session.pvpMatchId && session.pvpDead) { session.move = 0; return; }
    if (!session.limiter.allowMove()) {
      send(session.ws, errorFrame('rate', 'Slow down.'));
      return;
    }
    const next = readMove(msg);
    const aboard = inFishingCharter(next.x, next.z);
    // The Teleportation Tome, and standing up in Oakhollow after a faint, carry a hunter off the boat. Only one whose
    // own screen has shown them on deck: steps sent from the docks before the crossing ended are not a way back.
    const ashore = !aboard && session.charterActive && session.charterOnDeck && isPortalLanding(next.x, next.z);
    if (aboard !== Boolean(session.charterActive) && !ashore) {
      send(session.ws, errorFrame('charter', 'Use Captain Mera to travel between the harbor and the fishing grounds.'));
      return;
    }
    if (aboard) {
      next.zone = 'cave';
      session.charterOnDeck = true;
    }
    // A hunter who fell stands up again where their group rests.
    const toRest = session.hp <= 0 && next.hp > 0 && this.runs.restsAt(session, next.x, next.z);
    const result = applyMove(session, next, this.now(), toRest);
    if (result.teleport) {
      // Steps sent before their screen heard that they are in the Colosseum, or home from it.
      if (this.now() - (session.pvpPlacedAt ?? -Infinity) < 5000) return;
      send(session.ws, errorFrame('teleport', 'That move was too far.'));
      return;
    }
    if (session.pvpMatchId) {
      const held = this.pvp.step(session, result.pose, next);
      if (held) {
        send(session.ws, errorFrame(held, 'Stay inside the Colosseum.'));
        // Put their screen back where World 1 has them, or every step after this one would be refused too.
        this._send(session.ws, 'pvp_pose', { x: session.x, y: session.y, z: session.z });
        return;
      }
    }
    const prevZone = session.zone;
    const prevHp = session.hp;
    const prevX = session.x, prevY = session.y, prevZ = session.z, prevYaw = session.yaw;
    const prevAct = session.act;
    Object.assign(session, result.pose);
    this.noteRoll(session, prevAct, session.act);
    // A fainted hunter stays down. The only raise the server accepts is standing up at a
    // portal, the Oakhollow return or where their group rests, which is how the client respawns. Potions still raise
    // a living hunter, and a fresh monster hit still cannot be overwritten upward.
    const reported = next.hp;
    const rising = reported != null && reported > (session.hp ?? 0);
    const freshHit = this.now() - (session.lastMonsterHitAt || 0) < 1200 && rising;
    const defeated = (session.hp ?? 1) <= 0;
    const stoodUp = defeated && rising && (isPortalLanding(result.pose.x, result.pose.z) || toRest);
    if (!session.pvpMatchId && reported != null && !freshHit && !(defeated && rising && !stoodUp)) session.hp = reported;
    // The sand has its own count of health (on even footing it is not even the hunter's own): nothing told meanwhile changes it.
    if (next.maxHp != null && !session.pvpMatchId) session.maxHp = next.maxHp;
    if (session.pvpMatchId) session.zone = prevZone;
    else if (!next.zone || next.zone === 'Oakhollow' || next.zone === prevZone) {
      session.zone = zoneAt(session.x, session.z, session.zone === 'cave' ? 'cave' : 'over');
    }
    if (ashore) session.zone = zoneAt(session.x, session.z, 'over');
    if (session.zone !== prevZone && this.zoneIsFull(session.zone, session.id, session)) {
      this.rejectZoneFull(session, session.zone);
      session.x = prevX;
      session.y = prevY;
      session.z = prevZ;
      session.yaw = prevYaw;
      session.zone = prevZone;
      return;
    }
    if (ashore) {
      session.charterActive = false;
      session.charterOnDeck = false;
    }
    if (this.now() - (session.appearanceCheckedAt || 0) >= 5000) void this.refreshAppearance(session);
    this.dirty.add(session.id);
    const zoneChanged = session.zone !== prevZone;
    if (zoneChanged) {
      this.letGo(session);
      this.sendSnapshot(session);
    }
    // Display-only party telemetry, excluded from skill costs and persistence.
    session.partySpiritRatio = next.spiritRatio;
    this.social.onZone(session, prevZone);
    this.social.onHp(session, prevHp);
    this.social.onPose?.(session);
    this.persistPose(session);
  }

  moveMonster(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || !session.userId || session.guest) return;
    const t = this.now();
    const monster = this.monsters.find((entry) => entry.id === String(msg.id || ''));
    if (!monster || monster.dead || monster.hp <= 0 || !inAoi(session, monster, (monster.aggro || 12) + 14)) return;
    const controller = this.players.get(monster.controllerId);
    if (controller && controller !== session && inAoi(controller, monster, (monster.aggro || 12) + 14)
        && t - (monster.lastMoveAt || 0) < 1200) return;
    const x = Number(msg.x), y = Number(msg.y), z = Number(msg.z), yaw = Number(msg.yaw);
    if (![x, y, z, yaw].every(Number.isFinite)) return;
    if (monster.lastMoveAt && t - monster.lastMoveAt < 120) return;
    const dt = monster.lastMoveAt ? Math.max(0.12, Math.min(0.6, (t - monster.lastMoveAt) / 1000)) : 0.25;
    const maxStep = (monster.speed || 2.8) * dt + 0.9;
    if (Math.hypot(x - monster.x, z - monster.z) > maxStep) return;
    if (Math.hypot(x - monster.homeX, z - monster.homeZ) > 36) return;
    if (monster.rift && (x < 1600 || x >= 1636 || z < 800 || z >= 836)) return;
    // Casindora's instances: a controlled step still has to be open floor, not a wall, lake or lava.
    if (casDenStep(monster.homeX, monster.homeZ, x, z) === false) return;
    // The Darksycle Den and the Drowned Grotto: no step into the cave wall or the water.
    const denFloor = denFloorStep(monster.type, monster.homeX, monster.homeZ, x, z);
    if (denFloor === null) return;
    if (Math.hypot(x - session.x, z - session.z) > (monster.aggro || 12) + 14) {
      if (monster.controllerId === session.id) monster.controllerId = null;
      return;
    }
    if (Math.abs(y - monster.y) > 3) return;
    monster.controllerId = session.id;
    monster.lastMoveAt = t;
    monster.x = x;
    const stood = casDenCell(x, z);
    monster.y = stood ? stood.floor : denFloor ?? y;
    monster.z = z;
    monster.yaw = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (typeof msg.state === 'string' && /^[a-z][a-z0-9_]{0,23}$/.test(msg.state)) monster.state = msg.state;
    for (const player of this.players.values()) {
      if (inAoi(player, monster, this.aoi)) {
        this._send(player.ws, 'monster_state', {
          id: monster.id, hp: monster.hp, alive: true, controller_id: monster.controllerId || null,
          x: monster.x, y: monster.y, z: monster.z, yaw: monster.yaw, state: monster.state,
        });
      }
    }
  }

  /**
   * A hunter stunned or slowed a shared monster with a skill. Bounded: only a nearby living
   * monster in the hunter's area, a stun of at most MAX_STUN_S and a slow of at most MAX_SLOW_S
   * that never takes the monster below a third of its speed.
   */
  /** Cosmetic relay only. Monster damage and health remain authoritative. */
  relaySkillCast(session, msg) {
    if (session.hp <= 0) return;
    const id = typeof msg.skill === 'string' ? msg.skill : '';
    const skill = SKILLS[id];
    // Looks only: the cast is shown to others, never applied. The saved roster's skill list can be stale, so a
    // skill of the hunter's own class is shown even when the roster has not caught up with a trainer visit.
    const cls = session.liveVisual?.cls || session.rosterVisual?.look?.cls || null;
    const known = session.skillsLearned?.[id] || (cls && skill?.classId === cls);
    if (!skill || skill.kind === 'passive' || !known) return;
    // Only clear spam is dropped, never a cast the hunter really made. Haste and talents bring a cooldown down to
    // 0.42 of its listed length at most (src/systems/skillcast.js castSkill), and two real casts can arrive
    // together after a stall, so each skill keeps a small bucket: three casts at once, refilled a little faster
    // than the quickest real recovery.
    if (!session.skillFxAt) session.skillFxAt = new Map();
    let bucket = session.skillFxAt.get(id);
    if (!bucket) {
      const every = Math.max(0.2, (Number(skill.cd) || 1) * 0.42 * 0.8);
      bucket = createBucket(1 / every, 3, this.now);
      session.skillFxAt.set(id, bucket);
    }
    if (!bucket.take()) return;
    const tal = session.liveTalents || [];
    // The cast's number: its effects roll the dice of this hunter and this number on every screen. Looks only.
    const n = fxSeqOf(msg.n);
    this.shareAction(session, 'skill_cast', {
      caster_id: session.id, skill: id, x: session.x, y: session.y, z: session.z, yaw: actionYaw(session, msg), tal, ...(n != null ? { n } : {}),
    });
  }

  /**
   * A flourish the hunter's own screen drew in the world (an enchantment proc, a guard, a blow taken, a status left
   * on a monster: src/net/hunterFx.js), told to everyone nearby so they draw it too. Looks only, and bounded: known
   * kinds and ids, near the hunter, a few dozen a second at most.
   */
  relayHunterFx(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || !session.authed || session.hp <= 0) return;
    const fx = cleanHunterFx(msg);
    if (!fx) return;
    const at = hunterFxPoint(fx);
    if (at && Math.hypot(at.x - session.x, at.z - session.z) > 40) return;
    if (!session.fxBucket) session.fxBucket = createBucket(16, 32, this.now);
    if (!session.fxBucket.take()) return;
    if (fx.k === 'guard') this.claimGuard(session, fx);
    this.shareAction(session, 'hunter_fx', { caster_id: session.id, ...fx });
  }

  /** A hunter's arrow was shot at a shared monster: counted, so some can be found again on its body. */
  arrowShot(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || !session.userId || session.guest) return;
    const limiter = session.limiter;
    if (!(limiter.allowCombat ? limiter.allowCombat() : limiter.allowMove())) return;
    this.combatLoot.arrowShot(session, String(msg.monster_id || ''), String(msg.arrow || ''));
  }

  monsterStatus(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || !session.userId || session.guest) return;
    const limiter = session.limiter;
    if (!(limiter.allowCombat ? limiter.allowCombat() : limiter.allowMove())) return;
    const monster = this.monsters.find((m) => m.id === String(msg.monster_id || ''));
    if (!monster || monster.dead || monster.hp <= 0) return;
    if (!sameCopy(session, monster) || (String(monster.zone) === 'rift' && session.riftRunId !== monster.riftRunId)) return;
    if (String(session.zone) === 'rift' && session.riftRunId !== monster.riftRunId) return;
    if (Math.hypot(monster.x - session.x, monster.z - session.z) > 34) return;
    const t = this.now();
    const time = Number(msg.time);
    if (!(time > 0)) return;
    if (msg.kind === 'stun') {
      monster.stunUntil = Math.max(monster.stunUntil || 0, t + Math.min(MAX_STUN_S, time) * 1000);
      if (monster.state === 'windup') monster.state = 'chase';
    } else if (msg.kind === 'slow') {
      const mul = Number(msg.power);
      if (!(mul > 0 && mul < 1)) return;
      monster.slowUntil = Math.max(monster.slowUntil || 0, t + Math.min(MAX_SLOW_S, time) * 1000);
      monster.slowMul = Math.max(1 / 3, mul);
    } else return;
    this.dirtyMonsters.add(monster.id);
  }

  actionError(session, err) {
    const code = err instanceof ProtocolError ? err.code : 'combat';
    send(session.ws, errorFrame(code, err?.message || 'That action could not be completed.'));
  }

  async enterRift(session) {
    if (session.gone || this.players.get(session.id) !== session || !session.userId || session.guest) {
      throw new ProtocolError('auth', 'Sign in to enter the Rift.');
    }
    if (session.riftRunId) return;
    if (this.now() - (session.riftClearAt || 0) < RIFT_COOLDOWN_MS) {
      throw new ProtocolError('rift_cooldown', 'The Rift is still recovering. Try again in a few minutes.');
    }
    if (!inOpenWorld(session)) {
      throw new ProtocolError('rift', 'Leave this place before you open a Rift.');
    }
    const party = this.social.parties.partyOf(session.id);
    const key = party?.id || session.id;
    let run = this.riftRuns.get(key);
    if (run && run.wave > 0 && session.riftRunId !== run.id) {
      throw new ProtocolError('rift', 'That Rift is already underway.');
    }
    if (!run || run.expiresAt <= this.now() || run.claimed) {
      if (party && party.leader !== session.id) throw new ProtocolError('rift', 'Only the party leader can open a new Rift.');
      const ready = party
        ? party.members.map((member) => this.players.get(member.id)).filter((member) =>
          member && member.userId && !member.guest && !member.riftRunId && inOpenWorld(member)
          && this.now() - (member.riftClearAt || 0) >= RIFT_COOLDOWN_MS)
        : [session];
      run = {
        id: randomBytes(16).toString('hex'),
        key,
        partyId: party?.id || null,
        partySize: Math.max(1, Math.min(4, ready.length)),
        participants: [],
        wave: 0,
        pendingAt: 0,
        completed: false,
        claimed: false,
        expiresAt: this.now() + 20 * 60_000,
      };
      this.riftRuns.set(key, run);
    }
    const joiners = party && run.wave === 0
      ? party.members.map((member) => this.players.get(member.id)).filter((member) =>
        member && member.userId && !member.guest && !member.riftRunId && inOpenWorld(member)
          && this.now() - (member.riftClearAt || 0) >= RIFT_COOLDOWN_MS)
      : [session];
    for (const member of joiners.length ? joiners : [session]) this.joinRift(member, run);
    if (run.wave === 0) this.spawnRiftWave(run, 1);
  }

  joinRift(session, run) {
    if (session.riftRunId === run.id) return;
    if (session.riftRunId) return;
    const previousZone = session.zone;
    if (!run.participants.includes(session.id)) run.participants.push(session.id);
    session.riftReturnPose = { x: session.x, y: session.y, z: session.z, yaw: session.yaw, zone: session.zone };
    session.riftRunId = run.id;
    session.zone = 'rift';
    session.x = 1617.5;
    session.y = 2;
    session.z = 830;
    session.yaw = Math.PI;
    session.move = 0;
    this.sendSnapshot(session);
    this.social.onZone(session, previousZone);
    this.social.onPose?.(session);
    send(session.ws, 'rift_entered', { run_id: run.id, party_size: run.partySize, wave: run.wave });
  }

  spawnRiftWave(run, wave) {
    const scale = riftScale(run.partySize);
    const types = riftWaveSpawns(wave, run.partySize);
    for (const [index, type] of types.entries()) {
      const angle = (index / Math.max(1, types.length)) * Math.PI * 2;
      const radius = 3.2 + (index % 3) * 1.1;
      const x = 1617.5 + Math.cos(angle) * radius;
      const z = 817.5 + Math.sin(angle) * radius;
      const monster = createRiftMonster(`rift_${run.id}_w${wave}_${index}`, type, x, z, scale.hpMul);
      monster.riftRunId = run.id;
      monster.riftWave = wave;
      this.monsters.push(monster);
    }
    run.wave = wave;
    run.pendingAt = 0;
    const audience = run.participants.map((id) => this.players.get(id)).filter(Boolean);
    for (const player of audience) {
      this._send(player.ws, 'rift_wave', { run_id: run.id, wave, count: types.length });
      this.sendSnapshot(player);
    }
  }

  tickRiftRuns(now) {
    for (const [key, run] of this.riftRuns) {
      if (now >= run.expiresAt) {
        for (const id of run.participants) {
          const player = this.players.get(id);
          if (player) this._send(player.ws, 'rift_expired', { run_id: run.id });
        }
        this.riftRuns.delete(key);
        for (let i = this.monsters.length - 1; i >= 0; i--) {
          if (this.monsters[i].riftRunId === run.id) this.monsters.splice(i, 1);
        }
        continue;
      }
      if (!run.wave || run.completed || run.claimed) continue;
      const alive = this.monsters.some((monster) =>
        monster.riftRunId === run.id && !monster.dead && monster.hp > 0);
      if (alive) continue;
      if (!run.pendingAt) run.pendingAt = now + 1400;
      if (now < run.pendingAt) continue;
      if (run.wave < RIFT_WAVES.length) {
        this.spawnRiftWave(run, run.wave + 1);
      } else {
        run.completed = true;
        run.chest = { x: 1617.5, z: 817.5 };
        const audience = run.participants.map((id) => this.players.get(id)).filter(Boolean);
        for (const player of audience) this._send(player.ws, 'rift_chest_ready', { run_id: run.id });
      }
    }
  }

  async claimRiftChest(session) {
    if (session.gone || this.players.get(session.id) !== session || !session.userId || session.guest) {
      throw new ProtocolError('auth', 'Sign in to claim Rift rewards.');
    }
    const run = [...this.riftRuns.values()].find((candidate) => candidate.id === session.riftRunId);
    if (!run || !run.completed || run.claimed || !run.participants.includes(session.id)) {
      throw new ProtocolError('rift', 'That Rift chest is not ready to claim.');
    }
    if (session.zone !== 'rift' || Math.hypot(session.x - run.chest.x, session.z - run.chest.z) > 5) {
      throw new ProtocolError('rift', 'Move closer to the Rift chest.');
    }
    if (session.hp <= 0) throw new ProtocolError('rift', 'You cannot open the chest while defeated.');
    const members = run.participants.map((id) => this.players.get(id))
      .filter((member) => member?.userId && member.riftRunId === run.id && member.zone === 'rift' && !(member.hp <= 0));
    if (!members.length) throw new ProtocolError('rift', 'No eligible hunters are present.');
    run.claimed = true;
    const goods = riftChestGoods(run.partySize).map((item) => ({
      kind: 'good', id: item.id, amount: item.n,
    }));
    try {
      await this.combatLoot.distribute([
        { kind: 'gold', id: 'gold', amount: riftChestGold(run.partySize) },
        ...goods,
      ], members, run.partyId, `rift:${run.id}:chest`);
      for (const member of members) {
        await this.persist.grantOnce({
          rewardId: `rift:${run.id}:clear:${member.charId || member.userId}`,
          userId: member.charId || member.userId, kind: 'rift_clear', id: 'rift', amount: 1,
        });
        member.riftClearAt = this.now();
        const saved = await this.persist.loadCharacter(member.charId || member.userId);
        if (saved?.state) {
          this._send(member.ws, 'reward_snapshot', {
            gold: Number(saved.state.gold ?? saved.gold) || 0,
            xp: saved.state.xp || {},
            goods: saved.state.goods || {},
            materials: saved.state.materials || {},
            crafted: saved.state.crafted || {},
            riftClearAt: Number(saved.state.riftClearAt) || member.riftClearAt,
          });
        }
        this._send(member.ws, 'rift_chest_result', { run_id: run.id, ok: true });
      }
    } catch (err) {
      run.claimed = false;
      throw err;
    }
  }

  leaveRift(session) {
    if (session.gone || this.players.get(session.id) !== session || !session.riftRunId || !session.riftReturnPose) return;
    const previousZone = session.zone;
    Object.assign(session, session.riftReturnPose);
    session.riftRunId = null;
    session.riftReturnPose = null;
    this.sendSnapshot(session);
    this.social.onZone(session, previousZone);
    this.social.onPose?.(session);
    this.persistPose(session, true);
    send(session.ws, 'rift_left', { x: session.x, y: session.y, z: session.z, zone: session.zone });
  }

  async combatAction(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || !session.userId || session.guest) {
      throw new ProtocolError('auth', 'Sign in to fight online.');
    }
    const limiter = session.limiter;
    if (!(limiter.allowCombat ? limiter.allowCombat() : limiter.allowMove())) throw new ProtocolError('rate', 'Slow down.');
    if (typeof msg.monster_id !== 'string' || msg.monster_id.length > 64) throw new ProtocolError('combat', 'Invalid monster.');
    if (this.now() - (session.appearanceCheckedAt || 0) >= 1500) await this.refreshAppearance(session);
    session.arrivingUntil = 0;
    // A hit worked out by the client exactly as in solo play; server/damageCheck.js bounds it.
    const hit = msg.damage != null
      ? { damage: Number(msg.damage), kind: String(msg.kind || 'melee'), skill: typeof msg.skill === 'string' ? msg.skill : null, crit: msg.crit === true }
      : null;
    const result = await this.combatLoot.attack(session, msg.monster_id, msg.combo, msg.attack_id, hit);
    send(session.ws, 'combat_result', { request_id: String(msg.request_id || ''), ...result });
  }

  async lootCorpse(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || !session.userId || session.guest) {
      throw new ProtocolError('auth', 'Sign in to loot.');
    }
    const limiter = session.limiter;
    if (!(limiter.allowCombat ? limiter.allowCombat() : limiter.allowMove())) throw new ProtocolError('rate', 'Slow down.');
    if (typeof msg.corpse_id !== 'string' || msg.corpse_id.length > 64) throw new ProtocolError('loot', 'Invalid body.');
    const which = msg.index === 'all' || msg.all === true ? 'all' : Number(msg.index);
    if (which !== 'all' && !Number.isInteger(which)) throw new ProtocolError('loot', 'Invalid loot item.');
    // room: how much of each item (by index) the hunter's bag can take. Older clients send none and take it all.
    let room = null;
    if (msg.room !== undefined && msg.room !== null) {
      if (typeof msg.room !== 'object' || Array.isArray(msg.room) || Object.keys(msg.room).length > 64) throw new ProtocolError('loot', 'Invalid bag room.');
      room = {};
      for (const [key, value] of Object.entries(msg.room)) {
        const i = Number(key);
        const n = Number(value);
        if (!Number.isInteger(i) || i < 0 || !Number.isFinite(n)) throw new ProtocolError('loot', 'Invalid bag room.');
        room[i] = Math.max(0, Math.min(1e6, Math.floor(n)));
      }
    }
    const result = await this.combatLoot.lootCorpse(session, msg.corpse_id, which, room);
    send(session.ws, 'loot_corpse_result', { request_id: String(msg.request_id || ''), ...result });
  }

  async lootChoice(session, msg) {
    if (session.gone || this.players.get(session.id) !== session || !session.userId || session.guest) {
      throw new ProtocolError('auth', 'Sign in to roll for loot.');
    }
    if (typeof msg.roll_id !== 'string' || msg.roll_id.length > 64) throw new ProtocolError('loot', 'Invalid loot roll.');
    const result = await this.combatLoot.choose(session, msg.roll_id, msg.choice);
    send(session.ws, 'loot_choice_result', { request_id: String(msg.request_id || ''), ...result });
  }

  partyChat(session,msg) {
    if (!session.limiter.allowChat()) { send(session.ws,errorFrame('rate','Slow down.')); return; }
    const { text } = readChat(msg);
    const party=this.social.parties.partyOf(session.id);
    if(!party){send(session.ws,errorFrame('not_in_party','You are not in a party.'));return;}
    const frame={id:`c_${++this.chatSeq}`,channel:'party',from:{id:session.id,name:session.name},text,at:this.now()};
    for (const member of party.members) {
      const target = this.players.get(member.id);
      // A block hides this hunter's lines, including party lines, from the hunter who blocked them.
      if (target && (target.id === session.id || !this.social.hidesChat(target, session))) send(target.ws, TYPES.chat, frame);
    }
  }

  chat(session, msg) {
    if (!session.limiter.allowChat()) {
      send(session.ws, errorFrame('rate', 'Slow down.'));
      return;
    }
    const { channel, text } = readChat(msg);
    const frame = {
      id: `c_${++this.chatSeq}`,
      channel,
      from: { id: session.id, name: session.name },
      text,
      at: this.now(),
      zone: session.zone,
    };
    for (const other of this.players.values()) {
      if (channel === 'zone' && activityPlace(other) !== activityPlace(session)) continue;
      if (this.social.hidesChat(other, session)) continue;
      send(other.ws, TYPES.chat, frame);
    }
  }

  /**
   * Authoritative shared-node gather. The inventory write completes before
   * the node is depleted, so a persistence outage cannot destroy a resource
   * without granting its reward.
   */
  async gather(session, msg) {
    if (session.hp <= 0) throw new ProtocolError('gather', 'You cannot gather while defeated.');
    const { id } = readGather(msg);
    const node = this.byNode.get(id) || this.worldTreeNode(session, id);
    if (!node) throw new ProtocolError('gather', 'No such node.');
    if (node.charter && (!session.charterActive || this.now() < (session.charterArriveAt || 0))) {
      throw new ProtocolError('charter', 'Book a charter and wait until you arrive to fish here.');
    }
    if (!node.ready || node.busy) throw new ProtocolError('gather', 'That node is not ready.');
    if (!sameActivityArea(session.zone, node.zone)) throw new ProtocolError('gather', 'That spot is not in this place.');
    // Grove trees are placed after terrain and path rejection on the client;
    // the server's fixed grove anchors can differ by several metres.
    if (!inAoi(session, node, node.kind === 'chop' ? 15 : 8)) throw new ProtocolError('gather', 'Too far from that node.');
    const base = gatherYield(node, msg.catch_id);
    if (!base) throw new ProtocolError('gather', 'That node has no valid yield.');
    // The guild master's XP multiplier (double XP) applies to what is saved and to what the game is told.
    const reward = { ...base, xp: boostedXp(base.xp) };
    if (!this.persist || !session.userId || session.guest) {
      throw new ProtocolError('auth', 'Sign in to gather online.');
    }
    // Lock before the await: two same-frame requests must never double grant.
    node.busy = true;
    let bonus = null;
    let kept = reward.amount;
    let keptBonus = 0;
    const spilled = [];
    try {
      const saved = await this.persist.loadCharacter(session.charId || session.userId);
      const requirement = node.kind === 'mine' ? ROCKS[node.type]?.level
        : node.kind === 'chop' ? TREES[node.type]?.level
          : node.kind === 'shear' ? SHEEP[node.type]?.level : FISH[reward.id]?.level;
      let level = levelForXp(Number(saved?.state?.xp?.[reward.skill]) || 0, reward.skill);
      if (level < (requirement || 1)) {
        // The World 1 record only counts XP earned by gathering online. The hunter's real skill level lives in
        // their account save (the roster), where solo play, combat and every client save put it: read that too.
        level = Math.max(level, levelForXp(await this.rosterSkillXp(session, reward.skill), reward.skill));
      }
      if (level < (requirement || 1)) {
        // A hunter's own screen can be ahead of the account save until their next save reaches it, so say which
        // level was seen and let the client save and try again.
        throw new ProtocolError('gather', `Requires ${reward.skill} level ${requirement} (your saved level is ${level}).`);
      }
      // Mining needs a pickaxe and woodcutting a hatchet in the hunter's Tools tab (Bram in Oakhollow gives the first).
      const toolKind = node.kind === 'mine' ? 'pickaxe' : node.kind === 'chop' ? 'hatchet' : null;
      if (toolKind && !ownsToolKind(saved?.state?.crafted, toolKind) && !(await this.rosterOwnsToolKind(session, toolKind))) {
        throw new ProtocolError('gather', `You need a ${toolKind} before you can ${node.kind === 'mine' ? 'mine' : 'chop'} that. Bram the blacksmith in Oakhollow has one for you.`);
      }
      // Shearing needs the shears the Weaving Trainer's first quest gives.
      if (node.kind === 'shear' && saved?.state?.journal?.ownedTools?.shears !== true && !(await this.rosterOwnsTool(session, 'shears'))) {
        throw new ProtocolError('gather', NEED_SHEARS);
      }
      if (reward.skill === 'fishing') {
        const fish = FISH[reward.id];
        // Every catch needs its tool: the small net and the fishing pole come from the Oakhollow quests.
        const tool = fish?.requiredTool || (fish?.tool === 'net' ? 'fishnet' : fish?.tool === 'rod' ? 'fishrod' : null);
        const owned = tool && (saved?.state?.journal?.ownedTools?.[tool] === true || await this.rosterOwnsTool(session, tool));
        if (tool && !owned) {
          throw new ProtocolError('gather', `You need ${fish.toolName || 'that fishing tool'} before you can catch that.`);
        }
      }
      if ((node.kind === 'mine' && !oreStrikeSucceeds(ROCKS[node.type]?.base || 0, level))
        || (node.kind === 'shear' && Math.random() >= shearChance(SHEEP[node.type], level))) {
        send(session.ws, 'gather_result', {
          request_id: String(msg.request_id || ''), ok: false, miss: true, node_id: node.id,
        });
        return;
      }
      if (node.dynamic) {
        // World trees are named by the client, so one hunter may fell one every so often, no faster.
        const now = this.now();
        if (now - (session.lastWorldChop || 0) < WORLD_CHOP_GAP_MS) throw new ProtocolError('gather', 'You are still catching your breath.');
        session.lastWorldChop = now;
      }
      const rare = node.kind === 'chop' ? TREE_RARES[node.type] : null;
      bonus = rare && Math.random() < rare.chance ? rare.id : null;
      // What the hunter's bag still takes (their client says, with the gather) goes to the bag; the rest lands on
      // the ground under them (server/ground.js spill), once the bag's part is saved. If the ground cannot take it
      // either (too much of theirs lies about), it goes to the record after all, as before.
      kept = Math.min(reward.amount, gatherRoomFor(msg.room, reward.id));
      keptBonus = bonus ? Math.min(1, gatherRoomFor(msg.room, bonus)) : 0;
      const goods = {};
      if (kept > 0) goods[reward.id] = kept;
      if (keptBonus > 0) goods[bonus] = (goods[bonus] || 0) + keptBonus;
      // Add to what the character has: gather saves used to write over it, so the saved XP never grew.
      await this.persist.addProgress(session.charId || session.userId, {
        goods,
        xp: { [reward.skill]: reward.xp },
      });
      const unlaid = {};
      for (const [id, qty] of [[reward.id, reward.amount - kept], [bonus, bonus ? 1 - keptBonus : 0]]) {
        if (!(qty > 0)) continue;
        if (this.ground.spill(session, 'good', id, qty)) spilled.push({ id, qty });
        else unlaid[id] = (unlaid[id] || 0) + qty;
      }
      if (Object.keys(unlaid).length) {
        // Caught here: what was spilled already lies on the ground, so the gather must still finish (the node is
        // spent) and never be tried again for a second spill.
        try {
          await this.persist.addProgress(session.charId || session.userId, { goods: unlaid });
          if (unlaid[reward.id]) kept += unlaid[reward.id];
          if (bonus && unlaid[bonus]) keptBonus = 1;
        } catch (err) {
          console.warn('gather overflow', err?.message || err);
        }
      }
      if (bonus && keptBonus > 0) send(session.ws, 'reward_update', { kind: 'good', id: bonus, amount: 1, source: 'gather', node_id: node.id });
      node.ready = false;
      const wait = node.respawn || 12;
      const longest = node.respawnMax > wait ? node.respawnMax : wait;
      node.respawnAt = this.now() + (wait + (longest - wait) * this.nodeRandom()) * 1000;
      this.dirtyNodes.add(node.id);
    } finally {
      node.busy = false;
    }
    if (kept > 0) send(session.ws, 'reward_update', {
      kind: 'good', id: reward.id, amount: kept, source: 'gather', node_id: node.id,
    });
    if (reward.xp > 0) send(session.ws, 'reward_update', {
      kind: 'xp', id: reward.skill, amount: reward.xp, source: 'gather', node_id: node.id,
    });
    send(session.ws, 'gather_result', {
      request_id: String(msg.request_id || ''), ok: true, node_id: node.id, reward_id: reward.id,
      ...(spilled.length ? { spilled } : {}),
    });
    // The flourish (the rock breaking, the tree coming down, the fish out of the water) and the prize flying to
    // the hunter, on their screen and every screen nearby at once.
    const got = {
      caster_id: session.id, node_id: node.id, kind: node.kind, node_type: node.type,
      x: node.x, y: node.y, z: node.z, id: reward.id, bonus: bonus || null,
    };
    if (!session.gone) this._send(session.ws, 'gathered', got);
    this.shareAction(session, 'gathered', got);
  }

  /**
   * A tree of the client's world (every tree can be chopped). The server does not build the
   * landscape, so the node is made on first use from its id (type and position) and must be near
   * the hunter. It lives only while felled, so the node list stays small.
   */
  worldTreeNode(session, id) {
    const m = WORLD_TREE_ID.exec(id);
    if (!m || !TREES[m[1]]) return null;
    if (!inOpenWorld(session)) throw new ProtocolError('gather', 'You cannot fell a tree from here.');
    if (this.dynamicNodes >= MAX_WORLD_TREE_NODES) throw new ProtocolError('gather', 'The woods are busy. Try again shortly.');
    const n = {
      id, kind: 'chop', type: m[1], x: Number(m[2]), z: Number(m[3]), y: 2, zone: session.zone,
      ready: true, respawn: TREES[m[1]].respawn || 30, respawnAt: 0, dynamic: true,
    };
    if (!inAoi(session, n, 15)) throw new ProtocolError('gather', 'Too far from that node.');
    this.nodes.push(n);
    this.byNode.set(id, n);
    this.dynamicNodes = (this.dynamicNodes || 0) + 1;
    return n;
  }

  /** Drop world-tree nodes that have regrown (and were sent as ready), or were never felled. */
  pruneWorldTrees(t) {
    if (!this.dynamicNodes) return;
    const keep = [];
    for (const n of this.nodes) {
      if (n.dynamic && n.ready && !n.busy && !this.dirtyNodes.has(n.id) && t - (n.readyAt || 0) > 4000) {
        this.byNode.delete(n.id);
        this.dynamicNodes--;
        continue;
      }
      keep.push(n);
    }
    if (keep.length !== this.nodes.length) this.nodes = keep;
  }

  /** The selected character's XP in a skill, from the account save (the roster); 0 when it cannot be read. */
  async rosterSkillXp(session, skill) {
    const adapter = this.persist?.adapter;
    if (!adapter?.loadRoster || !session.userId) return 0;
    try {
      const roster = await adapter.loadRoster(session.userId);
      const name = String(session.name || '').toLowerCase();
      const selected = roster?.chars?.find((char) => String(char?.name || '').toLowerCase() === name);
      const xp = Number(selected?.hunt?.xp?.[skill]);
      return Number.isFinite(xp) && xp > 0 ? xp : 0;
    } catch (err) {
      console.warn('roster skill xp', err?.message || err);
      return 0;
    }
  }

  /** True when the selected character's own save holds a pickaxe or hatchet ('pickaxe' | 'hatchet') of any metal. */
  async rosterOwnsToolKind(session, kind) {
    const adapter = this.persist?.adapter;
    if (!adapter?.loadRoster || !session.userId || !kind) return false;
    try {
      const roster = await adapter.loadRoster(session.userId);
      const name = String(session.name || '').toLowerCase();
      const selected = roster?.chars?.find((char) => String(char?.name || '').toLowerCase() === name);
      return ownsToolKind(selected?.hunt?.crafted, kind);
    } catch (err) {
      console.warn('roster gathering tool', err?.message || err);
      return false;
    }
  }

  /** True when the selected character's journal already holds this quest tool (fishing pole, nets, reels). */
  async rosterOwnsTool(session, tool) {
    const adapter = this.persist?.adapter;
    if (!adapter?.loadRoster || !session.userId || !tool) return false;
    try {
      const roster = await adapter.loadRoster(session.userId);
      const name = String(session.name || '').toLowerCase();
      const selected = roster?.chars?.find((char) => String(char?.name || '').toLowerCase() === name);
      return selected?.hunt?.journal?.ownedTools?.[tool] === true;
    } catch (err) {
      console.warn('roster fishing tool', err?.message || err);
      return false;
    }
  }

  async confirmLogoutPosition(session, msg) {
    const request_id = String(msg.request_id || '').slice(0, 64);
    const reply = (ok, code = '') => send(session.ws, 'social_result', { request_id, ok, code });
    if (!session.userId || session.guest || session.gone || this.players.get(session.id) !== session || !this.persist) {
      const why = !session.userId ? 'no_user' : session.guest ? 'guest' : session.gone ? 'gone'
        : !this.persist ? 'no_persist' : this.players.has(session.id) ? 'slot_held_by_other_session' : 'not_in_players';
      console.warn('logout position refused', why);
      return reply(false, 'logout_position_failed');
    }
    const now = this.now();
    if (session.logoutPositionPending || (session.logoutPositionAt != null && now - session.logoutPositionAt < 1000)) {
      return reply(false, 'logout_position_busy');
    }
    session.logoutPositionAt = now;
    const returnPose = (session.pvpMatchId && session.pvpReturnPose)
      || (session.riftRunId && session.riftReturnPose) || null;
    // Request coordinates only detect a stale socket; never use them as saved coordinates.
    if (session.charterBusy || (!returnPose && (
      !Number.isFinite(msg.x) || !Number.isFinite(msg.z)
      || Math.hypot(session.x - msg.x, session.z - msg.z) > 4
    ))) return reply(false, 'logout_position_stale');
    session.logoutPositionPending = true;
    try {
      const parked = returnPose ? { ...session, ...returnPose, hp: session.pvpReturnHp ?? session.hp } : session;
      const { hunter } = persistStateFromSession(parked);
      const saved = await this.persist.saveCharacter(session.charId || session.userId, { hunter }, { immediate: true });
      reply(!!saved, saved ? '' : 'logout_position_failed');
    } catch (err) {
      console.warn('logout position save failed', err?.code || err?.message || 'unknown error');
      reply(false, 'logout_position_failed');
    } finally {
      session.logoutPositionPending = false;
    }
  }

  persistPose(session, immediate = false) {
    if (!this.persist || !session.userId || session.charterBusy || session.riftRunId || session.pvpMatchId) return;
    const state = persistStateFromSession(session);
    const opts = immediate ? { immediate: true } : {};
    const result = this.persist.saveCharacter(session.charId || session.userId, state, opts);
    if (result && typeof result.then === 'function') {
      const tracked = result.catch((err) => {
        console.warn('saveCharacter', session.userId, err?.message || err);
      });
      if (immediate) {
        this.pendingSaves.add(tracked);
        void tracked.finally(() => this.pendingSaves.delete(tracked));
      }
      return tracked;
    }
    return result;
  }

  async saveAll() {
    for (const p of this.players.values()) this.persistPose(p);
    await this.hirelings.saveAll([...this.players.values()]);
    // Active movement continually resets the debounce. Commit positions on
    // this cadence so an instance restart cannot rewind a long-running hunt.
    await this.persist?.flushAll?.();
  }

  /**
   * Take a hunter out of the world. `keepSeat`: they may be back in a moment (a dropped connection, or the same
   * account signing in again), so their party keeps their seat; false when they left or were sent away for idling.
   */
  drop(session, closeSocket = false, keepSeat = !closeSocket) {
    if (session.gone) return;
    this.conns.remove(session);
    if (session.queued) {
      session.gone = true;
      if (session.helloTimer) clearTimeout(session.helloTimer);
      if (closeSocket) this.joinQueue.leave(session.userId);
      else this.joinQueue.markDisconnected(session);
      if (closeSocket && session.ws.readyState === WebSocket.OPEN) session.ws.close();
      this.joinQueue.flushStatuses();
      if (this.timer) void this.tryAdmit();
      return;
    }
    this.pvp.disconnect(session);
    this.trade.leave(session);
    session.gone = true;
    if (session.helloTimer) clearTimeout(session.helloTimer);
    if (session.authed && session.id) {
      const occupiedSlot = this.players.get(session.id) === session && !session.staff;
      this.players.delete(session.id);
      if (this.byUser.get(session.userId) === session) this.byUser.delete(session.userId);
      this.dirty.delete(session.id);
      this.social.onLeave(session, { keepSeat });
      this.pvp?.disconnect?.(session);
      this.letGo(session);
      this.dens.leave(session);
      if (session.riftRunId && session.riftReturnPose) {
        Object.assign(session, session.riftReturnPose);
        session.riftRunId = null;
      }
      this.rememberResume(session);
      const online = this.players.size;
      for (const other of this.players.values()) {
        // In a match somebody stands in their place, and is seen where they were.
        if (this.pvp.holds?.(session.id, other)) { other.lastOnline = online; continue; }
        const watched = other.interest?.has(session.id);
        if (watched || inAoi(other, session, this.aoi)) {
          other.interest?.delete(session.id);
          other.lastOnline = online;
          send(other.ws, TYPES.leave, { id: session.id });
          send(other.ws, TYPES.delta, { remove: [session.id], online });
        }
      }
      const saved = this.persistPose(session, true);
      void this.hirelings.save(session, true);
      if (closeSocket && session.ws.readyState === WebSocket.OPEN) session.ws.close();
      if (occupiedSlot) {
        this.joinQueue.recordSlotOpen();
        if (this.timer) void this.tryAdmit();
      }
      return saved;
    }
    if (closeSocket && session.ws.readyState === WebSocket.OPEN) session.ws.close();
  }

  sendSnapshot(session) {
    const came = this.dens.settle(session);
    if (!session.interest) session.interest = new Map();
    session.interest.clear();
    // A snapshot replaces the entire entity view; track its AOI membership for future crossings.
    session.monsterInterest = new Set(this.nearbyMonsters(session).map((m) => m.id));
    session.nodeInterest = new Set(this.nearbyNodes(session).map((n) => n.id));
    session.fireInterest = new Set(this.nearbyFires(session).map((f) => f.id));
    const players = [];
    for (const p of this.nearbyPlayers(session)) {
      const q = quantizedPlayer(p);
      session.interest.set(p.id, q);
      players.push(q);
    }
    session.lastOnline = this.players.size;
    send(session.ws, TYPES.snapshot, {
      players,
      entities: this.entitiesPayload(session),
      online: this.players.size,
      zone: session.zone,
    });
    if (came) this.tellCopy(session);
  }

  /** Somebody left their party, or was put out of it: they are out of the group it went as. */
  parted(session) {
    this.runs?.leave(session);
  }

  /** Everybody a monster may strike: hunters, and the champions of Group Finder groups. `by`: only those where it is. */
  fighters(by = null) {
    const all = [...this.players.values(), ...(this.runs?.fighters() || [])];
    return by ? all.filter((p) => sameCopy(p, by)) : all;
  }

  /** Keep shared monsters alive when their controlling browser pauses or closes. */
  tickUncontrolledMonsters(t) {
    // Monsters on the move this tick, spaced apart once all have stepped (server/monsterMotion.js).
    const moving = [];
    const everyone = byCopy(this.fighters());
    const sleeping = this.dens.sleeping();
    for (const monster of this.monsters) {
      if (monster.dead || monster.hp <= 0 || sleeping.has(monster.denCopy)) continue;
      const fighters = everyone.get(monster.denCopy || null) || [];
      // A fel bolt the warlock threw lands once it has flown (src/data/orcWarband.js).
      if (monster.felBolt && t >= monster.felBolt.at) this.landFelBolt(monster, t);
      const controller = this.players.get(monster.controllerId);
      if (controller && !controller.gone && inAoi(controller, monster, (monster.aggro || 12) + 14)
        && t - (monster.lastMoveAt || 0) < 1200) {
        monster.lastAiAt = t;
        continue;
      }
      const oldControllerId = monster.controllerId;
      monster.controllerId = null;
      const dt = Math.min(0.2, Math.max(0, (t - (monster.lastAiAt || t - this.tickMs)) / 1000));
      monster.lastAiAt = t;
      if (monster.passive) {
        const before = { x: monster.x, z: monster.z, yaw: monster.yaw, state: monster.state };
        if (monster.type === 'cow') this.tickCow(monster, dt, t);
        else this.tickChicken(monster, dt, t);
        if (monster.x !== before.x || monster.z !== before.z || (monster.type === 'cow' && monster.yaw !== before.yaw) || monster.state !== before.state || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      const target = targetFor(monster, fighters
        .filter((player) => !player.gone && player.hp > 0 && !hiddenRogue(player) && !(t < player.arrivingUntil) && inAoi(player, monster, monster.aggro || 12))
        .sort((a, b) => Math.hypot(a.x - monster.x, a.z - monster.z) - Math.hypot(b.x - monster.x, b.z - monster.z)), this.runs.roleOf, t);
      const previous = { x: monster.x, z: monster.z, state: monster.state, hp: monster.hp, yaw: monster.yaw || 0 };
      const dx = target ? target.x - monster.x : (monster.homeX ?? monster.x) - monster.x;
      const dz = target ? target.z - monster.z : (monster.homeZ ?? monster.z) - monster.z;
      const distance = Math.hypot(dx, dz);
      if (t < (monster.stunUntil || 0)) {
        // Stunned or flinching: no step, no strike (solo monsters do the same).
        if (['windup', 'attack'].includes(monster.state) || GIANT_BUDGE_STATES.has(monster.state) || BELLWARDEN_STATES.has(monster.state) || MORROW_STATES.has(monster.state) || VELTHRA_STATES.has(monster.state) || SKYREND_STATES.has(monster.state) || QUAGMAW_STATES.has(monster.state) || GRIMTHRESH_STATES.has(monster.state) || SOBEKAR_STATES.has(monster.state) || PIRATE_KING_STATES.has(monster.state) || DARK_PRINCE_STATES.has(monster.state) || BLACK_ROCK_STATES.has(monster.state) || CYCLOPS_KING_STATES.has(monster.state) || MAGMA_LORD_STATES.has(monster.state) || RAT_KIT.states.has(monster.state) || PIT_TYRANT_STATES.has(monster.state) || GREAT_SPHINX_STATES.has(monster.state) || GRAND_STATES.has(monster.state) || THRONE_STATES.has(monster.state) || specialIn(monster.type, monster.state)) monster.state = 'recover';
        monster.recoverAt = Math.max(monster.recoverAt || 0, monster.stunUntil);
        monster.mv = 0;
        if (monster.state !== previous.state) this.dirtyMonsters.add(monster.id);
        continue;
      }
      // Every instance boss has one signature attack over and above its own brain's (src/data/bossSpecials.js).
      if (BOSS_SPECIALS[monster.type] && this.tickBossSpecial(monster, target, distance, dx, dz, dt, t)) {
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'giantbudgedragon') {
        this.tickGiantBudge(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'varkarn') {
        this.tickVarkarn(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.hp !== previous.hp || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'morrowgaunt') {
        this.tickMorrowgaunt(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'bellwarden') {
        this.tickBellwarden(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.hp !== previous.hp || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'velthra') {
        this.tickVelthra(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'skyrend') {
        this.tickSkyrend(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'quagmaw') {
        this.tickQuagmaw(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'grimthresh') {
        this.tickGrimthresh(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'sobekar') {
        this.tickSobekar(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'pirateking') {
        this.tickPirateKing(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'darkprince') {
        this.tickDarkPrince(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      const kit = AREA_BOSS_KITS[monster.type];
      if (kit) {
        const rage = monster.hp < monster.maxHp / 2;
        // The shared brain with the boss's own attacks; the last of them is used only once enraged.
        this.tickAreaBoss(monster, { ...kit, pick: (d, roll, last) => kit.pick(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      if (monster.type === 'blackrockking') {
        this.tickBlackRock(monster, target, distance, dx, dz, dt, t);
        if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || monster.yaw !== previous.yaw || oldControllerId) this.dirtyMonsters.add(monster.id);
        continue;
      }
      // Grandiose bites from the water: his jaws reach far past his body's centre, and he never leaves his pool.
      const swimmer = monster.type === 'grandiose';
      // The Orc Warlock throws fel bolts, the Blacktide Gunner fires a pistol, the Sunless Hexer throws a bolt of
      // shadow and the Blackrock Arbalest looses a crossbow the same way, as do the dark raiders of Casindora's war
      // camps (mage, cannoneer, hunter): each stops at range and strikes from there, and a hunter who steps off the
      // line is missed.
      const bolt = monster.type === 'orcwarlock' || monster.type === 'gunner' || monster.type === 'darkelfhexer' || monster.type === 'darkdwarfbolt' || GIANT_SHOOTERS.has(monster.type) || monster.type === 'darkelfmage' || monster.type === 'darkdwarfcannoneer' || monster.type === 'darkdwarfhunter';
      const reach = swimmer ? TIDE_DEN.biteReach + 2.6 * TIDE_DEN.scale : bolt ? FEL_BOLT.reach : 2.5;
      const motion = motionProfile(monster);
      const toTarget = target ? Math.atan2(dx, dz) : monster.yaw || 0;
      // A step lands in the pool for Grandiose, inside its leash for the rest, and on a den's floor; else it stops.
      const tryStep = (next) => {
        if (!next) return;
        const inside = swimmer ? inGrandiosePool(next.x, next.z) : Math.hypot(next.x - (monster.homeX ?? next.x), next.z - (monster.homeZ ?? next.z)) <= 36;
        if (inside && (stepInstanceMonster(monster, next.x, next.z) || stepInstanceMonster(monster, next.x, monster.z) || stepInstanceMonster(monster, monster.x, next.z))) return;
        monster.mv = 0;
      };
      if (monster.state === 'windup' && t >= (monster.attackAt || 0)) {
        monster.state = 'attack';
        monster.recoverAt = t + (bolt ? FEL_BOLT.releaseMs : 350);
        if (bolt) {
          if (target && distance <= reach + 2) this.throwFelBolt(monster, target, t);
        } else if (target && distance <= reach + 0.7) {
          this.hurtByMonster(monster, target, monster.dmg, t);
        }
      } else if (monster.state === 'attack' && t >= (monster.recoverAt || 0)) {
        monster.state = 'recover';
        monster.recoverAt = t + (bolt ? FEL_BOLT.restMs : 550);
        monster.aim = null;
      } else if (monster.state === 'recover' && t >= (monster.recoverAt || 0)) {
        monster.state = target ? 'chase' : 'idle';
      } else if (!['windup', 'attack', 'recover'].includes(monster.state)) {
        if (target && noticing(monster, target, t)) {
          // It has just heard or seen the hunter: it stops and turns to look before it comes on.
          monster.state = 'idle';
          brake(monster, dt);
          turnToward(monster, toTarget, motion.turn * 0.8, dt);
        } else if (target && distance <= reach) {
          brake(monster, dt);
          // It squares up to the hunter before it strikes.
          if (turnToward(monster, toTarget, motion.turn, dt) <= FACE_TO_STRIKE) {
            monster.state = 'windup';
            monster.attackAt = t + (bolt ? FEL_BOLT.windMs : 550);
            monster.mv = 0;
          } else monster.state = 'chase';
        } else if (target) {
          monster.state = 'chase';
          const slowed = t < (monster.slowUntil || 0) ? (monster.slowMul || 1) : 1;
          tryStep(steer(monster, target.x, target.z, { maxSpeed: motion.speed * slowed, stop: reach - 0.2 }, dt));
        } else {
          noticing(monster, null, t);
          monster.state = 'idle';
          tryStep(idleStep(monster, t, dt));
        }
      } else if (target) {
        // Winding up, striking or getting its breath back, it still turns after its hunter, more slowly.
        turnToward(monster, toTarget, motion.turn * (monster.state === 'windup' ? 0.6 : 0.3), dt);
      }
      if ((monster.mv || 0) > 0.05 && monster.zone !== 'cave') moving.push(monster);
      if (monster.x !== previous.x || monster.z !== previous.z || monster.state !== previous.state || Math.abs(angDiff(previous.yaw, monster.yaw || 0)) > 0.01 || oldControllerId) this.dirtyMonsters.add(monster.id);
    }
    const before = new Map(moving.map((m) => [m, m.x + ',' + m.z]));
    spaceApart(moving, this.tickMs / 1000, (m, x, z) => (m.type === 'grandiose' ? inGrandiosePool(x, z) : Math.hypot(x - (m.homeX ?? x), z - (m.homeZ ?? z)) <= 36));
    for (const [m, at] of before) if (m.x + ',' + m.z !== at) this.dirtyMonsters.add(m.id);
  }

  /**
   * A cow (src/data/cows.js): she grazes and ambles about her pasture, and bolts from whoever strikes her, with the
   * cows beside her. She never strikes and never leaves the pasture.
   */
  tickCow(monster, dt, t) {
    if ((monster.lastHurtAt || 0) > (monster.frightAt || 0)) {
      monster.frightAt = monster.lastHurtAt;
      const by = this.players.get(monster.lastAttacker) || { x: monster.x, z: monster.z - 1 };
      spookCow(monster, by.x, by.z, t);
      for (const other of this.monsters.values()) {
        if (other === monster || other.type !== 'cow' || other.dead || Math.hypot(other.x - monster.x, other.z - monster.z) > COW_FRIGHT) continue;
        spookCow(other, by.x, by.z, t, 2200);
      }
    }
    if (t < (monster.stunUntil || 0)) {
      monster.mv = 0;
      return;
    }
    stepCow(monster, t, dt);
  }

  /**
   * A hen (src/data/chickens.js): it runs from the nearest hunter who comes close, and otherwise pecks or
   * potters about its nest, or inside its pen. It never strikes. The same walk the solo hen has (monsters.js).
   */
  tickChicken(monster, dt, t) {
    let near = null;
    let nd = CHICKEN_FLEE_RANGE;
    for (const p of this.players.values()) {
      if (p.gone || p.hp <= 0 || !inAoi(p, monster, CHICKEN_FLEE_RANGE)) continue;
      const d = Math.hypot(p.x - monster.x, p.z - monster.z);
      if (d < nd) {
        nd = d;
        near = p;
      }
    }
    if (t < (monster.stunUntil || 0)) return;
    const hx = monster.homeX ?? monster.x;
    const hz = monster.homeZ ?? monster.z;
    let mx = 0;
    let mz = 0;
    if (near) {
      monster.state = 'flee';
      const d = Math.max(0.2, nd);
      mx = (monster.x - near.x) / d * CHICKEN_RUN;
      mz = (monster.z - near.z) / d * CHICKEN_RUN;
      monster.wanderAt = t + 600;
    } else {
      if (monster.state === 'flee') monster.state = 'idle';
      if (t >= (monster.wanderAt || 0)) {
        monster.wanderAt = t + 1100 + Math.random() * 2400;
        if (Math.random() < 0.5) {
          monster.state = 'peck';
          monster.goal = null;
        } else {
          monster.state = 'wander';
          const pen = monster.pen;
          if (pen) {
            monster.goal = { x: pen.cx + (Math.random() - 0.5) * pen.hx * 1.6, z: pen.cz + (Math.random() - 0.5) * pen.hz * 1.6 };
          } else {
            const a = Math.random() * Math.PI * 2;
            const r = 1.2 + Math.random() * 2.4;
            monster.goal = { x: hx + Math.cos(a) * r, z: hz + Math.sin(a) * r };
          }
        }
      }
      const g = monster.state === 'wander' ? monster.goal : null;
      if (g) {
        const gx = g.x - monster.x;
        const gz = g.z - monster.z;
        const gd = Math.hypot(gx, gz);
        if (gd > 0.3) {
          mx = gx / gd * CHICKEN_WALK;
          mz = gz / gd * CHICKEN_WALK;
        } else {
          monster.state = 'idle';
          monster.goal = null;
        }
      }
    }
    if (!mx && !mz) return;
    let x = monster.x + mx * dt;
    let z = monster.z + mz * dt;
    const pen = monster.pen;
    if (pen) {
      // A penned hen runs to the rails and no further.
      x = Math.min(pen.cx + pen.hx, Math.max(pen.cx - pen.hx, x));
      z = Math.min(pen.cz + pen.hz, Math.max(pen.cz - pen.hz, z));
    } else if (Math.hypot(x - hx, z - hz) > CHICKEN_LEASH) {
      // A meadow hen keeps to the grass round its nest (the server knows nothing of walls and water).
      return;
    }
    monster.x = x;
    monster.z = z;
    monster.yaw = Math.atan2(mx, mz);
  }

  /**
   * The Giant Budge Dragon of the Budge Nest. It winds up one of its attacks (`sweepwind`, `gustwind`,
   * `slamwind`), lands it (`sweep`, `gust`, `slam`) and hurts every hunter in the area, not just the one it
   * faces. It keeps to its nest. Below half health it winds up faster and rests less between attacks.
   */
  tickGiantBudge(monster, target, distance, dx, dz, dt, t) {
    this.tickAreaBoss(monster, GIANT_BUDGE_KIT, target, distance, dx, dz, dt, t);
  }

  /**
   * Varkarn the Unbreakable of the Ironhide Hollow: the same brain with its own attacks (`gore`, `trunk`,
   * `charge`, `quake`). Its plates regrow: left unhurt for a while, it mends steadily.
   */
  tickVarkarn(monster, target, distance, dx, dz, dt, t) {
    const rested = t - (monster.lastHurtAt || 0) > VARKARN_REGROW.after * 1000;
    if (rested && monster.hp > 0 && monster.hp < monster.maxHp) {
      monster.regrow = (monster.regrow || 0) + monster.maxHp * VARKARN_REGROW.perSecond * dt;
      const whole = Math.floor(monster.regrow);
      if (whole >= 1) {
        monster.regrow -= whole;
        monster.hp = Math.min(monster.maxHp, monster.hp + whole);
      }
    }
    this.tickAreaBoss(monster, VARKARN_KIT, target, distance, dx, dz, dt, t);
  }

  /** Morrowgaunt of the Antlered Barrow: the same brain with its own attacks (`sweep`, `stamp`, `charge`, `toll`, `bellow`). */
  tickMorrowgaunt(monster, target, distance, dx, dz, dt, t) {
    this.tickAreaBoss(monster, MORROW_KIT, target, distance, dx, dz, dt, t);
  }

  /**
   * Bellwarden, the Drowned Belfry, of the Sunken Belfry: the same brain with its own attacks (`crush`, `sweep`,
   * `toll`, `surge`, `spray`). The surge carries it down its line and the crush is a short step.
   */
  tickBellwarden(monster, target, distance, dx, dz, dt, t) {
    this.tickAreaBoss(monster, BELLWARDEN_KIT, target, distance, dx, dz, dt, t);
  }

  /**
   * Velthra, the Briar Queen of the Briarheart Hollow: the shared brain with her own attacks (`flurry`, `impale`,
   * `thorns`, `pollen`, `leap`, and `bloom` once she is enraged). The impale and the leap carry her forward.
   */
  tickVelthra(monster, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    this.tickAreaBoss(monster, { ...VELTHRA_KIT, pick: (d, roll, last) => pickVelthraSkill(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
  }

  tickSkyrend(monster, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    this.tickAreaBoss(monster, { ...SKYREND_KIT, pick: (d, roll, last) => pickSkyrendSkill(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
  }

  /**
   * Quagmaw, the Mire Hydra of the Drowned Fen: the shared brain with her own attacks (`bite`, `spit`, `sweep`,
   * `submerge`, `gas`, and `ignite` once she is enraged). The surge carries her forward. Her spit leaves three
   * pools of toxic bog that burn every hunter standing in them, a little each second, until they soak away.
   */
  tickQuagmaw(monster, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    const before = monster.state;
    this.tickAreaBoss(monster, { ...QUAGMAW_KIT, pick: (d, roll, last) => pickQuagmawSkill(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
    if (monster.state === 'spit' && before !== 'spit') {
      const until = t + QUAGMAW_MIRE.life * 1000;
      monster.mire = quagmawPools(monster.x, monster.z, monster.skillYaw ?? monster.yaw ?? 0).map((p) => ({ x: p.x, z: p.z, until }));
    }
    const pools = (monster.mire || []).filter((p) => p.until > t);
    monster.mire = pools;
    if (!pools.length) return;
    monster.mireAt ||= new Map();
    for (const p of this.fighters(monster)) {
      if (p.gone || p.hp <= 0) continue;
      if (Math.abs((p.y ?? monster.y) - monster.y) > 4 || !inQuagmawPool(pools, p.x, p.z)) continue;
      if (t < (monster.mireAt.get(p.id) || 0)) continue;
      monster.mireAt.set(p.id, t + QUAGMAW_MIRE.tick * 1000);
      this.hurtByMonster(monster, p, QUAGMAW_MIRE.dmg, t);
    }
  }

  /**
   * Grimthresh, the Wicker Harvester of the Last Sheaf: the shared brain with his own attacks (`reap`, `slam`,
   * `flail`, `crows`, `bale`, `sheaves`, and `pyre` once he is enraged). The slam carries him forward.
   */
  tickGrimthresh(monster, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    this.tickAreaBoss(monster, { ...GRIMTHRESH_KIT, pick: (d, roll, last) => pickGrimthreshSkill(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
  }

  /**
   * Sobekar, the River King of the Primeval Basin: the shared brain with his own attacks (`snap`, `rake`, `tail`,
   * `rush`, `torrent`, `quake`, and `roar` once he is enraged). The snap and the rush carry him forward.
   */
  tickSobekar(monster, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    this.tickAreaBoss(monster, { ...SOBEKAR_KIT, pick: (d, roll, last) => pickSobekarSkill(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
  }

  /**
   * Captain Blacktide, the Pirate King of Blacktide Cove: the shared brain with his own attacks (`cleave`, `sweep`,
   * `shot`, `board`, `powder`, and `tide` once he is enraged). He keeps to the deck of his wreck.
   */
  tickPirateKing(monster, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    this.tickAreaBoss(monster, { ...PIRATE_KING_KIT, pick: (d, roll, last) => pickPirateKingSkill(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
  }

  /**
   * Prince Noctyr, the Dark Prince of the Sunless Court: the shared brain with his own attacks (`rend`, `crescent`,
   * `lance`, `shadowstep`, `eclipse`, and `nightfall` once he is enraged). He keeps to his throne hall.
   */
  tickDarkPrince(monster, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    this.tickAreaBoss(monster, { ...DARK_PRINCE_KIT, pick: (d, roll, last) => pickDarkPrinceSkill(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
  }

  /**
   * Black Rock, the Dark Dwarf King of the Blackrock Delve: the shared brain with his own attacks (`hammerfall`,
   * `sweep`, `rush`, `boulder`, `quake`, and `fissures` once he is enraged). He keeps to his throne hall.
   */
  tickBlackRock(monster, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    this.tickAreaBoss(monster, { ...BLACK_ROCK_KIT, pick: (d, roll, last) => pickBlackRockSkill(d, roll, last, rage) }, target, distance, dx, dz, dt, t);
  }

  /**
   * A boss's signature attack (src/data/bossSpecials.js). True while it has the boss, or as it begins: then the boss's
   * own brain waits. Its marks are fixed as the windup begins, from where the boss and its hunter stand (`monster.special`,
   * sent to every screen as `sp`), and each is judged at its own moment of the strike.
   */
  tickBossSpecial(monster, target, distance, dx, dz, dt, t) {
    const sp = BOSS_SPECIALS[monster.type];
    const state = monster.state || 'idle';
    const rage = monster.hp < monster.maxHp / 2;
    const cast = monster.special;
    const wait = ([a, b]) => (a + this.specialRandom() * (b - a)) * 1000;
    if (state === `${sp.name}wind` && cast) {
      if (t < cast.landsAt) return true;
      monster.state = sp.name;
      cast.at = t;
      cast.hit = new Set();
      cast.left = sp.marks(cast);
    }
    if (monster.state === sp.name && cast?.left) {
      const s = (t - cast.at) / 1000;
      if (sp.move) [monster.x, monster.z] = specialPath(sp, cast, s);
      const due = cast.left.filter((mark) => mark.at <= s + 1e-6);
      if (due.length) {
        cast.left = cast.left.filter((mark) => !due.includes(mark));
        for (const p of this.fighters(monster)) {
          if (p.gone || p.hp <= 0 || cast.hit.has(p.id) || Math.abs((p.y ?? monster.y) - monster.y) > 4) continue;
          const mark = due.find((k) => inMark(k, p.x, p.z));
          if (!mark) continue;
          cast.hit.add(p.id);
          this.hurtByMonster(monster, p, sp.dmg, t, { ...markFrom(mark), knock: sp.knock });
        }
      }
      if (s >= sp.strike) {
        monster.state = 'recover';
        monster.recoverAt = t + sp.rest * 1000;
        monster.specialAt = t + sp.rest * 1000 + wait(rage ? SPECIAL_COOLDOWN.enraged : SPECIAL_COOLDOWN.calm);
      }
      return true;
    }
    if (!target) {
      // Left alone for a while, its next fight starts afresh.
      if (monster.specialAt && t - (monster.specialSeenAt || 0) > 8000) monster.specialAt = 0;
      return false;
    }
    monster.specialSeenAt = t;
    if (!monster.specialAt) monster.specialAt = t + wait(SPECIAL_COOLDOWN.first);
    if (t < monster.specialAt || (state !== 'chase' && state !== 'idle')) return false;
    if (distance < sp.range[0] || distance > sp.range[1] || Math.abs((target.y ?? monster.y) - monster.y) > 4) return false;
    const area = SPECIAL_RINGS[monster.type] || { x: monster.homeX ?? monster.x, z: monster.homeZ ?? monster.z, r: SPECIAL_LEASH };
    if (Math.hypot(target.x - area.x, target.z - area.z) > area.r + 4) return false;
    const yaw = Math.atan2(dx, dz);
    // Where it goes and where it is thrown stay inside the ring, however near the edge the hunter stands.
    const within = (x, z, keep) => {
      const d = Math.hypot(x - area.x, z - area.z);
      const k = d > area.r - keep ? (area.r - keep) / d : 1;
      return [area.x + (x - area.x) * k, area.z + (z - area.z) * k];
    };
    let [ax, az] = sp.aimed ? within(target.x, target.z, sp.keep ?? 1) : [target.x, target.z];
    // A rush goes as far as the ring lets it.
    for (let d = sp.move?.d || 0; d > 0; d -= 0.5) {
      [ax, az] = [monster.x + Math.sin(yaw) * d, monster.z + Math.cos(yaw) * d];
      if (Math.hypot(ax - area.x, az - area.z) <= area.r - 2) break;
      [ax, az] = [monster.x, monster.z];
    }
    // The next is counted from now, in case a stun breaks this one off.
    monster.specialAt = t + wait(rage ? SPECIAL_COOLDOWN.enraged : SPECIAL_COOLDOWN.calm);
    monster.special = { x: monster.x, z: monster.z, yaw, ax, az, n: (monster.special?.n || 0) + 1, landsAt: t + specialWind(sp, rage) * 1000 };
    monster.state = `${sp.name}wind`;
    monster.yaw = yaw;
    monster.mv = 0;
    return true;
  }

  /** The brain the area-attack bosses share: wind up, strike everyone in the area, rest, keep to the ring. */
  tickAreaBoss(monster, kit, target, distance, dx, dz, dt, t) {
    const rage = monster.hp < monster.maxHp / 2;
    const state = monster.state || 'idle';
    const winding = state.endsWith('wind') && kit.skills[state.slice(0, -4)] ? state.slice(0, -4) : null;
    monster.areaKit = kit;
    if (winding) {
      if (t < (monster.attackAt || 0)) return;
      const skill = kit.skills[winding];
      monster.state = winding;
      monster.recoverAt = t + skill.strike * 1000;
      for (const p of this.fighters(monster)) {
        if (p.gone || p.hp <= 0) continue;
        if (Math.abs((p.y ?? monster.y) - monster.y) > 4) continue;
        if (!kit.hits(winding, monster.x, monster.z, monster.skillYaw ?? monster.yaw, p.x, p.z)) continue;
        this.hurtByMonster(monster, p, skill.dmg, t);
      }
      // Some strikes carry it forward (Varkarn's charge and gore), as in solo play: never out of its ring.
      const reach = kit.lunge?.[winding] || 0;
      if (reach) {
        const yaw = monster.skillYaw ?? monster.yaw ?? 0;
        const hx = monster.homeX ?? monster.x;
        const hz = monster.homeZ ?? monster.z;
        // Below zero it leaps back.
        const way = Math.sign(reach);
        for (let d = Math.abs(reach); d > 0; d -= 0.5) {
          const x = monster.x + Math.sin(yaw) * d * way;
          const z = monster.z + Math.cos(yaw) * d * way;
          if (Math.hypot(x - hx, z - hz) > kit.ring.r - 2) continue;
          monster.x = x;
          monster.z = z;
          break;
        }
      }
      return;
    }
    if (kit.skills[state]) {
      if (t < (monster.recoverAt || 0)) return;
      const [a, b] = rage ? kit.cooldown.enraged : kit.cooldown.calm;
      monster.state = 'recover';
      monster.recoverAt = t + (a + Math.random() * (b - a)) * 1000;
      return;
    }
    if (state === 'recover') {
      if (t < (monster.recoverAt || 0)) return;
      monster.state = target ? 'chase' : 'idle';
      return;
    }
    const skill = target ? kit.pick(distance, Math.random(), monster.lastSkill) : null;
    if (skill) {
      monster.state = `${skill}wind`;
      monster.lastSkill = skill;
      monster.skillYaw = Math.atan2(dx, dz);
      monster.yaw = monster.skillYaw;
      monster.attackAt = t + (kit.skills[skill].wind / (rage ? kit.rage : 1)) * 1000;
      return;
    }
    // It keeps to its nest: walks toward a hunter inside it, back to the middle otherwise.
    const homeX = monster.homeX ?? monster.x;
    const homeZ = monster.homeZ ?? monster.z;
    const inNest = target && Math.hypot(target.x - kit.ring.x, target.z - kit.ring.z) < kit.ring.r + 4;
    const gx = inNest ? target.x : homeX;
    const gz = inNest ? target.z : homeZ;
    const gd = Math.hypot(gx - monster.x, gz - monster.z);
    const stop = inNest ? 3 : 0.5;
    // It turns, gathers speed and brakes the way the other monsters do (server/monsterMotion.js).
    const motion = motionProfile({ ...monster, speed: monster.speed || kit.speed });
    if (gd > stop) {
      monster.state = target ? 'chase' : 'idle';
      const slowed = t < (monster.slowUntil || 0) ? (monster.slowMul || 1) : 1;
      const next = steer(monster, gx, gz, { maxSpeed: motion.speed * slowed, stop }, dt);
      if (next && Math.hypot(next.x - homeX, next.z - homeZ) <= kit.ring.r - 2) {
        monster.x = next.x;
        monster.z = next.z;
      } else if (next) monster.mv = 0;
    } else {
      monster.state = target ? 'chase' : 'idle';
      brake(monster, dt);
    }
    if (target && gd <= stop) turnToward(monster, Math.atan2(dx, dz), motion.turn, dt);
  }

  /**
   * An armor guard the hunter's screen fired on a blow World 1 dealt (src/systems/enchanting.js onEnchantHurt): Mana
   * Shield's barrier and Phantom's phase count here too, as they do off World 1. Only from armor enchantments the
   * hunter wears (their gear_report), only just after a blow, and no more often than the worn chance allows: each
   * blow earns the chance of a guard (12% Mana Shield, 10% Phantom), a guard spends one whole.
   */
  claimGuard(session, fx) {
    if (fx.a !== 'barrier' && fx.a !== 'phase') return false;
    const worn = session.liveVisual?.ench?.a || [];
    if (!worn.includes(fx.e)) return false;
    const g = armorGuards(worn.map((id) => ENCHANT_BY_ID[id]).filter(Boolean))[fx.a];
    const t = this.now();
    if (!g || !(t - (session.lastMonsterHitAt || -1e9) <= GUARD_CLAIM_MS)) return false;
    const credit = (session.guardCredit ||= {});
    if ((credit[fx.a] ?? 1) < 1) return false;
    credit[fx.a] = (credit[fx.a] ?? 1) - 1;
    if (fx.a === 'barrier') {
      session.barrierUntil = t + 3000;
      session.barrierDr = Math.min(0.3, Number(g.power) || 0);
    } else session.phaseUntil = t + Math.min(1.5, Number(g.power) || 0) * 1000;
    return true;
  }

  /**
   * Volcanum's and the Yeti King's ceiling spikes (src/data/ceilingSpikes.js). While the lord lives and hunters
   * stand in its chamber within reach, it rolls a volley every few seconds around them, tells every hunter nearby
   * (`ceiling_spikes`: one volley, the same on every screen), and judges each spike as it shatters: every hunter
   * inside its circle then is hurt once, through the lord's own blow, and knocked back from the spike.
   */
  tickCeilingSpikes(t) {
    const C = CEILING_SPIKES;
    for (const monster of this.monsters) {
      const kind = ceilingOf(monster.type);
      if (!kind) continue;
      const den = CEILING_DENS[kind];
      const S = monster.spikes || (monster.spikes = { cool: C.firstDelay, falling: [], seen: new Map(), lastT: t });
      const dt = Math.max(0, Math.min(0.5, (t - S.lastT) / 1000));
      S.lastT = t;
      // Spikes already falling come down whatever happens to the lord meanwhile.
      for (const sp of [...S.falling]) {
        if (t < sp.hitAt) continue;
        S.falling.splice(S.falling.indexOf(sp), 1);
        for (const p of this.fighters(monster)) {
          if (p.gone || p.hp <= 0 || !inAoi(p, monster, C.reach + 10)) continue;
          if (!underSpike(sp, p.x, p.y, p.z, den.floor)) continue;
          this.hurtByMonster(monster, p, C.dmg, t, { x: sp.x, z: sp.z, knock: C.knock });
        }
      }
      const alive = !monster.dead && monster.hp > 0;
      const hunters = [];
      if (alive) {
        for (const p of this.players.values()) {
          if (p.gone || p.hp <= 0 || !inAoi(p, monster, C.reach)) continue;
          if (!inCeilingChamber(kind, p.x, p.z)) continue;
          // Where they are heading: their run over the last quarter second or so.
          const prev = S.seen.get(p.id);
          let lead = prev?.lead || { x: 0, z: 0 };
          if (!prev || t - prev.t >= 250) {
            const span = prev ? (t - prev.t) / 1000 : 0;
            lead = prev && span < 1.5 ? { x: (p.x - prev.x) / span * C.lead, z: (p.z - prev.z) / span * C.lead } : { x: 0, z: 0 };
            S.seen.set(p.id, { x: p.x, z: p.z, t, lead });
          }
          hunters.push({ x: p.x, z: p.z, lead });
        }
      }
      if (!hunters.length) {
        S.cool = Math.max(S.cool, 2.5);
        if (!alive) S.cool = C.firstDelay;
        S.seen.clear();
        continue;
      }
      S.cool -= dt;
      if (S.cool > 0) continue;
      S.cool = ceilingCooldown(monster, this.spikeRandom);
      const spikes = rollVolley(kind, monster, hunters, this.spikeRandom);
      if (!spikes.length) continue;
      for (const sp of spikes) S.falling.push({ x: sp.x, z: sp.z, hitAt: spikeImpactAt(t, sp) });
      const volley = { id: monster.id, den: kind, at: t, s: packVolley(spikes) };
      for (const observer of this.players.values()) {
        if (!observer.gone && inAoi(observer, monster, this.aoi)) this._send(observer.ws, 'ceiling_spikes', volley);
      }
    }
  }

  /**
   * A dodge roll the hunter's screen shows (its act) slips monster blows here too, as it does on their screen and on
   * everyone else's: the roll's own invulnerable span (ROLL_INVULN_MS, Player.tryRoll), from when it began. Only a new
   * roll counts, no sooner than ROLL_GAP_MS after the last, and no more than ROLL_BUDGET in ROLL_BUDGET_MS: a hunter's
   * stamina allows no more.
   */
  noteRoll(session, prev, act) {
    if (session.hp <= 0) return;
    if (act?.s !== 'roll') return;
    const t = Math.min(0.42, Math.max(0, Number(act.t) || 0));
    const fresh = prev?.s !== 'roll' || t + 0.05 < (Number(prev.t) || 0);
    if (!fresh) return;
    const now = this.now();
    const since = now - t * 1000;
    if (since - (session.rollAt ?? -1e9) < ROLL_GAP_MS) return;
    const recent = (session.rollTimes || []).filter((at) => now - at < ROLL_BUDGET_MS);
    if (recent.length >= ROLL_BUDGET) return;
    recent.push(now);
    session.rollTimes = recent;
    session.rollAt = since;
    session.rollUntil = since + ROLL_INVULN_MS;
  }

  /**
   * Ordinary and special monster strikes share the solo armor and Defense calculation. `from` (optional, a
   * point and a strength) knocks the hunter back from it on their own screen, as a falling spike does.
   */
  /**
   * The warlock throws its fel bolt at where the hunter stands now. Every screen is told the point (monsterView's
   * `aim`) and draws the bolt flying there; it lands after the flight (landFelBolt).
   */
  throwFelBolt(monster, target, t) {
    const r = (v) => Math.round(v * 100) / 100;
    const ax = r(target.x);
    const az = r(target.z);
    const ay = r((Number.isFinite(target.y) ? target.y : monster.y) + 1);
    monster.aim = [ax, ay, az];
    monster.felBolt = { id: target.id, ox: monster.x, oz: monster.z, ax, ay, az, at: t + felBoltMs(Math.hypot(ax - monster.x, az - monster.z)) };
  }

  /** The bolt lands: it strikes its hunter only if they still stand in its path (a step aside or a roll dodges it). */
  landFelBolt(monster, t) {
    const b = monster.felBolt;
    monster.felBolt = null;
    const p = this.players.get(b.id) || this.runs.champion(b.id);
    if (!p || p.gone || p.hp <= 0 || !sameCopy(p, monster)) return;
    if (Number.isFinite(p.y) && Math.abs(p.y + 1 - b.ay) > 3) return;
    if (!felBoltStrikes(b.ox, b.oz, b.ax, b.az, p.x, p.z)) return;
    this.hurtByMonster(monster, p, monster.dmg, t);
  }

  hurtByMonster(monster, target, damage, t, from = null) {
    // Phantom: faded from the world, as invulnerable as on the hunter's own screen.
    if (t < (target.phaseUntil || 0)) return;
    if (monster?.blowMul === 0) return; // An explicit zero-damage encounter.
    // Mid-roll: the blow passes through, as everyone saw it do.
    if (t < (target.rollUntil || 0)) return;
    if (t < target.arrivingUntil) return;
    // Upgraded armor: 1% for each silver or gold step on the pieces worn that the blow misses outright.
    // Only armor the hunter meets the requirements of counts (server/gearGate.js).
    const armor = usableArmor(target);
    const evade = evadeFromUpgrades(Object.values(armor), target.combatUpgrades, gearById);
    if (evade > 0 && this.evadeRandom() < evade) {
      if (target.champion) return;
      this._send(target.ws, 'monster_hit', { monster_id: monster.id, damage: 0, hp: target.hp, evaded: true });
      return;
    }
    const oldHp = target.hp;
    const weapon = worldCombatItem(target);
    // Mana Shield: 30% less, inside the usual ceiling on damage reduction (Player.hurt).
    const barrier = t < (target.barrierUntil || 0) ? target.barrierDr || 0 : 0;
    const reduction = monsterDefense(target, t, armorReduction(armor, weapon) + barrier);
    // Every blow (ordinary, special, falling spike) grows with the monster's level (monsterHitDamage).
    const blow = monsterHitDamage(Math.max(1, damage || 2) * (monster?.blowMul || 1), monster?.level);
    // Whoever holds the front of a group takes less (ROLE_EFFECTS in src/data/groupFinder.js).
    const guard = this.runs.guardOf(target.id);
    const taken = mitigatedDamage(blow, levelForXp(target.defenseXp || 0, 'defense'), reduction);
    target.hp = Math.max(0, oldHp - (guard ? Math.max(1, Math.round(taken * (1 - guard))) : taken));
    target.lastMonsterHitAt = t;
    this.runs.hurt(target, oldHp - target.hp);
    if (target.champion) {
      this.dirty.add(target.id);
      return;
    }
    // Each blow earns the worn chance of each armor guard (claimGuard).
    if (target.liveVisual?.ench?.a?.length) {
      const guards = armorGuards(target.liveVisual.ench.a.map((id) => ENCHANT_BY_ID[id]).filter(Boolean));
      const credit = (target.guardCredit ||= {});
      for (const type of ['barrier', 'phase']) if (guards[type]) credit[type] = Math.min(GUARD_CREDIT_MAX, (credit[type] ?? 1) + guards[type].chance);
    }
    const knock = from ? { kx: Math.round(from.x * 100) / 100, kz: Math.round(from.z * 100) / 100, kn: from.knock } : {};
    this._send(target.ws, 'monster_hit', { monster_id: monster.id, damage: oldHp - target.hp, hp: target.hp, ...knock });
    this.dirty.add(target.id);
    this.social.onHp(target, oldHp);
    this.persistPose(target);
  }

  tick() {
    const t = this.now();
    this.trade.tick();
    // Colosseum ready checks expire here. Without it, an ignored offer locks every fighter in that proposal.
    this.pvp?.tick();
    this.finder.tick();
    this.joinQueue.expire(t);
    for (const p of [...this.players.values()]) {
      if (p.hiresDirty) void this.hirelings.save(p);
      if (t - p.last > IDLE_MS) {
        // A connection that went silent (a phone asleep, a lost network), not a hunter who chose to go.
        this.drop(p, true, true);
        continue;
      }
      const idle = this.joinQueue.idleAction(p, t);
      if (idle === 'warn') {
        p.idleWarned = true;
        const kickMs = this.joinQueue.kickMsFor(p);
        const remainMs = Math.max(0, kickMs - (t - (p.lastInput ?? p.helloAt ?? t)));
        send(p.ws, TYPES.idle_warning, { inSeconds: Math.max(1, Math.round(remainMs / 1000)) });
      } else if (idle === 'kick') {
        if (p.caps?.idle) send(p.ws, TYPES.idle_kick, { reason: 'idle' });
        this.drop(p, true);
      }
    }
    if (this.joinQueue.hasRoom(this.players)) void this.tryAdmit();
    for (const n of this.nodes) {
      if (!n.ready && n.respawnAt && t >= n.respawnAt) {
        // An ore rock above copper grows back as a silver deposit 2 times in 100 and a gold one 1 time in 100;
        // a silver or gold deposit, once mined, grows back by the same roll from its own ore. One roll here, so
        // every hunter on World 1 sees the same rock.
        if (n.kind === 'mine' && n.home) n.type = rollDepositType(n.home, this.depositRandom());
        n.ready = true;
        n.respawnAt = 0;
        n.readyAt = t;
        this.dirtyNodes.add(n.id);
      }
    }
    this.pruneWorldTrees(t);
    this.expireFires(t);
    for (const expired of [...this.resume.values()]) {
      if (t - expired.at > RESUME_MS) this.resume.delete(expired.token);
    }
    for (const [token, at] of this.replaced) if (t - at > REPLACED_MS) this.replaced.delete(token);

    if (this.social.tick) this.social.tick();
    else this.social.parties.expire();
    for (const p of this.players.values()) if ((p.zone === 'cave' || this.dens.of(p.id)) && this.dens.settle(p)) {
      this.letGo(p);
      this.sendSnapshot(p);
      this.tellCopy(p);
    }
    this.dens.tick(t);
    this.combatLoot.tick().catch((err) => console.warn('combatLoot.tick', err?.message || err));
    this.runs.tick(t);
    this.tickUncontrolledMonsters(t);
    this.tickCeilingSpikes(t);
    this.tickRiftRuns(t);
    this.ground.tick(t);

    this.tickCount += 1;
    const farTick = this.tickCount % this.farEvery === 0;
    const dirtyMonsters = this.monsters.filter((m) => this.dirtyMonsters.has(m.id));
    const dirtyNodes = this.nodes.filter((n) => this.dirtyNodes.has(n.id));
    const firesDirty = this.firesDirty;
    this.firesDirty = false;
    const hasEntityDelta = dirtyMonsters.length || dirtyNodes.length || firesDirty;
    const dirtyPlayers = this.dirty.size;
    // Pose broadcasts stay inside the 96-unit AOI. Near hunters (aoiNear)
    // get ~15 Hz patches; the outer ring is about farHz (default 4 Hz).
    // AOI membership can change when the observer moves even if the entity is idle.
    if (!dirtyPlayers && !hasEntityDelta && !farTick) return;

    const online = this.players.size;
    const champions = this.runs.company();
    // What stands in one party's copy of an instance is looked up for that party alone.
    const monstersIn = byCopy(this.monsters);
    const nodesIn = byCopy(this.nodes);
    for (const observer of this.players.values()) {
      if (!observer.interest) observer.interest = new Map();
      const upsert = [];
      const remove = [];
      const company = observer.pvpMatchId ? this.pvp.company(observer) : champions;
      // Champions go when their match does, without a word: whoever saw them is told here.
      for (const id of observer.company || []) if (!company.some((c) => c.id === id) && !this.players.has(id) && observer.interest.delete(id)) remove.push(id);
      observer.company = company.map((c) => c.id);
      for (const other of company.length ? [...this.players.values(), ...company] : this.players.values()) {
        if (other.id === observer.id) continue;
        const prev = observer.interest.get(other.id);
        const visible = inAoi(observer, other, this.aoi);
        if (!visible) {
          if (prev) {
            remove.push(other.id);
            observer.interest.delete(other.id);
          }
          continue;
        }
        const near = inAoi(observer, other, this.aoiNear);
        const due = near || farTick || !prev;
        if (!due) continue;
        const q = quantizedPlayer(other);
        const patch = playerPatch(prev, q, { full: !prev });
        if (!patch) continue;
        observer.interest.set(other.id, q);
        upsert.push(patch);
      }
      const entityDelta = {};
      if (!observer.monsterInterest) observer.monsterInterest = new Set();
      if (!observer.nodeInterest) observer.nodeInterest = new Set();
      // Reconcile visibility independently of dirty state: stationary monsters must appear
      // when a player enters range, and disappear when they leave it.
      const visibleMonsters = (monstersIn.get(observer.denCopy || null) || []).filter((m) => inAoi(observer, m, this.aoi));
      const visibleMonsterIds = new Set(visibleMonsters.map((m) => m.id));
      const mon = visibleMonsters.filter((m) => !observer.monsterInterest.has(m.id) || this.dirtyMonsters.has(m.id)).map((m) => monsterView(m, this.now()));
      const monRemove = [...observer.monsterInterest].filter((id) => !visibleMonsterIds.has(id));
      observer.monsterInterest = visibleMonsterIds;
      if (mon.length || monRemove.length) entityDelta.monsters = { upsert: mon, remove: monRemove };
      const visibleNodes = (nodesIn.get(observer.denCopy || null) || []).filter((n) => inAoi(observer, n, this.aoi));
      const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));
      const nodes = visibleNodes.filter((n) => !observer.nodeInterest.has(n.id) || this.dirtyNodes.has(n.id)).map(nodeView);
      const nodeRemove = [...observer.nodeInterest].filter((id) => !visibleNodeIds.has(id));
      observer.nodeInterest = visibleNodeIds;
      if (nodes.length || nodeRemove.length) entityDelta.nodes = { upsert: nodes, remove: nodeRemove };
      // Campfires never change once lit: each is sent when it comes into view and dropped when it leaves or goes out.
      if (!observer.fireInterest) observer.fireInterest = new Set();
      const visibleFires = this.fires.filter((f) => inAoi(observer, f, this.aoi));
      const fireIds = new Set(visibleFires.map((f) => f.id));
      const fireNew = visibleFires.filter((f) => !observer.fireInterest.has(f.id)).map((f) => fireView(f, t));
      const fireRemove = [...observer.fireInterest].filter((id) => !fireIds.has(id));
      observer.fireInterest = fireIds;
      if (fireNew.length || fireRemove.length) entityDelta.fires = { upsert: fireNew, remove: fireRemove };
      if (!upsert.length && !remove.length && !entityDelta.monsters && !entityDelta.nodes && !entityDelta.fires) continue;
      const payload = {};
      if (upsert.length) payload.upsert = upsert;
      if (remove.length) payload.remove = remove;
      if (observer.lastOnline !== online) {
        payload.online = online;
        observer.lastOnline = online;
      }
      if (entityDelta.monsters || entityDelta.nodes || entityDelta.fires) payload.entities = entityDelta;
      send(observer.ws, TYPES.delta, payload);
    }
    this.dirty.clear();
    this.dirtyMonsters.clear();
    this.dirtyNodes.clear();
  }
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => {
      server.off('error', reject);
      resolve(server);
    });
  });
}

function healthBody(world) {
  return JSON.stringify({
    ok: true,
    protocol: PROTOCOL,
    // Which commit this server runs, so a server left behind the published site is easy to spot.
    build: String(process.env.RENDER_GIT_COMMIT || '').slice(0, 12) || null,
    players: world.size,
    queue: world.joinQueue?.size ?? 0,
    maxPlayers: world.joinQueue?.maxPlayers ?? 0,
    tickHz: TICK_HZ,
    aoi: world.aoi,
    aoiNear: world.aoiNear,
    farHz: world.farHz,
    zoneCap: world.zoneCap,
  });
}

function corsHeaders(origin, allowed) {
  const headers = {
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'Content-Type',
    vary: 'Origin',
  };
  if (origin && originAllowed(origin, allowed)) headers['access-control-allow-origin'] = origin;
  else if (!allowed.length) headers['access-control-allow-origin'] = '*';
  return headers;
}

export async function createWorldServer(options = {}) {
  const persist = options.persist || await openPersistence({
    memory: options.memory,
    adapterKind: options.adapterKind,
  });
  const world = new World({
    persist,
    cryptoChain: options.cryptoChain,
    env: options.env || process.env,
    now: options.now,
    combatRandom: options.combatRandom,
    arenaRandom: options.arenaRandom,
    shrineRandom: options.shrineRandom,
    pvpCountdownMs: options.pvpCountdownMs,
    pvpLevelOf: options.pvpLevelOf,
    finderRandom: options.finderRandom,
    pvpCup: options.pvpCup,
    spikeRandom: options.spikeRandom,
    tickMs: options.tickMs,
    verifyToken: options.verifyToken,
    verifyMembership: options.verifyMembership,
    aoi: options.aoi,
    aoiNear: options.aoiNear,
    farHz: options.farHz,
    zoneCap: options.zoneCap,
    monsters: options.monsters,
    nodes: options.nodes,
    friends: options.friends,
    friendsCap: options.friendsCap,
    partyMax: options.partyMax,
    inviteTtl: options.inviteTtl,
    maxPlayers: options.maxPlayers,
    queueGraceMs: options.queueGraceMs,
    idleKickMs: options.idleKickMs,
    idleKickLegacyMs: options.idleKickLegacyMs,
    idleWarningMs: options.idleWarningMs,
    queueStatusThrottleMs: options.queueStatusThrottleMs,
    maxConnPerIp: options.maxConnPerIp,
    isStaff: options.isStaff,
    staffLookup: options.staffLookup,
    staffCacheMs: options.staffCacheMs,
  });
  const allowed = options.allowedOrigins || parseOrigins(world.env);
  const server = http.createServer((req, res) => {
    const path = (req.url || '/').split('?')[0];
    const origin = req.headers.origin;
    if (!originAllowed(origin, allowed)) {
      res.writeHead(403);
      res.end('origin not allowed');
      return;
    }
    const headers = corsHeaders(origin, allowed);
    if (req.method === 'OPTIONS') {
      res.writeHead(204, headers);
      res.end();
      return;
    }
    if (path === '/client-error' && req.method === 'POST') {
      // A player's browser failed to load: log its message and stack so it can be traced. Small and rate-limited.
      const now = Date.now();
      if (now - (world.lastClientError || 0) < 2000) {
        res.writeHead(429, headers);
        res.end();
        return;
      }
      world.lastClientError = now;
      let body = '';
      req.on('data', (c) => {
        if (body.length < 4096) body += c;
      });
      req.on('end', () => {
        console.error('[client-error]', body.slice(0, 4096).replace(/[\r\n]+/g, ' | '));
        res.writeHead(204, headers);
        res.end();
      });
      return;
    }
    if (path === '/healthz' || path === '/health' || path === '/') {
      headers['content-type'] = 'application/json';
      res.writeHead(200, headers);
      res.end(healthBody(world));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: MAX_PAYLOAD,
    verifyClient: (info) => originAllowed(info.origin, allowed),
  });
  wss.on('connection', (ws, req) => world.accept(ws, req));
  const port = Number(options.port ?? process.env.PORT ?? 8080);
  await listen(server, Number.isFinite(port) ? port : 8080);
  world.start();
  const close = async () => {
    world.stop();
    for (const p of [...world.players.values()]) world.drop(p, true);
    for (const row of world.joinQueue.entries()) {
      world.joinQueue.remove(row);
      const session = row.session;
      if (session && !session.gone) {
        session.queued = false;
        session.gone = true;
        if (session.ws?.readyState === WebSocket.OPEN) session.ws.close();
      }
    }
    await world.idle();
    await new Promise((resolve) => wss.close(resolve));
    await new Promise((resolve) => server.close(resolve));
    await persist.close?.();
  };
  return { server, wss, world, persist, close, port: server.address().port };
}
