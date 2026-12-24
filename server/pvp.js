import { randomBytes } from 'node:crypto';
import { ProtocolError } from './protocol.js';
import { gearById } from '../src/data/catalog.js';
import { meetsGear, usableArmor } from './gearGate.js';
import { nextMatch } from './pvpTeams.js';
import { createPvpCalls } from './pvpCalls.js';
import { createStandings } from './pvpStandings.js';
import { createArenaSkills } from './pvpSkills.js';
import { createShrines } from './pvpShrines.js';
import { ITEMS } from '../src/data/items.js';
import { levelForXp } from '../src/data/gathering.js';
import { PVP_BRACKETS, bracketRating, normalizePvpLog, recordPvpBattle, recordPvpKill, recordPvpResult } from '../src/data/pvpLog.js';
import { ARENA_CENTRE, SUDDEN_DEATH_MS, arenaBlocked, arenaCrosses, arenaSight, arenaStart, pickArena } from '../src/data/arenas.js';
import { matchPoints } from '../src/data/combatPoints.js';
import { BACKSTAB_MULT, backstabWeapon, isBehind } from '../src/systems/rogue.js';
import { armorReduction, hitChance, hunterLevel, mitigatedDamage, strengthMultiplier } from '../src/data/combatStats.js';

const DEFAULT_RATING = 1000;
const PROPOSAL_MS = 20_000;
/** From the moment a match is made to the moment the gates open: the coliseum is raised on every screen meanwhile. */
const COUNTDOWN_MS = 9_000;
/** How long the results stay up before World 1 sends the fighters home itself. */
const RESULT_EXIT_MS = 90_000;
/** Sudden death: a wound to everyone still standing, this often, each worse than the last. */
const SUDDEN_STEP_MS = 4_000;
const SUDDEN_STEP_SHARE = 0.04;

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

function arenaStrike(item, attacker, target, unseen) {
  // Compress PvE weapon power for the smaller arena health pool without flattening gear tiers.
  const ranged = item.kind === 'ranged';
  const base = (ranged ? 4 : 5) * Math.sqrt((item.dmg || 9) / (ranged ? 7 : 9));
  let raw = Math.min(18, base * (ranged ? 1 : strengthMultiplier(statLevel(attacker, 'strength'))));
  if (!ranged && arenaBackstab(attacker, target, unseen)) raw *= BACKSTAB_MULT;
  return mitigatedDamage(raw, statLevel(target, 'defense'), armorReduction(usableArmor(target), arenaWeapon(target)));
}

/**
 * A plain blow of the hunter's own weapon, whatever kind it is: what every skill is counted in (src/data/arenaSkills.js),
 * so no class's skills hit harder than another's for the weapon alone.
 */
function heftOf(session) {
  const item = arenaWeapon(session);
  return Math.min(18, 5 * Math.sqrt((item.dmg || 9) / 9) * (item.kind === 'ranged' ? 1 : strengthMultiplier(statLevel(session, 'strength'))));
}

const sizeOf = (mode) => Number(mode[0]);

function live(world, id) {
  const player = world.players.get(id);
  return player && !player.gone && player.authed ? player : null;
}

/** Somewhere a match cannot take a hunter from. */
const busy = (p) => !!(p.pvpMatchId || p.riftRunId || p.charterActive || p.charterBusy || String(p.zone || '').startsWith('colosseum'));

/**
 * The Colosseum: hunters sign up for 1v1, 2v2 or 3v3, alone or as a party, and are matched into even teams. Every match
 * is fought in one of the five coliseums (src/data/arenas.js), picked at random. The team with the last hunter standing
 * wins the Combat Points; everyone then sees how the battle went until they leave.
 */
