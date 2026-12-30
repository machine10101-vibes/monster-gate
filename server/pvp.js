import { randomBytes } from 'node:crypto';
import { ProtocolError } from './protocol.js';
import { DEF_PER_POINT, gearById } from '../src/data/catalog.js';
import { meetsGear, usableArmor } from './gearGate.js';
import { fillMatch, nextMatch } from './pvpTeams.js';
import { createPvpCalls } from './pvpCalls.js';
import { createStandings } from './pvpStandings.js';
import { createArenaSkills } from './pvpSkills.js';
import { createShrines } from './pvpShrines.js';
import { createGuard } from './pvpGuard.js';
import { createStrikes } from './pvpStrikes.js';
import { createBrain } from './pvpBrain.js';
import { createField } from './pvpField.js';
import { createGauntlet } from './pvpGauntlet.js';
import { createCup } from './pvpCup.js';
import { createLessons } from './pvpLessons.js';
import { createWatch } from './pvpWatch.js';
import { FIELD, campClosed, fieldStart } from '../src/data/battlefield.js';
import { drawChampions, evenMeasure, makeChampion, measureOf } from './pvpChampions.js';
import { EVEN_LEVEL, skillCap } from '../src/data/evenFooting.js';
import { championById, championSkill } from '../src/data/champions.js';
import { LESSON_ARENA, LESSON_MASTER } from '../src/data/lessons.js';
import { ITEMS } from '../src/data/items.js';
import { levelForXp } from '../src/data/gathering.js';
import { PVP_BRACKETS, bracketRating, normalizePvpLog, recordPvpBattle, recordPvpKill, recordPvpResult } from '../src/data/pvpLog.js';
import { SUDDEN_DEATH_MS, arenaBlocked, arenaById, arenaCrosses, arenaGround, arenaSight, arenaStart, pickArena } from '../src/data/arenas.js';
import { matchPoints } from '../src/data/combatPoints.js';
import { STAND_IN_AGAIN_MS, STAND_IN_ALONE_MS, STAND_IN_MS, STAND_IN_POINTS, standInMove, standInSkill } from '../src/data/standIns.js';
import { PVP_LEVEL, PVP_TIERS, pvpTier, tierRange } from '../src/data/pvpTiers.js';
import { BACKSTAB_MULT, backstabWeapon, isBehind } from '../src/systems/rogue.js';
import { armorReduction, hitChance, hunterLevel, mitigatedDamage, strengthMultiplier } from '../src/data/combatStats.js';

const DEFAULT_RATING = 1000;
const PROPOSAL_MS = 20_000;
/** From the moment a match is made to the moment the gates open: the coliseum is raised on every screen meanwhile. */
const COUNTDOWN_MS = 9_000;
const NEXT_BOUT_MS = 6_500;
/** How long the results stay up before World 1 sends the fighters home itself. */
const RESULT_EXIT_MS = 90_000;
/** Sudden death: a wound to everyone still standing, this often, each worse than the last. */
const SUDDEN_STEP_MS = 4_000;
const SUDDEN_STEP_SHARE = 0.04;
/** The most a full blow weighs, or this share of the health of whoever takes it if that is more; and never more than the second share of it. */
const BLOW_PLAIN = 18;
const BLOW_SHARE = 0.045;
const BLOW_BEAR = 0.3;
/**
 * Everybody is sent out in the Colosseum's own padding, which takes this share of a blow; armour adds to it up to what
 * the best of it takes anywhere (armorReduction), so every piece still counts and nobody comes out in next to nothing.
 */
const PADDING = 0.25;
const ARMOR_BEST = 0.5;
/** How long a roll lasts on a hunter's own screen (Player.tryRoll): nobody has a guard up in the middle of one. */
const ROLL_MS = 380;
/** How long a hunter driven back has to get there. */
const SHOVED_MS = 600;
/** What a plain shot is worth of a full blow. */
const SHOT_SHARE = 0.7;
/** The most champions World 1 has out on the sand at once, in all its matches together. */
const CHAMPIONS_MOST = 48;
/** One hunter is not sent in and out of practice faster than this. */
const PRACTICE_GAP_MS = 1_000;
/** A fighter whose connection is lost stands where they were for this long, and may be struck; back in time, they fight on. */
const SEAT_KEPT_MS = 45_000;
/** How a match came out is kept this long for whoever was away when it ended. */
const OUTCOME_KEPT_MS = 180_000;
/** What a hunter takes back from whoever stood in their place: where they are, what they carry, and how the fight has gone. */
const SEAT = [
  'x', 'y', 'z', 'yaw', 'zone', 'hp', 'maxHp', 'classId', 'skillsLearned', 'weapon', 'held', 'armor', 'gear', 'combatWeapon', 'combatArmor', 'combatUpgrades', 'liveVisual', 'liveTalents',
  'pvpMatchId', 'pvpTeam', 'pvpDead', 'pvpReturnPose', 'pvpReturnHp', 'pvpOwnMax', 'pvpRollAt', 'pvpInvulnUntil', 'pvpFellAt', 'pvpRiseAt', 'pvpRating', 'pvpWins', 'pvpLosses', 'pvpLog', 'pvpField', 'pvpGauntlet', 'pvpCup', 'pvpLessons', 'pvpTitle',
];

function arenaWeapon(player) {
  const id = Object.hasOwn(player, 'combatWeapon') ? player.combatWeapon : player.weapon;
  const g = gearById(id);
  // A weapon the hunter lacks the levels for fights bare-handed, as in the open world (server/gearGate.js).
  return g && meetsGear(player, g) ? g.item : ITEMS[0];
}

const statLevel = (player, id) => levelForXp(player[id + 'Xp'] || 0, id);

/** A Rogue with a dagger, one-handed sword or mace who strikes from behind their opponent, or out of hiding, lands a backstab. */
export function arenaBackstab(attacker, target, unseen = false) {
  if (attacker?.classId !== 'rogue') return false;
  const g = gearById(Object.hasOwn(attacker, 'combatWeapon') ? attacker.combatWeapon : attacker.weapon);
  if (!g || !backstabWeapon(g.wtype) || !meetsGear(attacker, g)) return false;
  return unseen || isBehind(target.x, target.z, target.yaw, attacker.x, attacker.z);
}

/**
 * A full blow of a hunter's own weapon, whatever kind it is: what every skill is counted in (src/data/arenaSkills.js),
 * so no class's skills hit harder than another's for the weapon alone. Weapon power is compressed for the arena without
 * flattening gear tiers. Bows and staves are made with less damage for the same standing, and it is Agility that puts
 * weight behind a bow and Spirit behind a staff, as Strength does behind a blade.
 *
 * No blow is heavier than whoever it falls on can bear: a hunter of few levels is not felled in two, and one of many,
 * with fifty times the health, is not nibbled at for minutes.
 *
 * `even` is the one measure everybody in a match on even footing is weighed by (src/data/evenFooting.js), or null.
 */
function heftOf(session, target, even = null) {
  const item = arenaWeapon(session);
  const ranged = item.kind === 'ranged';
  const craft = !ranged ? 'strength' : item.spell || /staff|wand/.test(item.style || '') ? 'spirit' : 'agility';
  const health = target.maxHp || 20;
  const weight = even ? even.weapon : (item.dmg || 9) / (ranged ? 7 : 9);
  return Math.min(Math.max(BLOW_PLAIN, health * BLOW_SHARE), health * BLOW_BEAR, 5 * Math.sqrt(weight) * strengthMultiplier(even ? EVEN_LEVEL : statLevel(session, craft)));
}
/** What is left of a blow by the time it is through their guard: exact, for it is rounded once, when it lands. */
function softened(target, raw, even = null) {
  const worn = (even ? Math.min(ARMOR_BEST, even.defense * DEF_PER_POINT) : armorReduction(usableArmor(target), arenaWeapon(target))) / ARMOR_BEST;
  return mitigatedDamage(raw * 1000, even ? EVEN_LEVEL : statLevel(target, 'defense'), PADDING + worn * (ARMOR_BEST - PADDING)) / 1000;
}

/** A plain blow, or a plain shot, which is lighter for being loosed from out of reach. What its kind of weapon makes of it is counted as it lands (server/pvpStrikes.js). */
function arenaStrike(item, attacker, target, unseen, even = null) {
  const ranged = item.kind === 'ranged';
  let raw = heftOf(attacker, target, even) * (ranged ? SHOT_SHARE : 1);
  if (!ranged && arenaBackstab(attacker, target, unseen)) raw *= BACKSTAB_MULT;
  return softened(target, raw, even);
}
/** Whether they have a shield on their arm: one that a weapon for both hands leaves on their back stops nothing. */
const shielded = (player) => !!usableArmor(player).shield && !/^two|spear|scythe|dual/.test(gearById(arenaWeapon(player).id)?.wtype || '') && arenaWeapon(player).kind !== 'ranged';

const sizeOf = (mode) => Number(mode[0]);

/**
 * The Colosseum: from level 20 hunters sign up for 1v1, 2v2 or 3v3, alone or as a party, and are matched into even teams
 * with others of their own ten levels (src/data/pvpTiers.js). Every match
 * is fought in one of the five coliseums (src/data/arenas.js), picked at random. The team with the last hunter standing
 * wins the Combat Points; everyone then sees how the battle went until they leave.
 */
