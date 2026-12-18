import { randomBytes } from 'node:crypto';
import { ProtocolError } from './protocol.js';
import { gearById } from '../src/data/catalog.js';
import { meetsGear, usableArmor } from './gearGate.js';
import { ITEMS } from '../src/data/items.js';
import { levelForXp } from '../src/data/gathering.js';
import { bracketRating, normalizePvpLog, recordPvpKill, recordPvpResult } from '../src/data/pvpLog.js';
import { BACKSTAB_MULT, backstabWeapon, isBehind } from '../src/systems/rogue.js';
import { armorReduction, hitChance, hunterLevel, mitigatedDamage, strengthMultiplier } from '../src/data/combatStats.js';

const MODES = new Set(['1v1', '2v2', '3v3']);
const DEFAULT_RATING = 1000;
const RATING_K = 32;
const PROPOSAL_MS = 20_000;
const RESULT_EXIT_MS = 30_000;

function arenaWeapon(player) {
  const id = Object.hasOwn(player, 'combatWeapon') ? player.combatWeapon : player.weapon;
  const g = gearById(id);
  // A weapon the hunter lacks the levels for fights bare-handed, as in the open world (server/gearGate.js).
  return g && meetsGear(player, g) ? g.item : ITEMS[0];
}

const statLevel = (player, id) => levelForXp(player[id + 'Xp'] || 0, id);

/** A Rogue with a dagger, one-handed sword or mace who strikes from behind their opponent lands a backstab. */
export function arenaBackstab(attacker, target) {
  if (attacker?.classId !== 'rogue') return false;
  const g = gearById(Object.hasOwn(attacker, 'combatWeapon') ? attacker.combatWeapon : attacker.weapon);
  if (!g || !backstabWeapon(g.wtype) || !meetsGear(attacker, g)) return false;
  return isBehind(target.x, target.z, target.yaw, attacker.x, attacker.z);
}

function arenaStrike(item, attacker, target) {
  // Compress PvE weapon power for the smaller arena health pool without flattening gear tiers.
  const ranged = item.kind === 'ranged';
  const base = (ranged ? 4 : 5) * Math.sqrt((item.dmg || 9) / (ranged ? 7 : 9));
  let raw = Math.min(18, base * (ranged ? 1 : strengthMultiplier(statLevel(attacker, 'strength'))));
  if (!ranged && arenaBackstab(attacker, target)) raw *= BACKSTAB_MULT;
  return mitigatedDamage(raw, statLevel(target, 'defense'), armorReduction(usableArmor(target), arenaWeapon(target)));
}
const ARENA = { x: 1719.5, y: 2.2, z: 819.5 };

function live(world, id) {
  const player = world.players.get(id);
  return player && !player.gone && player.authed ? player : null;
}

