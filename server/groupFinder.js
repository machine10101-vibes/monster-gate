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
  let seq = 0;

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

  function requeue(member) {
    if (!member || queue.has(member.id)) return;
    const session = live(member.id);
    if (!session || session.gone || session.finderDeserterUntil > now()) return;
    if (inParty(session) || session.pvpMatchId || session.riftRunId) return;
    queue.set(member.id, {
      id: member.id,
      role: member.role,
      instances: member.instances,
      queuedAt: member.queuedAt,
    });
    session.finderQueued = true;
    session.finderProposalId = null;
    tellQueue(member.id, 'queued');
  }

  function dropQueued(id) {
    const row = queue.get(id);
    queue.delete(id);
    const session = live(id);
    if (session) session.finderQueued = false;
    return row;
  }

  function releaseProposal(proposal, { deserterIds = [], message = '' } = {}) {
    if (!proposals.has(proposal.id)) return;
    proposals.delete(proposal.id);
    const until = now() + deserterMs;
    for (const member of proposal.members) {
      const session = live(member.id);
      if (session) session.finderProposalId = null;
      if (deserterIds.includes(member.id)) {
        if (session) {
          session.finderDeserterUntil = until;
          session.finderQueued = false;
          send(session, 'finder_queue', {
            status: 'deserter',
            until,
            message: message || 'You left the ready check. You can queue again in a few minutes.',
            counts: countsOf(queue),
          });
        }
        continue;
      }
      requeue(member);
    }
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
        releaseProposal(proposal, { message: 'A hunter left before the instance was ready.' });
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
      });
    }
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
    if (session.guest || !session.userId) throw new ProtocolError('auth', 'Sign in to use the Group Finder.');
    const role = cleanFinderRole(msg?.role);
    if (!role) throw new ProtocolError('finder_role', 'Choose Tank, Healer, or Damage.');
    const instances = cleanFinderInstances(msg?.instances);
    if (!instances.length) throw new ProtocolError('finder_instance', 'Choose at least one instance.');
    if (session.finderProposalId) throw new ProtocolError('finder_state', 'An instance is ready. Accept or decline it first.');
    if (queue.has(session.id)) throw new ProtocolError('finder_state', 'You are already in the Group Finder.');
    if ((session.finderDeserterUntil || 0) > now()) {
      throw new ProtocolError('finder_deserter', 'You left a ready check. Wait a few minutes before queueing again.');
    }
    if (inParty(session)) throw new ProtocolError('finder_party', 'Leave your party before queueing. The finder builds the group.');
    if (session.pvpQueued || session.pvpMatchId || session.riftRunId) {
      throw new ProtocolError('finder_state', 'Leave your other queue before using the Group Finder.');
    }
    queue.set(session.id, { id: session.id, role, instances, queuedAt: now() });
    session.finderQueued = true;
    tellQueue(session.id, 'queued');
    fill();
    return true;
  }

  function confirm(session, proposalId, accept) {
    const proposal = proposals.get(String(proposalId || ''));
    if (!proposal || session.finderProposalId !== proposal.id || !proposal.members.some((m) => m.id === session.id)) {
      throw new ProtocolError('finder_confirm', 'That instance offer is no longer available.');
    }
    if (proposal.expiresAt <= now()) {
      const missed = proposal.members.filter((m) => !proposal.accepted.has(m.id)).map((m) => m.id);
      releaseProposal(proposal, { deserterIds: missed, message: 'The ready check expired.' });
      throw new ProtocolError('finder_confirm', 'That ready check expired.');
    }
    if (!accept) {
      releaseProposal(proposal, {
        deserterIds: [session.id],
        message: 'You declined the instance.',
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
        });
      }
    }
    if (proposal.accepted.size !== proposal.members.length) return true;
    const sessions = proposal.members.map((m) => live(m.id));
    if (sessions.some((s) => !s || s.gone || s.finderProposalId !== proposal.id)) {
      releaseProposal(proposal, { message: 'A hunter left before everyone accepted.' });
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
    sessions.forEach((s, index) => {
      const spot = landing
        ? { x: landing.x + (index % 2) * 1.4 - 0.7, z: landing.z + Math.floor(index / 2) * 1.2 }
        : null;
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
        });
        return true;
      }
    }
    if (!queue.has(session.id)) return false;
    dropQueued(session.id);
    session.finderQueued = false;
    send(session, 'finder_queue', { status: 'cancelled', message: 'You left the Group Finder.', counts: countsOf(queue) });
    return true;
  }

  function disconnect(session) {
    if (!session) return;
    dropQueued(session.id);
    if (!session.finderProposalId) return;
    const proposal = proposals.get(session.finderProposalId);
    if (!proposal) return;
    releaseProposal(proposal, { message: 'A hunter disconnected. The others are back in the queue.' });
  }

  function tick() {
    const t = now();
    for (const proposal of [...proposals.values()]) {
      if (proposal.expiresAt > t) continue;
      const missed = proposal.members.filter((m) => !proposal.accepted.has(m.id)).map((m) => m.id);
      releaseProposal(proposal, { deserterIds: missed, message: 'The ready check expired.' });
    }
    fill();
  }

  return { enqueue, confirm, cancel, disconnect, tick, queue, proposals, slots: FINDER_SLOTS };
}