export function createPvpRuntime(world, opts = {}) {
  /** Who is waiting, first come first served: each entry is a hunter, or a party that stays together, in one tier of levels. */
  const queues = new Map(PVP_BRACKETS.map((mode) => [mode, []]));
  const told = new Map();
  const matches = new Map();
  const proposals = new Map();
  const now = opts.now || world.now;
  const random = opts.random || Math.random;
  const arenaRandom = opts.arenaRandom || Math.random;
  const opensIn = opts.countdownMs ?? COUNTDOWN_MS;
  const levelOf = opts.levelOf || ((p) => hunterLevel((stat) => statLevel(p, stat)));
  /** The champions out on the sand, by id. They are fighters in a match and nothing else: never among World 1's players. */
  const champions = new Map();
  /** Fighters whose connection was lost in a match, by id: each a copy of the hunter that stands in their place. */
  const absent = new Map();
  /** How it came out, for those who were not there to see it: { at, frame } by id. */
  const outcomes = new Map();
  const live = (w, id) => {
    const player = champions.get(id) || absent.get(id) || w.players.get(id);
    return player && !player.gone && player.authed ? player : null;
  };
  const send = (player, type, data = {}) => { if (!player.champion && !player.away) world._send(player.ws, type, data); };
  /** In a match with champions that costs nobody anything to be called out of: not one of the Cup's. */
  const practising = (p) => { const m = matches.get(p.pvpMatchId); return !!m?.practice && !m.cup; };
  /** Somewhere a match cannot take a hunter from. Out of a practice match it can, and from watching one. */
  const busy = (p) => !!(p.riftRunId || p.charterActive || p.charterBusy || (p.pvpMatchId ? !(p.pvpWatching || practising(p)) : String(p.zone || '').startsWith('colosseum')));
  /** On their feet; or they will be, once they are back from a practice match, or one that is over, that felled them. */
  const fit = (p) => {
    const m = matches.get(p.pvpMatchId);
    return (practising(p) || (m && over(m)) ? p.pvpReturnHp ?? p.hp : p.hp) > 0;
  };
  const inMatch = (match, id) => {
    const p = live(world, id);
    return p && p.pvpMatchId === match.id ? p : null;
  };
  /** Everybody still there, those who watch (server/pvpWatch.js) with those who fight; or only one of them. */
  const tell = (match, type, data, only = null) => {
    for (const id of only ? [only] : [...match.hunters, ...match.watchers]) {
      const p = inMatch(match, id);
      if (p) send(p, type, data);
    }
  };
  const teamOf = (match, id) => (match.teams[0].includes(id) ? 0 : 1);
  const standing = (match, team) => match.teams[team].map((id) => inMatch(match, id)).filter((p) => p && !p.pvpDead);
  const over = (match) => match.finished || match.winner !== undefined;
  /** Whether there is a champion in it, for World 1 to think for. */
  const minded = (match) => match.players.length > match.hunters.length;

  /* ------------------------------------------------ signing up ------------------------------------------------ */

  /** Why somebody is too young for the Colosseum, or null. */
  const tooYoung = (p, self) => {
    const level = levelOf(p);
    if (level >= PVP_LEVEL) return null;
    return self ? `The Colosseum opens at level ${PVP_LEVEL}. You are level ${level}.` : `${p.name} is level ${level}. The Colosseum opens at level ${PVP_LEVEL}.`;
  };
  const admit = (group, leader) => {
    for (const p of group) {
      const why = tooYoung(p, p === leader);
      if (why) throw new ProtocolError('pvp_level', why);
    }
  };
  /** The one tier a whole group signs up in. A party spread over two would put somebody among hunters far above them. */
  const tierFor = (group, leader) => {
    admit(group, leader);
    const tier = pvpTier(levelOf(leader));
    const other = group.find((p) => pvpTier(levelOf(p)) !== tier);
    if (other) throw new ProtocolError('pvp_level', `Your party must be in one level tier. You are in ${tierRange(tier)}, ${other.name} in ${tierRange(pvpTier(levelOf(other)))}.`);
    return tier.id;
  };
  /** Who signs up when `leader` does: a party's leader brings the party, anyone else comes alone and is given a team. */
  const groupFor = (mode, leader) => {
    const size = sizeOf(mode);
    const party = size > 1 ? world.social.parties.partyOf(leader.id) : null;
    if (!party) return [leader];
    if (party.leader !== leader.id) throw new ProtocolError('pvp_team', 'Your party leader signs the team up.');
    if (party.members.length > size) throw new ProtocolError('pvp_team', `A ${mode} team holds ${size} hunters. Your party has ${party.members.length}.`);
    const members = party.members.map((m) => live(world, m.id));
    if (members.some((p) => !p || busy(p))) throw new ProtocolError('pvp_team', 'Every teammate must be online and free to fight.');
    return members;
  };
  /** Solo duels ignore parties. All other lists must still represent the whole current party. */
  const together = (ids, mode) => {
    if (mode === '1v1') return true;
    const party = world.social.parties.partyOf(ids[0]);
    if (ids.length === 1) return !party;
    return !!party && party.members.length === ids.length && party.members.every((m) => ids.includes(m.id));
  };
  const ready = (mode, group) => group.ids.every((id) => {
    const p = live(world, id);
    return p && p.pvpQueued === mode && !p.pvpProposalId && !busy(p) && fit(p);
  }) && together(group.ids, mode);
  /** How many wait on a list, in one tier of it or in all. */
  const waitingIn = (mode, tier = null) => queues.get(mode).reduce((n, g) => n + (tier === null || g.tier === tier ? g.ids.length : 0), 0);
  const spot = (mode, tier) => `${mode}:${tier}`;
  const letGo = (mode, ids, message) => {
    for (const id of ids) {
      const p = live(world, id);
      if (!p || p.pvpQueued !== mode) continue;
      p.pvpQueued = null;
      p.pvpProposalId = null;
      send(p, 'pvp_queue', { mode, status: 'cancelled', ...(message ? { message } : {}) });
    }
  };
  /** Whether a group would have champions in the places nobody signed up for: every one of them, and not only for now. */
  const willing = (group) => !group.hold && group.ids.every((id) => live(world, id)?.pvpPrefs?.fill !== false);
  /** How long until champions step in for a group, or nothing when they are not to. */
  const fillIn = (group) => (willing(group) ? { fill_in: Math.max(0, group.fillAt - now()) } : {});
  const tellGroup = (mode, group) => {
    for (const id of group.ids) {
      const p = live(world, id);
      if (p) send(p, 'pvp_waiting', { mode, waiting: waitingIn(mode, group.tier), needed: sizeOf(mode) * 2, ...fillIn(group) });
    }
  };
  /** Everyone waiting hears how many are waiting with them, whenever that changes. */
  const tellWaiting = () => {
    for (const [mode, queue] of queues) for (const { id: tier } of PVP_TIERS) {
      const waiting = waitingIn(mode, tier);
      if ((told.get(spot(mode, tier)) || 0) === waiting) continue;
      told.set(spot(mode, tier), waiting);
      for (const g of queue) if (g.tier === tier) tellGroup(mode, g);
    }
  };

  /* ------------------------------------------------ the ready check ------------------------------------------------ */

  /**
   * Take an offer back. Whoever had said yes, with their whole party, goes to the front of the queue again; anyone who
   * said no is out of it, and whoever had said nothing when the time ran out. One hunter's no does not cost the others
   * their place, whether they had answered yet or not. `held` is a group that would rather wait for hunters than go in with champions.
   */
  const releaseProposal = (proposal, message = 'Match confirmation expired. Queue again when ready.', out = null, held = null) => {
    if (!proposal || !proposals.has(proposal.id)) return false;
    proposals.delete(proposal.id);
    if (proposal.practice) {
      for (const id of proposal.players) {
        const p = live(world, id);
        if (p?.pvpProposalId !== proposal.id) continue;
        p.pvpProposalId = null;
        send(p, 'pvp_queue', { mode: proposal.mode, status: 'cancelled', message: 'Your party was not ready for practice.' });
      }
      return true;
    }
    const back = [];
    const bystanders = (group) => out !== null && !group.ids.includes(out);
    for (const group of proposal.groups) {
      const keep = group.ids.every((id) => {
        const p = live(world, id);
        return p && p.pvpProposalId === proposal.id && (group === held || ((proposal.accepted.has(id) || bystanders(group)) && id !== out && fit(p))) && !busy(p);
      }) && together(group.ids, proposal.mode);
      if (keep) {
        back.push(group);
        for (const id of group.ids) {
          const p = live(world, id);
          p.pvpProposalId = null;
          send(p, 'pvp_queue', { mode: proposal.mode, tier: group.tier, status: 'queued', party_size: group.ids.length, waited_ms: now() - group.at, ...fillIn(group), message: group === held ? 'You are waiting for hunters.' : 'The others were not ready. You are first in line for the next match.' });
        }
      } else letGo(proposal.mode, group.ids.filter((id) => live(world, id)?.pvpProposalId === proposal.id), message);
    }
    if (back.length) {
      queues.get(proposal.mode).unshift(...back);
      told.delete(spot(proposal.mode, back[0].tier));
    }
    return true;
  };
  /** `fill`: { skill, places }, how well the champions fight who step in, and how many they are. */
  const propose = (mode, teams, fill = null) => {
    const id = randomBytes(12).toString('hex');
    const sides = teams.map((groups) => groups.flatMap((g) => g.ids));
    const proposal = { id, mode, teams: sides, groups: teams.flat(), players: sides.flat(), fill, accepted: new Set(), expiresAt: now() + PROPOSAL_MS };
    proposals.set(id, proposal);
    for (const playerId of proposal.players) live(world, playerId).pvpProposalId = id;
    for (const playerId of proposal.players) {
      send(live(world, playerId), 'pvp_match_found', { proposal_id: id, mode, team_size: sizeOf(mode), required: proposal.players.length, ...(fill ? { champions: fill.places } : {}), expires_at: proposal.expiresAt, expires_in: PROPOSAL_MS });
    }
  };
  /** `wait`: not with champions, but still on the list for hunters. */
  // Any response can arrive before the next world tick, even after a party has split.
  function releaseChangedTeam(proposal) {
    const changed = proposal.groups.find(group => !together(group.ids, proposal.mode) || group.ids.some(id => {
      const p = live(world, id);
      return !p || !fit(p) || busy(p) || p.pvpProposalId !== proposal.id || (!proposal.practice && p.pvpQueued !== proposal.mode);
    }));
    return changed && releaseProposal(proposal, 'Your team or activity changed before confirming.', changed.ids[0]);
  }

  function confirm(session, proposalId, accept, wait = false) {
    const proposal = proposals.get(String(proposalId || ''));
    if (!proposal || !proposal.players.includes(session.id) || session.pvpProposalId !== proposal.id) {
      throw new ProtocolError('pvp_confirm', 'That match offer is no longer available.');
    }
    if (proposal.expiresAt <= now()) {
      releaseProposal(proposal);
      throw new ProtocolError('pvp_confirm', 'That match offer expired. Queue again.');
    }
    if (releaseChangedTeam(proposal)) {
      if (accept && !fit(session)) throw new ProtocolError('pvp_confirm', 'Recover before you accept the match.');
      return false;
    }
    if (!accept) {
      const held = wait && proposal.fill ? proposal.groups.find((g) => g.ids.includes(session.id)) : null;
      if (held) held.hold = true;
      releaseProposal(proposal, 'A fighter declined the match. Queue again when ready.', session.id, held);
      return false;
    }
    proposal.accepted.add(session.id);
    const accepted = proposal.accepted.size;
    for (const id of proposal.players) {
      const p = live(world, id);
      if (p) send(p, 'pvp_match_confirmation', { proposal_id: proposal.id, accepted, required: proposal.players.length });
    }
    if (accepted !== proposal.players.length) return true;
    proposals.delete(proposal.id);
    if (proposal.practice) {
      for (const id of proposal.players) live(world, id).pvpProposalId = null;
      try {
        spar(proposal.mode, proposal.players.map((id) => live(world, id)), proposal.practice);
      } catch (err) {
        for (const id of proposal.players) send(live(world, id), 'pvp_queue', { mode: proposal.mode, status: 'cancelled', message: err.message });
        if (!(err instanceof ProtocolError)) throw err;
      }
      return true;
    }
    const sides = proposal.teams.map((ids) => ids.map((id) => live(world, id)));
    if (proposal.fill) standIn(proposal.mode, sides, proposal.fill.skill);
    else begin(proposal.mode, ...sides);
    return true;
  }
  const matchQueues = () => {
    for (const [mode, queue] of queues) {
      for (let i = queue.length - 1; i >= 0; i--) {
        if (ready(mode, queue[i])) continue;
        const [gone] = queue.splice(i, 1);
        letGo(mode, gone.ids.filter((id) => !live(world, id)?.pvpProposalId), 'Your team or activity changed before a match was found.');
      }
      for (const tier of new Set(queue.map((g) => g.tier))) for (;;) {
        const next = nextMatch(queue.filter((g) => g.tier === tier), sizeOf(mode), pointsOf) || nextFill(mode, queue.filter((g) => g.tier === tier));
        if (!next) break;
        for (const g of next.teams.flat()) queue.splice(queue.indexOf(g), 1);
        propose(mode, next.teams, next.fill);
      }
    }
    tellWaiting();
  };
  const pointsOf = (id) => Number(live(world, id)?.pvpRating) || DEFAULT_RATING;
  /** Champions there is still room for on the sand, with those already promised to a match counted out. */
  const room = () => CHAMPIONS_MOST - champions.size - [...proposals.values()].reduce((n, p) => n + (p.fill?.places || 0), 0);
  /**
   * Nobody else has come for a while: the match goes on with champions in the empty places (src/data/standIns.js).
   * Whoever has found something to do meanwhile, practising or watching, is left at it until they are done.
   */
  function nextFill(mode, waiting) {
    const list = waiting.filter((g) => willing(g) && !g.ids.some((id) => live(world, id)?.pvpMatchId));
    const first = list.find((g) => now() >= g.fillAt);
    if (!first) return null;
    const next = fillMatch([first, ...list.filter((g) => g !== first)], sizeOf(mode), pointsOf);
    const ids = next.teams.flat().flatMap((g) => g.ids);
    const places = sizeOf(mode) * 2 - ids.length;
    if (places > room()) return null;
    return { ...next, fill: { places, skill: standInSkill(ids.reduce((n, id) => n + pointsOf(id), 0) / ids.length) } };
  }
  /** How long a group waits before champions step in: not long when there is nobody about who might still sign up. */
  const patience = (ids, tier, soon) => {
    if (opts.standInMs !== undefined) return opts.standInMs;
    const others = [...world.players.values()].some((p) => p.userId && !p.guest && !ids.includes(p.id) && live(world, p.id) && pvpTier(levelOf(p))?.id === tier);
    return !others ? STAND_IN_ALONE_MS : soon ? STAND_IN_AGAIN_MS : STAND_IN_MS;
  };
  /** Nobody signs up for anything else with a tie of the Cup still to fight. */
  const notInCup = (group, self) => {
    const p = group.find((x) => cup.inCup(x));
    if (p) throw new ProtocolError('pvp_cup', p === self ? 'You are still in the Cup.' : `${p.name} is still in the Cup.`);
  };
  /** `soon`: they have just fought beside or against champions, and would like to go on. */
  function enqueue(session, mode = '1v1', { soon = false } = {}) {
    if (!PVP_BRACKETS.includes(mode)) throw new ProtocolError('pvp_mode', 'Choose 1v1, 2v2, or 3v3.');
    if (!session.userId || session.guest) throw new ProtocolError('auth', 'Sign in to enter the Colosseum.');
    if (busy(session) || session.pvpQueued || session.pvpProposalId) throw new ProtocolError('pvp_state', 'You are already queued or in an activity.');
    if (!fit(session)) throw new ProtocolError('pvp_state', 'Recover before you sign up.');
    const members = groupFor(mode, session);
    if (members.some((p) => !fit(p))) throw new ProtocolError('pvp_team', 'Every teammate must be on their feet before signing up.');
    if (members.some((p) => p.pvpQueued || p.pvpProposalId)) throw new ProtocolError('pvp_team', 'A teammate is already queued or in an activity.');
    notInCup(members, session);
    const tier = tierFor(members, session);
    const ids = members.map((p) => p.id);
    const group = { ids, at: now(), tier, fillAt: now() + patience(ids, tier, soon) };
    queues.get(mode).push(group);
    told.delete(spot(mode, tier));
    for (const p of members) {
      p.pvpQueued = mode;
      p.pvpProposalId = null;
      send(p, 'pvp_queue', { mode, tier, status: 'queued', party_size: group.ids.length, waited_ms: 0, ...fillIn(group) });
    }
    matchQueues();
    if (queues.get(mode).includes(group)) calls.want(mode, tier);
    return true;
  }
  function cancel(session) {
    if (session.pvpProposalId) {
      const proposal = proposals.get(session.pvpProposalId);
      if (proposal) return releaseProposal(proposal, 'A fighter cancelled the match offer. Queue again when ready.', session.id);
    }
    let removed = field.cancel(session);
    for (const [mode, queue] of queues) {
      const index = queue.findIndex((group) => group.ids.includes(session.id));
      if (index < 0) continue;
      const [group] = queue.splice(index, 1);
      letGo(mode, group.ids);
      removed = true;
    }
    if (removed) tellWaiting();
    return removed;
  }
  /** How busy the Colosseum is, for the sign-up panel: who waits in the hunter's own tier, and every match there is. */
  function status(session) {
    const t = now();
    if (t - (session.pvpStatusAt || 0) < 400) return false;
    session.pvpStatusAt = t;
    const tier = pvpTier(levelOf(session))?.id ?? null;
    const fighting = Object.fromEntries(PVP_BRACKETS.map((mode) => [mode, 0]));
    for (const m of matches.values()) if (!over(m) && !m.practice) fighting[m.mode]++;
    send(session, 'pvp_status', { gauntlet: gauntlet.state(session), cup: cup.state(session), live: watch.list(session), waiting: Object.fromEntries(PVP_BRACKETS.map((mode) => [mode, waitingIn(mode, tier)])), fighting });
    return true;
  }

  /* ------------------------------------------------ the match ------------------------------------------------ */

  /** The measure of a match on even footing, and the level its skills are taken up to: the youngest hunter's. */
  const evenFor = (fighters) => ({ ...evenMeasure(), cap: skillCap(fighters.filter((p) => !p.champion).map((p) => levelOf(p))) });
  const evenOf = (p) => matches.get(p.pvpMatchId)?.even || null;
  /** Their own health again, for a hunter who comes off even ground. */
  const ownHealth = (p) => {
    if (p.pvpOwnMax) p.maxHp = p.pvpOwnMax;
    p.pvpOwnMax = null;
  };

  /**
   * `friendly`: a duel by challenge, fought for nothing but the fun of it. No points move and no record is kept of who
   * won. `practice`: a match against champions, and nothing at all is kept of it; a hunter on a list for a real match stays
   * on it meanwhile, and is taken out of practice the moment that match is made. `even`: levels and gear are set aside
   * (src/data/evenFooting.js). `standIns`: how well the champions fight who have taken the places nobody signed up for,
   * in a match that is for Combat Points all the same. `lesson`: a champion gives a lesson in it (server/pvpLessons.js), and nobody falls.
   */
  function begin(mode, a, b, { friendly = false, practice = null, field: vale = null, gauntlet: bout = null, arena: ground = null, even = false, cup: tie = null, standIns = null, lesson = null } = {}) {
    for (const p of [...a, ...b]) if (p.pvpMatchId) stepOut(p, matches.get(p.pvpMatchId), 'called');
    const id = randomBytes(12).toString('hex');
    const t = now();
    // A battle in Glassfall Vale (server/pvpField.js) is a match like any other, on other ground and by other ends.
    const arena = vale ? FIELD : ground || pickArena(arenaRandom);
    // Between two bouts of the Gauntlet nobody needs as long to look round.
    const countdown = vale ? field.opensMs : bout?.run.won ? Math.min(opensIn, NEXT_BOUT_MS) : opensIn;
    const match = {
      id, mode, arena, friendly, practice, gauntlet: bout, even: even ? evenFor([...a, ...b]) : null, cup: tie, standIns, lesson, again: new Set(), teams: [a.map((p) => p.id), b.map((p) => p.id)], players: [...a, ...b].map((p) => p.id),
      hunters: [...a, ...b].filter((p) => !p.champion).map((p) => p.id), watchers: new Set(), mindedAt: t,
      roster: new Map(), fighters: new Map(), points: new Map(), deserters: new Set(), lastHit: new Map(),
      startsAt: t + countdown, suddenAt: vale || lesson ? Infinity : t + countdown + SUDDEN_DEATH_MS, suddenN: 0, finished: false,
    };
    matches.set(id, match);
    if (vale) field.start(match, vale);
    for (const [team, members] of [a, b].entries()) members.forEach((p, index) => {
      match.roster.set(p.id, { userId: p.userId, charId: p.charId || p.userId, rating: Number(p.pvpRating) || DEFAULT_RATING, wins: Number(p.pvpWins) || 0, losses: Number(p.pvpLosses) || 0, log: p.pvpLog });
      p.pvpReturnPose = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, zone: p.zone };
      p.pvpReturnHp = p.hp;
      if (match.even && !p.champion) {
        p.pvpOwnMax = p.maxHp || 20;
        p.maxHp = match.even.hp;
      }
      calls.clear(p);
      p.pvpMatchId = id;
      if (!practice || String(p.pvpQueued || '').startsWith('field:')) p.pvpQueued = null;
      p.pvpProposalId = null;
      p.pvpTeam = team;
      p.pvpDead = false;
      p.pvpRollAt = 0;
      p.pvpInvulnUntil = 0;
      p.pvpFreeStepUntil = 0;
      p.pvpShovedUntil = 0;
      p.pvpStepReach = 0;
      p.pvpRaising = null;
      p.pvpRiseAt = null;
      p.zone = `colosseum:${id}`;
      Object.assign(p, vale ? fieldStart(team, index) : arenaStart(team, index, members.length));
      p.pvpPlacedAt = t;
      p.hp = p.maxHp || 20;
      p.move = 0;
      p.anim = 0;
      match.fighters.set(p.id, {
        id: p.id, name: p.name, team, cls: p.classId || null, level: hunterLevel((stat) => statLevel(p, stat)), rating: Number(p.pvpRating) || DEFAULT_RATING,
        ...(p.champion ? { champion: p.champion, title: p.title } : {}),
        max_hp: p.hp, dealt: 0, taken: 0, healed: 0, strikes: 0, hits: 0, finishers: 0, casts: 0, shrines: 0, kills: 0, assists: 0, evades: 0, guards: 0, perfects: 0, stopped: 0, outAt: null, foes: new Set(), dealtBy: new Map(), hurtBy: new Map(), felled: null,
      });
    });
    skills.begin(match);
    guard.begin(match);
    strikes.begin(match);
    if (!vale) shrines.begin(match);
    if (lesson) shrines.call(match, false);
    for (const pid of match.players) if (champions.has(pid)) brain.wake(match, champions.get(pid));
    for (const pid of match.hunters) {
      const p = live(world, pid);
      world.dirty.add(p.id);
      world.sendSnapshot(p);
      if (vale) send(p, 'bf_queue', { mode, status: 'matched' });
      else if (!practice) send(p, 'pvp_queue', { mode, status: 'matched' });
      world.social.onZone(p, p.pvpReturnPose.zone);
      send(p, 'pvp_match_start', startFrame(match, p));
    }
    watch.announce(match);
    return match;
  }
  /** What a screen needs to draw a match: as it begins, or as it stands, for a hunter who is back in it. */
  function startFrame(match, p) {
    const t = now();
    const fighters = match.players.map((pid) => {
      const { id, name, team, cls, level, rating, max_hp, champion, title } = match.fighters.get(pid);
      const f = inMatch(match, pid);
      return {
        id, name, team, cls, level, rating, hp: f ? f.hp : 0, max_hp, ...(champion ? { champion, title } : {}),
        ...(!f || f.pvpDead ? { out: true } : {}), ...(f ? {} : { left: true }), ...(f?.away ? { away_for: Math.max(0, f.awayUntil - t) } : {}),
      };
    });
    return {
      match_id: match.id, mode: match.mode, team: p.pvpTeam, arena: match.arena.id, arena_name: match.arena.name, fighters, craft: 1,
      ...(match.friendly ? { friendly: true } : {}), ...(match.practice ? { practice: match.practice.skill } : {}), ...(match.even ? { even: true, skill_cap: match.even.cap } : {}),
      ...(match.gauntlet ? { gauntlet: { n: match.gauntlet.n, of: match.gauntlet.of, won: match.gauntlet.run.won, ms: match.gauntlet.run.ms } } : {}),
      starts_in: Math.max(0, match.startsAt - t), ...(match.lesson ? { lesson: lessons.word(match) } : match.field ? { field: field.opening(match) } : { sudden_in: Math.max(1, match.suddenAt - t) }), ...(match.cup ? { cup: { round: match.cup.round, final: match.cup.final, n: match.cup.r + 1, of: match.cup.of } } : {}), skills: true,
      pose: { x: p.x, y: p.y, z: p.z, yaw: p.yaw }, hp: p.hp, max_hp: p.maxHp || 20,
    };
  }

  /**
   * What World 1 makes of a fighter's step: null lets it stand. Before the gates open nobody leaves their place, and
   * nobody walks through what stands in the coliseum; a leap or a blink may cut its corner.
   */
  function step(session, pose, told = pose) {
    const match = matches.get(session.pvpMatchId);
    if (!match) return null;
    // A stun holds a hunter where they are, as the gate does before it opens.
    if (!over(match) && (now() < match.startsAt || skills.held(match, session.id))) {
      pose.x = session.x;
      pose.y = session.y;
      pose.z = session.z;
      return null;
    }
    const free = now() < (session.pvpFreeStepUntil || 0);
    // The one step of a blink, or to behind somebody, is taken whole, however far that is for a hunter on foot.
    // So is that of a hunter driven back, though not through anything that stands there.
    const shoved = now() < (session.pvpShovedUntil || 0);
    const stride = Math.hypot(told.x - session.x, told.z - session.z);
    if ((free || shoved) && stride > 1.5 && stride <= (session.pvpStepReach || 0)) {
      session.pvpStepReach = 0;
      pose.x = told.x;
      pose.z = told.z;
    }
    if (Math.abs(pose.y - arenaGround(match.arena, pose.x, pose.z)) > 3 || arenaBlocked(match.arena, pose.x, pose.z, 0.1)) return 'pvp_bounds';
    if (!free && arenaCrosses(match.arena, session.x, session.z, pose.x, pose.z)) return 'pvp_bounds';
    return match.field ? field.step(match, session, pose) : null;
  }

  const sheetOf = (match, id) => {
    const p = live(world, id);
    if (p) return { session: p, userId: p.userId, charId: p.charId || p.userId, rating: Number(p.pvpRating) || DEFAULT_RATING, wins: Number(p.pvpWins) || 0, losses: Number(p.pvpLosses) || 0, log: p.pvpLog };
    return match.roster?.get(id) || null;
  };
  const applyRating = (match, winner) => {
    if (match.rated || match.practice || match.field) return;
    match.rated = true;
    const champion = (id) => !!match.fighters.get(id).champion;
    const averages = (read) => match.teams.map((team) => {
      const sheets = team.map((id) => sheetOf(match, id)).filter(Boolean);
      return sheets.length ? sheets.reduce((sum, p) => sum + read(p), 0) / sheets.length : DEFAULT_RATING;
    });
    const all = averages((p) => p.rating);
    const own = averages((p) => (p.session?.champion ? p.rating : bracketRating(p.log, match.mode)));
    const move = match.friendly ? { win: 0, loss: 0 } : matchPoints(all[winner], all[1 - winner]);
    // Each bracket keeps its own rating too: the same sum, worked out from the teams' ratings in this bracket only.
    const bracketMove = matchPoints(own[winner], own[1 - winner]);
    const nameOf = (id) => match.fighters.get(id).name;
    for (const id of match.players) {
      const sheet = sheetOf(match, id);
      if (!sheet || champion(id)) continue;
      // Walking out on a standing team is a loss, whatever they go on to do.
      const won = teamOf(match, id) === winner && !match.deserters.has(id);
      const team = teamOf(match, id);
      // Champions alone bring nobody past rank C (src/data/standIns.js).
      const alone = match.teams[1 - team].every(champion);
      const moved = (points, by) => (alone ? standInMove(points, by) : by);
      const rating = Math.max(100, Math.min(3000, sheet.rating + moved(sheet.rating, won ? move.win : move.loss)));
      const wins = sheet.wins + (won && !match.friendly ? 1 : 0);
      const losses = sheet.losses + (won || match.friendly ? 0 : 1);
      const counted = match.friendly ? sheet.log : recordPvpResult(sheet.log, match.mode, won, now(), moved(bracketRating(sheet.log, match.mode), won ? bracketMove.win : bracketMove.loss));
      const did = match.fighters.get(id);
      const log = recordPvpBattle(counted, {
        at: now(), mode: match.mode, arena: match.arena.id, won, points: rating - sheet.rating, kills: did.kills, dealt: did.dealt, ms: match.endedAt - match.startsAt,
        foes: match.teams[1 - team].map(nameOf), mates: match.teams[team].filter((x) => x !== id).map(nameOf), friendly: match.friendly, cup: !!match.cup, champions: alone, left: match.deserters.has(id),
      });
      match.points.set(id, { before: sheet.rating, after: rating });
      if (sheet.session) {
        sheet.session.pvpRating = rating;
        sheet.session.pvpWins = wins;
        sheet.session.pvpLosses = losses;
        sheet.session.pvpLog = log;
        world.dirty.add(sheet.session.id);
      }
      // Save the result now, without ever writing the temporary arena pose.
      // The return transition subsequently commits the safe pose as well.
      if (world.persist && sheet.userId) {
        void world.persist.saveCharacter(sheet.charId || sheet.userId, {
          pvp: { rating, wins, losses, log },
        }, { immediate: true }).catch(err => console.warn('pvp rating save', err?.message || err));
      }
    }
  };
  /** How every fighter did, for the results: both teams, in the order they were drawn up. */
  const battleStats = (match) => {
    const end = match.endedAt;
    const rows = match.players.map((id) => {
      const { foes, outAt, dealtBy, hurtBy, felled, ...f } = match.fighters.get(id);
      const points = match.points.get(id) || { before: f.rating, after: f.rating };
      return {
        ...f, ...(match.field ? field.deedsOf(match, id) : {}), dealt: Math.round(f.dealt), taken: Math.round(f.taken), healed: Math.round(f.healed), stopped: Math.round(f.stopped), rating: undefined,
        standing: outAt === null, survived_ms: Math.max(0, (outAt ?? end) - match.startsAt), left: match.deserters.has(id),
        points_before: points.before, points: points.after,
        // What it was all made of (src/ui/coliseumStory.js). A battle in the vale is twenty fighters long and does without.
        ...(match.field ? {} : { dealt_by: heaviest(dealtBy, (k) => ({ k })), hurt_by: heaviest(hurtBy, (key) => { const cut = key.indexOf('|'); return { by: key.slice(0, cut) || null, k: key.slice(cut + 1) }; }), felled }),
      };
    });
    const worth = (r) => r.dealt + r.healed * 0.7 + r.kills * 6 + r.assists * 3 + (r.standing ? 1 : 0);
    const best = rows.filter((r) => r.team === match.winner && !r.left).sort((x, y) => worth(y) - worth(x))[0];
    if (best && rows.length > 2) best.mvp = true;
    return rows;
  };
  const finish = (match, winner, reason = 'complete') => {
    if (over(match)) return;
    match.winner = winner;
    match.reason = reason;
    match.endedAt = now();
    match.exitAt = match.endedAt + RESULT_EXIT_MS;
    applyRating(match, winner);
    if (match.field) field.settle(match, winner);
    if (match.cup) cup.over(match, winner);
    const runner = match.gauntlet && inMatch(match, match.hunters[0]);
    const run = runner ? gauntlet.settle(match, runner, winner === teamOf(match, runner.id)) : null;
    const fighters = battleStats(match);
    match.result = { match_id: match.id, mode: match.mode, arena: match.arena.id, arena_name: match.arena.name, winner, winning_team: match.teams[winner], reason, ...(match.friendly ? { friendly: true } : {}), ...(match.practice ? { practice: match.practice.skill } : {}), ...(match.field ? { field: field.summary(match) } : {}), ...(run ? { gauntlet: run } : {}), ...(match.lesson ? { lesson: lessons.summary(match) } : {}), duration_ms: Math.max(0, match.endedAt - match.startsAt), fighters };
    tell(match, 'pvp_result', { ...match.result, exit_in: RESULT_EXIT_MS });
    if (match.field) field.rewards(match);
    // A fighter who went home before the end still hears how it came out.
    for (const id of match.practice ? [] : match.players) {
      const p = live(world, id);
      if (p && p.pvpMatchId !== match.id) send(p, 'pvp_match_end', endFrame(match, p));
    }
    // Nobody reads the results in the place of a fighter who is away: they hear how it came out when they are back.
    for (const id of match.hunters) if (absent.get(id)?.pvpMatchId === match.id) sendHome(match, absent.get(id));
    settle(match);
  };
  const endFrame = (match, p, extra = {}) => ({
    match_id: match.id, winner: match.winner ?? null, won: match.hunters.includes(p.id) && match.winner === teamOf(match, p.id) && !match.deserters.has(p.id), reason: match.reason || 'complete',
    hp: p.hp, max_hp: p.maxHp || 20, rating: p.pvpRating || DEFAULT_RATING, wins: p.pvpWins || 0, losses: p.pvpLosses || 0, log: normalizePvpLog(p.pvpLog), ...extra,
  });
  /** Once the last fighter has gone home the coliseum is swept; whoever watched it to the end may read how it went first. */
  const settle = (match) => {
    if (match.finished || match.winner === undefined || match.hunters.some((id) => inMatch(match, id))) return;
    if (match.result && match.watchers.size && now() < match.exitAt) return;
    match.finished = true;
    for (const p of watch.watchersOf(match)) sendHome(match, p, 'over');
    matches.delete(match.id);
    for (const id of match.players) champions.delete(id);
  };
  /** Back to where they were when the match was made. */
  const sendHome = (match, p, reason) => {
    if (p.pvpMatchId !== match.id) return;
    if (p.away) {
      // They went home when their connection was lost (hold): only the place kept for them is given up.
      outcomes.set(p.id, { at: now(), charId: p.charId, frame: endFrame(match, p, { return_pose: p.pvpReturnPose, away: true, ...(match.practice ? { practice: true } : {}), ...(reason ? { reason } : {}) }) });
      absent.delete(p.id);
      p.pvpMatchId = null;
      p.gone = true;
      settle(match);
      return;
    }
    const watched = !!p.pvpWatching;
    const previousZone = p.zone;
    const pose = p.pvpReturnPose;
    if (pose) Object.assign(p, pose);
    p.pvpPlacedAt = now();
    ownHealth(p);
    p.hp = Math.max(1, Math.min(p.maxHp || 20, p.pvpReturnHp || p.maxHp || 20));
    p.pvpMatchId = null;
    p.pvpWatching = false;
    p.pvpTeam = null;
    p.pvpReturnPose = null;
    p.pvpReturnHp = null;
    p.pvpDead = false;
    p.pvpRollAt = 0;
    p.pvpInvulnUntil = 0;
    p.pvpRaising = null;
    p.pvpRiseAt = null;
    p.move = 0;
    world.dirty.add(p.id);
    world.sendSnapshot(p);
    world.social.onZone(p, previousZone);
    world.persistPose(p, true);
    send(p, 'pvp_match_end', endFrame(match, p, { return_pose: pose, ...(watched ? { watched } : {}), ...(reason ? { reason } : {}) }));
    if (watched) { watch.gone(match, p); settle(match); return; }
    // Whoever is still reading how the duel went is told there will be no other.
    if (match.friendly && !match.practice && !match.field && match.winner !== undefined && !match.rematch) tell(match, 'pvp_again', { match_id: match.id, gone: true });
    settle(match);
  };
  const strikeOut = (match, p, by = null) => {
    p.pvpDead = true;
    p.move = 0;
    if (match.guards) guard.lower(match, p.id);
    // In the vale nobody is out for good: they rise at a hearthfire with the next wave.
    if (match.field) { field.fell(match, p, by); return; }
    const f = match.fighters.get(p.id);
    if (f.outAt === null) f.outAt = now();
  };
  /** The team with a hunter still standing, once the other has none. In the vale, the company with the gateglass. */
  const judge = (match, reason = 'complete') => {
    if (match.field) return field.judge(match);
    const left = [standing(match, 0).length, standing(match, 1).length];
    if (left[0] && left[1]) return false;
    finish(match, left[0] ? 0 : 1, reason);
    return true;
  };

  /** What a wound came of, for the results: a skill's id, or what else it was. */
  const sourceOf = (extra) => extra.skill || extra.dot || (extra.pet ? 'pet' : extra.thorns ? 'thorns' : extra.sudden ? 'sudden' : extra.ranged ? 'shot' : 'weapon');
  const tally = (map, key, damage) => {
    const e = map.get(key) || { n: 0, hits: 0 };
    e.n += damage;
    e.hits++;
    map.set(key, e);
  };
  /** The heaviest of what a fighter dealt, or took, first: [{ k, n, hits }], and `by` whom for what they took. */
  const heaviest = (map, read) => [...map].map(([key, e]) => ({ ...read(key), n: Math.round(e.n), hits: e.hits })).filter((e) => e.n > 0).sort((a, b) => b.n - a.n).slice(0, 6);
  /**
   * A blow that has reached somebody, from a weapon, a skill or what a skill left behind: World 1 counts it, sees who
   * falls to it and tells the match. `by` is the id of whoever dealt it.
   */
  const land = (match, by, target, damage, extra = {}) => {
    const mine = match.fighters.get(by);
    const theirs = match.fighters.get(target.id);
    // Nobody is hurt inside their own camp.
    if (damage && match.field && field.warded(match, target)) damage = 0;
    if (damage) {
      if (match.field) field.struck(match, by, target, damage);
      target.hp = Math.max(match.lesson ? 1 : 0, target.hp - damage);
      target.anim = target.hp ? 4 : 3;
      if (mine && by !== target.id) {
        mine.dealt += damage;
        theirs.foes.add(by);
      }
      theirs.taken += damage;
      const what = sourceOf(extra);
      const self = by === target.id;
      if (mine && !self) tally(mine.dealtBy, what, damage);
      tally(theirs.hurtBy, `${self ? '' : by}|${what}`, damage);
      if (!target.hp) theirs.felled = { by: self ? null : by, k: what, n: Math.round(damage) };
    }
    if (!target.hp && !target.pvpDead) {
      strikeOut(match, target, by);
      if (mine) mine.kills++;
      for (const id of theirs.foes) if (id !== by && match.fighters.has(id)) match.fighters.get(id).assists++;
      if (!match.friendly && mine) {
        // A fighter who drops out later keeps the kill.
        const session = live(world, by);
        const entry = match.roster?.get(by);
        const log = recordPvpKill(session ? session.pvpLog : entry?.log, now());
        if (session) session.pvpLog = log;
        if (entry) entry.log = log;
      }
    }
    world.dirty.add(target.id);
    const frame = { match_id: match.id, attacker: by, target: target.id, damage, hp: target.hp, max_hp: target.maxHp || 20, defeated: target.pvpDead, ...extra };
    tell(match, 'pvp_hit', frame);
    if (match.lesson) lessons.heard(match, frame);
    return frame;
  };
  /** Health given back, by a skill or a shrine. Nobody gets up again by it, and it does nothing against sudden death. */
  const mend = (match, by, target, amount) => {
    if (target.pvpDead || over(match) || match.suddenN) return 0;
    const got = Math.min((target.maxHp || 20) - target.hp, Math.max(1, Math.round(amount)));
    if (got <= 0) return 0;
    target.hp += got;
    match.fighters.get(by.id).healed += got;
    world.dirty.add(target.id);
    tell(match, 'pvp_mend', { match_id: match.id, by: by.id, target: target.id, amount: got, hp: target.hp, max_hp: target.maxHp || 20 });
    return got;
  };
  const guard = createGuard({
    now, tell, skills: () => skills, weaponOf: arenaWeapon, shielded, live: (id) => live(world, id),
    busy: (match, p) => strikes.swinging(match, p.id) || now() - (p.pvpRollAt || -ROLL_MS) < ROLL_MS,
  });
  const skills = createArenaSkills({
    now, land, mend, standing, teamOf, over, tell, guard,
    /** A blow of theirs that was evaded or stopped dead leaves an opening, which the next one uses up. */
    opening: (match, p) => strikes.opening(match, p), open: (match, p) => strikes.open(match, p), parried: (match, p) => strikes.parried(match, p),
    /** Whoever is stunned drops what they were at. */
    stunned: (match, p) => { strikes.stop(match, p.id); strikes.unchain(match, p.id); guard.lower(match, p.id); },
    judge: (match) => judge(match),
    live: (id) => live(world, id),
    heard: (match, session, a, targets, at) => { if (minded(match)) brain.heard(match, session, a, targets, at); },
    blow: (session, target, times) => { const even = evenOf(target); return softened(target, heftOf(session, target, even) * times, even); },
  });
  const strikes = createStrikes({
    now, random, tell, land, mend, over, standing, teamOf, skills, guard, weaponOf: arenaWeapon,
    judge: (match) => judge(match), live: (id) => live(world, id), dirty: (p) => world.dirty.add(p.id),
    check: (match, session, target) => { if (match.field) guardCamp(match, session, target); },
    worth: (session, item, target, unseen, match) => arenaStrike(item, session, target, unseen, match.even),
    chance: (match, session, target) => (match.even ? hitChance(EVEN_LEVEL, EVEN_LEVEL) : hitChance(statLevel(session, 'attack'), hunterLevel((id) => statLevel(target, id)))),
    push: (match, target, from, metres) => {
      const d = Math.hypot(target.x - from.x, target.z - from.z) || 1;
      const way = { x: (target.x - from.x) / d, z: (target.z - from.z) / d };
      if (target.champion) brain.shove(target, way, metres);
      else {
        // A shove carries them faster than they can run: the one long step is theirs.
        const blinking = now() < (target.pvpFreeStepUntil || 0) ? target.pvpStepReach || 0 : 0;
        Object.assign(target, { pvpShovedUntil: now() + SHOVED_MS, pvpStepReach: Math.max(blinking, metres + 1.5) });
        send(target, 'pvp_push', { match_id: match.id, x: way.x * metres, z: way.z * metres });
      }
    },
    swung: (match, session, target, ms, finish) => { if (target.champion) brain.swung(match, session, target, ms, finish); },
    struck: (match, session, damage) => { if (damage && session.champion) brain.struck(session); },
  });
  const shrines = createShrines({
    now, over, tell,
    random: opts.shrineRandom || Math.random,
    fighters: (match) => [...standing(match, 0), ...standing(match, 1)],
    give: (match, session, power) => { skills.give(match, session, session, power); if (match.lesson) lessons.took(match, session); },
  });
  const field = createField({
    world, now, random, champions, matches, send, tell, standing, over, skills, busy, fit, together, inMatch,
    live: (id) => live(world, id),
    matchOf: (session) => matches.get(session.pvpMatchId),
    begin: (...args) => begin(...args),
    finish: (...args) => finish(...args),
    musterMs: opts.musterMs, opensMs: opts.fieldOpensMs,
    // The vale opens at the Colosseum's level and musters within its tiers.
    tierFor, tierOf: (p) => pvpTier(levelOf(p))?.id ?? null, notInCup,
  });
  const brain = createBrain({
    now, random, skills, standing, teamOf, over, tell, itemOf: arenaWeapon,
    guard, attack: (c, id) => attack(c, id), cast: (c, msg) => cast(c, msg), pet: (c, msg) => pet(c, msg), roll: (c) => roll(c),
    dirty: (c) => world.dirty.add(c.id), prime: (match, c) => strikes.prime(match, c),
    /** In the vale: whom a soldier may go for, where they are wanted, and the colours they raise there. */
    foesFor: (match, c, foes) => field.foesFor(match, c, foes),
    goal: (match, c, t) => field.goal(match, c, t),
    barred: (match, c) => !!match.field && campClosed(c.pvpTeam, c.x, c.z),
    raise: (c, work) => field.raise(c, work),
    /** What World 1 will not have from a hunter it will not have from a champion either: they try something else. */
    attempt(run) {
      try {
        return run();
      } catch (err) {
        if (err instanceof ProtocolError) return false;
        throw err;
      }
    },
  });
  /** Every champion in a match has their moment. One whose mind fails them stands where they are; World 1 goes on. */
  const think = (match, t) => {
    const dt = Math.min(0.2, Math.max(0, (t - match.mindedAt) / 1000));
    match.mindedAt = t;
    for (const id of match.players) {
      const c = champions.get(id);
      if (!c?.mind) continue;
      try {
        brain.tick(match, c, t, dt);
      } catch (err) {
        c.mind = null;
        console.error('champion', c.champion, err?.stack || err);
      }
    }
  };

  /** A strike with the weapon in hand: settled when it lands (server/pvpStrikes.js). */
  const attack = (session, targetId) => strikes.attack(matches.get(session.pvpMatchId), session, targetId);
  /** A hunter raises their guard, or lowers it (server/pvpGuard.js). `held`: the key was down already, so it is not timed to anything. */
  function block(session, on, yaw, held = false) {
    const match = matches.get(session.pvpMatchId);
    if (!match || over(match) || session.pvpWatching) return false;
    return on ? guard.raise(match, session, yaw, held) : guard.lower(match, session.id);
  }
  /** A camp is no place to fight from, or into: whoever is in their own cannot be struck, and strikes nobody. */
  const guardCamp = (match, session, target = null) => {
    if (field.inCamp(session)) throw new ProtocolError('pvp_state', 'Leave your camp to fight.');
    if (target && field.inCamp(target)) throw new ProtocolError('pvp_target', 'They are inside their camp.');
    field.acted(match, session);
  };
  const cast = (session, msg) => {
    const match = matches.get(session.pvpMatchId);
    if (match?.field && !over(match) && !session.pvpDead && now() >= match.startsAt) guardCamp(match, session);
    return skills.cast(session, match, msg);
  };
  const pet = (session, msg) => {
    const match = matches.get(session.pvpMatchId);
    if (match?.field && !over(match) && !session.pvpDead && now() >= match.startsAt) guardCamp(match, session);
    return skills.pet(session, match, msg);
  };
  function roll(session) {
    const match = matches.get(session.pvpMatchId);
    const t = now();
    if (!match || over(match) || session.pvpDead || t < match.startsAt || skills.has(match, session.id, 'stun')) throw new ProtocolError('pvp_state', 'You are not able to evade right now.');
    if (t - (session.pvpRollAt || 0) < 1200) throw new ProtocolError('pvp_roll_cooldown', 'Your evade is not ready yet.');
    session.pvpRollAt = t;
    session.pvpInvulnUntil = t + 300;
    // They roll out of whatever they were at: a swing on its way does not land.
    strikes.stop(match, session.id);
    guard.lower(match, session.id);
    send(session, 'pvp_roll', { match_id: match.id, invulnerable_ms: 300 });
    return true;
  }
  /** A match that will not end wounds everyone left in it, until one team has nobody standing. */
  const suddenDeath = (match, t) => {
    if (t < match.suddenAt + match.suddenN * SUDDEN_STEP_MS) return;
    match.suddenN++;
    const before = [0, 1].map((team) => standing(match, team).reduce((n, p) => n + p.hp / (p.maxHp || 20), 0));
    for (const p of [...standing(match, 0), ...standing(match, 1)]) {
      const damage = Math.min(p.hp, Math.max(1, Math.ceil((p.maxHp || 20) * SUDDEN_STEP_SHARE * match.suddenN)));
      p.hp -= damage;
      const f = match.fighters.get(p.id);
      f.taken += damage;
      tally(f.hurtBy, '|sudden', damage);
      if (!p.hp) f.felled = { by: null, k: 'sudden', n: damage };
      if (!p.hp) strikeOut(match, p);
      p.anim = p.hp ? 4 : 3;
      world.dirty.add(p.id);
      tell(match, 'pvp_hit', { match_id: match.id, attacker: null, target: p.id, damage, hp: p.hp, max_hp: p.maxHp || 20, defeated: p.pvpDead, sudden: true });
    }
    if (standing(match, 0).length || standing(match, 1).length) { judge(match); return; }
    // Both teams fell to the same wound: the one that was in better shape takes it, then the one that hit harder.
    const dealt = match.teams.map((team) => team.reduce((n, id) => n + match.fighters.get(id).dealt, 0));
    const edge = before[0] - before[1] || dealt[0] - dealt[1];
    finish(match, edge ? (edge > 0 ? 0 : 1) : random() < 0.5 ? 0 : 1, 'sudden');
  };

  /* ------------------------------------------------ going home ------------------------------------------------ */

  /** Out before the end. The team fights on while anyone is left; when nobody is, the other team has it. */
  const walkOut = (session, match, reason) => {
    const team = teamOf(match, session.id);
    if (match.gauntlet) gauntlet.left(match, session, reason);
    // Champions do not fight on for an empty house, and nobody is owed a result for leaving practice.
    if ((match.practice || match.field) && !match.hunters.some((id) => id !== session.id && inMatch(match, id))) {
      match.winner = 1 - team;
      match.reason = reason;
      match.endedAt = now();
      if (match.cup) cup.over(match, match.winner);
      sendHome(match, session);
      return;
    }
    if (match.field) {
      // The company fights on a hunter short. Whoever walks out of a day in the vale is paid nothing for it.
      field.acted(match, session);
      match.deserters.add(session.id);
      sendHome(match, session, 'left');
      tell(match, 'pvp_out', { match_id: match.id, id: session.id, reason });
      return;
    }
    const alone = !standing(match, team).some((p) => p.id !== session.id);
    const wasUp = !session.pvpDead;
    // Nor do they fight on for points with no hunter there: whoever walks out on them, still standing, has lost it.
    if (alone || (match.standIns && wasUp && !match.hunters.some((id) => id !== session.id && inMatch(match, id)))) {
      finish(match, 1 - team, reason);
      sendHome(match, session);
      return;
    }
    if (wasUp) strikeOut(match, session);
    if (wasUp && reason === 'forfeit') match.deserters.add(session.id);
    sendHome(match, session, 'left');
    if (wasUp) tell(match, 'pvp_out', { match_id: match.id, id: session.id, reason });
  };
  const stepOut = (session, match, reason) => {
    if (match.winner !== undefined || session.pvpWatching) sendHome(match, session, session.pvpWatching ? reason : undefined);
    else walkOut(session, match, reason);
  };
  /**
   * A fighter's connection is lost with the match still open: somebody stands in their place, where they were, for as
   * long as their seat is kept. The hunter themself is put back where they came from, so that is what is saved.
   */
  function hold(match, session) {
    const id = session.id;
    if (match.field) field.acted(match, session);
    strikes.stop(match, id);
    guard.lower(match, id);
    const { ws, interest, ...rest } = session;
    const stand = { ...rest, ws: null, interest: new Map(), away: true, awayUntil: now() + SEAT_KEPT_MS, move: 0, anim: session.pvpDead ? 3 : 0, act: null, block: false };
    absent.set(id, stand);
    Object.assign(session, session.pvpReturnPose || {});
    ownHealth(session);
    session.hp = Math.max(1, Math.min(session.maxHp || 20, session.pvpReturnHp || session.maxHp || 20));
    Object.assign(session, { pvpMatchId: null, pvpTeam: null, pvpReturnPose: null, pvpReturnHp: null, pvpDead: false, move: 0 });
    tell(match, 'pvp_away', { match_id: match.id, id, for_ms: SEAT_KEPT_MS });
    return true;
  }
  /** Whether somebody stands in a hunter's place in the match `other` is in: nobody there is to be told they are gone. */
  const holds = (id, other) => !!absent.get(id) && absent.get(id).pvpMatchId === other?.pvpMatchId;
  /** A hunter has joined World 1: if a place in a match is kept for them it is theirs again. World 1 then tells them of it (`resume`). */
  function rejoin(session) {
    const stand = absent.get(session.id);
    if (!stand) return false;
    const match = matches.get(stand.pvpMatchId);
    // Another hunter of the same account has no part in it.
    if (!match || over(match) || (stand.charId || stand.userId) !== (session.charId || session.userId)) {
      if (match) stepOut(stand, match, 'disconnect');
      absent.delete(session.id);
      return false;
    }
    absent.delete(session.id);
    for (const k of SEAT) if (stand[k] !== undefined) session[k] = stand[k];
    Object.assign(session, { pvpPlacedAt: now(), pvpFreeStepUntil: 0, pvpShovedUntil: 0, pvpStepReach: 0, pvpRaising: null, pvpProposalId: null, pvpQueued: null, move: 0, anim: session.pvpDead ? 3 : 0 });
    world.dirty.add(session.id);
    return true;
  }
  /** After the welcome: the match as it stands, for a hunter who is back in it; or how it came out without them. */
  function resume(session) {
    const match = matches.get(session.pvpMatchId);
    cup.back(session);
    if (!match) {
      const o = outcomes.get(session.id);
      outcomes.delete(session.id);
      if (o && o.charId === session.charId && now() - o.at < OUTCOME_KEPT_MS) send(session, 'pvp_match_end', o.frame);
      return false;
    }
    send(session, 'pvp_match_start', { ...startFrame(match, session), rejoin: true, ran_for: Math.max(0, now() - match.startsAt) });
    skills.show(match, session.id);
    guard.show(match, session.id);
    if (match.field) field.state(match, now(), session.id);
    else shrines.show(match, session.id);
    tell(match, 'pvp_back', { match_id: match.id, id: session.id });
    return true;
  }
  function leave(session) {
    const match = matches.get(session.pvpMatchId);
    if (!match) return cancel(session);
    stepOut(session, match, 'forfeit');
    return true;
  }

  /* ------------------------------------------------ practice ------------------------------------------------ */

  /** Hunters against World 1's own champions: `group` on one side, with champions in the places they do not fill. */
  function spar(mode, group, { skill, who }) {
    const size = sizeOf(mode);
    if (size * 2 - group.length > room()) throw new ProtocolError('pvp_practice', 'The champions are all out on the sand. Try again in a minute.');
    const measure = measureOf(group);
    const foes = drawChampions(size, random, { first: who });
    const mates = drawChampions(size - group.length, random, { taken: foes.map((c) => c.id) });
    const [theirs, ours] = [foes, mates].map((specs) => specs.map((spec) => {
      const c = makeChampion(spec, measure, skill);
      champions.set(c.id, c);
      return c;
    }));
    const sides = [[...group, ...ours], theirs];
    if (random() < 0.5) sides.reverse();
    return begin(mode, ...sides, { friendly: true, practice: { skill, who } });
  }
  /** The match hunters signed up for, with champions in the places nobody else took. They stand at fixed points, by how well they fight. */
  function standIn(mode, sides, skill) {
    const hunters = sides.flat();
    const measure = measureOf(hunters);
    const drawn = drawChampions(sizeOf(mode) * 2 - hunters.length, random);
    const full = sides.map((side) => [...side, ...drawn.splice(0, sizeOf(mode) - side.length).map((spec) => {
      const c = makeChampion(spec, measure, skill);
      c.pvpRating = STAND_IN_POINTS[skill];
      champions.set(c.id, c);
      return c;
    })]);
    if (random() < 0.5) full.reverse();
    return begin(mode, ...full, { standIns: skill });
  }
  /** A hunter must be free for a match with the champions; being on a list for a real one does not stop them. */
  const free = (session) => {
    if (!session.userId || session.guest) throw new ProtocolError('auth', 'Sign in to enter the Colosseum.');
    if (session.pvpProposalId) throw new ProtocolError('pvp_practice', 'Answer the match you were offered first.');
    if (session.pvpMatchId || busy(session)) throw new ProtocolError('pvp_state', 'Finish what you are doing first.');
    if (!fit(session)) throw new ProtocolError('pvp_state', 'Get back on your feet first.');
    if (now() - (session.pvpPracticeAt ?? -PRACTICE_GAP_MS) < PRACTICE_GAP_MS) throw new ProtocolError('pvp_practice', 'Wait a moment before the next match.');
  };
  /** One bout of the Gauntlet (server/pvpGauntlet.js): the champion, the coliseum and the measure its card names. */
  function gauntletBout(session, bout, run) {
    free(session);
    admit([session], session);
    if (room() < 1) throw new ProtocolError('pvp_practice', 'The champions are all out on the sand. Try again in a minute.');
    session.pvpPracticeAt = now();
    const c = makeChampion(championById(bout.champion), measureOf([session]), bout.skill, bout.health);
    champions.set(c.id, c);
    return begin('1v1', [session], [c], { friendly: true, practice: { skill: bout.skill, who: bout.champion }, gauntlet: run, arena: arenaById(bout.arena) });
  }
  /**
   * Ask for a practice match: { mode, skill, who }, `who` the champion to fight in a 1v1. A hunter alone goes straight in, on a list or not;
   * a party is asked first, as before any match.
   */
  function practice(session, msg = {}) {
    const mode = String(msg.mode || '1v1');
    if (!PVP_BRACKETS.includes(mode)) throw new ProtocolError('pvp_mode', 'Choose 1v1, 2v2, or 3v3.');
    free(session);
    const t = now();
    const wants = { skill: championSkill(msg.skill).id, who: mode === '1v1' ? championById(msg.who)?.id || null : null };
    const group = groupFor(mode, session);
    admit(group, session);
    session.pvpPracticeAt = t;
    if (group.length === 1) return spar(mode, group, wants);
    if (group.some((p) => p.pvpQueued || p.pvpProposalId || p.pvpMatchId || !fit(p))) throw new ProtocolError('pvp_team', 'Every teammate must be free, on their feet and on no list.');
    const ids = group.map((p) => p.id);
    const proposal = { id: randomBytes(12).toString('hex'), mode, teams: [ids], groups: [{ ids, at: t }], players: ids, practice: wants, accepted: new Set(), expiresAt: t + PROPOSAL_MS };
    proposals.set(proposal.id, proposal);
    for (const p of group) {
      p.pvpProposalId = proposal.id;
      send(p, 'pvp_match_found', { proposal_id: proposal.id, mode, practice: wants.skill, answered: p === session, team_size: sizeOf(mode), required: ids.length, expires_at: proposal.expiresAt, expires_in: PROPOSAL_MS });
    }
    return confirm(session, proposal.id, true);
  }
  /**
   * Champions against champions, with nobody watching: how the classes are weighed (server/scripts/arena-balance.mjs), and
   * the Gauntlet's bouts (server/scripts/gauntlet-climb.mjs). `skill` and `health` are one for all, or one for each side; `cap` is
   * the level skills are taken up to on even footing.
   */
  function exhibit(mode, sides, measure, skill, health = null, cap = null) {
    const drawn = sides.map((specs, side) => specs.map((spec) => {
      const c = makeChampion(spec, measure, [skill].flat()[Array.isArray(skill) ? side : 0], Array.isArray(health) ? health[side] : health, cap);
      champions.set(c.id, c);
      return c;
    }));
    return begin(mode, ...drawn, { friendly: true, practice: { skill: [skill].flat()[0], who: null } });
  }
  /**
   * Straight into another from the results: back on the same list, a leader with the party that fought beside them; or,
   * after a duel, the same two again as soon as both have asked.
   */
  function again(session) {
    const match = matches.get(session.pvpMatchId);
    if (session.pvpWatching) throw new ProtocolError('pvp_state', 'You are watching this match.');
    if (match?.cup) throw new ProtocolError('pvp_state', 'The Cup goes on by itself.');
    // Whoever watched comes along to the next one.
    const crowd = match ? watch.watchersOf(match) : [];
    const done = another(session, match);
    const next = matches.get(session.pvpMatchId);
    if (next && next !== match && !next.field) watch.follow(crowd, next);
    return done;
  }
  function another(session, match) {
    if (!match || match.winner === undefined) throw new ProtocolError('pvp_state', 'Finish this battle first.');
    if (match.field) {
      const { mode, drill, difficulty, weather } = match.field;
      const side = session.pvpTeam;
      sendHome(match, session);
      return drill ? field.drill(session, { mode: mode.id, skill: difficulty, weather, side }) : field.enqueue(session, { mode: mode.id, side });
    }
    if (match.gauntlet) {
      if (session.pvpProposalId) throw new ProtocolError('pvp_practice', 'Answer the match you were offered first.');
      sendHome(match, session);
      gauntlet.enter(session);
      return true;
    }
    if (match.lesson) {
      if (session.pvpProposalId) throw new ProtocolError('pvp_practice', 'Answer the match you were offered first.');
      sendHome(match, session);
      lessons.start(session);
      return true;
    }
    if (match.practice) {
      // The next one is with whoever is still there, once they have all asked; and against others, if the draw will have it.
      if (session.pvpProposalId) throw new ProtocolError('pvp_practice', 'Answer the match you were offered first.');
      match.again.add(session.id);
      const there = match.hunters.map((id) => inMatch(match, id)).filter(Boolean);
      tell(match, 'pvp_again', { match_id: match.id, ids: [...match.again] });
      if (there.some((p) => !match.again.has(p.id))) return true;
      for (const p of there) sendHome(match, p);
      spar(match.mode, there, match.practice);
      return true;
    }
    if (match.friendly) {
      const there = match.players.map((id) => inMatch(match, id));
      if (there.some((p) => !p)) throw new ProtocolError('pvp_challenge', 'Your opponent has gone home.');
      match.again.add(session.id);
      tell(match, 'pvp_again', { match_id: match.id, ids: [...match.again] });
      if (match.again.size < match.players.length) return true;
      const sides = match.teams.map((ids) => ids.map((id) => live(world, id)));
      match.rematch = true;
      for (const p of there) sendHome(match, p);
      begin(match.mode, ...sides, { friendly: true, even: !!match.even });
      return true;
    }
    const party = sizeOf(match.mode) > 1 ? world.social.parties.partyOf(session.id) : null;
    if (party && party.leader !== session.id) throw new ProtocolError('pvp_team', 'Your party leader signs the team up.');
    const group = party ? party.members.map((m) => live(world, m.id)) : [session];
    if (group.some((p) => !p || (busy(p) && !inMatch(match, p.id)))) throw new ProtocolError('pvp_team', 'Every teammate must be online and free to fight.');
    tierFor(group, session);
    for (const p of group) if (inMatch(match, p.id)) sendHome(match, p);
    return enqueue(session, match.mode, { soon: !!match.standIns });
  }
  function disconnect(session) {
    calls.clear(session);
    cancel(session);
    const match = matches.get(session.pvpMatchId);
    if (!match) return;
    if (over(match) || session.pvpWatching) stepOut(session, match, 'disconnect');
    else hold(match, session);
  }
  function tick() {
    const t = now();
    for (const proposal of [...proposals.values()]) {
      if (proposal.expiresAt <= t) { releaseProposal(proposal); continue; }
      releaseChangedTeam(proposal);
    }
    for (const stand of [...absent.values()]) if (t >= stand.awayUntil) {
      const match = matches.get(stand.pvpMatchId);
      if (match) stepOut(stand, match, 'disconnect');
      absent.delete(stand.id);
    }
    for (const [id, o] of outcomes) if (t - o.at >= OUTCOME_KEPT_MS) outcomes.delete(id);
    for (const match of [...matches.values()]) {
      if (match.winner === undefined) {
        if (minded(match)) think(match, t);
        if (match.winner === undefined && t >= match.startsAt) { strikes.tick(match, t); guard.tick(match); skills.tick(match, t); if (!match.field) shrines.tick(match, t); }
        if (match.winner === undefined && match.field) field.tick(match, t);
        else if (match.winner === undefined && match.lesson) lessons.tick(match, t);
        else if (match.winner === undefined) suddenDeath(match, t);
      } else if (minded(match) && t < match.exitAt) think(match, t);
      else if (t >= match.exitAt) {
        for (const id of match.hunters) { const p = inMatch(match, id); if (p) sendHome(match, p); }
        settle(match);
      }
    }
    matchQueues();
    field.muster();
    calls.tick();
    cup.tick();
  }

  const calls = createPvpCalls(world, {
    live, busy, fit, now, send, begin, waitingIn, sizeOf, modes: PVP_BRACKETS,
    levelOf, tooYoung, inCup: (p) => cup.inCup(p), tiers: PVP_TIERS.map((t) => t.id), tierOf: (p) => pvpTier(levelOf(p))?.id ?? null,
    /** Whether a hunter is on a list with others who would lose their place with them. */
    partyQueued: (id) => [...queues.values()].some((queue) => queue.some((g) => g.ids.length > 1 && g.ids.includes(id))),
    unqueue: (p) => { if (p.pvpQueued) cancel(p); },
    /** They will have champions in the empty places, or will not: whoever is on a list with them hears what that comes to. */
    changed: (p) => { for (const [mode, queue] of queues) for (const g of queue) if (g.ids.includes(p.id)) tellGroup(mode, g); },
  });
  const save = (p, pvp, what) => {
    if (world.persist && p.userId) void world.persist.saveCharacter(p.charId || p.userId, { pvp }, { immediate: true }).catch((err) => console.warn(`${what} record save`, err?.message || err));
  };
  const gauntlet = createGauntlet(world, {
    now, send, spar: gauntletBout,
    save: (p, more = {}) => save(p, { gauntlet: p.pvpGauntlet, ...more }, 'gauntlet'),
  });
  const lessons = createLessons(world, {
    now, send, finish, mend,
    live: (id) => live(world, id), matchOf: (session) => matches.get(session.pvpMatchId),
    ranged: (p) => arenaWeapon(p).kind === 'ranged',
    shrine: (match, on) => shrines.call(match, on),
    record: (p) => ({ wins: p.pvpWins, log: p.pvpLog, gauntlet: p.pvpGauntlet, cup: p.pvpCup, lessons: p.pvpLessons }),
    save: (p) => save(p, { lessons: p.pvpLessons }, 'lessons'),
    spar: (session, lesson) => {
      free(session);
      admit([session], session);
      if (room() < 1) throw new ProtocolError('pvp_practice', 'The champions are all out on the sand. Try again in a minute.');
      session.pvpPracticeAt = now();
      const c = makeChampion(championById(LESSON_MASTER), measureOf([session]), 'easy', 1);
      champions.set(c.id, c);
      return begin('1v1', [session], [c], { friendly: true, practice: { skill: 'easy', who: LESSON_MASTER }, lesson, arena: arenaById(LESSON_ARENA) });
    },
  });
  const cup = createCup(world, {
    now, send, fit, admit, levelOf, random, wants: (p) => p.pvpPrefs?.calls !== false, old: (p) => !tooYoung(p),
    live: (id) => live(world, id),
    matchOf: (id) => matches.get(id) || null,
    /** Free to be called into a tie: out in the world, watching, practising, or done with the one before. */
    free: (p) => !busy(p) || (!!p.pvpMatchId && over(matches.get(p.pvpMatchId) || { finished: false }) && !p.riftRunId && !p.charterActive && !p.charterBusy),
    unqueue: (p) => { if (p.pvpQueued) cancel(p); },
    save: (p) => save(p, { cup: p.pvpCup }, 'cup'),
    follow: (from, next) => watch.follow(watch.watchersOf(from), next),
    tie: ({ a, b, cup: which, arena }) => {
      const hunters = [a, b].map((s) => s.hunter).filter(Boolean);
      const foe = [a, b].find((s) => s.champion);
      const sides = [a, b].map((s) => {
        if (s.hunter) return [s.hunter];
        const c = makeChampion(championById(s.champion), evenMeasure(), s.skill, s.health, skillCap(hunters.map((p) => levelOf(p))));
        champions.set(c.id, c);
        return [c];
      });
      return begin('1v1', ...sides, { friendly: true, even: true, practice: foe ? { skill: foe.skill, who: foe.champion } : null, cup: which, arena });
    },
  }, opts.cup);
  const watch = createWatch(world, {
    matches, live, send, tell, now, random, over, busy, fit, startFrame, exhibit, sendHome, leave, settle,
    /** What everybody on the sand is under, and the shrines, for somebody who has just come. */
    show: (match, id) => { skills.show(match, id); guard.show(match, id); shrines.show(match, id); },
  });
  const standings = createStandings(world, { now, send, ttl: opts.standingsTtlMs });
  return {
    enqueue, confirm, cancel, status, attack, block, cast, pet, roll, step, leave, again, practice, exhibit, disconnect, tick, queues, matches, proposals, champions, calls, standings: standings.show,
    /** The champions in a hunter's match, and whoever stands in for a fighter who is away: shown to them as any other hunter is. */
    company: (session) => {
      const match = matches.get(session.pvpMatchId);
      return match ? match.players.map((id) => champions.get(id) || absent.get(id)).filter(Boolean) : [];
    },
    /** A lost connection does not lose the match: the hunter's place is kept a while (`hold`), and is theirs again when they are back. */
    holds, rejoin, resume, absent, seatMs: SEAT_KEPT_MS,
    /** Watching a match, and cheering at it (server/pvpWatch.js). */
    watch,
    /** The Gauntlet (server/pvpGauntlet.js): ten champions in a row, the same for everybody each week. */
    gauntlet,
    /** Lessons with a champion (server/pvpLessons.js). */
    lessons,
    /** The Cup (server/pvpCup.js): a knockout twice an hour, on even footing, with champions in the empty places. */
    cup,
    /** Glassfall Vale (server/pvpField.js): signing up, drilling, raising colours, the title worn, and how busy it is. */
    field,
  };
}
