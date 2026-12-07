import assert from 'node:assert/strict';
import { test } from 'node:test';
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
  assert.equal(last(h.sent, 'd2', 'finder_enter').data.name, 'The Budge Nest');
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
