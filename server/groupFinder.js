/**
 * World 1's Group Finder. Hunters queue for instances, alone or as a party, and are made into groups
 * (src/data/groupFinder.js matchGroup). Everyone in a group is asked whether they are ready; once all are, they become
 * one party and each is told where to go. Nothing here is saved: a restart of World 1 empties the queue.
 *
 * A hunter is only ever in one of three places, all of them tickets:
 *   checks     a party whose members are still choosing their roles
 *   queue      waiting
 *   proposals  offered a group, and saying whether they are ready
 * A hunter may bring those they have hired at the tavern (src/data/hirelings.js): their ticket's `hires`, who hold places
 * in the group and are never asked anything.
 * A group that sets off is a run (server/finderRuns.js, `hooks.runs`), which also says what champions there are and which
 * groups under way have a place for a hunter.
 * What a hunter's screen shows is told whole each time (`finder_state`), so a screen that missed one is right again
 * with the next, and one that reconnects is told everything on arrival (resume).
 */
import { ProtocolError } from './protocol.js';
import {
  FINDER_INSTANCES, FINDER_ROLES, FINDER_SIZE, LOCK_MS, QUICK_WAIT_MS, READY_MS, ROLES_MS,
  alike, castRoles, championsWait, cleanInstances, cleanRoles, companyOf, fillGroup, finderInstance, groupOf, ladder, leastOf, matchGroup, mingles, mostOf, rolesFor, seat, seatsAll,
} from '../src/data/groupFinder.js';
import { hireLevel, hirelingById } from '../src/data/hirelings.js';

/** A hunter alone in the queue whose connection is lost keeps their place this long. */
const AWAY_MS = 90_000;
/** The queue is gone through, and the board and the waiting hunters brought up to date, this often. */
const STEP_MS = 1000;
/** A free hunter is told of others looking for a group no more often than this, and of the same ones no more often than that. */
const CALL_GAP_MS = 45_000;
const CALL_AGAIN_MS = 180_000;
const refuse = (message, code = 'finder') => { throw new ProtocolError(code, message); };
const names = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

