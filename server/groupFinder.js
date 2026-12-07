// World 1 Group Finder. A hunter queues as tank, healer, or damage for one or more
// instances. The queue holds them until it can fill one tank, one healer, and two
// damage dealers who all listed the same instance. Everyone then has 40 seconds to
// accept. A decline or a missed accept gives a short deserter lock and puts the
// others back in line with the wait they already had.

import { ProtocolError } from './protocol.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import {
  FINDER_DESERTER_MS, FINDER_PROPOSAL_MS, FINDER_SLOTS,
  cleanFinderInstances, cleanFinderRole, finderInstance, matchFinderGroup,
} from '../src/data/groupFinder.js';

function countsOf(queue) {
  const counts = { tank: 0, healer: 0, dps: 0 };
  for (const row of queue.values()) counts[row.role] += 1;
  return counts;
}

export function createGroupFinder(hooks) {
  const now = hooks.now || (() => Date.now());
  const send = hooks.send;
  const live = hooks.live;
  const inParty = hooks.inParty || (() => false);
  const formParty = hooks.formParty;
  const place = hooks.place;
  const deserterMs = hooks.deserterMs ?? FINDER_DESERTER_MS;
  const proposalMs = hooks.proposalMs ?? FINDER_PROPOSAL_MS;
  /** @type {Map<string, { id: string, role: string, instances: string[], queuedAt: number }>} */
  const queue = new Map();
  /** @type {Map<string, { id: string, instance: string, members: Array<{id: string, role: string, queuedAt: number, instances: string[]}>, accepted: Set<string>, expiresAt: number }>} */
  const proposals = new Map();
  /** userId (or session id) -> world time. Survives a reconnect on this process. */
  const deserters = new Map();
  let seq = 0;

  function deserterKey(session) {
    return session?.userId || session?.id || '';
  }

  function deserterUntil(session) {
    const key = deserterKey(session);
    const until = Math.max(session?.finderDeserterUntil || 0, deserters.get(key) || 0);
    if (!until || until <= now()) {
      if (key) deserters.delete(key);
      if (session) session.finderDeserterUntil = 0;
      return 0;
    }
    return until;
  }

  function markDeserter(session, until) {
    const key = deserterKey(session);
    if (key) deserters.set(key, until);
    if (session) session.finderDeserterUntil = until;
  }

  function rowOf(id) {
    return queue.get(id) || null;
  }

  function tellQueue(id, status, extra = {}) {
    const session = live(id);
    if (!session) return;
    const row = rowOf(id);
    send(session, 'finder_queue', {
      status,
      role: row?.role || extra.role || null,
      instances: row?.instances || extra.instances || [],
      counts: countsOf(queue),
      queued_at: row?.queuedAt || null,
      ...extra,
    });
  }

  function requeue(member, extra = {}) {
    if (!member || queue.has(member.id)) return false;
    const session = live(member.id);
    if (!session || session.gone || deserterUntil(session) > now()) return false;
    if (inParty(session) || session.pvpMatchId || session.riftRunId || session.hp <= 0) return false;
    queue.set(member.id, {
      id: member.id,
      role: member.role,
      instances: member.instances,
      queuedAt: member.queuedAt,
    });
    session.finderQueued = true;
    session.finderProposalId = null;
    tellQueue(member.id, 'queued', extra);
    return true;
  }

  function refreshWaiting(skip = new Set()) {
    for (const id of queue.keys()) {
      if (!skip.has(id)) tellQueue(id, 'queued');
    }
  }

  function dropQueued(id) {
    const row = queue.get(id);
    queue.delete(id);
    const session = live(id);
    if (session) session.finderQueued = false;
    return row;
  }

  function slotsFor(proposal, sessionId) {
    return proposal.members.map((m) => ({
      role: m.role,
      accepted: proposal.accepted.has(m.id),
      you: m.id === sessionId,
    }));
  }

  function releaseProposal(proposal, { deserterIds = [], message = '', notice = '' } = {}) {
    if (!proposals.has(proposal.id)) return;
    proposals.delete(proposal.id);
    const until = now() + deserterMs;
    const told = new Set();
    for (const member of proposal.members) {
      const session = live(member.id);
      if (session) session.finderProposalId = null;
      if (deserterIds.includes(member.id)) {
        if (session) {
          markDeserter(session, until);
          session.finderQueued = false;
          send(session, 'finder_queue', {
            status: 'deserter',
            until,
            message: message || 'You left the ready check. You can queue again in a few minutes.',
            counts: countsOf(queue),
          });
          told.add(member.id);
        }
        continue;
      }
      if (requeue(member, { message: notice })) told.add(member.id);
    }
    refreshWaiting(told);
  }

  function propose(match) {
    const id = `fnd_${++seq}`;
    const proposal = {
      id,
      instance: match.instance,
      members: match.members.map((m) => ({
        id: m.id,
        role: m.role,
        queuedAt: m.queuedAt,
        instances: m.instances.slice(),
      })),
      accepted: new Set(),
      expiresAt: now() + proposalMs,
    };
    for (const member of proposal.members) dropQueued(member.id);
    proposals.set(id, proposal);
    const inst = finderInstance(match.instance);
    for (const member of proposal.members) {
      const session = live(member.id);
      if (!session) {
        releaseProposal(proposal, { notice: 'A hunter left before the instance was ready. You are still in the queue.' });
        return;
      }
      session.finderProposalId = id;
      session.finderQueued = false;
      send(session, 'finder_ready', {
        proposal_id: id,
        instance: inst.id,
        name: inst.name,
        role: member.role,
        expires_at: proposal.expiresAt,
        accepted: 0,
        required: proposal.members.length,
        you_accepted: false,
        slots: slotsFor(proposal, member.id),
      });
    }
    refreshWaiting();
  }

  function fill() {
    let guard = 0;
    while (guard++ < 8) {
      const match = matchFinderGroup([...queue.values()]);
      if (!match) return;
      propose(match);
    }
  }

  function enqueue(session, msg) {
    if (!session?.id || session.gone) throw new ProtocolError('finder', 'You are not in the world.');
    if (session.guest || !session.userId) throw new ProtocolError('finder_auth', 'Sign in to use the Group Finder.');
    const role = cleanFinderRole(msg?.role);
    if (!role) throw new ProtocolError('finder_role', 'Choose Tank, Healer, or Damage.');
    const instances = cleanFinderInstances(msg?.instances);
    if (!instances.length) throw new ProtocolError('finder_instance', 'Choose at least one instance.');
    if (session.finderProposalId) throw new ProtocolError('finder_state', 'An instance is ready. Accept or decline it first.');
    if (queue.has(session.id)) throw new ProtocolError('finder_state', 'You are already in the Group Finder.');
    if (deserterUntil(session) > now()) {
      throw new ProtocolError('finder_deserter', 'You left a ready check. Wait a few minutes before queueing again.');
    }
    if (session.hp <= 0) throw new ProtocolError('finder_state', 'Recover before queueing for an instance.');
    if (inParty(session)) throw new ProtocolError('finder_party', 'Leave your party before queueing. The finder builds the group.');
    if (session.pvpQueued || session.pvpMatchId || session.riftRunId) {
      throw new ProtocolError('finder_state', 'Leave your other queue before using the Group Finder.');
    }
    queue.set(session.id, { id: session.id, role, instances, queuedAt: now() });
    session.finderQueued = true;
    fill();
    if (queue.has(session.id)) {
      tellQueue(session.id, 'queued');
      refreshWaiting(new Set([session.id]));
    }
    return true;
  }

  function confirm(session, proposalId, accept) {
    const proposal = proposals.get(String(proposalId || ''));
    if (!proposal || session.finderProposalId !== proposal.id || !proposal.members.some((m) => m.id === session.id)) {
      throw new ProtocolError('finder_confirm', 'That instance offer is no longer available.');
    }
    if (proposal.expiresAt <= now()) {
      const missed = proposal.members.filter((m) => !proposal.accepted.has(m.id)).map((m) => m.id);
      releaseProposal(proposal, {
        deserterIds: missed,
        message: 'The ready check expired.',
        notice: 'The ready check expired. You are still in the queue.',
      });
      throw new ProtocolError('finder_confirm', 'That ready check expired.');
    }
    if (proposal.accepted.has(session.id)) {
      if (!accept) throw new ProtocolError('finder_confirm', 'You already accepted.');
      return true;
    }
    if (!accept) {
      releaseProposal(proposal, {
        deserterIds: [session.id],
        message: 'You declined the instance.',
        notice: 'A hunter declined. You are still in the queue.',
      });
      return false;
    }
    proposal.accepted.add(session.id);
    for (const member of proposal.members) {
      const other = live(member.id);
      if (other) {
        send(other, 'finder_ready_update', {
          proposal_id: proposal.id,
          accepted: proposal.accepted.size,
          required: proposal.members.length,
          you_accepted: proposal.accepted.has(member.id),
          expires_at: proposal.expiresAt,
          slots: slotsFor(proposal, member.id),
        });
      }
    }
    if (proposal.accepted.size !== proposal.members.length) return true;
    const sessions = proposal.members.map((m) => live(m.id));
    if (sessions.some((s) => !s || s.gone || s.finderProposalId !== proposal.id)) {
      releaseProposal(proposal, { notice: 'A hunter left before everyone accepted. You are still in the queue.' });
      return false;
    }
    proposals.delete(proposal.id);
    for (const s of sessions) s.finderProposalId = null;
    const inst = finderInstance(proposal.instance);
    const landing = DEN_LANDINGS.find((d) => d.id === inst.landing);
    try {
      formParty?.(sessions);
    } catch (err) {
      for (const member of proposal.members) requeue(member);
      throw new ProtocolError('finder_party', err?.message || 'The party could not be formed.');
    }
    const spot = landing ? { x: landing.x, z: landing.z } : null;
    sessions.forEach((s, index) => {
      if (spot && place) place(s, inst, spot, index);
      const member = proposal.members[index];
      send(s, 'finder_enter', {
        instance: inst.id,
        name: inst.name,
        role: member.role,
        x: spot?.x ?? s.x,
        z: spot?.z ?? s.z,
      });
      send(s, 'finder_queue', { status: 'entered', role: member.role, instances: [inst.id], name: inst.name, counts: countsOf(queue) });
    });
    return true;
  }

  function cancel(session) {
    if (session.finderProposalId) {
      const proposal = proposals.get(session.finderProposalId);
      if (proposal) {
        releaseProposal(proposal, {
          deserterIds: [session.id],
          message: 'You left the ready check.',
          notice: 'A hunter declined. You are still in the queue.',
        });
        return true;
      }
    }
    if (!queue.has(session.id)) return false;
    dropQueued(session.id);
    session.finderQueued = false;
    send(session, 'finder_queue', { status: 'cancelled', message: 'You left the Group Finder.', counts: countsOf(queue) });
    refreshWaiting();
    return true;
  }

  function disconnect(session) {
    if (!session) return;
    dropQueued(session.id);
    if (!session.finderProposalId) return;
    const proposal = proposals.get(session.finderProposalId);
    if (!proposal) return;
    releaseProposal(proposal, { notice: 'A hunter disconnected. You are still in the queue.' });
  }

  function tick() {
    const t = now();
    for (const proposal of [...proposals.values()]) {
      if (proposal.expiresAt > t) continue;
      const missed = proposal.members.filter((m) => !proposal.accepted.has(m.id)).map((m) => m.id);
      releaseProposal(proposal, {
        deserterIds: missed,
        message: 'The ready check expired.',
        notice: 'The ready check expired. You are still in the queue.',
      });
    }
    fill();
  }

  return { enqueue, confirm, cancel, disconnect, tick, queue, proposals, slots: FINDER_SLOTS };
}