export function createPvpRuntime(world, opts = {}) {
  /** Who is waiting, first come first served: each entry is a hunter, or a party that stays together. */
  const queues = new Map(PVP_BRACKETS.map((mode) => [mode, []]));
  const told = new Map();
  const matches = new Map();
  const proposals = new Map();
  const now = opts.now || world.now;
  const random = opts.random || Math.random;
  const arenaRandom = opts.arenaRandom || Math.random;
  const countdown = opts.countdownMs ?? COUNTDOWN_MS;
  const send = (player, type, data = {}) => world._send(player.ws, type, data);
  const inMatch = (match, id) => {
    const p = live(world, id);
    return p && p.pvpMatchId === match.id ? p : null;
  };
  /** Everybody still there, or only one of them. */
  const tell = (match, type, data, only = null) => {
    for (const id of only ? [only] : match.players) {
      const p = inMatch(match, id);
      if (p) send(p, type, data);
    }
  };
  const teamOf = (match, id) => (match.teams[0].includes(id) ? 0 : 1);
  const standing = (match, team) => match.teams[team].map((id) => inMatch(match, id)).filter((p) => p && !p.pvpDead);
  const over = (match) => match.finished || match.winner !== undefined;

  /* ------------------------------------------------ signing up ------------------------------------------------ */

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
  /** A party that signed up together must still be the same party; a hunter who came alone answers for nobody else. */
  const together = (ids) => {
    if (ids.length === 1) return true;
    const party = world.social.parties.partyOf(ids[0]);
    return !!party && party.members.length === ids.length && party.members.every((m) => ids.includes(m.id));
  };
  const ready = (mode, group) => group.ids.every((id) => {
    const p = live(world, id);
    return p && p.pvpQueued === mode && !p.pvpProposalId && !busy(p);
  }) && together(group.ids);
  const waitingIn = (mode) => queues.get(mode).reduce((n, g) => n + g.ids.length, 0);
  const letGo = (mode, ids, message) => {
    for (const id of ids) {
      const p = live(world, id);
      if (!p || p.pvpQueued !== mode) continue;
      p.pvpQueued = null;
      p.pvpProposalId = null;
      send(p, 'pvp_queue', { mode, status: 'cancelled', ...(message ? { message } : {}) });
    }
  };
  /** Everyone waiting hears how many are waiting with them, whenever that changes. */
  const tellWaiting = () => {
    for (const [mode, queue] of queues) {
      const waiting = waitingIn(mode);
      if (told.get(mode) === waiting) continue;
      told.set(mode, waiting);
      for (const g of queue) for (const id of g.ids) {
        const p = live(world, id);
        if (p) send(p, 'pvp_waiting', { mode, waiting, needed: sizeOf(mode) * 2 });
      }
    }
  };

  /* ------------------------------------------------ the ready check ------------------------------------------------ */

  /**
   * Take an offer back. Whoever had said yes, with their whole party, goes to the front of the queue again; anyone who
   * said no or nothing is out of it.
   */
  const releaseProposal = (proposal, message = 'Match confirmation expired. Queue again when ready.', out = null) => {
    if (!proposal || !proposals.has(proposal.id)) return false;
    proposals.delete(proposal.id);
    const back = [];
    for (const group of proposal.groups) {
      const keep = group.ids.every((id) => {
        const p = live(world, id);
        return p && p.pvpProposalId === proposal.id && proposal.accepted.has(id) && id !== out && p.hp > 0 && !busy(p);
      }) && together(group.ids);
      if (keep) {
        back.push(group);
        for (const id of group.ids) {
          const p = live(world, id);
          p.pvpProposalId = null;
          send(p, 'pvp_queue', { mode: proposal.mode, status: 'queued', party_size: group.ids.length, waited_ms: now() - group.at, message: 'The others were not ready. You are first in line for the next match.' });
        }
      } else letGo(proposal.mode, group.ids.filter((id) => live(world, id)?.pvpProposalId === proposal.id), message);
    }
    if (back.length) {
      queues.get(proposal.mode).unshift(...back);
      told.delete(proposal.mode);
    }
    return true;
  };
  const propose = (mode, teams) => {
    const id = randomBytes(12).toString('hex');
    const sides = teams.map((groups) => groups.flatMap((g) => g.ids));
    const proposal = { id, mode, teams: sides, groups: teams.flat(), players: sides.flat(), accepted: new Set(), expiresAt: now() + PROPOSAL_MS };
    proposals.set(id, proposal);
    for (const playerId of proposal.players) live(world, playerId).pvpProposalId = id;
    for (const playerId of proposal.players) {
      send(live(world, playerId), 'pvp_match_found', { proposal_id: id, mode, team_size: sides[0].length, required: proposal.players.length, expires_at: proposal.expiresAt, expires_in: PROPOSAL_MS });
    }
  };
  function confirm(session, proposalId, accept) {
    const proposal = proposals.get(String(proposalId || ''));
    if (!proposal || !proposal.players.includes(session.id) || session.pvpProposalId !== proposal.id) {
      throw new ProtocolError('pvp_confirm', 'That match offer is no longer available.');
    }
    if (proposal.expiresAt <= now()) {
      releaseProposal(proposal);
      throw new ProtocolError('pvp_confirm', 'That match offer expired. Queue again.');
    }
    if (!accept) {
      releaseProposal(proposal, 'A fighter declined the match. Queue again when ready.', session.id);
      return false;
    }
    if (session.hp <= 0) throw new ProtocolError('pvp_confirm', 'Recover before you accept the match.');
    proposal.accepted.add(session.id);
    const accepted = proposal.accepted.size;
    for (const id of proposal.players) {
      const p = live(world, id);
      if (p) send(p, 'pvp_match_confirmation', { proposal_id: proposal.id, accepted, required: proposal.players.length });
    }
    if (accepted !== proposal.players.length) return true;
    const valid = proposal.groups.every((group) => group.ids.every((id) => {
      const p = live(world, id);
      return p && p.hp > 0 && p.pvpQueued === proposal.mode && p.pvpProposalId === proposal.id && !busy(p);
    }) && together(group.ids));
    if (!valid) {
      releaseProposal(proposal, 'A team changed before confirming. Queue again.');
      return false;
    }
    proposals.delete(proposal.id);
    begin(proposal.mode, ...proposal.teams.map((ids) => ids.map((id) => live(world, id))));
    return true;
  }
  const matchQueues = () => {
    for (const [mode, queue] of queues) {
      for (let i = queue.length - 1; i >= 0; i--) {
        if (ready(mode, queue[i])) continue;
        const [gone] = queue.splice(i, 1);
        letGo(mode, gone.ids.filter((id) => !live(world, id)?.pvpProposalId), 'Your team or activity changed before a match was found.');
      }
      for (;;) {
        const next = nextMatch(queue, sizeOf(mode), (id) => Number(live(world, id)?.pvpRating) || DEFAULT_RATING);
        if (!next) break;
        for (const i of [...next.picks].sort((a, b) => b - a)) queue.splice(i, 1);
        propose(mode, next.teams);
      }
    }
    tellWaiting();
  };
  function enqueue(session, mode = '1v1') {
    if (!PVP_BRACKETS.includes(mode)) throw new ProtocolError('pvp_mode', 'Choose 1v1, 2v2, or 3v3.');
    if (!session.userId || session.guest) throw new ProtocolError('auth', 'Sign in to enter the Colosseum.');
    if (busy(session) || session.pvpQueued) throw new ProtocolError('pvp_state', 'You are already queued or in an activity.');
    if (session.hp <= 0) throw new ProtocolError('pvp_state', 'Recover before you sign up.');
    const members = groupFor(mode, session);
    if (members.some((p) => p.pvpQueued)) throw new ProtocolError('pvp_team', 'A teammate is already queued or in an activity.');
    const group = { ids: members.map((p) => p.id), at: now() };
    queues.get(mode).push(group);
    told.delete(mode);
    for (const p of members) {
      p.pvpQueued = mode;
      p.pvpProposalId = null;
      send(p, 'pvp_queue', { mode, status: 'queued', party_size: group.ids.length, waited_ms: 0 });
    }
    matchQueues();
    if (queues.get(mode).includes(group)) calls.want(mode);
    return true;
  }
  function cancel(session) {
    if (session.pvpProposalId) {
      const proposal = proposals.get(session.pvpProposalId);
      if (proposal) return releaseProposal(proposal, 'A fighter cancelled the match offer. Queue again when ready.', session.id);
    }
    let removed = false;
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
  /** How busy the Colosseum is, for the sign-up panel. */
  function status(session) {
    const t = now();
    if (t - (session.pvpStatusAt || 0) < 400) return false;
    session.pvpStatusAt = t;
    const fighting = Object.fromEntries(PVP_BRACKETS.map((mode) => [mode, 0]));
    for (const m of matches.values()) if (!over(m)) fighting[m.mode]++;
    send(session, 'pvp_status', { waiting: Object.fromEntries(PVP_BRACKETS.map((mode) => [mode, waitingIn(mode)])), fighting });
    return true;
  }

  /* ------------------------------------------------ the match ------------------------------------------------ */

  /** `friendly`: a duel by challenge, fought for nothing but the fun of it. No points move and no record is kept of who won. */
  function begin(mode, a, b, { friendly = false } = {}) {
    const id = randomBytes(12).toString('hex');
    const t = now();
    const arena = pickArena(arenaRandom);
    const match = {
      id, mode, arena, friendly, again: new Set(), teams: [a.map((p) => p.id), b.map((p) => p.id)], players: [...a, ...b].map((p) => p.id),
      roster: new Map(), fighters: new Map(), points: new Map(), deserters: new Set(), lastHit: new Map(),
      startsAt: t + countdown, suddenAt: t + countdown + SUDDEN_DEATH_MS, suddenN: 0, finished: false,
    };
    matches.set(id, match);
    for (const [team, members] of [a, b].entries()) members.forEach((p, index) => {
      match.roster.set(p.id, { userId: p.userId, charId: p.charId || p.userId, rating: Number(p.pvpRating) || DEFAULT_RATING, wins: Number(p.pvpWins) || 0, losses: Number(p.pvpLosses) || 0, log: p.pvpLog });
      p.pvpReturnPose = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, zone: p.zone };
      p.pvpReturnHp = p.hp;
      calls.clear(p);
      p.pvpMatchId = id;
      p.pvpQueued = null;
      p.pvpProposalId = null;
      p.pvpTeam = team;
      p.pvpDead = false;
      p.pvpRollAt = 0;
      p.pvpInvulnUntil = 0;
      p.pvpFreeStepUntil = 0;
      p.pvpStepReach = 0;
      p.zone = `colosseum:${id}`;
      Object.assign(p, arenaStart(team, index, members.length));
      p.pvpPlacedAt = t;
      p.hp = p.maxHp || 20;
      p.move = 0;
      p.anim = 0;
      match.fighters.set(p.id, {
        id: p.id, name: p.name, team, cls: p.classId || null, level: hunterLevel((stat) => statLevel(p, stat)), rating: Number(p.pvpRating) || DEFAULT_RATING,
        max_hp: p.hp, dealt: 0, taken: 0, healed: 0, strikes: 0, hits: 0, casts: 0, shrines: 0, kills: 0, assists: 0, evades: 0, outAt: null, foes: new Set(),
      });
    });
    skills.begin(match);
    shrines.begin(match);
    const fighters = match.players.map((pid) => {
      const { id: fid, name, team, cls, level, rating, max_hp } = match.fighters.get(pid);
      return { id: fid, name, team, cls, level, rating, hp: max_hp, max_hp };
    });
    for (const pid of match.players) {
      const p = live(world, pid);
      world.dirty.add(p.id);
      world.sendSnapshot(p);
      send(p, 'pvp_queue', { mode, status: 'matched' });
      world.social.onZone(p, p.pvpReturnPose.zone);
      send(p, 'pvp_match_start', {
        match_id: id, mode, team: p.pvpTeam, arena: arena.id, arena_name: arena.name, fighters, ...(friendly ? { friendly: true } : {}),
        starts_in: countdown, sudden_in: countdown + SUDDEN_DEATH_MS, skills: true,
        pose: { x: p.x, y: p.y, z: p.z, yaw: p.yaw }, hp: p.hp, max_hp: p.maxHp || 20,
      });
    }
    return match;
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
    const stride = Math.hypot(told.x - session.x, told.z - session.z);
    if (free && stride > 1.5 && stride <= (session.pvpStepReach || 0)) {
      session.pvpStepReach = 0;
      pose.x = told.x;
      pose.z = told.z;
    }
    if (Math.abs(pose.y - ARENA_CENTRE.y) > 3 || arenaBlocked(match.arena, pose.x, pose.z, 0.1)) return 'pvp_bounds';
    if (!free && arenaCrosses(match.arena, session.x, session.z, pose.x, pose.z)) return 'pvp_bounds';
    return null;
  }

  const sheetOf = (match, id) => {
    const p = live(world, id);
    if (p) return { session: p, userId: p.userId, charId: p.charId || p.userId, rating: Number(p.pvpRating) || DEFAULT_RATING, wins: Number(p.pvpWins) || 0, losses: Number(p.pvpLosses) || 0, log: p.pvpLog };
    return match.roster?.get(id) || null;
  };
  const applyRating = (match, winner) => {
    if (match.rated) return;
    match.rated = true;
    const averages = (read) => match.teams.map((team) => {
      const sheets = team.map((id) => sheetOf(match, id)).filter(Boolean);
      return sheets.length ? sheets.reduce((sum, p) => sum + read(p), 0) / sheets.length : DEFAULT_RATING;
    });
    const all = averages((p) => p.rating);
    const own = averages((p) => bracketRating(p.log, match.mode));
    const move = match.friendly ? { win: 0, loss: 0 } : matchPoints(all[winner], all[1 - winner]);
    // Each bracket keeps its own rating too: the same sum, worked out from the teams' ratings in this bracket only.
    const bracketMove = matchPoints(own[winner], own[1 - winner]);
    const nameOf = (id) => match.fighters.get(id).name;
    for (const id of match.players) {
      const sheet = sheetOf(match, id);
      if (!sheet) continue;
      // Walking out on a standing team is a loss, whatever they go on to do.
      const won = teamOf(match, id) === winner && !match.deserters.has(id);
      const rating = Math.max(100, Math.min(3000, sheet.rating + (won ? move.win : move.loss)));
      const wins = sheet.wins + (won && !match.friendly ? 1 : 0);
      const losses = sheet.losses + (won || match.friendly ? 0 : 1);
      const counted = match.friendly ? sheet.log : recordPvpResult(sheet.log, match.mode, won, now(), won ? bracketMove.win : bracketMove.loss);
      const team = teamOf(match, id);
      const did = match.fighters.get(id);
      const log = recordPvpBattle(counted, {
        at: now(), mode: match.mode, arena: match.arena.id, won, points: rating - sheet.rating, kills: did.kills, dealt: did.dealt, ms: match.endedAt - match.startsAt,
        foes: match.teams[1 - team].map(nameOf), mates: match.teams[team].filter((x) => x !== id).map(nameOf), friendly: match.friendly, left: match.deserters.has(id),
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
      const { foes, outAt, ...f } = match.fighters.get(id);
      const points = match.points.get(id) || { before: f.rating, after: f.rating };
      return {
        ...f, dealt: Math.round(f.dealt), taken: Math.round(f.taken), healed: Math.round(f.healed), rating: undefined,
        standing: outAt === null, survived_ms: Math.max(0, (outAt ?? end) - match.startsAt), left: match.deserters.has(id),
        points_before: points.before, points: points.after,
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
    const fighters = battleStats(match);
    match.result = { match_id: match.id, mode: match.mode, arena: match.arena.id, arena_name: match.arena.name, winner, winning_team: match.teams[winner], reason, ...(match.friendly ? { friendly: true } : {}), duration_ms: Math.max(0, match.endedAt - match.startsAt), fighters };
    tell(match, 'pvp_result', { ...match.result, exit_in: RESULT_EXIT_MS });
    // A fighter who went home before the end still hears how it came out.
    for (const id of match.players) {
      const p = live(world, id);
      if (p && p.pvpMatchId !== match.id) send(p, 'pvp_match_end', endFrame(match, p));
    }
    settle(match);
  };
  const endFrame = (match, p, extra = {}) => ({
    match_id: match.id, winner: match.winner ?? null, won: match.winner === teamOf(match, p.id) && !match.deserters.has(p.id), reason: match.reason || 'complete',
    hp: p.hp, max_hp: p.maxHp || 20, rating: p.pvpRating || DEFAULT_RATING, wins: p.pvpWins || 0, losses: p.pvpLosses || 0, log: normalizePvpLog(p.pvpLog), ...extra,
  });
  /** Once the last fighter has gone home the coliseum is swept. */
  const settle = (match) => {
    if (match.finished || match.winner === undefined || match.players.some((id) => inMatch(match, id))) return;
    match.finished = true;
    matches.delete(match.id);
  };
  /** Back to where they were when the match was made. */
  const sendHome = (match, p, reason) => {
    const previousZone = p.zone;
    const pose = p.pvpReturnPose;
    if (pose) Object.assign(p, pose);
    p.pvpPlacedAt = now();
    p.hp = Math.max(1, Math.min(p.maxHp || 20, p.pvpReturnHp || p.maxHp || 20));
    p.pvpMatchId = null;
    p.pvpTeam = null;
    p.pvpReturnPose = null;
    p.pvpReturnHp = null;
    p.pvpDead = false;
    p.pvpRollAt = 0;
    p.pvpInvulnUntil = 0;
    p.move = 0;
    world.dirty.add(p.id);
    world.sendSnapshot(p);
    world.social.onZone(p, previousZone);
    world.persistPose(p, true);
    send(p, 'pvp_match_end', endFrame(match, p, { return_pose: pose, ...(reason ? { reason } : {}) }));
    // Whoever is still reading how the duel went is told there will be no other.
    if (match.friendly && match.winner !== undefined && !match.rematch) tell(match, 'pvp_again', { match_id: match.id, gone: true });
    settle(match);
  };
  const strikeOut = (match, p) => {
    p.pvpDead = true;
    p.move = 0;
    const f = match.fighters.get(p.id);
    if (f.outAt === null) f.outAt = now();
  };
  /** The team with a hunter still standing, once the other has none. */
  const judge = (match, reason = 'complete') => {
    const left = [standing(match, 0).length, standing(match, 1).length];
    if (left[0] && left[1]) return false;
    finish(match, left[0] ? 0 : 1, reason);
    return true;
  };

  /**
   * A blow that has reached somebody, from a weapon, a skill or what a skill left behind: World 1 counts it, sees who
   * falls to it and tells the match. `by` is the id of whoever dealt it.
   */
  const land = (match, by, target, damage, extra = {}) => {
    const mine = match.fighters.get(by);
    const theirs = match.fighters.get(target.id);
    if (damage) {
      target.hp = Math.max(0, target.hp - damage);
      target.anim = target.hp ? 4 : 3;
      if (mine && by !== target.id) {
        mine.dealt += damage;
        theirs.foes.add(by);
      }
      theirs.taken += damage;
    }
    if (!target.hp && !target.pvpDead) {
      strikeOut(match, target);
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
  const skills = createArenaSkills({
    now, land, mend, standing, teamOf, over, tell,
    judge: (match) => judge(match),
    live: (id) => live(world, id),
    heft: (session, times) => heftOf(session) * times,
    blow: (session, target, times) => mitigatedDamage(heftOf(session) * times, statLevel(target, 'defense'), armorReduction(usableArmor(target), arenaWeapon(target))),
  });
  const shrines = createShrines({
    now, over, tell,
    random: opts.shrineRandom || Math.random,
    fighters: (match) => [...standing(match, 0), ...standing(match, 1)],
    give: (match, session, power) => skills.give(match, session, session, power),
  });

  function attack(session, targetId) {
    const match = matches.get(session.pvpMatchId);
    const target = live(world, String(targetId || ''));
    if (!match || over(match) || !target || target.pvpMatchId !== match.id || target.pvpTeam === session.pvpTeam) {
      throw new ProtocolError('pvp_target', 'That opponent is not in your match.');
    }
    const t = now();
    if (t < match.startsAt) throw new ProtocolError('pvp_wait', 'Wait for the gates to open.');
    if (session.pvpDead || target.pvpDead) throw new ProtocolError('pvp_dead', 'You cannot attack while defeated.');
    if (skills.has(match, session.id, 'stun')) throw new ProtocolError('pvp_stunned', 'You are stunned.');
    const item = arenaWeapon(session);
    const ranged = item.kind === 'ranged';
    const range = ranged ? 13 : 4.5;
    if (session.zone !== target.zone || Math.hypot(session.x - target.x, session.z - target.z) > range || Math.abs(session.y - target.y) > 3) {
      throw new ProtocolError('pvp_range', 'Move closer to your opponent.');
    }
    if (skills.hiddenFrom(match, target, session)) throw new ProtocolError('pvp_target', 'You cannot see them.');
    if (!arenaSight(match.arena, session.x, session.z, target.x, target.z)) throw new ProtocolError('pvp_sight', 'Something stands in the way.');
    const last = match.lastHit.get(session.id) || 0;
    if (t - last < (ranged ? 950 : 650) * (1 - skills.share(match, session.id, 'swift', 'rush'))) throw new ProtocolError('pvp_cooldown', 'Your weapon is not ready yet.');
    match.lastHit.set(session.id, t);
    session.anim = 1;
    session.move = 0;
    world.dirty.add(session.id);
    const mine = match.fighters.get(session.id);
    mine.strikes++;
    const evaded = target.pvpInvulnUntil > t;
    const chance = hitChance(statLevel(session, 'attack'), hunterLevel(id => statLevel(target, id)));
    let damage = 0;
    if (!evaded && random() < chance) {
      const unseen = !!(skills.has(match, session.id, 'hide') || skills.has(match, session.id, 'dance'));
      damage = Math.min(target.hp, skills.weigh(match, session, target, arenaStrike(item, session, target, unseen)));
    }
    if (evaded) match.fighters.get(target.id).evades++;
    if (damage) mine.hits++;
    const frame = land(match, session.id, target, damage, { ranged, ...(evaded ? { evaded: true } : {}) });
    skills.answer(match, session, target, damage, { weapon: true });
    judge(match);
    return frame;
  }
  const cast = (session, msg) => skills.cast(session, matches.get(session.pvpMatchId), msg);
  const pet = (session, msg) => skills.pet(session, matches.get(session.pvpMatchId), msg);
  function roll(session) {
    const match = matches.get(session.pvpMatchId);
    const t = now();
    if (!match || over(match) || session.pvpDead || t < match.startsAt || skills.has(match, session.id, 'stun')) throw new ProtocolError('pvp_state', 'You are not able to evade right now.');
    if (t - (session.pvpRollAt || 0) < 1200) throw new ProtocolError('pvp_roll_cooldown', 'Your evade is not ready yet.');
    session.pvpRollAt = t;
    session.pvpInvulnUntil = t + 300;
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
      match.fighters.get(p.id).taken += damage;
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
    const alone = !standing(match, team).some((p) => p.id !== session.id);
    const wasUp = !session.pvpDead;
    if (alone) {
      finish(match, 1 - team, reason);
      sendHome(match, session);
      return;
    }
    if (wasUp) strikeOut(match, session);
    if (wasUp && reason === 'forfeit') match.deserters.add(session.id);
    sendHome(match, session, 'left');
    if (wasUp) tell(match, 'pvp_out', { match_id: match.id, id: session.id, reason });
  };
  function leave(session) {
    const match = matches.get(session.pvpMatchId);
    if (!match) return cancel(session);
    if (match.winner !== undefined) sendHome(match, session);
    else walkOut(session, match, 'forfeit');
    return true;
  }
  /**
   * Straight into another from the results: back on the same list, a leader with the party that fought beside them; or,
   * after a duel, the same two again as soon as both have asked.
   */
  function again(session) {
    const match = matches.get(session.pvpMatchId);
    if (!match || match.winner === undefined) throw new ProtocolError('pvp_state', 'Finish this battle first.');
    if (match.friendly) {
      const there = match.players.map((id) => inMatch(match, id));
      if (there.some((p) => !p)) throw new ProtocolError('pvp_challenge', 'Your opponent has gone home.');
      match.again.add(session.id);
      tell(match, 'pvp_again', { match_id: match.id, ids: [...match.again] });
      if (match.again.size < match.players.length) return true;
      const sides = match.teams.map((ids) => ids.map((id) => live(world, id)));
      match.rematch = true;
      for (const p of there) sendHome(match, p);
      begin(match.mode, ...sides, { friendly: true });
      return true;
    }
    const party = sizeOf(match.mode) > 1 ? world.social.parties.partyOf(session.id) : null;
    if (party && party.leader !== session.id) throw new ProtocolError('pvp_team', 'Your party leader signs the team up.');
    const group = party ? party.members.map((m) => live(world, m.id)) : [session];
    if (group.some((p) => !p || (busy(p) && !inMatch(match, p.id)))) throw new ProtocolError('pvp_team', 'Every teammate must be online and free to fight.');
    for (const p of group) if (inMatch(match, p.id)) sendHome(match, p);
    return enqueue(session, match.mode);
  }
  function disconnect(session) {
    calls.clear(session);
    cancel(session);
    const match = matches.get(session.pvpMatchId);
    if (!match) return;
    if (match.winner !== undefined) sendHome(match, session);
    else walkOut(session, match, 'disconnect');
  }
  function tick() {
    const t = now();
    for (const proposal of [...proposals.values()]) if (proposal.expiresAt <= t) releaseProposal(proposal);
    for (const match of [...matches.values()]) {
      if (match.winner === undefined) {
        if (t >= match.startsAt) { skills.tick(match, t); shrines.tick(match, t); }
        if (match.winner === undefined) suddenDeath(match, t);
      } else if (t >= match.exitAt) for (const id of match.players) { const p = inMatch(match, id); if (p) sendHome(match, p); }
    }
    matchQueues();
    calls.tick();
  }

  const calls = createPvpCalls(world, {
    live, busy, now, send, begin, waitingIn, sizeOf, modes: PVP_BRACKETS,
    levelOf: (p) => hunterLevel((stat) => statLevel(p, stat)),
    /** Whether a hunter is on a list with others who would lose their place with them. */
    partyQueued: (id) => [...queues.values()].some((queue) => queue.some((g) => g.ids.length > 1 && g.ids.includes(id))),
    unqueue: (p) => { if (p.pvpQueued) cancel(p); },
  });
  const standings = createStandings(world, { now, send, ttl: opts.standingsTtlMs });
  return { enqueue, confirm, cancel, status, attack, cast, pet, roll, step, leave, again, disconnect, tick, queues, matches, proposals, calls, standings: standings.show };
}