export function createPvpRuntime(world, opts = {}) {
  const queues = new Map([['1v1', []], ['2v2', []], ['3v3', []]]);
  const matches = new Map();
  const proposals = new Map();
  const now = opts.now || world.now;
  const random = opts.random || Math.random;
  const send = (player, type, data = {}) => world._send(player.ws, type, data);
  const teamFor = (mode, leader) => {
    if (mode === '1v1') return [leader];
    const party = world.social.parties.partyOf(leader.id);
    if (!party || party.leader !== leader.id || party.members.length !== Number(mode[0])) {
      throw new ProtocolError('pvp_team', `Create a full ${mode} party and have its leader queue.`);
    }
    const members = party.members.map((m) => live(world, m.id));
    if (members.some((p) => !p || p.riftRunId || p.pvpMatchId || p.zone.startsWith('colosseum'))) {
      throw new ProtocolError('pvp_team', 'Every teammate must be online and free to fight.');
    }
    return members;
  };
  const leaderOf = (mode, members) => {
    if (mode === '1v1') return members[0];
    const present = members.find((p) => p);
    const party = present && world.social.parties.partyOf(present.id);
    return party ? members.find((p) => p && p.id === party.leader) || null : null;
  };
  const sameTeam = (mode, members) => {
    const leader = leaderOf(mode, members);
    if (!leader) return false;
    try {
      const current = teamFor(mode, leader);
      return current.length === members.length && current.every((p) => members.includes(p));
    } catch {
      return false;
    }
  };
  const releaseProposal = (proposal, message = 'Match confirmation expired. Queue again when ready.') => {
    if (!proposal || !proposals.has(proposal.id)) return false;
    proposals.delete(proposal.id);
    for (const id of proposal.players) {
      const p = live(world, id);
      if (!p || p.pvpProposalId !== proposal.id) continue;
      p.pvpProposalId = null;
      p.pvpQueued = null;
      send(p, 'pvp_queue', { mode: proposal.mode, status: 'cancelled', message });
    }
    return true;
  };
  const sheetOf = (match, id) => {
    const p = live(world, id);
    if (p) return { session: p, userId: p.userId, charId: p.charId || p.userId, rating: Number(p.pvpRating) || DEFAULT_RATING, wins: Number(p.pvpWins) || 0, losses: Number(p.pvpLosses) || 0, log: p.pvpLog };
    return match.roster?.get(id) || null;
  };
  const applyRating = (match, winner) => {
    if (match.rated) return;
    match.rated = true;
    const teamRatings = match.teams.map((team) => {
      const sheets = team.map((id) => sheetOf(match, id)).filter(Boolean);
      return sheets.length ? sheets.reduce((sum, p) => sum + p.rating, 0) / sheets.length : DEFAULT_RATING;
    });
    const expectedA = 1 / (1 + (10 ** ((teamRatings[1] - teamRatings[0]) / 400)));
    const deltaA = Math.round(RATING_K * ((winner === 0 ? 1 : 0) - expectedA));
    // Each bracket keeps its own rating too: the same Elo, worked out from the teams' ratings in this bracket only.
    const bracketTeams = match.teams.map((team) => {
      const sheets = team.map((id) => sheetOf(match, id)).filter(Boolean);
      return sheets.length ? sheets.reduce((sum, p) => sum + bracketRating(p.log, match.mode), 0) / sheets.length : DEFAULT_RATING;
    });
    const bracketExpectedA = 1 / (1 + (10 ** ((bracketTeams[1] - bracketTeams[0]) / 400)));
    const bracketDeltaA = Math.round(RATING_K * ((winner === 0 ? 1 : 0) - bracketExpectedA));
    for (let team = 0; team < 2; team++) {
      for (const id of match.teams[team]) {
        const sheet = sheetOf(match, id);
        if (!sheet) continue;
        const rating = Math.max(100, Math.min(3000, sheet.rating + (team === 0 ? deltaA : -deltaA)));
        const wins = sheet.wins + (team === winner ? 1 : 0);
        const losses = sheet.losses + (team === winner ? 0 : 1);
        const log = recordPvpResult(sheet.log, match.mode, team === winner, now(), team === 0 ? bracketDeltaA : -bracketDeltaA);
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
    }
  };
  const finish = (match, winner, reason = 'complete') => {
    if (match.finished || match.winner !== undefined) return;
    match.winner = winner;
    match.reason = reason;
    applyRating(match, winner);
    for (const id of match.players) {
      const p = live(world, id);
      if (p && p.pvpMatchId === match.id) send(p, 'pvp_result', { match_id: match.id, winner, winning_team: match.teams[winner], reason });
    }
    setTimeout(() => restore(match, winner), RESULT_EXIT_MS).unref?.();
  };
  const restore = (match, winner) => {
    if (match.finished) return;
    match.finished = true;
    matches.delete(match.id);
    for (const id of match.players) {
      const p = live(world, id);
      if (!p) continue;
      const team = match.teams[0].includes(id) ? 0 : 1;
      if (p.pvpMatchId !== match.id) {
        send(p, 'pvp_match_end', { match_id: match.id, winner, won: winner === team, reason: match.reason || 'complete', hp: p.hp, max_hp: p.maxHp || 20, rating: p.pvpRating || DEFAULT_RATING, wins: p.pvpWins || 0, losses: p.pvpLosses || 0 });
        continue;
      }
      const previousZone = p.zone;
      const pose = p.pvpReturnPose;
      if (pose) Object.assign(p, pose);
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
      send(p, 'pvp_match_end', { match_id: match.id, winner, won: winner === team, reason: match.reason || 'complete', return_pose: pose, hp: p.hp, max_hp: p.maxHp || 20, rating: p.pvpRating || DEFAULT_RATING, wins: p.pvpWins || 0, losses: p.pvpLosses || 0, log: normalizePvpLog(p.pvpLog) });
    }
  };
  const begin = (mode, a, b) => {
    const id = randomBytes(12).toString('hex');
    const match = { id, mode, teams: [a.map(p => p.id), b.map(p => p.id)], players: [...a, ...b].map(p => p.id), roster: new Map(), startedAt: now(), finished: false, lastHit: new Map() };
    matches.set(id, match);
    for (let team = 0; team < 2; team++) {
      for (let index = 0; index < match.teams[team].length; index++) {
        const p = live(world, match.teams[team][index]);
        if (!p) continue;
        match.roster.set(p.id, { userId: p.userId, charId: p.charId || p.userId, rating: Number(p.pvpRating) || DEFAULT_RATING, wins: Number(p.pvpWins) || 0, losses: Number(p.pvpLosses) || 0, log: p.pvpLog });
        p.pvpReturnPose = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, zone: p.zone };
        p.pvpReturnHp = p.hp;
        p.pvpMatchId = id;
        p.pvpQueued = null;
        p.pvpProposalId = null;
        p.pvpTeam = team;
        p.pvpDead = false;
        p.pvpRollAt = 0;
        p.pvpInvulnUntil = 0;
        p.zone = `colosseum:${id}`;
        const angle = (index / Math.max(1, match.teams[team].length)) * Math.PI * 0.55 + (team ? Math.PI : 0);
        p.x = ARENA.x + Math.cos(angle) * 8;
        p.y = ARENA.y;
        p.z = ARENA.z + Math.sin(angle) * 8;
        p.yaw = team ? 0 : Math.PI;
        p.hp = p.maxHp || 20;
        p.move = 0;
        p.anim = 0;
        world.dirty.add(p.id);
        world.sendSnapshot(p);
        send(p, 'pvp_queue', { mode, status: 'matched' });
        world.social.onZone(p, p.pvpReturnPose.zone);
        send(p, 'pvp_match_start', { match_id: id, mode, team, arena: 'Gilantre Colosseum', pose: { x: p.x, y: p.y, z: p.z, yaw: p.yaw }, hp: p.hp, max_hp: p.maxHp || 20 });
      }
    }
    return match;
  };
  const propose = (mode, a, b) => {
    const id = randomBytes(12).toString('hex');
    const proposal = { id, mode, teams: [a.slice(), b.slice()], players: [...a, ...b], accepted: new Set(), expiresAt: now() + PROPOSAL_MS };
    proposals.set(id, proposal);
    for (const playerId of proposal.players) {
      const p = live(world, playerId);
      if (!p) { releaseProposal(proposal, 'A fighter disconnected. Queue again.'); return; }
      p.pvpProposalId = id;
      send(p, 'pvp_match_found', { proposal_id: id, mode, team_size: a.length, expires_at: proposal.expiresAt });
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
      releaseProposal(proposal, 'A fighter declined the match. Queue again when ready.');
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
    const valid = proposal.teams.every((group) => {
      const members = group.map((id) => live(world, id));
      if (members.some((p) => !p || p.hp <= 0 || p.pvpQueued !== proposal.mode || p.pvpProposalId !== proposal.id || p.pvpMatchId || p.riftRunId)) return false;
      return sameTeam(proposal.mode, members);
    });
    if (!valid) {
      releaseProposal(proposal, 'A team changed before confirming. Queue again.');
      return false;
    }
    proposals.delete(proposal.id);
    for (const id of proposal.players) {
      const p = live(world, id);
      if (p) p.pvpProposalId = null;
    }
    begin(proposal.mode, proposal.teams[0].map((id) => live(world, id)), proposal.teams[1].map((id) => live(world, id)));
    return true;
  }

  const matchQueues = () => {
    const release = (mode, group) => {
      for (const id of group) {
        const p = live(world, id);
        if (!p || p.pvpQueued !== mode) continue;
        p.pvpQueued = null;
        send(p, 'pvp_queue', { mode, status: 'cancelled', message: 'Your team or activity changed before a match was found.' });
      }
    };
    const eligible = (mode, group) => {
      const members = group.map(id => live(world, id));
      if (members.some(p => !p || p.pvpQueued !== mode || p.pvpProposalId || p.pvpMatchId || p.riftRunId || p.zone.startsWith('colosseum'))) return false;
      return sameTeam(mode, members);
    };
    for (const [mode, queue] of queues) {
      for (let i = queue.length - 1; i >= 0; i--) {
        if (eligible(mode, queue[i])) continue;
        const [invalid] = queue.splice(i, 1);
        release(mode, invalid);
      }
      while (queue.length >= 2) {
        const a = queue.shift(), b = queue.shift();
        if (!eligible(mode, a) || !eligible(mode, b)) {
          release(mode, a);
          release(mode, b);
          continue;
        }
        propose(mode, a, b);
      }
    }
  };
  function enqueue(session, mode = '1v1') {
    if (!MODES.has(mode)) throw new ProtocolError('pvp_mode', 'Choose 1v1, 2v2, or 3v3.');
    if (!session.userId || session.guest) throw new ProtocolError('auth', 'Sign in to enter the Colosseum.');
    if (session.pvpMatchId || session.riftRunId || session.pvpQueued) throw new ProtocolError('pvp_state', 'You are already queued or in an activity.');
    const members = teamFor(mode, session);
    if (members.some(p => p.pvpQueued || p.pvpMatchId || p.riftRunId)) throw new ProtocolError('pvp_team', 'A teammate is already queued or in an activity.');
    if (members.some(p => p.zone.startsWith('colosseum'))) throw new ProtocolError('pvp_state', 'You are already in the Colosseum.');
    const group = members.map(p => p.id);
    queues.get(mode).push(group);
    for (const p of members) {
      p.pvpQueued = mode;
      p.pvpProposalId = null;
      send(p, 'pvp_queue', { mode, status: 'queued', party_size: group.length });
    }
    matchQueues();
    return true;
  }
  function cancel(session) {
    if (session.pvpProposalId) {
      const proposal = proposals.get(session.pvpProposalId);
      if (proposal) return releaseProposal(proposal, 'A fighter cancelled the match offer. Queue again when ready.');
    }
    let removed = false;
    for (const [mode, queue] of queues) {
      const index = queue.findIndex(group => group.includes(session.id));
      if (index >= 0) {
        const [group] = queue.splice(index, 1);
        for (const id of group) {
          const p = live(world, id);
          if (p) { p.pvpQueued = null; send(p, 'pvp_queue', { mode, status: 'cancelled' }); }
        }
        removed = true;
      }
    }
    return removed;
  }
  function attack(session, targetId) {
    const match = matches.get(session.pvpMatchId);
    const target = live(world, String(targetId || ''));
    if (!match || match.finished || match.winner !== undefined || !target || target.pvpMatchId !== match.id || target.pvpTeam === session.pvpTeam) {
      throw new ProtocolError('pvp_target', 'That opponent is not in your match.');
    }
    if (session.pvpDead || target.pvpDead) throw new ProtocolError('pvp_dead', 'You cannot attack while defeated.');
    const item = arenaWeapon(session);
    const ranged = item.kind === 'ranged';
    const range = ranged ? 13 : 4.5;
    if (target.pvpInvulnUntil > now()) throw new ProtocolError('pvp_evade', 'Your opponent evaded the strike.');
    if (session.zone !== target.zone || Math.hypot(session.x - target.x, session.z - target.z) > range || Math.abs(session.y - target.y) > 3) {
      throw new ProtocolError('pvp_range', 'Move closer to your opponent.');
    }
    const t = now(), last = match.lastHit.get(session.id) || 0;
    if (t - last < (ranged ? 950 : 650)) throw new ProtocolError('pvp_cooldown', 'Your weapon is not ready yet.');
    match.lastHit.set(session.id, t);
    session.anim = 1;
    session.move = 0;
    world.dirty.add(session.id);
    const chance = hitChance(statLevel(session, 'attack'), hunterLevel(id => statLevel(target, id)));
    const damage = random() < chance ? Math.min(target.hp, arenaStrike(item, session, target)) : 0;
    target.hp = Math.max(0, target.hp - damage);
    if (damage) target.anim = target.hp ? 4 : 3;
    if (!target.hp) {
      target.pvpDead = true;
      session.pvpLog = recordPvpKill(session.pvpLog, t);
      const entry = match.roster?.get(session.id);
      if (entry) entry.log = session.pvpLog; // a fighter who drops out later keeps the kill
    }
    world.dirty.add(target.id);
    const frame = { match_id: match.id, attacker: session.id, target: target.id, damage, hp: target.hp, max_hp: target.maxHp || 20, defeated: target.pvpDead };
    for (const id of match.players) { const p = live(world, id); if (p) send(p, 'pvp_hit', frame); }
    const remaining = match.teams.map(team => team.some(id => { const p = live(world, id); return p && p.pvpMatchId === match.id && !p.pvpDead; }));
    if (!remaining[0] || !remaining[1]) {
      const winner = remaining[0] ? 0 : 1;
      finish(match, winner, 'complete');
    }
    return frame;
  }
  function roll(session) {
    const match = matches.get(session.pvpMatchId);
    if (!match || match.finished || match.winner !== undefined || session.pvpDead) throw new ProtocolError('pvp_state', 'You are not able to evade right now.');
    const t = now();
    if (t - (session.pvpRollAt || 0) < 1200) throw new ProtocolError('pvp_roll_cooldown', 'Your evade is not ready yet.');
    session.pvpRollAt = t;
    session.pvpInvulnUntil = t + 300;
    send(session, 'pvp_roll', { match_id: match.id, invulnerable_ms: 300 });
    return true;
  }

  function allyStanding(match, session) {
    const team = match.teams[0].includes(session.id) ? 0 : 1;
    return match.teams[team].some((id) => {
      if (id === session.id) return false;
      const p = live(world, id);
      return p && !p.pvpDead && p.pvpMatchId === match.id;
    });
  }
  function parkFighter(session, match) {
    const previousZone = session.zone;
    const pose = session.pvpReturnPose;
    if (pose) Object.assign(session, pose);
    session.hp = Math.max(1, Math.min(session.maxHp || 20, session.pvpReturnHp || session.maxHp || 20));
    session.pvpMatchId = null;
    session.pvpTeam = null;
    session.pvpReturnPose = null;
    session.pvpReturnHp = null;
    session.pvpDead = false;
    session.pvpRollAt = 0;
    session.pvpInvulnUntil = 0;
    session.move = 0;
    world.dirty.add(session.id);
    world.sendSnapshot(session);
    world.social.onZone(session, previousZone);
    world.persistPose(session, true);
    send(session, 'pvp_match_end', { match_id: match.id, winner: null, won: false, reason: 'left', return_pose: pose, hp: session.hp, max_hp: session.maxHp || 20, rating: session.pvpRating || DEFAULT_RATING, wins: session.pvpWins || 0, losses: session.pvpLosses || 0 });
  }
  function leave(session) {
    const match = matches.get(session.pvpMatchId);
    if (!match) return cancel(session);
    if (match.winner !== undefined) { restore(match, match.winner); return true; }
    if (session.pvpDead && allyStanding(match, session)) {
      parkFighter(session, match);
      return true;
    }
    const winner = match.teams[0].includes(session.id) ? 1 : 0;
    finish(match, winner, 'forfeit');
    restore(match, winner);
    return true;
  }
  function disconnect(session) {
    cancel(session);
    const match = matches.get(session.pvpMatchId);
    if (!match) return;
    if (match.winner !== undefined) { restore(match, match.winner); return; }
    if (allyStanding(match, session)) {
      parkFighter(session, match);
      return;
    }
    const winner = match.teams[0].includes(session.id) ? 1 : 0;
    finish(match, winner, 'disconnect');
    restore(match, winner);
  }
  function tick() {
    for (const proposal of proposals.values()) if (proposal.expiresAt <= now()) releaseProposal(proposal);
    matchQueues();
  }
  return { enqueue, confirm, cancel, attack, roll, leave, disconnect, tick, queues, matches, proposals };
}
