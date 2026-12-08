import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEN_LANDINGS } from '../../src/data/portals.js';
import { createGroupFinder } from '../groupFinder.js';

function harness() {
  const sent = [];
  const people = new Map();
  const parties = [];
  const placed = [];
  let clock = 1_000;
  const finder = createGroupFinder({
    now: () => clock,
    send: (session, type, data) => sent.push({ id: session.id, type, data }),
    live: (id) => people.get(id) || null,
    inParty: (session) => session.inParty === true,
    formParty: (sessions) => { parties.push(sessions.map((s) => s.id)); },
    place: (session, inst, spot) => { placed.push({ id: session.id, instance: inst.id, ...spot }); },
    deserterMs: 5_000,
    proposalMs: 40_000,
  });
  const join = (id, role) => {
    const session = { id, userId: id, guest: false, gone: false };
    people.set(id, session);
    finder.enqueue(session, { role, instances: ['budge'] });
    return session;
  };
  return { finder, sent, people, parties, placed, join, setTime: (t) => { clock = t; } };
}

function last(sent, id, type) {
  return [...sent].reverse().find((m) => m.id === id && m.type === type);
}

test('four roles get a ready check, and accepting forms the party and enters the den', () => {
  const h = harness();
  h.join('tank', 'tank');
  h.join('heal', 'healer');
  h.join('d1', 'dps');
  assert.equal(h.parties.length, 0);
  h.join('d2', 'dps');
  const ready = last(h.sent, 'tank', 'finder_ready');
  assert.equal(ready.data.instance, 'budge');
  assert.equal(ready.data.required, 4);
  for (const id of ['tank', 'heal', 'd1', 'd2']) {
    h.finder.confirm(h.people.get(id), ready.data.proposal_id, true);
  }
  assert.deepEqual(h.parties[0], ['tank', 'heal', 'd1', 'd2']);
  assert.equal(h.placed.length, 4);
  assert.equal(h.placed[0].instance, 'budge');
  assert.equal(h.placed[0].x, h.placed[3].x);
  assert.equal(h.placed[0].z, h.placed[3].z);
  assert.equal(last(h.sent, 'd2', 'finder_enter').data.name, 'The Budge Nest');
  const slots = last(h.sent, 'tank', 'finder_ready').data.slots;
  assert.deepEqual(slots.map((s) => s.role), ['tank', 'healer', 'dps', 'dps']);
  assert.equal(slots.filter((s) => s.you).length, 1);
});

test('every hunter gets the ready check, and the group moves to the entrance only when all four are ready', () => {
  const h = harness();
  h.join('tank', 'tank');
  h.join('heal', 'healer');
  h.join('d1', 'dps');
  h.join('d2', 'dps');
  const ready = last(h.sent, 'tank', 'finder_ready');
  for (const id of ['tank', 'heal', 'd1', 'd2']) {
    assert.equal(last(h.sent, id, 'finder_ready').data.proposal_id, ready.data.proposal_id);
  }
  for (const id of ['tank', 'heal', 'd1']) {
    h.finder.confirm(h.people.get(id), ready.data.proposal_id, true);
  }
  assert.equal(h.placed.length, 0);
  assert.equal(h.parties.length, 0);
  h.finder.confirm(h.people.get('d2'), ready.data.proposal_id, true);
  const gate = DEN_LANDINGS.find((d) => d.id === 'budge-in');
  assert.equal(h.parties.length, 1);
  assert.equal(h.placed.length, 4);
  for (const spot of h.placed) {
    assert.equal(spot.x, gate.x);
    assert.equal(spot.z, gate.z);
  }
  for (const id of ['tank', 'heal', 'd1', 'd2']) {
    const enter = last(h.sent, id, 'finder_enter');
    assert.equal(enter.data.x, gate.x);
    assert.equal(enter.data.z, gate.z);
  }
});

test('declining the ready check deserters that hunter and returns the others to the queue', () => {
  const h = harness();
  const tank = h.join('tank', 'tank');
  h.join('heal', 'healer');
  h.join('d1', 'dps');
  h.join('d2', 'dps');
  const ready = last(h.sent, 'tank', 'finder_ready');
  h.finder.confirm(tank, ready.data.proposal_id, false);
  assert.equal(last(h.sent, 'tank', 'finder_queue').data.status, 'deserter');
  assert.equal(last(h.sent, 'heal', 'finder_queue').data.status, 'queued');
  assert.throws(() => h.finder.enqueue(tank, { role: 'tank', instances: ['budge'] }), /ready check|minutes/i);
  const offers = () => new Set(h.sent.filter((m) => m.type === 'finder_ready').map((m) => m.data.proposal_id));
  h.setTime(tank.finderDeserterUntil + 1);
  h.join('d3', 'dps');
  assert.equal(offers().size, 1);
  h.finder.enqueue(tank, { role: 'tank', instances: ['budge'] });
  assert.equal(offers().size, 2);
});

test('accepting sticks, a missed accept deserters only those who did not accept, and a reconnect keeps the deserter', () => {
  const h = harness();
  const tank = h.join('tank', 'tank');
  const heal = h.join('heal', 'healer');
  h.join('d1', 'dps');
  h.join('d2', 'dps');
  const ready = last(h.sent, 'tank', 'finder_ready');
  h.finder.confirm(tank, ready.data.proposal_id, true);
  assert.throws(
    () => h.finder.confirm(tank, ready.data.proposal_id, false),
    (err) => err.code === 'finder_confirm',
  );
  h.setTime(ready.data.expires_at + 1);
  h.finder.tick();
  assert.equal(last(h.sent, 'tank', 'finder_queue').data.status, 'queued');
  assert.equal(last(h.sent, 'heal', 'finder_queue').data.status, 'deserter');
  assert.equal(h.parties.length, 0);
  h.people.delete('heal');
  const again = { id: 'heal-b', userId: 'heal', guest: false, gone: false };
  h.people.set('heal-b', again);
  assert.throws(
    () => h.finder.enqueue(again, { role: 'healer', instances: ['budge'] }),
    (err) => err.code === 'finder_deserter',
  );
});

test('a guest is asked to sign in and the connection is not treated as signed out', () => {
  const h = harness();
  assert.throws(
    () => h.finder.enqueue({ id: 'g', guest: true, userId: 'g', gone: false }, { role: 'dps', instances: ['budge'] }),
    (err) => err.code === 'finder_auth',
  );
});

test('hunters still waiting hear the queue counts after a group is offered', () => {
  const h = harness();
  h.finder.enqueue(
    Object.assign(h.people.set('stay', { id: 'stay', userId: 'stay', guest: false, gone: false }).get('stay')),
    { role: 'dps', instances: ['tide'] },
  );
  h.join('tank', 'tank');
  h.join('heal', 'healer');
  h.join('d1', 'dps');
  h.join('d2', 'dps');
  const queued = last(h.sent, 'stay', 'finder_queue');
  assert.equal(queued.data.status, 'queued');
  assert.equal(queued.data.counts.tank, 0);
  assert.equal(queued.data.counts.dps, 1);
});
