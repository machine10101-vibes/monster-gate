/**
 * In-memory parties for World 1. Not persisted (see docs/SOCIAL_SPEC.md).
 *
 * Rules: max 4 including the leader (20 once the leader has made a raid group of it, src/data/raids.js), invites expire after 60 seconds,
 * only the leader kicks or promotes, the oldest remaining member is
 * promoted when the leader leaves or disconnects, and a party is
 * cleaned up when fewer than two members remain.
 *
 * A hunter whose connection drops keeps their seat for AWAY_TTL_MS, shown
 * offline to the others, and is back in the party when they reconnect. Only
 * when that time runs out are they taken out as if they had left.
 */

import { ProtocolError, cleanName } from './protocol.js';
import { SocialError } from './friends.js';
import { RAID_MAX } from '../src/data/raids.js';

export const MAX_PARTY = 4;
export const INVITE_TTL_MS = 60_000;
/** How long a seat is kept for a hunter whose connection dropped. */
export const AWAY_TTL_MS = 120_000;

function newId(prefix, seq) {
  return `${prefix}${seq.toString(36)}`;
}

export function createPartyStore({ now = () => Date.now(), max = MAX_PARTY, ttl = INVITE_TTL_MS, awayTtl = AWAY_TTL_MS, onWithdraw } = {}) {
  /** @type {Map<string, { id: string, leader: string, loot: string, loot_turn: number, members: Array<{ id: string, joinedAt: number }> }>} */
  const parties = new Map();
  const byMember = new Map();
  /** @type {Map<string, { invite_id: string, from: string, to: string, partyId: string | null, expires_at: number }>} */
  const invites = new Map();
  const incoming = new Map();
  /** Member id -> { until, seen }: when the seat kept for them lapses (their connection dropped), and how they looked. */
  const away = new Map();
  let seq = 0;
  /** How many a party holds, or would if it were one. */
  const room = (party) => (party?.raid ? RAID_MAX : max);

  function expire() {
    const t = now();
    for (const [id, inv] of [...invites.entries()]) {
      if (t >= inv.expires_at) {
        invites.delete(id);
        if (incoming.get(inv.to) === id) incoming.delete(inv.to);
      }
    }
  }

  function partyOf(sessionId) {
    const pid = byMember.get(sessionId);
    return pid ? parties.get(pid) || null : null;
  }

  function takeInvite(inviteId) {
    expire();
    const inv = invites.get(inviteId);
    if (!inv) return { error: 'expired' };
    if (now() >= inv.expires_at) {
      invites.delete(inviteId);
      if (incoming.get(inv.to) === inviteId) incoming.delete(inv.to);
      return { error: 'expired' };
    }
    return { inv };
  }

  function dropInvite(inv) {
    invites.delete(inv.invite_id);
    if (incoming.get(inv.to) === inv.invite_id) incoming.delete(inv.to);
  }

  function withdraw(inv) {
    dropInvite(inv);
    onWithdraw?.(inv);
  }

  function cancelInvites(id) {
    for (const inv of invites.values()) if (inv.from === id || inv.to === id) withdraw(inv);
  }

  function disband(party) {
    for (const m of party.members) {
      byMember.delete(m.id);
      away.delete(m.id);
    }
    parties.delete(party.id);
    for (const [id, inv] of [...invites.entries()]) {
      if (inv.partyId === party.id) withdraw(inv);
    }
  }

  function removeMember(party, sessionId) {
    cancelInvites(sessionId);
    const leftover = party.members.map((m) => m.id);
    party.members = party.members.filter((m) => m.id !== sessionId);
    byMember.delete(sessionId);
    away.delete(sessionId);
    if (party.members.length < 2) {
      disband(party);
      return { disbanded: true, party: null, leftover };
    }
    if (party.leader === sessionId) {
      const oldest = [...party.members].sort((a, b) => a.joinedAt - b.joinedAt)[0];
      party.leader = oldest.id;
    }
    return { disbanded: false, party, leftover };
  }

  return {
    max,
    ttl,
    parties,
    invites,
    cancelInvites,

    expire,

    partyOf,

    invite(from, to) {
      expire();
      if (!from?.id || !to?.id) throw new SocialError('not_found', 'No hunter by that name.');
      if (from.id === to.id) throw new SocialError('self', 'That hunter is you.');
      const existing = partyOf(from.id);
      if (existing && existing.leader !== from.id) {
        throw new SocialError('not_leader', 'Only the leader can do that.');
      }
      if (existing && existing.members.length >= room(existing)) {
        throw new SocialError('full', existing.raid ? `The raid group is full (${RAID_MAX}).` : `Party is full (${max}). Make it a raid group to take more.`);
      }
      const theirs = partyOf(to.id);
      if (theirs && theirs.id === existing?.id) throw new SocialError('already', 'Already done.');
      if (theirs) throw new SocialError('in_party', 'They are already in a party.');

      const prevId = incoming.get(to.id);
      if (prevId) {
        const prev = invites.get(prevId);
        if (prev && prev.from === from.id) {
          dropInvite(prev);
        } else if (prev) {
          throw new SocialError('busy', 'They already have an invite.');
        }
      }

      const invite_id = newId('pinv_', ++seq);
      const rec = {
        invite_id,
        from: from.id,
        to: to.id,
        partyId: existing?.id || null,
        expires_at: now() + ttl,
      };
      invites.set(invite_id, rec);
      incoming.set(to.id, invite_id);
      return rec;
    },

    accept(session, inviteId) {
      const { inv, error } = takeInvite(String(inviteId || ''));
      if (error) throw new SocialError('expired', 'That invite expired.');
      if (inv.to !== session.id) throw new SocialError('not_found', 'No hunter by that name.');
      if (partyOf(session.id)) throw new SocialError('in_party', 'They are already in a party.');

      let party = inv.partyId ? parties.get(inv.partyId) : null;
      if (inv.partyId && party?.leader !== inv.from) {
        withdraw(inv);
        throw new SocialError('expired', 'That invite expired.');
      }
      if (party && party.members.length >= room(party)) {
        dropInvite(inv);
        throw new SocialError('full', `Party is full (${room(party)}).`);
      }
      if (!party) {
        const leaderId = inv.from;
        if (partyOf(leaderId)) throw new SocialError('in_party', 'They are already in a party.');
        party = {
          id: newId('pty_', ++seq),
          leader: leaderId,
          loot: 'round_robin',
          loot_turn: 0,
          members: [{ id: leaderId, joinedAt: now() }],
        };
        parties.set(party.id, party);
        byMember.set(leaderId, party.id);
        // Invitations sent together while solo now belong to this one party.
        for (const other of invites.values()) {
          if (other.from === leaderId && !other.partyId) other.partyId = party.id;
          if (other.to === leaderId) withdraw(other);
        }
      }
      party.members.push({ id: session.id, joinedAt: now() });
      byMember.set(session.id, party.id);
      dropInvite(inv);
      cancelInvites(session.id);
      if (party.members.length >= room(party)) {
        for (const other of invites.values()) if (other.partyId === party.id) withdraw(other);
      }
      return party;
    },

    decline(session, inviteId) {
      const { inv, error } = takeInvite(String(inviteId || ''));
      if (error) throw new SocialError('expired', 'That invite expired.');
      if (inv.to !== session.id) throw new SocialError('not_found', 'No hunter by that name.');
      dropInvite(inv);
      return inv;
    },

    leave(session) {
      const party = partyOf(session.id);
      if (!party) throw new SocialError('not_in_party', 'You are not in a party.');
      return removeMember(party, session.id);
    },

    /**
     * Make one party of the hunters the Group Finder brought together. Whole parties among them are taken in: the
     * leader's own goes on (with its loot rule), and any other is folded into it.
     */
    bring(ids, leaderId, raid = false) {
      expire();
      const all = [...new Set(ids)];
      const most = raid ? RAID_MAX : max;
      if (all.length < 2 || all.length > most) throw new SocialError('full', `Party is full (${most}).`);
      const old = new Set(all.map(partyOf).filter(Boolean));
      for (const p of old) if (p.members.some((m) => !all.includes(m.id))) throw new SocialError('in_party', 'They are already in a party.');
      const own = partyOf(leaderId);
      for (const p of old) if (p !== own) disband(p);
      const party = own || { id: newId('pty_', ++seq), leader: leaderId, loot: 'round_robin', loot_turn: 0, members: [] };
      party.leader = leaderId;
      if (raid) party.raid = true;
      else if (party.raid && all.length <= max) party.raid = false;
      for (const id of [leaderId, ...all]) {
        if (byMember.get(id) === party.id) continue;
        party.members.push({ id, joinedAt: now() });
        byMember.set(id, party.id);
      }
      parties.set(party.id, party);
      // An invitation from before would now be to a hunter who has a party, or from one who leads none.
      for (const inv of [...invites.values()]) {
        const hostChanged = inv.partyId !== party.id || inv.from !== leaderId || party.members.length >= room(party);
        if (all.includes(inv.to) || (all.includes(inv.from) && hostChanged)) withdraw(inv);
      }
      return party;
    },

    /** Leave without error when the hunter is not in a party (disconnect). */
    leaveIfAny(session) {
      const party = partyOf(session.id);
      if (!party) return null;
      return removeMember(party, session.id);
    },

    /** The hunter's connection dropped: keep their seat for a while. Gives their party, or null when they have none. */
    markAway(session) {
      const party = partyOf(session.id);
      if (!party) return null;
      // Who they are is kept with the seat, so the others still see their name and face, marked offline.
      away.set(session.id, {
        until: now() + awayTtl,
        seen: {
          userId: session.userId || '',
          name: session.name,
          hp: session.hp,
          maxHp: session.maxHp,
          look: session.look ?? null,
          armor: session.armor?.helm ? { helm: session.armor.helm } : null,
        },
      });
      return party;
    },

    /** The hunter is in the world again: the seat is theirs once more. */
    markBack(session) {
      return away.delete(session.id);
    },

    isAway(id) {
      return away.has(id);
    },

    /** Take out every hunter whose kept seat has lapsed. Gives one result per hunter, as `leave` does. */
    expireAway() {
      if (!away.size) return [];
      const t = now();
      const out = [];
      for (const [id, { until }] of [...away.entries()]) {
        if (t < until) continue;
        away.delete(id);
        const party = partyOf(id);
        if (party) out.push(removeMember(party, id));
      }
      return out;
    },

    kick(leader, targetId) {
      const party = partyOf(leader.id);
      if (!party) throw new SocialError('not_in_party', 'You are not in a party.');
      if (party.leader !== leader.id) throw new SocialError('not_leader', 'Only the leader can do that.');
      if (targetId === leader.id) throw new SocialError('self', 'That hunter is you.');
      if (!party.members.some((m) => m.id === targetId)) throw new SocialError('not_found', 'No hunter by that name.');
      return removeMember(party, targetId);
    },

    /** The leader makes a raid group of their party, or a party of it again. */
    setRaid(leader, on) {
      const party = partyOf(leader.id);
      if (!party) throw new SocialError('not_in_party', 'You are not in a party.');
      if (party.leader !== leader.id) throw new SocialError('not_leader', 'Only the leader can do that.');
      if (!on && party.members.length > max) throw new SocialError('full', `A party holds ${max}. The others have to leave first.`);
      party.raid = !!on;
      return party;
    },

    promote(leader, targetId) {
      const party = partyOf(leader.id);
      if (!party) throw new SocialError('not_in_party', 'You are not in a party.');
      if (party.leader !== leader.id) throw new SocialError('not_leader', 'Only the leader can do that.');
      if (targetId === leader.id) throw new SocialError('already', 'Already done.');
      if (!party.members.some((m) => m.id === targetId)) throw new SocialError('not_found', 'No hunter by that name.');
      cancelInvites(leader.id);
      party.leader = targetId;
      return party;
    },

    view(party, resolveMember) {
      if (!party) return null;
      return {
        id: party.id,
        leader: party.leader,
        loot: party.loot || 'round_robin',
        ...(party.raid ? { raid: true } : {}),
        loot_turn: party.loot_turn || 0,
        members: party.members.map((m) => {
          const live = resolveMember(m.id);
          // A hunter whose seat is kept is shown as they last were, offline.
          const who = live || away.get(m.id)?.seen || null;
          return {
            id: m.id,
            user_id: who?.userId || who?.user_id || '',
            name: cleanName(who?.name || 'Hunter'),
            hp: who?.hp ?? 20,
            max_hp: who?.maxHp ?? who?.max_hp ?? 20,
            spirit_ratio: live?.partySpiritRatio ?? null,
            look: who?.look ?? null,
            armor: who?.armor?.helm ? { helm: who.armor.helm } : {},
            zone: live?.zone || '',
            x: Number.isFinite(live?.x) ? live.x : null,
            z: Number.isFinite(live?.z) ? live.z : null,
            online: !!live,
          };
        }),
      };
    },
  };
}