export function createGroupFinder(hooks) {
  const { now, send, live, partyOf, formParty } = hooks;
  const busy = hooks.busy || (() => false);
  const inside = hooks.inside || (() => false);
  const levelOf = hooks.levelOf || (() => 0);
  const bossOf = hooks.bossOf || (() => null);
  const taken = hooks.taken || (() => false);
  const random = hooks.random || Math.random;
  const runs = hooks.runs || null;
  /** Every ticket by its id, and the ticket each hunter is on by theirs. */
  const tickets = new Map();
  const onTicket = new Map();
  /** proposal id -> { id, instance, quick, tickets, roles: { hunter: role }, champions, join: the run they would join, ready: Set, until } */
  const proposals = new Map();
  /** account -> when they may queue again. */
  const locks = new Map();
  let seq = 0;
  let steppedAt = -Infinity;

  const keyOf = (session) => session?.userId || session?.id || '';
  const ticketOf = (id) => onTicket.get(id) || null;
  const waiting = () => [...tickets.values()].filter((t) => t.state === 'queued');
  const idsOf = (list) => list.flatMap((t) => t.members.map((m) => m.id));
  const memberOf = (ticket, id) => ticket.members.find((m) => m.id === id);
  const lockLeft = (session) => Math.max(0, (locks.get(keyOf(session)) || 0) - now());
  const lock = (id) => {
    const session = live(id);
    if (session) locks.set(keyOf(session), now() + LOCK_MS);
  };
  const apart = (a, b) => !!hooks.apart && a.members.some((m) => b.members.some((o) => {
    const [x, y] = [live(m.id), live(o.id)];
    return !!x && !!y && hooks.apart(x, y);
  }));
  /** Whether everybody on a ticket could go this moment. One who could not keeps the place, and is passed over. */
  const able = (ticket) => ticket.members.every((m) => {
    const session = live(m.id);
    return session && !session.gone && session.hp > 0 && !busy(session);
  });

  /* ---------- what the screens are told ---------- */

  const face = (m, extra) => {
    const session = live(m.id);
    return { name: session?.name || m.name, cls: session?.classId || null, level: session ? levelOf(session) : 0, ...extra };
  };

  /** Who could go now, and every quick group that will leave once somebody in it has waited long enough. */
  function lineup() {
    const line = waiting().filter(able);
    const soon = [];
    for (let left = line, hit; (hit = matchGroup(left, { now: null, apart })); left = left.filter((t) => !hit.tickets.includes(t))) soon.push(hit);
    return { line, soon };
  }

  /** How near a ticket is to going: the best filled of its instances, and when a quick group would leave with it. */
  function outlook(ticket, { line, soon }) {
    let best = null;
    for (const id of ticket.instances) {
      // Who would only go with it as four is no part of a group that leaves with fewer.
      const pool = [ticket, ...line.filter((t) => t !== ticket && t.instances.includes(id) && !apart(t, ticket) && mingles(t, ticket) && (ticket.full || (!t.full && alike(t, ticket))))];
      const seats = Object.values(seat(pool.flatMap(companyOf), groupOf(id)));
      const row = { instance: id, waiting: idsOf(pool).length, ...Object.fromEntries(FINDER_ROLES.map((r) => [r, seats.filter((x) => x === r).length])) };
      if (!best || seats.length > best.seated || (seats.length === best.seated && row.waiting > best.waiting)) best = { ...row, seated: seats.length };
    }
    const quick = soon.find((g) => g.quick && g.tickets.includes(ticket));
    return { best, ...(ticket.fill ? { fill_in: Math.max(0, championsWait(ticket) - (now() - ticket.queuedAt)) } : {}), quick_in: quick ? Math.max(0, QUICK_WAIT_MS - (now() - Math.min(...quick.tickets.map((t) => t.queuedAt)))) : null };
  }

  function stateOf(id, ahead = null) {
    const ticket = ticketOf(id);
    const session = live(id);
    if (!ticket) return { status: 'idle', lock_ms: lockLeft(session) };
    const base = {
      status: ticket.state, roles: memberOf(ticket, id).roles || [], instances: ticket.instances, full: ticket.full, fill: ticket.fill,
      party: ticket.members.map((m) => face(m, { roles: m.roles, you: m.id === id, leader: m.id === ticket.leader })),
      ...(ticket.hires.length ? { hires: ticket.hires.map((h) => ({ hire: h.hire, name: h.name, cls: h.cls, level: h.level })) } : {}),
    };
    if (ticket.state === 'roles') return { ...base, check_id: ticket.id, expires_in: Math.max(0, ticket.until - now()), span: ROLES_MS };
    if (ticket.state === 'queued') return { ...base, waited: now() - ticket.queuedAt, paused: !able(ticket), told: ticket.told.size, ...outlook(ticket, ahead || lineup()) };
    const offer = proposals.get(ticket.proposal);
    return {
      ...base, proposal_id: offer.id, instance: offer.instance, quick: offer.quick, ...(offer.join ? { joining: true } : {}), role: offer.roles[id], expires_in: Math.max(0, offer.until - now()), span: READY_MS,
      slots: offer.tickets.flatMap((t) => t.members.map((m) => {
        // Who they are is told once everybody has agreed to go; until then only a hunter's own party is named.
        const { name, ...rest } = face(m, { role: offer.roles[m.id], ready: offer.ready.has(m.id), you: m.id === id });
        return t === ticket ? { name, ...rest } : rest;
      }))
        .concat((offer.join?.people || []).map((p) => { const { name, ...rest } = face({ id: p.id, name: '' }, { role: p.role, ready: true, going: true }); return rest; }))
        .concat(offer.tickets.flatMap((t) => t.hires).map((h) => ({ name: h.name, cls: h.cls, level: h.level, role: offer.roles[h.id], ready: true, champion: true, hired: true })))
        .concat((offer.join ? runs.staying(offer.join, idsOf(offer.tickets).map((who) => offer.roles[who])).map((c) => ({ name: c.name, cls: c.classId, role: c.role, ...(c.hire ? { hired: true } : {}) })) : offer.champions).map((c) => ({ name: c.name, cls: c.cls, role: c.role, ready: true, champion: true, ...(c.hired ? { hired: true } : {}) })))
        .sort((a, b) => FINDER_ROLES.indexOf(a.role) - FINDER_ROLES.indexOf(b.role)),
    };
  }

  function tell(ids, notice = '', tone = '') {
    for (const id of ids) {
      const session = live(id);
      if (!session) continue;
      const state = stateOf(id);
      session.finderSeen = seenOf(state);
      send(session, 'finder_state', { ...state, ...(notice ? { notice, ...(tone ? { tone } : {}) } : {}) });
    }
  }
  /** What about a waiting hunter's state is worth telling them again for: everything but the clocks. */
  const seenOf = ({ waited, quick_in: q, fill_in: f, ...rest }) => JSON.stringify([rest, q == null ? null : now() + q, f == null ? null : f > 0 && now() + f]);

  /** The board: who waits where, and how many hunt there already. */
  function boardOf() {
    const line = waiting();
    const all = hooks.everyone?.() || [];
    const members = line.flatMap((t) => t.members);
    return {
      hunters: members.length,
      // A hunter who offers more than one role is counted under each.
      roles: Object.fromEntries(FINDER_ROLES.map((r) => [r, members.filter((m) => m.roles.includes(r)).length])),
      rows: FINDER_INSTANCES.map((i) => [i.id, idsOf(line.filter((t) => t.instances.includes(i.id))).length, all.filter((s) => inside(s, i)).length]),
    };
  }
  /** The board for each of these hunters, with whether the bosses are up for them (each party has its own). `news`: only where something has changed. */
  function showBoard(sessions, news = false) {
    const at = now();
    const { rows, ...rest } = boardOf();
    for (const session of sessions) {
      const own = rows.map((row) => {
        const boss = bossOf(finderInstance(row[0]), session);
        return [...row, boss ? (boss.up ? 1 : 0) : -1, boss && !boss.up ? boss.backAt || 0 : 0];
      });
      const key = JSON.stringify([rest, own]);
      if (news && session.finderBoard === key) continue;
      session.finderBoard = key;
      // The time a boss is back is told as how long that is, since a screen's clock is its own.
      send(session, 'finder_board', { ...rest, rows: own.map(([id, w, n, up, backAt]) => [id, w, n, up, backAt ? Math.max(0, backAt - at) : 0]) });
    }
  }
  function watch(session, on) {
    session.finderWatch = on === true;
    if (session.finderWatch) {
      showBoard([session]);
      tell([session.id]);
    }
  }

  /* ---------- tickets ---------- */

  /** A hunter is off their ticket. Having just left, or just been given a group, they are not called to another at once. */
  function off(ticket, id) {
    if (onTicket.get(id) !== ticket) return;
    onTicket.delete(id);
    const session = live(id);
    if (session) session.finderCalledAt = now();
  }
  function take(ticket) {
    tickets.delete(ticket.id);
    for (const m of ticket.members) off(ticket, m.id);
  }
  /** Take a ticket out of the finder and tell whoever was on it why. */
  function end(ticket, notice, except = []) {
    take(ticket);
    tell(idsOf([ticket]).filter((id) => !except.includes(id)), notice, 'out');
  }

  /** Bring the ticket a hunter is on up to date at once, for a party may have changed since the last step. */
  function settle(id) {
    const ticket = ticketOf(id);
    if (!ticket) return;
    if (ticket.state === 'ready') standing(proposals.get(ticket.proposal));
    else reconcile(ticket);
  }

  function enqueue(session, msg = {}) {
    if (session.guest || !session.userId) refuse('Sign in to use the Group Finder.', 'finder_auth');
    const instances = cleanInstances(msg.instances);
    const roles = cleanRoles(msg.roles, session.classId);
    if (!instances.length) refuse('Choose at least one instance.');
    if (!roles.length) refuse('Choose a role your class can fill.');
    settle(session.id);
    if (ticketOf(session.id)) refuse('You are already in the Group Finder.');
    if (session.hp <= 0) refuse('Get back on your feet first.');
    const party = partyOf(session.id);
    if (party && party.leader !== session.id) refuse('Only your party leader can queue the party.');
    const ids = party ? party.members.map((m) => m.id) : [session.id];
    // A raid group goes only where there is room for it.
    if (ids.length > mostOf(instances)) refuse(`A group there holds ${mostOf(instances)}.`);
    if (ids.length > leastOf(instances)) refuse(`You are ${ids.length}, and an instance you chose takes ${leastOf(instances)}. Choose raids only.`);
    for (const id of ids) {
      const mate = live(id);
      if (!mate) refuse('Somebody in your party is not in the world.');
      settle(id);
      if (ticketOf(id)) refuse(`${mate.name} is already in the Group Finder.`);
      const left = lockLeft(mate);
      if (left) refuse(`${id === session.id ? 'You' : mate.name} turned a group down. ${Math.ceil(left / 1000)} seconds until ${id === session.id ? 'you' : 'they'} can queue again.`, 'finder_lock');
    }
    const hires = hiresOf(session, msg.hires, leastOf(instances) - ids.length);
    // Whoever answers a call wants to go with the hunter who called, whatever kind of group that one waits for.
    const caller = tickets.get(session.finderCall);
    const answers = caller?.state === 'queued' && caller.full === (msg.full === true) && instances.length === session.finderCallFor?.length && instances.every((id) => session.finderCallFor.includes(id));
    const ticket = {
      id: `fq_${(++seq).toString(36)}`, leader: session.id, instances, full: msg.full === true, fill: !!runs && msg.full !== true && (answers ? caller.fill : msg.fill === true), partyId: party?.id || null,
      members: ids.map((id) => ({ id, name: live(id).name, roles: id === session.id ? roles : null })), hires, ...(answers ? { answers: caller.id } : {}),
      state: 'roles', queuedAt: now(), until: now() + ROLES_MS, proposal: null, told: new Set(),
    };
    tickets.set(ticket.id, ticket);
    for (const id of ids) onTicket.set(id, ticket);
    if (ids.length === 1) line(ticket);
    else tell(ids);
  }

  /** The hunters this one has hired and means to bring, in as many places as their party leaves. */
  function hiresOf(session, wanted, room) {
    if (!runs || !Array.isArray(wanted) || !wanted.length) return [];
    const ids = [...new Set(wanted.map(String))];
    if (ids.some((id) => !hirelingById(id) || !session.hires?.[id])) refuse('You have not hired them.');
    if (ids.length > room) refuse(room > 0 ? `Your party has room for ${room} more.` : 'Your party is full already.');
    return ids.map((id) => {
      const { name, cls } = hirelingById(id);
      return { id: `h:${session.id}:${id}`, hire: id, owner: session.id, name, cls, level: hireLevel(session.hires[id]), roles: rolesFor(cls) };
    });
  }

  /** Everybody on the ticket has a role: into the queue with it. */
  function line(ticket) {
    if (ticket.full && !ticket.instances.some((id) => seatsAll(companyOf(ticket), groupOf(id)))) {
      const { slots } = groupOf(ticket.instances[0]);
      end(ticket, `Your party cannot fill ${slots.tank > 1 ? 'two tanks, two healers and six damage dealers' : 'one tank, one healer and two damage dealers'} between you. Choose other roles, or a quick group.`);
      return;
    }
    Object.assign(ticket, { state: 'queued', queuedAt: now() });
    fill();
    if (ticket.state === 'queued') tell(idsOf([ticket]));
    refresh();
  }

  // The last reply can arrive after the deadline but before the next finder tick.
  function expireRoles(ticket) {
    end(ticket, `${names(ticket.members.filter((m) => !m.roles).map((m) => m.name))} did not choose a role in time.`);
  }

  /** A party member answers the role check: the roles they will take, or none, which calls the whole thing off. */
  function role(session, msg = {}) {
    const ticket = ticketOf(session.id);
    if (ticket?.state !== 'roles' || ticket.id !== String(msg.check_id || '')) refuse('That role check is over.');
    if (ticket.until <= now()) return expireRoles(ticket);
    if (!reconcile(ticket) || ticket.state !== 'roles' || !memberOf(ticket, session.id)) return;
    if (msg.decline === true) {
      end(ticket, `${session.name} does not want to queue.`, [session.id]);
      tell([session.id]);
      return;
    }
    const roles = cleanRoles(msg.roles, session.classId);
    if (!roles.length) refuse('Choose a role your class can fill.');
    memberOf(ticket, session.id).roles = roles;
    if (ticket.members.every((m) => m.roles)) line(ticket);
    else tell(idsOf([ticket]));
  }

  function cancel(session) {
    const ticket = ticketOf(session.id);
    if (!ticket) return tell([session.id]);
    if (ticket.state === 'ready') return confirm(session, ticket.proposal, false);
    if (ticket.state === 'roles' && ticket.leader !== session.id) return role(session, { check_id: ticket.id, decline: true });
    end(ticket, `${session.name} took your party out of the queue.`, [session.id]);
    tell([session.id]);
    refresh();
  }

  /**
   * Bring a ticket in line with the party it stands for, which goes on changing while it waits. Returns false when the
   * ticket is no more.
   */
  function reconcile(ticket) {
    const { partyId, members } = ticket;
    if (!partyId) {
      const id = members[0].id;
      if (partyOf(id)) return end(ticket, 'You joined a party, so you left the queue. Your party leader can queue you all.'), false;
      if (live(id)) ticket.awayAt = 0;
      else if (!ticket.awayAt) ticket.awayAt = now();
      else if (now() - ticket.awayAt > AWAY_MS) return take(ticket), false;
      return true;
    }
    const here = members.filter((m) => partyOf(m.id)?.id === partyId);
    const party = here.length ? partyOf(here[0].id) : null;
    if (party?.members.some((p) => !memberOf(ticket, p.id))) return end(ticket, 'Your party has a new member, so you left the queue. Queue again to take everyone.'), false;
    if (here.length === members.length) {
      if (party.leader !== ticket.leader) {
        ticket.leader = party.leader;
        tell(idsOf([ticket]));
      }
      return true;
    }
    // Somebody went. The rest keep the place; and of a party of two, whoever is still in the world does.
    const rest = here.length ? here : members.filter((m) => live(m.id));
    const gone = members.filter((m) => !rest.includes(m));
    if (!rest.length || (!here.length && rest.length > 1)) return end(ticket, 'Your party broke up, so you left the queue.'), false;
    for (const m of gone) off(ticket, m.id);
    ticket.members = rest;
    ticket.hires = ticket.hires.filter((h) => rest.some((m) => m.id === h.owner));
    ticket.partyId = party?.id || null;
    ticket.leader = party?.leader || rest[0].id;
    tell(gone.map((m) => m.id), 'You left your party, so you left the queue.', 'out');
    tell(idsOf([ticket]), `${names(gone.map((m) => m.name))} left your party. ${ticket.state === 'roles' ? '' : 'You keep your place in the queue.'}`.trim());
    if (ticket.state === 'roles' && rest.every((m) => m.roles)) line(ticket);
    return tickets.has(ticket.id);
  }

  /* ---------- groups ---------- */

  /** By chance, so no one den is given every group; last those whose boss is down for everybody who waits for it. */
  function order(ids) {
    const line = waiting();
    const spent = (id) => {
      const them = idsOf(line.filter((t) => t.instances.includes(id))).map(live).filter(Boolean);
      return them.length > 0 && them.every((s) => bossOf(finderInstance(id), s)?.up === false);
    };
    const rank = new Map(ids.map((id) => [id, (spent(id) ? 1 : 0) + random() * 0.5]));
    return [...ids].sort((a, b) => rank.get(a) - rank.get(b));
  }

  function fill() {
    for (;;) {
      const line = waiting().filter(able);
      const match = matchGroup(line, { now: now(), apart, order }) || underway(line) || fillGroup(line, { now: now(), apart, order });
      if (!match) return;
      const offer = {
        id: `fp_${(++seq).toString(36)}`, instance: match.instance, quick: match.quick, tickets: match.tickets, roles: castRoles([...(match.join?.members || []), ...match.tickets.flatMap(companyOf)], groupOf(match.instance)),
        champions: match.champions?.length && runs ? runs.cast(match.champions, match.instance) : [], join: match.join?.run || null, ready: new Set(), until: now() + READY_MS,
      };
      proposals.set(offer.id, offer);
      for (const t of offer.tickets) Object.assign(t, { state: 'ready', proposal: offer.id });
      tell(idsOf(offer.tickets));
    }
  }

  /** A group on its way already with champions in the places these hunters could take, for whoever has waited longest; or null. */
  function underway(line) {
    const open = (runs?.openings() || []).filter((o) => ![...proposals.values()].some((p) => p.join === o.run));
    if (!open.length) return null;
    for (const ticket of line.filter((t) => t.fill && !t.full && !t.hires.length).sort((a, b) => a.queuedAt - b.queuedAt)) {
      const free = open.filter((o) => ticket.instances.includes(o.instance) && runs.fits(o, ticket.members) && !apart(ticket, o));
      const instance = order([...new Set(free.map((o) => o.instance))])[0];
      const join = free.find((o) => o.instance === instance);
      if (join) return { instance, tickets: [ticket], quick: false, join };
    }
    return null;
  }

  /**
   * An offer comes to nothing. The tickets of whoever is to blame leave the queue, and those hunters wait before they may
   * join it again; everyone else is back in line where they were.
   */
  function release(offer, blamed, notice) {
    proposals.delete(offer.id);
    const lost = offer.tickets.filter((t) => t.members.some((m) => blamed.includes(m.id)));
    const kept = offer.tickets.filter((t) => !lost.includes(t));
    for (const t of kept) Object.assign(t, { state: 'queued', proposal: null });
    blamed.forEach(lock);
    for (const t of lost) {
      const who = t.members.filter((m) => blamed.includes(m.id));
      end(t, `${names(who.map((m) => m.name))} was not ready, so your party left the queue.`, blamed);
    }
    tell(blamed, 'You were not ready for the group, so you left the queue.', 'out');
    tell(idsOf(kept), notice);
  }

  function expireOffer(offer) {
    release(offer, idsOf(offer.tickets).filter((id) => !offer.ready.has(id)), 'Not everybody was ready in time. You keep your place at the front.');
  }

  function confirm(session, proposalId, accept) {
    const offer = proposals.get(String(proposalId || ''));
    if (!offer || ticketOf(session.id)?.proposal !== offer.id) refuse('That group is no longer waiting.');
    if (offer.until <= now()) return expireOffer(offer);
    if (!standing(offer)) return;
    // Being ready is not taken back: the others are counting on it.
    if (offer.ready.has(session.id)) return;
    if (!accept) {
      release(offer, [session.id], 'Somebody turned the group down. You keep your place at the front.');
      fill();
      refresh();
      return;
    }
    offer.ready.add(session.id);
    if (offer.ready.size < idsOf(offer.tickets).length) tell(idsOf(offer.tickets));
    else depart(offer);
  }

  /** Those who came to a group by themselves, and part from the others when they go. */
  const aloneOn = (offer) => offer.tickets.filter((t) => t.members.length === 1).map((t) => t.members[0].id);
  function depart(offer) {
    const ids = idsOf(offer.tickets);
    const sessions = ids.map(live);
    // The longest standing party's leader goes on leading; else the tank does.
    const led = [...offer.tickets].sort((a, b) => b.members.length - a.members.length)[0];
    const going = offer.join ? offer.join.people.map((p) => live(p.id)).filter(Boolean) : [];
    const leader = going.length ? partyOf(going[0].id)?.leader || going[0].id : led.partyId ? partyOf(led.members[0].id).leader : ids.find((id) => offer.roles[id] === 'tank') || ids[0];
    try {
      if (ids.length + going.length > 1) formParty([...going.map((s) => s.id), ...ids], leader, groupOf(offer.instance).size > FINDER_SIZE);
    } catch (err) {
      // Not back in line: the same group would only be offered, and fail, again.
      proposals.delete(offer.id);
      for (const t of offer.tickets) end(t, `The party could not be made. ${err?.message || ''} Queue again to try once more.`.replace('  ', ' '));
      return;
    }
    proposals.delete(offer.id);
    for (const t of offer.tickets) take(t);
    const { id, name, x, z } = finderInstance(offer.instance);
    if (offer.join) runs.join(offer.join, sessions, offer.roles, aloneOn(offer));
    else runs?.begin({ instance: id, sessions, roles: offer.roles, champions: offer.champions, hires: offer.tickets.flatMap((t) => t.hires).map((h) => ({ hire: h.hire, owner: live(h.owner), role: offer.roles[h.id] })), partyId: partyOf(ids[0])?.id || null, made: offer.tickets.length > 1, alone: aloneOn(offer), fill: offer.tickets.some((t) => t.fill), wanted: [...new Set(offer.tickets.flatMap((t) => t.instances))] });
    const group = [
      ...[...going, ...sessions].map((o) => ({ id: o.id, name: o.name, role: offer.roles[o.id], cls: o.classId || null })),
      ...offer.tickets.flatMap((t) => t.hires).map((h) => ({ name: h.name, role: offer.roles[h.id], cls: h.cls, champion: true, hired: true })),
      ...offer.champions.map((c) => ({ name: c.name, role: c.role, cls: c.cls, champion: true })),
    ];
    for (const s of sessions) {
      // Whoever is inside already stays where they stand: the group comes to them.
      send(s, 'finder_enter', { instance: id, name, role: offer.roles[s.id], x, z, there: inside(s, finderInstance(id)), group: group.map(({ id: who, ...o }) => ({ ...o, you: who === s.id })) });
    }
    tell(ids);
  }

  /** Whether an offer can still go ahead; when it cannot, everybody is put back in line and told. */
  function standing(offer) {
    // Membership, vacancies and social preferences can change during the ready check.
    const opening = offer.join && runs.openings().find((o) => o.run === offer.join && o.instance === offer.instance);
    const open = !offer.join || (opening && runs.fits(opening, offer.tickets.flatMap(t => t.members)));
    if (open && offer.tickets.every((t, i) =>
      (!t.partyId ? !partyOf(t.members[0].id) : samePartyAs(t)) && able(t)
      && (!opening || !apart(t, opening)) && !offer.tickets.slice(0, i).some(other => apart(t, other)))) return true;
    release(offer, [], 'Somebody could not come after all. You keep your place at the front.');
    for (const t of offer.tickets) if (tickets.has(t.id)) reconcile(t);
    return false;
  }
  const samePartyAs = (t) => {
    const party = partyOf(t.members[0].id);
    return party?.id === t.partyId && party.members.length === t.members.length && party.members.every((p) => memberOf(t, p.id));
  };

  /* ---------- calls ---------- */

  /** Kept only while one step's calls are made: the guild master may move an instance's level at any time. */
  const reaches = new Map();
  /** The instances within reach of a level: nobody is called to a den that would only kill them. */
  function reach(level) {
    if (!reaches.has(level)) reaches.set(level, new Map(ladder(level).filter((i) => i.suits).map((i) => [i.id, i.level])));
    return reaches.get(level);
  }
  /**
   * The groups that want more hunters, longest waiting first: { ticket, full, at: Map(instance -> who is waiting) }.
   * A quick group that is about to leave as it is wants nobody.
   */
  function wanting() {
    const { line, soon } = lineup();
    const leaving = new Set(soon.flatMap((g) => g.tickets));
    const free = line.filter((t) => !leaving.has(t)).sort((a, b) => a.queuedAt - b.queuedAt);
    return free.map((ticket) => ({
      ticket, full: ticket.full,
      at: new Map(ticket.instances.map((id) => {
        const members = [...companyOf(ticket)];
        if (ticket.full) {
          for (const t of free) if (t !== ticket && t.instances.includes(id) && !apart(t, ticket) && mingles(t, ticket) && seatsAll([...members, ...companyOf(t)], groupOf(id))) members.push(...companyOf(t));
        }
        return [id, members];
      })),
    }));
  }
  /** Whether a hunter, with their party if they lead one, could join a group that is waiting; and what to tell them. */
  function offerTo(session, { ticket, full, at }, mates) {
    const within = reach(levelOf(session));
    const own = { members: [session, ...mates].map((s) => ({ id: s.id, roles: rolesFor(s.classId) })) };
    const rest = own.members.slice(1);
    const rank = (id) => (bossOf(finderInstance(id), session)?.up === false ? 0 : 1000) + within.get(id);
    const open = [...at].filter(([id, members]) => within.has(id) && members.length + own.members.length <= groupOf(id).size && !apart(own, { members }))
      .map(([id, members]) => ({ id, members, roles: own.members[0].roles.filter((r) => !full || seatsAll([...members, { id: session.id, roles: [r] }, ...rest], groupOf(id))) }))
      .filter((o) => o.roles.length)
      .sort((a, b) => b.members.length - a.members.length || rank(b.id) - rank(a.id));
    if (!open.length) return null;
    const [{ members, roles }] = open;
    // A full group is made for one instance, so that is the one to join them for.
    return { members, call: { call_id: ticket.id, instances: full ? [open[0].id] : open.map((o) => o.id), full, waiting: members.filter((m) => !m.hire).length, needed: groupOf(open[0].id).size - members.length, roles, party: mates.length > 0 } };
  }
  /**
   * Tell hunters who are free, and have not the finder open before them, of a group they could join. Nobody is named:
   * who it is comes out once all have agreed to go.
   */
  function callOut() {
    const t = now();
    const all = hooks.everyone?.() || [];
    for (const s of all) {
      // What they were told of has gone, or found its hunters.
      if (!s.finderCall || tickets.get(s.finderCall)?.state === 'queued') continue;
      if (!s.gone) send(s, 'finder_call', { call_id: s.finderCall, over: true });
      s.finderCall = null;
    }
    if (!waiting().length) return;
    let open = null;
    reaches.clear();
    for (const s of all) {
      if (s.gone || s.guest || !s.userId || s.finderMute || s.finderWatch || ticketOf(s.id) || s.hp <= 0 || busy(s) || taken(s) || runs?.runOf(s.id) || lockLeft(s) || t - (s.finderCalledAt ?? -CALL_GAP_MS) < CALL_GAP_MS) continue;
      const party = partyOf(s.id);
      if (party && party.leader !== s.id) continue;
      const mates = (party?.members || []).filter((m) => m.id !== s.id).map((m) => live(m.id));
      if (mates.some((m) => !m || ticketOf(m.id) || lockLeft(m))) continue;
      open ||= wanting();
      const told = (s.finderTold ||= new Map());
      for (const group of open) {
        // By the hunter and not the ticket, or leaving the queue and joining it again would call everybody out anew.
        const by = keyOf(live(group.ticket.leader));
        if (t - (told.get(by) ?? -CALL_AGAIN_MS) < CALL_AGAIN_MS) continue;
        const offer = offerTo(s, group, mates);
        if (!offer) continue;
        for (const [key, at] of told) if (t - at >= CALL_AGAIN_MS) told.delete(key);
        // Two who wait for the same group are one call, not two.
        for (const m of offer.members) if (!m.hire) told.set(keyOf(live(m.id)), t);
        s.finderCalledAt = t;
        s.finderCall = group.ticket.id;
        s.finderCallFor = offer.call.instances;
        group.ticket.told.add(keyOf(s));
        send(s, 'finder_call', offer.call);
        break;
      }
    }
  }

  /** Tell the hunters who wait how things stand, when that has changed. */
  function refresh() {
    const all = waiting();
    if (!all.length) return;
    const ahead = lineup();
    for (const t of all) {
      for (const { id } of t.members) {
        const session = live(id);
        if (!session) continue;
        const state = stateOf(id, ahead);
        const seen = seenOf(state);
        if (session.finderSeen === seen) continue;
        session.finderSeen = seen;
        send(session, 'finder_state', state);
      }
    }
  }

  function tick() {
    const t = now();
    if (t - steppedAt < STEP_MS && t >= steppedAt) return;
    steppedAt = t;
    for (const [key, until] of locks) if (until <= t) locks.delete(key);
    for (const offer of [...proposals.values()]) {
      if (offer.until <= t) expireOffer(offer);
      else standing(offer);
    }
    for (const ticket of [...tickets.values()]) {
      if (ticket.state === 'ready' || !tickets.has(ticket.id) || !reconcile(ticket)) continue;
      if (ticket.state === 'roles' && ticket.until <= t) expireRoles(ticket);
    }
    if (tickets.size) fill();
    callOut();
    if (tickets.size) refresh();
    const watchers = (hooks.everyone?.() || []).filter((s) => s.finderWatch);
    if (watchers.length) showBoard(watchers, true);
  }

  return {
    enqueue, role, confirm, cancel, watch, tick, stateOf, ticketOf, tickets, proposals, locks,
    /** A hunter has come into the world: their screen starts from what World 1 knows. */
    resume: (session) => {
      runs?.resume(session);
      tell([session.id]);
    },
    handle(session, msg) {
      if (!session.limiter.allowFinder()) refuse('Slow down.');
      if (msg.type === 'finder_queue') enqueue(session, msg);
      else if (msg.type === 'finder_role') role(session, msg);
      else if (msg.type === 'finder_confirm') confirm(session, msg.proposal_id, msg.accept === true);
      else if (msg.type === 'finder_cancel') cancel(session);
      else if (msg.type === 'finder_watch') watch(session, msg.on);
      else if (msg.type === 'finder_calls') session.finderMute = msg.on === false;
      else if (msg.type === 'finder_about') void hooks.board?.about(session, String(msg.instance || ''));
      else if (msg.type === 'finder_records') void hooks.board?.records(session);
      else if (runs) runs.handle(session, msg);
    },
  };
}
